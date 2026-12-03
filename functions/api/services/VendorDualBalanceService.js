/**
 * Ledger-Backed Dual-Balance Vendor System Service
 * R.T.C. Courier Pvt. Ltd. — Cloudflare Workers + Cloudflare D1 (SQLite)
 *
 * Strictly segregates 2 independent balances per vendor:
 *   1. WALLET_BALANCE (`wallet_balance`, `credit_limit`) — Prepaid balance for sending shipment delivery charges
 *   2. COD_BALANCE (`cod_available_balance`, `cod_locked_balance`, `cod_settled_total`) — Collected COD cash from delivered orders
 *
 * All mutations execute atomically via D1 `db.batch()` with optimistic concurrency checks
 * and write immutable audit rows into `vendor_balance_ledger`.
 */

const ALLOWED_BALANCE_TYPES = new Set(['WALLET_BALANCE', 'COD_BALANCE']);

const ALLOWED_REASON_CODES = new Set([
  'WALLET_TOPUP',
  'SHIPMENT_DELIVERY_CHARGE_DEBIT',
  'SHIPMENT_DELIVERY_CHARGE_REFUND',
  'COD_COLLECTED',
  'COD_TO_WALLET_TRANSFER',
  'COD_PAYOUT_LOCK',
  'COD_PAYOUT_SETTLED',
  'COD_PAYOUT_RELEASED',
  'ADMIN_ADJUSTMENT',
]);

function round2(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.round(v * 100) / 100;
}

async function generateEntryCode(db, offset = 0) {
  const year = new Date().getUTCFullYear();
  const row = await db.prepare('SELECT COALESCE(MAX(id), 0) AS max_id FROM vendor_balance_ledger').first().catch(() => null);
  const seq = Number(row?.max_id || 0) + 1 + offset;
  const suffix = Math.floor(100 + Math.random() * 900);
  return `VBL-${year}-${String(seq).padStart(5, '0')}-${suffix}`;
}

async function generateRequestCode(db) {
  const year = new Date().getUTCFullYear();
  const row = await db
    .prepare('SELECT COALESCE(MAX(id), 0) AS max_id FROM vendor_cod_settlement_requests')
    .first()
    .catch(() => null);
  const seq = Number(row?.max_id || 0) + 1;
  const suffix = Math.floor(100 + Math.random() * 900);
  return `VCR-${year}-${String(seq).padStart(5, '0')}-${suffix}`;
}

/**
 * Ensures all 3 Dual-Balance Vendor tables exist (D1-safe single statements).
 */
export async function ensureVendorDualBalanceSchema(db) {
  try {
    await db
      .prepare(
        "CREATE TABLE IF NOT EXISTS vendor_balances (vendor_id INTEGER PRIMARY KEY, company_id INTEGER NOT NULL DEFAULT 1, wallet_balance REAL NOT NULL DEFAULT 0, credit_limit REAL NOT NULL DEFAULT 0, cod_available_balance REAL NOT NULL DEFAULT 0, cod_locked_balance REAL NOT NULL DEFAULT 0, cod_settled_total REAL NOT NULL DEFAULT 0, updated_at TEXT NOT NULL DEFAULT (datetime('now')))"
      )
      .run();

    await db
      .prepare(
        "CREATE TABLE IF NOT EXISTS vendor_balance_ledger (id INTEGER PRIMARY KEY AUTOINCREMENT, entry_code TEXT UNIQUE NOT NULL, company_id INTEGER NOT NULL DEFAULT 1, vendor_id INTEGER NOT NULL, balance_type TEXT NOT NULL, direction TEXT NOT NULL, reason_code TEXT NOT NULL, amount REAL NOT NULL, balance_before REAL NOT NULL, balance_after REAL NOT NULL, shipment_id TEXT, reference_id TEXT, idempotency_key TEXT UNIQUE, remarks TEXT, created_by TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')))"
      )
      .run();

    await db
      .prepare(
        "CREATE TABLE IF NOT EXISTS vendor_cod_settlement_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, request_code TEXT UNIQUE NOT NULL, company_id INTEGER NOT NULL DEFAULT 1, vendor_id INTEGER NOT NULL, requested_cod_amount REAL NOT NULL, payout_method TEXT NOT NULL DEFAULT 'BANK_TRANSFER', payout_details_json TEXT, status TEXT NOT NULL DEFAULT 'PENDING', payment_reference TEXT, vendor_notes TEXT, admin_remarks TEXT, requested_at TEXT NOT NULL DEFAULT (datetime('now')), processed_at TEXT)"
      )
      .run();
  } catch (e) {
    console.warn('ensureVendorDualBalanceSchema notice:', e?.message || e);
  }
}

/**
 * Fetch or initialize a vendor's dual-balance record.
 */
export async function getOrCreateVendorBalance(db, vendorId, companyId = 1) {
  const vId = Number(vendorId);
  if (!vId) throw new Error('Valid vendor_id is required');

  let row = await db.prepare('SELECT * FROM vendor_balances WHERE vendor_id = ?').bind(vId).first();
  if (!row) {
    await db
      .prepare(
        `INSERT OR IGNORE INTO vendor_balances
          (vendor_id, company_id, wallet_balance, credit_limit, cod_available_balance, cod_locked_balance, cod_settled_total, updated_at)
         VALUES (?, ?, 0, 0, 0, 0, 0, datetime('now'))`
      )
      .bind(vId, Number(companyId || 1))
      .run();
    row = await db.prepare('SELECT * FROM vendor_balances WHERE vendor_id = ?').bind(vId).first();
  }
  return row;
}

/**
 * Atomic single-bucket ledger helper using D1 db.batch().
 */
export async function applyVendorBalanceEntry(
  db,
  {
    vendorId,
    companyId = 1,
    balanceType,
    direction,
    reasonCode,
    amount,
    shipmentId = null,
    referenceId = null,
    idempotencyKey = null,
    remarks = '',
    createdBy = 'SYSTEM',
    allowNegative = false,
  }
) {
  const vId = Number(vendorId);
  const amt = round2(amount);
  const bType = String(balanceType || '').toUpperCase().trim();
  const dir = String(direction || '').toUpperCase().trim();
  const reason = String(reasonCode || '').toUpperCase().trim();

  if (!vId) throw new Error('vendor_id is required');
  if (!ALLOWED_BALANCE_TYPES.has(bType)) throw new Error(`Invalid balance_type: ${bType}`);
  if (dir !== 'CREDIT' && dir !== 'DEBIT') throw new Error(`Invalid direction: ${dir}`);
  if (!ALLOWED_REASON_CODES.has(reason)) throw new Error(`Invalid reason_code: ${reason}`);
  if (!Number.isFinite(amt) || amt <= 0) throw new Error('Amount must be greater than 0');

  await ensureVendorDualBalanceSchema(db);

  // 1. Idempotency guard
  if (idempotencyKey) {
    const existing = await db
      .prepare('SELECT * FROM vendor_balance_ledger WHERE idempotency_key = ?')
      .bind(String(idempotencyKey))
      .first();
    if (existing) {
      const balances = await getOrCreateVendorBalance(db, vId, companyId);
      return { success: true, duplicate: true, entry: existing, balances };
    }
  }

  // 2. Load current balances & compute exact before/after
  const balances = await getOrCreateVendorBalance(db, vId, companyId);
  const col = bType === 'WALLET_BALANCE' ? 'wallet_balance' : 'cod_available_balance';
  const balanceBefore = round2(balances[col]);
  const delta = dir === 'CREDIT' ? amt : -amt;
  const balanceAfter = round2(balanceBefore + delta);

  // 3. Enforce per-bucket balance & credit limit rules
  if (dir === 'DEBIT' && !allowNegative) {
    if (bType === 'WALLET_BALANCE') {
      const creditLimit = Math.max(0, round2(balances.credit_limit));
      if (balanceAfter < -creditLimit) {
        throw new Error(
          `Insufficient Vendor Wallet Balance. Available: NPR ${balanceBefore.toFixed(2)}` +
            (creditLimit > 0 ? ` (+ NPR ${creditLimit.toFixed(2)} credit limit)` : '') +
            `, Required: NPR ${amt.toFixed(2)}`
        );
      }
    } else if (balanceAfter < 0) {
      throw new Error(
        `Insufficient Available COD Balance. Available: NPR ${balanceBefore.toFixed(2)}, Requested: NPR ${amt.toFixed(2)}`
      );
    }
  }

  // 4. Atomic db.batch() with optimistic check
  const entryCode = await generateEntryCode(db, 0);

  const updateStmt = db
    .prepare(
      `UPDATE vendor_balances
       SET ${col} = ?, updated_at = datetime('now')
       WHERE vendor_id = ? AND ROUND(${col}, 2) = ROUND(?, 2)`
    )
    .bind(balanceAfter, vId, balanceBefore);

  const insertStmt = db
    .prepare(
      `INSERT INTO vendor_balance_ledger (
        entry_code, company_id, vendor_id, balance_type, direction, reason_code,
        amount, balance_before, balance_after, shipment_id, reference_id,
        idempotency_key, remarks, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
    )
    .bind(
      entryCode,
      Number(companyId || balances.company_id || 1),
      vId,
      bType,
      dir,
      reason,
      amt,
      balanceBefore,
      balanceAfter,
      shipmentId !== null && shipmentId !== undefined ? String(shipmentId) : null,
      referenceId !== null && referenceId !== undefined ? String(referenceId) : null,
      idempotencyKey ? String(idempotencyKey) : null,
      remarks ? String(remarks).trim() : null,
      createdBy ? String(createdBy) : 'SYSTEM'
    );

  const batchRes = await db.batch([updateStmt, insertStmt]);
  if ((batchRes?.[0]?.meta?.changes ?? 0) === 0) {
    throw new Error('Concurrent balance update detected. Please retry.');
  }

  const updatedBalances = await db.prepare('SELECT * FROM vendor_balances WHERE vendor_id = ?').bind(vId).first();
  const createdEntry = await db
    .prepare('SELECT * FROM vendor_balance_ledger WHERE entry_code = ?')
    .bind(entryCode)
    .first();

  return { success: true, duplicate: false, entry: createdEntry, balances: updatedBalances };
}

/**
 * Pre-insert guard: verifies vendor wallet_balance (+ credit_limit) covers shipment delivery charge.
 */
export async function checkVendorWalletForShipment(db, { vendorId, companyId = 1, deliveryFee = 0 }) {
  const vId = Number(vendorId);
  const fee = round2(deliveryFee);
  if (!vId || fee <= 0) return { ok: true, available: 0, required: fee };

  await ensureVendorDualBalanceSchema(db);
  const row = await getOrCreateVendorBalance(db, vId, companyId);
  const walletBal = round2(row.wallet_balance);
  const credLim = Math.max(0, round2(row.credit_limit));
  const avail = round2(walletBal + credLim);

  if (avail < fee) {
    return {
      ok: false,
      wallet_balance: walletBal,
      credit_limit: credLim,
      available: avail,
      required: fee,
      error:
        `Insufficient Vendor Wallet Balance for delivery charge. Available: NPR ${walletBal.toFixed(2)}` +
        (credLim > 0 ? ` (+ NPR ${credLim.toFixed(2)} credit limit)` : '') +
        `, Required Delivery Charge: NPR ${fee.toFixed(2)}. Please top up Wallet Balance or transfer from COD Balance.`,
    };
  }
  return { ok: true, wallet_balance: walletBal, credit_limit: credLim, available: avail, required: fee };
}

/**
 * Hook 1: Debit Vendor Wallet Balance for shipment delivery charge (idempotent per shipment).
 */
export async function debitVendorWalletForShipment(
  db,
  { vendorId, companyId = 1, shipmentId, trackingNumber, deliveryFee = 0, actor = 'SHIPMENT_BOOKING', allowNegative = false }
) {
  const vId = Number(vendorId);
  const fee = round2(deliveryFee);
  if (!vId || fee <= 0) return { skipped: true };

  return applyVendorBalanceEntry(db, {
    vendorId: vId,
    companyId,
    balanceType: 'WALLET_BALANCE',
    direction: 'DEBIT',
    reasonCode: 'SHIPMENT_DELIVERY_CHARGE_DEBIT',
    amount: fee,
    shipmentId: shipmentId ? String(shipmentId) : trackingNumber || null,
    referenceId: trackingNumber || String(shipmentId),
    idempotencyKey: `V_DELIVERY_DEBIT:${shipmentId}:${vId}`,
    remarks: `Delivery charge deducted for shipment ${trackingNumber || `#${shipmentId}`}`,
    createdBy: actor,
    allowNegative,
  });
}

/**
 * Hook 2: Refund delivery charge back to Vendor Wallet Balance when a shipment is cancelled before dispatch.
 */
export async function refundVendorWalletForCancelledShipment(
  db,
  { vendorId, companyId = 1, shipmentId, trackingNumber, actor = 'SHIPMENT_CANCELLED' }
) {
  const vId = Number(vendorId);
  if (!vId || !shipmentId) return { skipped: true };

  await ensureVendorDualBalanceSchema(db);
  const debitRow = await db
    .prepare('SELECT amount FROM vendor_balance_ledger WHERE idempotency_key = ?')
    .bind(`V_DELIVERY_DEBIT:${shipmentId}:${vId}`)
    .first();

  if (!debitRow || Number(debitRow.amount) <= 0) {
    return { skipped: true, reason: 'No prior wallet delivery charge debit found for this shipment' };
  }

  return applyVendorBalanceEntry(db, {
    vendorId: vId,
    companyId,
    balanceType: 'WALLET_BALANCE',
    direction: 'CREDIT',
    reasonCode: 'SHIPMENT_DELIVERY_CHARGE_REFUND',
    amount: Number(debitRow.amount),
    shipmentId: String(shipmentId),
    referenceId: trackingNumber || String(shipmentId),
    idempotencyKey: `V_DELIVERY_REFUND:${shipmentId}:${vId}`,
    remarks: `Delivery charge refunded for cancelled shipment ${trackingNumber || `#${shipmentId}`}`,
    createdBy: actor,
  });
}

/**
 * Hook 3: Credit collected COD amount to Vendor COD Balance when shipment reaches DELIVERED (idempotent).
 */
export async function creditVendorCodOnDelivery(
  db,
  { vendorId, companyId = 1, shipmentId, trackingNumber, codAmount = 0, actor = 'SHIPMENT_DELIVERED' }
) {
  const vId = Number(vendorId);
  const cod = round2(codAmount);
  if (!vId || cod <= 0) return { skipped: true };

  return applyVendorBalanceEntry(db, {
    vendorId: vId,
    companyId,
    balanceType: 'COD_BALANCE',
    direction: 'CREDIT',
    reasonCode: 'COD_COLLECTED',
    amount: cod,
    shipmentId: shipmentId ? String(shipmentId) : trackingNumber || null,
    referenceId: trackingNumber || String(shipmentId),
    idempotencyKey: `V_COD_COLLECTED:${shipmentId}:${vId}`,
    remarks: `COD collected on delivered shipment ${trackingNumber || `#${shipmentId}`}`,
    createdBy: actor,
  });
}

/**
 * Atomic Transfer: COD Available Balance -> Wallet Balance (single db.batch() of 3 statements).
 */
export async function transferVendorCodToWallet(
  db,
  { vendorId, companyId = 1, amount, remarks = '', createdBy = 'VENDOR' }
) {
  const vId = Number(vendorId);
  const amt = round2(amount);
  if (!vId) throw new Error('vendor_id is required');
  if (!Number.isFinite(amt) || amt <= 0) throw new Error('Transfer amount must be greater than 0');

  await ensureVendorDualBalanceSchema(db);
  const balances = await getOrCreateVendorBalance(db, vId, companyId);

  const codBefore = round2(balances.cod_available_balance);
  const walletBefore = round2(balances.wallet_balance);
  if (amt > codBefore) {
    throw new Error(
      `Insufficient Available COD Balance. Available: NPR ${codBefore.toFixed(2)}, Requested: NPR ${amt.toFixed(2)}`
    );
  }

  const codAfter = round2(codBefore - amt);
  const walletAfter = round2(walletBefore + amt);

  const debitCode = await generateEntryCode(db, 0);
  const creditCode = await generateEntryCode(db, 1);
  const transferRef = `VTR-${Date.now().toString().slice(-6)}`;
  const note = remarks ? String(remarks).trim() : 'Transferred Available COD Balance to Wallet Balance';

  const updateStmt = db
    .prepare(
      `UPDATE vendor_balances
       SET cod_available_balance = ?, wallet_balance = ?, updated_at = datetime('now')
       WHERE vendor_id = ?
         AND ROUND(cod_available_balance, 2) = ROUND(?, 2)
         AND ROUND(wallet_balance, 2) = ROUND(?, 2)`
    )
    .bind(codAfter, walletAfter, vId, codBefore, walletBefore);

  const debitCodStmt = db
    .prepare(
      `INSERT INTO vendor_balance_ledger (
        entry_code, company_id, vendor_id, balance_type, direction, reason_code,
        amount, balance_before, balance_after, reference_id, remarks, created_by, created_at
      ) VALUES (?, ?, ?, 'COD_BALANCE', 'DEBIT', 'COD_TO_WALLET_TRANSFER', ?, ?, ?, ?, ?, ?, datetime('now'))`
    )
    .bind(debitCode, Number(companyId || balances.company_id || 1), vId, amt, codBefore, codAfter, transferRef, note, createdBy);

  const creditWalletStmt = db
    .prepare(
      `INSERT INTO vendor_balance_ledger (
        entry_code, company_id, vendor_id, balance_type, direction, reason_code,
        amount, balance_before, balance_after, reference_id, remarks, created_by, created_at
      ) VALUES (?, ?, ?, 'WALLET_BALANCE', 'CREDIT', 'COD_TO_WALLET_TRANSFER', ?, ?, ?, ?, ?, ?, datetime('now'))`
    )
    .bind(
      creditCode,
      Number(companyId || balances.company_id || 1),
      vId,
      amt,
      walletBefore,
      walletAfter,
      transferRef,
      note,
      createdBy
    );

  const batchRes = await db.batch([updateStmt, debitCodStmt, creditWalletStmt]);
  if ((batchRes?.[0]?.meta?.changes ?? 0) === 0) {
    throw new Error('Concurrent balance update detected. Please retry transfer.');
  }

  const updatedBalances = await db.prepare('SELECT * FROM vendor_balances WHERE vendor_id = ?').bind(vId).first();
  return {
    success: true,
    transfer_ref: transferRef,
    debit_code: debitCode,
    credit_code: creditCode,
    balances: updatedBalances,
    message: `Transferred NPR ${amt.toFixed(2)} from COD Balance to Wallet Balance.`,
  };
}

/**
 * Atomic COD Settlement Request: locks requested_cod_amount from cod_available_balance -> cod_locked_balance
 * and creates a vendor_cod_settlement_requests record in one db.batch().
 */
export async function createVendorCodSettlementRequest(
  db,
  {
    vendorId,
    companyId = 1,
    requestedAmount,
    payoutMethod = 'BANK_TRANSFER',
    payoutDetails = null,
    vendorNotes = '',
    createdBy = 'VENDOR',
  }
) {
  const vId = Number(vendorId);
  const amt = round2(requestedAmount);
  if (!vId) throw new Error('vendor_id is required');
  if (!Number.isFinite(amt) || amt <= 0) throw new Error('Requested COD amount must be greater than 0');

  await ensureVendorDualBalanceSchema(db);
  const balances = await getOrCreateVendorBalance(db, vId, companyId);

  const availBefore = round2(balances.cod_available_balance);
  const lockedBefore = round2(balances.cod_locked_balance);
  if (amt > availBefore) {
    throw new Error(
      `Insufficient Available COD Balance. Available: NPR ${availBefore.toFixed(2)}, Requested: NPR ${amt.toFixed(2)}`
    );
  }

  const availAfter = round2(availBefore - amt);
  const lockedAfter = round2(lockedBefore + amt);

  // Pull vendor bank details if payoutDetails not explicitly supplied
  let detailsJson = null;
  if (payoutDetails && typeof payoutDetails === 'object') {
    detailsJson = JSON.stringify(payoutDetails);
  } else if (typeof payoutDetails === 'string' && payoutDetails.trim()) {
    detailsJson = payoutDetails.trim();
  } else {
    const vRow = await db
      .prepare('SELECT bank_name, bank_branch, account_holder_name, account_number, phone FROM vendors WHERE id = ?')
      .bind(vId)
      .first()
      .catch(() => null);
    if (vRow) {
      detailsJson = JSON.stringify({
        bank_name: vRow.bank_name || '',
        bank_branch: vRow.bank_branch || '',
        account_holder_name: vRow.account_holder_name || '',
        account_number: vRow.account_number || '',
        phone: vRow.phone || '',
      });
    }
  }

  const requestCode = await generateRequestCode(db);
  const lockEntryCode = await generateEntryCode(db, 0);
  const method = String(payoutMethod || 'BANK_TRANSFER').toUpperCase().trim();
  const note = `Locked NPR ${amt.toFixed(2)} for COD payout request ${requestCode}` + (vendorNotes ? ` — ${String(vendorNotes).trim()}` : '');

  const updateBalStmt = db
    .prepare(
      `UPDATE vendor_balances
       SET cod_available_balance = ?, cod_locked_balance = ?, updated_at = datetime('now')
       WHERE vendor_id = ?
         AND ROUND(cod_available_balance, 2) = ROUND(?, 2)
         AND ROUND(cod_locked_balance, 2) = ROUND(?, 2)`
    )
    .bind(availAfter, lockedAfter, vId, availBefore, lockedBefore);

  const insertLedgerStmt = db
    .prepare(
      `INSERT INTO vendor_balance_ledger (
        entry_code, company_id, vendor_id, balance_type, direction, reason_code,
        amount, balance_before, balance_after, reference_id, remarks, created_by, created_at
      ) VALUES (?, ?, ?, 'COD_BALANCE', 'DEBIT', 'COD_PAYOUT_LOCK', ?, ?, ?, ?, ?, ?, datetime('now'))`
    )
    .bind(lockEntryCode, Number(companyId || balances.company_id || 1), vId, amt, availBefore, availAfter, requestCode, note, createdBy);

  const insertReqStmt = db
    .prepare(
      `INSERT INTO vendor_cod_settlement_requests (
        request_code, company_id, vendor_id, requested_cod_amount, payout_method,
        payout_details_json, status, vendor_notes, requested_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'PENDING', ?, datetime('now'))`
    )
    .bind(
      requestCode,
      Number(companyId || balances.company_id || 1),
      vId,
      amt,
      method,
      detailsJson,
      vendorNotes ? String(vendorNotes).trim() : null
    );

  const batchRes = await db.batch([updateBalStmt, insertLedgerStmt, insertReqStmt]);
  if ((batchRes?.[0]?.meta?.changes ?? 0) === 0) {
    throw new Error('Concurrent COD balance update detected. Please retry your request.');
  }

  const createdReq = await db
    .prepare('SELECT * FROM vendor_cod_settlement_requests WHERE request_code = ?')
    .bind(requestCode)
    .first();
  const updatedBalances = await db.prepare('SELECT * FROM vendor_balances WHERE vendor_id = ?').bind(vId).first();

  return {
    success: true,
    request: createdReq,
    balances: updatedBalances,
    lock_entry_code: lockEntryCode,
    message: `COD payout request ${requestCode} for NPR ${amt.toFixed(2)} submitted and locked.`,
  };
}

/**
 * Admin processes a Vendor COD Settlement Request:
 *   - APPROVED: marks APPROVED (amount stays locked)
 *   - PAID: atomically moves cod_locked_balance -> cod_settled_total + writes COD_PAYOUT_SETTLED audit row
 *   - REJECTED: atomically releases cod_locked_balance -> cod_available_balance + writes COD_PAYOUT_RELEASED credit row
 */
export async function processVendorCodSettlementRequest(
  db,
  { requestId, status, paymentReference = '', adminRemarks = '', actor = 'ADMIN' }
) {
  const rId = Number(requestId);
  const nextStatus = String(status || '').toUpperCase().trim();
  if (!rId) throw new Error('request_id is required');
  if (!['APPROVED', 'PAID', 'REJECTED'].includes(nextStatus)) {
    throw new Error('Invalid status. Must be APPROVED, PAID, or REJECTED.');
  }

  await ensureVendorDualBalanceSchema(db);
  const reqRow = await db.prepare('SELECT * FROM vendor_cod_settlement_requests WHERE id = ?').bind(rId).first();
  if (!reqRow) throw new Error('COD settlement request not found.');
  if (reqRow.status === 'PAID' || reqRow.status === 'REJECTED') {
    throw new Error(`COD request ${reqRow.request_code} is already finalized (${reqRow.status}).`);
  }

  const vId = Number(reqRow.vendor_id);
  const cid = Number(reqRow.company_id || 1);
  const amt = round2(reqRow.requested_cod_amount);

  if (nextStatus === 'APPROVED') {
    await db
      .prepare(
        `UPDATE vendor_cod_settlement_requests
         SET status = 'APPROVED', admin_remarks = ?, processed_at = datetime('now')
         WHERE id = ? AND status = 'PENDING'`
      )
      .bind(adminRemarks ? String(adminRemarks).trim() : null, rId)
      .run();
    const updatedReq = await db.prepare('SELECT * FROM vendor_cod_settlement_requests WHERE id = ?').bind(rId).first();
    return { success: true, request: updatedReq, message: `COD request ${reqRow.request_code} approved.` };
  }

  const balances = await getOrCreateVendorBalance(db, vId, cid);
  const availBefore = round2(balances.cod_available_balance);
  const lockedBefore = round2(balances.cod_locked_balance);
  const settledBefore = round2(balances.cod_settled_total);

  if (nextStatus === 'PAID') {
    const refText = String(paymentReference || '').trim();
    if (!refText) throw new Error('payment_reference is required when marking a COD payout PAID.');
    if (lockedBefore < amt) {
      throw new Error(`Locked COD balance (NPR ${lockedBefore.toFixed(2)}) is less than request amount (NPR ${amt.toFixed(2)}).`);
    }

    const lockedAfter = round2(lockedBefore - amt);
    const settledAfter = round2(settledBefore + amt);
    const entryCode = await generateEntryCode(db, 0);
    const note =
      `COD payout ${reqRow.request_code} paid (Ref: ${refText})` +
      (adminRemarks ? ` — ${String(adminRemarks).trim()}` : '');

    const updateBalStmt = db
      .prepare(
        `UPDATE vendor_balances
         SET cod_locked_balance = ?, cod_settled_total = ?, updated_at = datetime('now')
         WHERE vendor_id = ?
           AND ROUND(cod_locked_balance, 2) = ROUND(?, 2)
           AND ROUND(cod_settled_total, 2) = ROUND(?, 2)`
      )
      .bind(lockedAfter, settledAfter, vId, lockedBefore, settledBefore);

    const insertLedgerStmt = db
      .prepare(
        `INSERT INTO vendor_balance_ledger (
          entry_code, company_id, vendor_id, balance_type, direction, reason_code,
          amount, balance_before, balance_after, reference_id, idempotency_key, remarks, created_by, created_at
        ) VALUES (?, ?, ?, 'COD_BALANCE', 'DEBIT', 'COD_PAYOUT_SETTLED', ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
      )
      .bind(
        entryCode,
        cid,
        vId,
        amt,
        lockedBefore,
        lockedAfter,
        refText,
        `V_COD_PAID:${rId}`,
        note,
        actor
      );

    const updateReqStmt = db
      .prepare(
        `UPDATE vendor_cod_settlement_requests
         SET status = 'PAID', payment_reference = ?, admin_remarks = ?, processed_at = datetime('now')
         WHERE id = ? AND status IN ('PENDING', 'APPROVED')`
      )
      .bind(refText, adminRemarks ? String(adminRemarks).trim() : null, rId);

    const batchRes = await db.batch([updateBalStmt, insertLedgerStmt, updateReqStmt]);
    if ((batchRes?.[0]?.meta?.changes ?? 0) === 0 || (batchRes?.[2]?.meta?.changes ?? 0) === 0) {
      throw new Error('Concurrent COD payout update detected. Please refresh and retry.');
    }

    const updatedReq = await db.prepare('SELECT * FROM vendor_cod_settlement_requests WHERE id = ?').bind(rId).first();
    const updatedBalances = await db.prepare('SELECT * FROM vendor_balances WHERE vendor_id = ?').bind(vId).first();
    return {
      success: true,
      request: updatedReq,
      balances: updatedBalances,
      entry_code: entryCode,
      message: `COD payout ${reqRow.request_code} marked PAID (NPR ${amt.toFixed(2)}, Ref: ${refText}).`,
    };
  }

  // REJECTED: release locked COD back to cod_available_balance
  const releaseAmt = Math.min(amt, lockedBefore);
  const lockedAfter = round2(lockedBefore - releaseAmt);
  const availAfter = round2(availBefore + releaseAmt);
  const entryCode = await generateEntryCode(db, 0);
  const note =
    `Released locked COD from rejected request ${reqRow.request_code}` +
    (adminRemarks ? ` — ${String(adminRemarks).trim()}` : '');

  const updateBalStmt = db
    .prepare(
      `UPDATE vendor_balances
       SET cod_available_balance = ?, cod_locked_balance = ?, updated_at = datetime('now')
       WHERE vendor_id = ?
         AND ROUND(cod_available_balance, 2) = ROUND(?, 2)
         AND ROUND(cod_locked_balance, 2) = ROUND(?, 2)`
    )
    .bind(availAfter, lockedAfter, vId, availBefore, lockedBefore);

  const insertLedgerStmt = db
    .prepare(
      `INSERT INTO vendor_balance_ledger (
        entry_code, company_id, vendor_id, balance_type, direction, reason_code,
        amount, balance_before, balance_after, reference_id, idempotency_key, remarks, created_by, created_at
      ) VALUES (?, ?, ?, 'COD_BALANCE', 'CREDIT', 'COD_PAYOUT_RELEASED', ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
    )
    .bind(
      entryCode,
      cid,
      vId,
      releaseAmt > 0 ? releaseAmt : amt,
      availBefore,
      availAfter,
      reqRow.request_code,
      `V_COD_REJECTED:${rId}`,
      note,
      actor
    );

  const updateReqStmt = db
    .prepare(
      `UPDATE vendor_cod_settlement_requests
       SET status = 'REJECTED', admin_remarks = ?, processed_at = datetime('now')
       WHERE id = ? AND status IN ('PENDING', 'APPROVED')`
    )
    .bind(adminRemarks ? String(adminRemarks).trim() : null, rId);

  const batchRes = await db.batch([updateBalStmt, insertLedgerStmt, updateReqStmt]);
  if ((batchRes?.[0]?.meta?.changes ?? 0) === 0 || (batchRes?.[2]?.meta?.changes ?? 0) === 0) {
    throw new Error('Concurrent COD rejection update detected. Please refresh and retry.');
  }

  const updatedReq = await db.prepare('SELECT * FROM vendor_cod_settlement_requests WHERE id = ?').bind(rId).first();
  const updatedBalances = await db.prepare('SELECT * FROM vendor_balances WHERE vendor_id = ?').bind(vId).first();
  return {
    success: true,
    request: updatedReq,
    balances: updatedBalances,
    entry_code: entryCode,
    message: `COD request ${reqRow.request_code} rejected and NPR ${releaseAmt.toFixed(2)} released back to Available COD.`,
  };
}

/**
 * Fetch complete Dual-Balance Vendor Dashboard payload
 */
export async function getVendorDualBalanceDashboard(db, vendorId, companyId = 1) {
  const vId = Number(vendorId);
  await ensureVendorDualBalanceSchema(db);

  const vendor = await db
    .prepare(
      'SELECT id, vendor_code, name, phone, email, district, bank_name, bank_branch, account_holder_name, account_number FROM vendors WHERE id = ?'
    )
    .bind(vId)
    .first()
    .catch(() => null);

  const bal = await getOrCreateVendorBalance(db, vId, companyId);

  const aggRes = await db
    .prepare(
      `SELECT balance_type, reason_code, direction, COALESCE(SUM(amount), 0) AS total_amt
       FROM vendor_balance_ledger
       WHERE vendor_id = ?
       GROUP BY balance_type, reason_code, direction`
    )
    .bind(vId)
    .all();

  let totalWalletTopups = 0;
  let totalDeliveryDebits = 0;
  let totalDeliveryRefunds = 0;
  let totalCodCollected = 0;
  let totalCodTransferredToWallet = 0;

  for (const r of aggRes?.results || []) {
    const val = round2(r.total_amt);
    if (r.reason_code === 'WALLET_TOPUP') totalWalletTopups += val;
    else if (r.reason_code === 'SHIPMENT_DELIVERY_CHARGE_DEBIT') totalDeliveryDebits += val;
    else if (r.reason_code === 'SHIPMENT_DELIVERY_CHARGE_REFUND') totalDeliveryRefunds += val;
    else if (r.reason_code === 'COD_COLLECTED') totalCodCollected += val;
    else if (r.reason_code === 'COD_TO_WALLET_TRANSFER' && r.direction === 'DEBIT') totalCodTransferredToWallet += val;
  }

  const reqsRes = await db
    .prepare(
      `SELECT * FROM vendor_cod_settlement_requests
       WHERE vendor_id = ?
       ORDER BY requested_at DESC, id DESC
       LIMIT 40`
    )
    .bind(vId)
    .all();

  return {
    success: true,
    vendor: vendor || { id: vId, name: `Vendor #${vId}` },
    balances: {
      vendor_id: vId,
      company_id: bal.company_id,
      wallet_balance: round2(bal.wallet_balance),
      credit_limit: round2(bal.credit_limit),
      cod_available_balance: round2(bal.cod_available_balance),
      cod_locked_balance: round2(bal.cod_locked_balance),
      cod_settled_total: round2(bal.cod_settled_total),
      cod_total_unsettled: round2(Number(bal.cod_available_balance || 0) + Number(bal.cod_locked_balance || 0)),
      updated_at: bal.updated_at,
    },
    summary: {
      total_wallet_topups: round2(totalWalletTopups),
      total_delivery_debits: round2(totalDeliveryDebits),
      total_delivery_refunds: round2(totalDeliveryRefunds),
      total_cod_collected: round2(totalCodCollected),
      total_cod_transferred_to_wallet: round2(totalCodTransferredToWallet),
    },
    cod_requests: reqsRes?.results || [],
  };
}

/**
 * Filterable immutable transaction ledger for a vendor
 */
export async function getVendorBalanceLedger(
  db,
  vendorId,
  { balanceType = '', reasonCode = '', dateFrom = '', dateTo = '', search = '', limit = 150, offset = 0 } = {}
) {
  const vId = Number(vendorId);
  if (!vId) throw new Error('vendor_id is required');
  await ensureVendorDualBalanceSchema(db);

  let sql = 'SELECT * FROM vendor_balance_ledger WHERE vendor_id = ?';
  const params = [vId];

  if (balanceType && balanceType !== 'ALL') {
    sql += ' AND balance_type = ?';
    params.push(String(balanceType).toUpperCase().trim());
  }
  if (reasonCode && reasonCode !== 'ALL') {
    sql += ' AND reason_code = ?';
    params.push(String(reasonCode).toUpperCase().trim());
  }
  if (dateFrom) {
    sql += ' AND date(created_at) >= date(?)';
    params.push(String(dateFrom));
  }
  if (dateTo) {
    sql += ' AND date(created_at) <= date(?)';
    params.push(String(dateTo));
  }
  if (search && search.trim()) {
    const like = `%${search.trim()}%`;
    sql += ' AND (entry_code LIKE ? OR COALESCE(reference_id, \'\') LIKE ? OR COALESCE(shipment_id, \'\') LIKE ? OR COALESCE(remarks, \'\') LIKE ?)';
    params.push(like, like, like, like);
  }

  sql += ' ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?';
  params.push(Math.min(Math.max(1, Number(limit || 150)), 500), Math.max(0, Number(offset || 0)));

  const res = await db.prepare(sql).bind(...params).all();
  return { success: true, entries: res?.results || [] };
}

/**
 * Admin overview: list all vendors with their Wallet Balance & COD Balance + open COD payout requests
 */
export async function listAdminVendorDualBalances(db, companyId = 1, { search = '' } = {}) {
  await ensureVendorDualBalanceSchema(db);
  const cid = Number(companyId || 1);

  // Seed any newly registered vendors
  await db
    .prepare(
      `INSERT OR IGNORE INTO vendor_balances
        (vendor_id, company_id, wallet_balance, credit_limit, cod_available_balance, cod_locked_balance, cod_settled_total)
       SELECT id, COALESCE(company_id, ?), 0, 0, 0, 0, 0 FROM vendors WHERE company_id = ?`
    )
    .bind(cid, cid)
    .run()
    .catch(() => {});

  let sql = `
    SELECT
      vb.vendor_id,
      vb.company_id,
      vb.wallet_balance,
      vb.credit_limit,
      vb.cod_available_balance,
      vb.cod_locked_balance,
      vb.cod_settled_total,
      vb.updated_at,
      v.name AS vendor_name,
      v.vendor_code,
      v.phone,
      v.email,
      v.district,
      v.bank_name,
      v.bank_branch,
      v.account_holder_name,
      v.account_number
    FROM vendor_balances vb
    INNER JOIN vendors v ON v.id = vb.vendor_id
    WHERE v.company_id = ?
  `;
  const params = [cid];

  if (search && search.trim()) {
    const like = `%${search.trim()}%`;
    sql += ' AND (v.name LIKE ? OR COALESCE(v.vendor_code, \'\') LIKE ? OR COALESCE(v.phone, \'\') LIKE ? OR COALESCE(v.district, \'\') LIKE ?)';
    params.push(like, like, like, like);
  }

  sql += ' ORDER BY (vb.wallet_balance + vb.cod_available_balance + vb.cod_locked_balance) DESC, v.name ASC LIMIT 250';
  const rowsRes = await db.prepare(sql).bind(...params).all();

  const totals = await db
    .prepare(
      `SELECT
        COUNT(*) AS total_vendors,
        COALESCE(SUM(wallet_balance), 0) AS total_wallet_balance,
        COALESCE(SUM(cod_available_balance), 0) AS total_cod_available,
        COALESCE(SUM(cod_locked_balance), 0) AS total_cod_locked,
        COALESCE(SUM(cod_settled_total), 0) AS total_cod_settled
       FROM vendor_balances
       WHERE company_id = ?`
    )
    .bind(cid)
    .first();

  const codReqsRes = await db
    .prepare(
      `SELECT r.*, v.name AS vendor_name, v.vendor_code, v.phone AS vendor_phone,
              v.bank_name, v.bank_branch, v.account_holder_name, v.account_number
       FROM vendor_cod_settlement_requests r
       LEFT JOIN vendors v ON v.id = r.vendor_id
       WHERE r.company_id = ?
       ORDER BY CASE WHEN r.status = 'PENDING' THEN 0 WHEN r.status = 'APPROVED' THEN 1 ELSE 2 END, r.requested_at DESC, r.id DESC
       LIMIT 150`
    )
    .bind(cid)
    .all();

  return {
    success: true,
    vendors: rowsRes?.results || [],
    summary: {
      total_vendors: Number(totals?.total_vendors || 0),
      total_wallet_balance: round2(totals?.total_wallet_balance || 0),
      total_cod_available: round2(totals?.total_cod_available || 0),
      total_cod_locked: round2(totals?.total_cod_locked || 0),
      total_cod_settled: round2(totals?.total_cod_settled || 0),
    },
    cod_requests: codReqsRes?.results || [],
  };
}
