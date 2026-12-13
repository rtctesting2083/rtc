/**
 * BranchWalletLedgerService.js
 * Enterprise Three-Bucket Branch Wallet & Immutable FinTech Ledger Engine
 * R.T.C. Courier Pvt. Ltd. — Cloudflare Workers + Cloudflare D1 (SQLite)
 *
 * Strictly segregates per branch:
 *   1. SECURITY_DEPOSIT    -> security_deposit_balance   (Collateral / COD & fraud protection)
 *   2. OPERATIONAL_WALLET  -> operational_wallet_balance (Prepaid delivery charge payment balance)
 *   3. EARNING_BALANCE     -> earning_balance            (Pickup, Booking & Delivery commissions)
 */

export const WALLET_BUCKETS = {
  SECURITY_DEPOSIT: 'SECURITY_DEPOSIT',
  OPERATIONAL_WALLET: 'OPERATIONAL_WALLET',
  EARNING_BALANCE: 'EARNING_BALANCE',
};

export const BUCKET_COLUMN_MAP = {
  SECURITY_DEPOSIT: 'security_deposit_balance',
  OPERATIONAL_WALLET: 'operational_wallet_balance',
  EARNING_BALANCE: 'earning_balance',
};

export const ALLOWED_CATEGORIES = new Set([
  'SECURITY_DEPOSIT_TOPUP',
  'SECURITY_CLAIM_DEDUCTION',
  'SECURITY_RELEASE_REFUND',
  'WALLET_TOPUP',
  'SHIPMENT_DELIVERY_CHARGE_DEBIT',
  'SHIPMENT_DELIVERY_CHARGE_REFUND',
  'PICKUP_COMMISSION',
  'BOOKING_COMMISSION',
  'DELIVERY_COMMISSION',
  'COMMISSION_REVERSAL',
  'EARNING_TO_WALLET_TRANSFER',
  'EARNING_PAYOUT_PAID',
]);

function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

let _branchWalletSchemaReady = false;

/**
 * Ensures all 3 Three-Bucket Branch Wallet tables exist (memoized per isolate).
 */
export async function ensureBranchWalletSchema(db) {
  if (_branchWalletSchemaReady) return;
  try {
    await db.batch([
      db.prepare(
        "CREATE TABLE IF NOT EXISTS branch_wallets (branch_id INTEGER PRIMARY KEY, company_id INTEGER NOT NULL DEFAULT 1, security_deposit_balance REAL NOT NULL DEFAULT 0, security_min_required REAL NOT NULL DEFAULT 0, operational_wallet_balance REAL NOT NULL DEFAULT 0, credit_limit REAL NOT NULL DEFAULT 0, earning_balance REAL NOT NULL DEFAULT 0, updated_at TEXT NOT NULL DEFAULT (datetime('now')))"
      ),
      db.prepare(
        "CREATE TABLE IF NOT EXISTS branch_wallet_transactions (id INTEGER PRIMARY KEY AUTOINCREMENT, transaction_code TEXT UNIQUE NOT NULL, company_id INTEGER NOT NULL DEFAULT 1, branch_id INTEGER NOT NULL, wallet_bucket TEXT NOT NULL, entry_type TEXT NOT NULL, category TEXT NOT NULL, amount REAL NOT NULL, balance_before REAL NOT NULL, balance_after REAL NOT NULL, reference_type TEXT, reference_id TEXT, idempotency_key TEXT UNIQUE, remarks TEXT, created_by TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')))"
      ),
      db.prepare(
        "CREATE TABLE IF NOT EXISTS branch_earning_payout_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, company_id INTEGER NOT NULL DEFAULT 1, branch_id INTEGER NOT NULL, requested_amount REAL NOT NULL, status TEXT NOT NULL DEFAULT 'PENDING', payment_reference TEXT, admin_remarks TEXT, branch_notes TEXT, requested_at TEXT NOT NULL DEFAULT (datetime('now')), processed_at TEXT)"
      ),
      db.prepare(
        "CREATE TABLE IF NOT EXISTS branch_wallet_load_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, company_id INTEGER NOT NULL DEFAULT 1, branch_id INTEGER NOT NULL, amount REAL NOT NULL, payment_method TEXT NOT NULL DEFAULT 'Bank Transfer', reference_no TEXT, receipt_url TEXT, branch_notes TEXT, status TEXT NOT NULL DEFAULT 'PENDING', admin_remarks TEXT, transaction_code TEXT, requested_at TEXT NOT NULL DEFAULT (datetime('now')), processed_at TEXT)"
      ),
    ]);
    _branchWalletSchemaReady = true;
  } catch (e) {
    console.warn('ensureBranchWalletSchema notice:', e?.message || e);
  }
}

/**
 * Fetch or initialize a branch's three-bucket wallet row.
 */
export async function getOrCreateBranchWallet(db, branchId, companyId = 1) {
  const bId = Number(branchId);
  if (!bId) throw new Error('Valid branch_id is required');

  let row = await db.prepare('SELECT * FROM branch_wallets WHERE branch_id = ?').bind(bId).first();
  if (!row) {
    await db
      .prepare(
        `INSERT OR IGNORE INTO branch_wallets
          (branch_id, company_id, security_deposit_balance, security_min_required, operational_wallet_balance, credit_limit, earning_balance, updated_at)
         VALUES (?, ?, 0, 0, 0, 0, 0, datetime('now'))`
      )
      .bind(bId, Number(companyId || 1))
      .run();
    row = await db.prepare('SELECT * FROM branch_wallets WHERE branch_id = ?').bind(bId).first();
  }
  return row;
}

/**
 * Generates a unique, human-readable sequential transaction code: BWT-YYYY-00001
 */
async function generateTransactionCode(db, salt = 0) {
  const year = new Date().getFullYear();
  const maxRow = await db
    .prepare('SELECT COALESCE(MAX(id), 0) AS max_id FROM branch_wallet_transactions')
    .first()
    .catch(() => ({ max_id: 0 }));
  const nextSeq = Number(maxRow?.max_id || 0) + 1 + salt;
  const suffix = String(nextSeq).padStart(5, '0');
  const rand = salt > 0 ? `-${Math.floor(10 + Math.random() * 89)}` : '';
  return `BWT-${year}-${suffix}${rand}`;
}

/**
 * Atomic, reusable Three-Bucket Ledger Entry helper using D1 db.batch().
 * Safely computes balance_before / balance_after, enforces bucket rules & idempotency,
 * and writes wallet update + immutable audit row atomically.
 */
export async function applyBranchWalletEntry(
  db,
  {
    branchId,
    companyId = 1,
    walletBucket,
    entryType,
    category,
    amount,
    referenceType = null,
    referenceId = null,
    idempotencyKey = null,
    remarks = '',
    createdBy = 'SYSTEM',
    allowNegative = false,
  }
) {
  const bId = Number(branchId);
  const amt = round2(amount);
  const bucket = String(walletBucket || '').toUpperCase().trim();
  const type = String(entryType || '').toUpperCase().trim();
  const cat = String(category || '').toUpperCase().trim();

  if (!bId) throw new Error('branchId is required');
  if (!BUCKET_COLUMN_MAP[bucket]) throw new Error(`Invalid wallet_bucket: ${bucket}`);
  if (type !== 'CREDIT' && type !== 'DEBIT') throw new Error(`Invalid entry_type: ${type}`);
  if (!ALLOWED_CATEGORIES.has(cat)) throw new Error(`Invalid ledger category: ${cat}`);
  if (!Number.isFinite(amt) || amt <= 0) throw new Error('Transaction amount must be greater than 0');

  await ensureBranchWalletSchema(db);

  // 1. Idempotency guard: prevent duplicate credits/debits on retries
  if (idempotencyKey) {
    const existing = await db
      .prepare('SELECT * FROM branch_wallet_transactions WHERE idempotency_key = ?')
      .bind(String(idempotencyKey))
      .first();
    if (existing) {
      const wallet = await getOrCreateBranchWallet(db, bId, companyId);
      return { success: true, duplicate: true, transaction: existing, wallet };
    }
  }

  // 2. Load current wallet balances
  const wallet = await getOrCreateBranchWallet(db, bId, companyId);
  const col = BUCKET_COLUMN_MAP[bucket];
  const balanceBefore = round2(wallet[col]);
  const delta = type === 'CREDIT' ? amt : -amt;
  const balanceAfter = round2(balanceBefore + delta);

  // 3. Enforce per-bucket balance & credit limit rules
  if (type === 'DEBIT' && !allowNegative) {
    if (bucket === 'OPERATIONAL_WALLET') {
      const creditLimit = Math.max(0, round2(wallet.credit_limit));
      if (balanceAfter < -creditLimit) {
        throw new Error(
          `Insufficient Operational Wallet Balance. Available: NPR ${balanceBefore.toFixed(2)}` +
            (creditLimit > 0 ? ` (+ NPR ${creditLimit.toFixed(2)} credit limit)` : '') +
            `, Required: NPR ${amt.toFixed(2)}`
        );
      }
    } else if (bucket === 'EARNING_BALANCE') {
      if (balanceAfter < 0) {
        throw new Error(
          `Insufficient Earning Balance. Available: NPR ${balanceBefore.toFixed(2)}, Requested: NPR ${amt.toFixed(2)}`
        );
      }
    } else if (bucket === 'SECURITY_DEPOSIT') {
      if (balanceAfter < 0) {
        throw new Error(
          `Insufficient Security Deposit Balance. Available: NPR ${balanceBefore.toFixed(2)}, Deduction: NPR ${amt.toFixed(2)}`
        );
      }
    }
  }

  // 4. Generate unique transaction code & execute atomically via db.batch()
  const txCode = await generateTransactionCode(db, 0);

  // Optimistic concurrency check on the target bucket column ensures no lost updates
  const updateStmt = db
    .prepare(
      `UPDATE branch_wallets
       SET ${col} = ?, updated_at = datetime('now')
       WHERE branch_id = ? AND ROUND(${col}, 2) = ROUND(?, 2)`
    )
    .bind(balanceAfter, bId, balanceBefore);

  const insertStmt = db
    .prepare(
      `INSERT INTO branch_wallet_transactions (
        transaction_code, company_id, branch_id, wallet_bucket, entry_type, category,
        amount, balance_before, balance_after, reference_type, reference_id,
        idempotency_key, remarks, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
    )
    .bind(
      txCode,
      Number(companyId || wallet.company_id || 1),
      bId,
      bucket,
      type,
      cat,
      amt,
      balanceBefore,
      balanceAfter,
      referenceType ? String(referenceType) : null,
      referenceId !== null && referenceId !== undefined ? String(referenceId) : null,
      idempotencyKey ? String(idempotencyKey) : null,
      remarks ? String(remarks).trim() : null,
      createdBy ? String(createdBy) : 'SYSTEM'
    );

  const batchResults = await db.batch([updateStmt, insertStmt]);
  const updatedChanges = batchResults?.[0]?.meta?.changes ?? 0;

  if (updatedChanges === 0) {
    // Concurrent update occurred; retry once cleanly by throwing conflict if needed
    throw new Error('Concurrent wallet update detected. Please retry.');
  }

  const updatedWallet = await db.prepare('SELECT * FROM branch_wallets WHERE branch_id = ?').bind(bId).first();
  const createdTx = await db
    .prepare('SELECT * FROM branch_wallet_transactions WHERE transaction_code = ?')
    .bind(txCode)
    .first();

  return {
    success: true,
    duplicate: false,
    transaction: createdTx,
    wallet: updatedWallet,
  };
}

/**
 * Atomic cross-bucket transfer: Earning Balance -> Operational Wallet Balance.
 * Executes wallet update + DEBIT ledger row + CREDIT ledger row in ONE db.batch().
 */
export async function transferEarningToOperationalWallet(
  db,
  { branchId, companyId = 1, amount, remarks = '', createdBy = 'BRANCH' }
) {
  const bId = Number(branchId);
  const amt = round2(amount);
  if (!bId) throw new Error('branchId is required');
  if (!Number.isFinite(amt) || amt <= 0) throw new Error('Transfer amount must be greater than 0');

  await ensureBranchWalletSchema(db);
  const wallet = await getOrCreateBranchWallet(db, bId, companyId);

  // Respect pending payout requests so branch cannot double-spend requested earnings
  const pendingRow = await db
    .prepare(
      `SELECT COALESCE(SUM(requested_amount), 0) AS pending_total
       FROM branch_earning_payout_requests
       WHERE branch_id = ? AND status IN ('PENDING', 'APPROVED')`
    )
    .bind(bId)
    .first();
  const pendingReserved = round2(pendingRow?.pending_total || 0);
  const earnBefore = round2(wallet.earning_balance);
  const availableEarn = round2(earnBefore - pendingReserved);

  if (amt > availableEarn) {
    throw new Error(
      `Insufficient available Earning Balance. Available: NPR ${Math.max(0, availableEarn).toFixed(2)}` +
        (pendingReserved > 0 ? ` (NPR ${pendingReserved.toFixed(2)} reserved in pending payouts)` : '')
    );
  }

  const opBefore = round2(wallet.operational_wallet_balance);
  const earnAfter = round2(earnBefore - amt);
  const opAfter = round2(opBefore + amt);

  const debitCode = await generateTransactionCode(db, 0);
  const creditCode = await generateTransactionCode(db, 1);
  const refId = `TRF-${bId}-${Date.now()}`;
  const note = remarks?.trim() || 'Self-transfer from Earning Balance to Operational Wallet for shipment delivery charges';

  const updateWalletStmt = db
    .prepare(
      `UPDATE branch_wallets
       SET earning_balance = ?, operational_wallet_balance = ?, updated_at = datetime('now')
       WHERE branch_id = ? AND ROUND(earning_balance, 2) = ROUND(?, 2) AND ROUND(operational_wallet_balance, 2) = ROUND(?, 2)`
    )
    .bind(earnAfter, opAfter, bId, earnBefore, opBefore);

  const debitEarnStmt = db
    .prepare(
      `INSERT INTO branch_wallet_transactions (
        transaction_code, company_id, branch_id, wallet_bucket, entry_type, category,
        amount, balance_before, balance_after, reference_type, reference_id, remarks, created_by, created_at
      ) VALUES (?, ?, ?, 'EARNING_BALANCE', 'DEBIT', 'EARNING_TO_WALLET_TRANSFER', ?, ?, ?, 'INTERNAL_TRANSFER', ?, ?, ?, datetime('now'))`
    )
    .bind(debitCode, Number(companyId || wallet.company_id || 1), bId, amt, earnBefore, earnAfter, refId, note, createdBy);

  const creditOpStmt = db
    .prepare(
      `INSERT INTO branch_wallet_transactions (
        transaction_code, company_id, branch_id, wallet_bucket, entry_type, category,
        amount, balance_before, balance_after, reference_type, reference_id, remarks, created_by, created_at
      ) VALUES (?, ?, ?, 'OPERATIONAL_WALLET', 'CREDIT', 'EARNING_TO_WALLET_TRANSFER', ?, ?, ?, 'INTERNAL_TRANSFER', ?, ?, ?, datetime('now'))`
    )
    .bind(creditCode, Number(companyId || wallet.company_id || 1), bId, amt, opBefore, opAfter, refId, note, createdBy);

  const batchRes = await db.batch([updateWalletStmt, debitEarnStmt, creditOpStmt]);
  if ((batchRes?.[0]?.meta?.changes ?? 0) === 0) {
    throw new Error('Concurrent wallet balance change detected. Please retry transfer.');
  }

  const updatedWallet = await db.prepare('SELECT * FROM branch_wallets WHERE branch_id = ?').bind(bId).first();
  return {
    success: true,
    reference_id: refId,
    debit_code: debitCode,
    credit_code: creditCode,
    amount: amt,
    wallet: updatedWallet,
  };
}

/**
 * Admin Security Claim Deduction with optional Earning Balance offset (atomic db.batch()).
 */
export async function applySecurityClaimDeduction(
  db,
  {
    branchId,
    companyId = 1,
    amount,
    allowEarningOffset = false,
    referenceId = null,
    remarks = '',
    createdBy = 'ADMIN',
  }
) {
  const bId = Number(branchId);
  const totalClaim = round2(amount);
  if (!bId) throw new Error('branchId is required');
  if (!Number.isFinite(totalClaim) || totalClaim <= 0) throw new Error('Claim deduction amount must be greater than 0');
  if (!String(remarks || '').trim()) {
    throw new Error('Mandatory reason / claim audit remarks are required for security deposit deductions.');
  }

  await ensureBranchWalletSchema(db);
  const wallet = await getOrCreateBranchWallet(db, bId, companyId);
  const secBefore = round2(wallet.security_deposit_balance);
  const earnBefore = round2(wallet.earning_balance);

  if (secBefore >= totalClaim) {
    // Full deduction fits inside Security Deposit Wallet
    return applyBranchWalletEntry(db, {
      branchId: bId,
      companyId,
      walletBucket: 'SECURITY_DEPOSIT',
      entryType: 'DEBIT',
      category: 'SECURITY_CLAIM_DEDUCTION',
      amount: totalClaim,
      referenceType: 'COD_CLAIM',
      referenceId: referenceId || `CLAIM-${Date.now()}`,
      remarks: remarks.trim(),
      createdBy,
    });
  }

  if (!allowEarningOffset) {
    throw new Error(
      `Security Deposit balance (NPR ${secBefore.toFixed(2)}) is lower than claim (NPR ${totalClaim.toFixed(2)}). Enable "Offset remaining from Earning Balance" or top up deposit first.`
    );
  }

  const secDeduct = Math.max(0, secBefore);
  const remaining = round2(totalClaim - secDeduct);
  if (earnBefore < remaining) {
    throw new Error(
      `Combined Security Deposit (NPR ${secBefore.toFixed(2)}) + Earning Balance (NPR ${earnBefore.toFixed(2)}) is insufficient for claim of NPR ${totalClaim.toFixed(2)}.`
    );
  }

  const secAfter = round2(secBefore - secDeduct);
  const earnAfter = round2(earnBefore - remaining);
  const claimRef = referenceId || `CLAIM-${Date.now()}`;
  const stmts = [];

  stmts.push(
    db
      .prepare(
        `UPDATE branch_wallets
         SET security_deposit_balance = ?, earning_balance = ?, updated_at = datetime('now')
         WHERE branch_id = ? AND ROUND(security_deposit_balance, 2) = ROUND(?, 2) AND ROUND(earning_balance, 2) = ROUND(?, 2)`
      )
      .bind(secAfter, earnAfter, bId, secBefore, earnBefore)
  );

  let salt = 0;
  if (secDeduct > 0) {
    const code1 = await generateTransactionCode(db, salt++);
    stmts.push(
      db
        .prepare(
          `INSERT INTO branch_wallet_transactions (
            transaction_code, company_id, branch_id, wallet_bucket, entry_type, category,
            amount, balance_before, balance_after, reference_type, reference_id, remarks, created_by, created_at
          ) VALUES (?, ?, ?, 'SECURITY_DEPOSIT', 'DEBIT', 'SECURITY_CLAIM_DEDUCTION', ?, ?, ?, 'COD_CLAIM', ?, ?, ?, datetime('now'))`
        )
        .bind(code1, Number(companyId || 1), bId, secDeduct, secBefore, secAfter, claimRef, `${remarks.trim()} (Security Deposit portion)`, createdBy)
    );
  }

  if (remaining > 0) {
    const code2 = await generateTransactionCode(db, salt++);
    stmts.push(
      db
        .prepare(
          `INSERT INTO branch_wallet_transactions (
            transaction_code, company_id, branch_id, wallet_bucket, entry_type, category,
            amount, balance_before, balance_after, reference_type, reference_id, remarks, created_by, created_at
          ) VALUES (?, ?, ?, 'EARNING_BALANCE', 'DEBIT', 'SECURITY_CLAIM_DEDUCTION', ?, ?, ?, 'COD_CLAIM', ?, ?, ?, datetime('now'))`
        )
        .bind(code2, Number(companyId || 1), bId, remaining, earnBefore, earnAfter, claimRef, `${remarks.trim()} (Admin-authorized Earning Balance offset)`, createdBy)
    );
  }

  const res = await db.batch(stmts);
  if ((res?.[0]?.meta?.changes ?? 0) === 0) {
    throw new Error('Concurrent wallet update detected. Please retry claim deduction.');
  }

  const updatedWallet = await db.prepare('SELECT * FROM branch_wallets WHERE branch_id = ?').bind(bId).first();
  return {
    success: true,
    reference_id: claimRef,
    security_deducted: secDeduct,
    earning_offset: remaining,
    wallet: updatedWallet,
  };
}

/**
 * Normalize branch tier to one of: PROVINCE_HUB | DISTRICT_HUB | MUNICIPALITY_BRANCH | WARD_BRANCH | CENTRAL_OFFICE
 */
function normalizeBranchTier(branchRow) {
  const raw = String(branchRow?.tier || branchRow?.branch_type || '').toUpperCase().trim();
  if (raw.includes('CENTRAL')) return 'CENTRAL_OFFICE';
  if (raw.includes('PROVINCE')) return 'PROVINCE_HUB';
  if (raw.includes('DISTRICT')) return 'DISTRICT_HUB';
  if (raw.includes('WARD')) return 'WARD_BRANCH';
  return 'MUNICIPALITY_BRANCH';
}

/**
 * Helper to fetch effective tier-aware commission rates for a branch from commission_distribution_settings.
 * Matches priority: SPECIFIC_BRANCH -> FRANCHISE_BRANCH/OWNED_BRANCH -> GLOBAL -> any active rule.
 * Uses the 11-tier granular columns matching the branch's exact hierarchy tier (Province/District/Municipality/Ward).
 */
export async function getBranchCommissionRates(db, companyId = 1, branchId = null) {
  let branchRow = null;
  let rule = null;
  try {
    if (branchId) {
      branchRow = await db
        .prepare('SELECT id, name, branch_code, tier, model_type, branch_type, parent_branch_id FROM branches WHERE id = ?')
        .bind(Number(branchId))
        .first()
        .catch(() => null);

      rule = await db
        .prepare(
          `SELECT * FROM commission_distribution_settings
           WHERE company_id = ? AND scope_type = 'SPECIFIC_BRANCH' AND branch_id = ? AND is_active = 1
           ORDER BY id DESC LIMIT 1`
        )
        .bind(Number(companyId), Number(branchId))
        .first()
        .catch(() => null);
    }
    if (!rule && branchRow) {
      const modelRaw = String(branchRow.model_type || branchRow.branch_type || '').toUpperCase();
      const targetScope = modelRaw.includes('FRANCHISE') ? 'FRANCHISE_BRANCH' : 'OWNED_BRANCH';
      rule = await db
        .prepare(
          `SELECT * FROM commission_distribution_settings
           WHERE company_id = ? AND scope_type = ? AND is_active = 1
           ORDER BY id DESC LIMIT 1`
        )
        .bind(Number(companyId), targetScope)
        .first()
        .catch(() => null);
    }
    if (!rule) {
      rule = await db
        .prepare(
          `SELECT * FROM commission_distribution_settings
           WHERE company_id = ? AND (scope_type = 'GLOBAL' OR branch_id IS NULL) AND is_active = 1
           ORDER BY id DESC LIMIT 1`
        )
        .bind(Number(companyId))
        .first()
        .catch(() => null);
    }
    if (!rule) {
      rule = await db
        .prepare(
          `SELECT * FROM commission_distribution_settings
           WHERE company_id = ? AND is_active = 1
           ORDER BY id ASC LIMIT 1`
        )
        .bind(Number(companyId))
        .first()
        .catch(() => null);
    }
  } catch {}

  const tier = normalizeBranchTier(branchRow);
  const hasGranular =
    rule &&
    (rule.dest_province_hub_share !== undefined && rule.dest_province_hub_share !== null);

  let bookingRate = Number(rule?.origin_branch_share ?? 10);
  let deliveryRate = Number(rule?.destination_branch_share ?? 10);

  if (hasGranular) {
    if (tier === 'PROVINCE_HUB') {
      bookingRate = Number(rule.origin_province_hub_share ?? 0);
      deliveryRate = Number(rule.dest_province_hub_share ?? 0);
    } else if (tier === 'DISTRICT_HUB') {
      bookingRate = Number(rule.origin_district_hub_share ?? 0);
      deliveryRate = Number(rule.dest_district_hub_share ?? 0);
    } else if (tier === 'WARD_BRANCH') {
      bookingRate = Number(rule.origin_ward_branch_share ?? 0);
      deliveryRate = Number(rule.dest_ward_branch_share ?? 0);
    } else if (tier === 'CENTRAL_OFFICE') {
      bookingRate = Number(rule.central_office_share ?? 0);
      deliveryRate = Number(rule.central_office_share ?? 0);
    } else {
      // MUNICIPALITY_BRANCH
      bookingRate = Number(rule.origin_municipality_branch_share ?? 0);
      deliveryRate = Number(rule.dest_municipality_branch_share ?? 0);
    }
  }

  return {
    enabled: rule ? Number(rule.is_enabled ?? 1) === 1 : true,
    mode: String(rule?.calculation_mode || 'PERCENTAGE').toUpperCase(),
    tier,
    modelType: String(branchRow?.model_type || 'OWNED').toUpperCase(),
    ruleName: rule?.rule_name || 'Default Global Commission Split',
    scopeType: rule?.scope_type || 'GLOBAL',
    bookingRate: round2(bookingRate),
    pickupRate: round2(Number(rule?.pickup_rider_share ?? 0)),
    deliveryRate: round2(deliveryRate),
  };
}

function calcCommissionAmount(deliveryCharge, rate, mode = 'PERCENTAGE') {
  const fee = Number(deliveryCharge || 0);
  const r = Number(rate || 0);
  if (fee <= 0 || r <= 0) return 0;
  const m = String(mode || 'PERCENTAGE').toUpperCase();
  if (m === 'FIXED_AMOUNT' || m === 'FIXED' || m === 'FLAT') {
    return round2(Math.min(r, fee));
  }
  return round2((fee * r) / 100);
}

/**
 * Walk a branch and its parent hierarchy (Ward -> Municipality -> District -> Province) safely.
 */
async function getBranchAncestorChain(db, startBranchId) {
  const chain = [];
  const visited = new Set();
  let currId = Number(startBranchId || 0);
  let depth = 0;
  while (currId && !visited.has(currId) && depth < 5) {
    visited.add(currId);
    const row = await db
      .prepare('SELECT id, name, tier, model_type, branch_type, parent_branch_id FROM branches WHERE id = ?')
      .bind(currId)
      .first()
      .catch(() => null);
    if (!row) break;
    const tier = normalizeBranchTier(row);
    if (tier !== 'CENTRAL_OFFICE') {
      chain.push({ ...row, normalizedTier: tier });
    }
    currId = Number(row.parent_branch_id || 0);
    depth += 1;
  }
  return chain;
}

/**
 * Hook 1: On Shipment Booking / Sending
 *  - Deducts delivery charge from Operational Wallet if prepaid via branch wallet.
 *  - Booking commission is NOT credited prematurely on booking (only upon DELIVERED,
 *    unless creditBookingCommission === true is explicitly passed for a delivered shipment).
 */
export async function recordBranchShipmentBookingLedger(
  db,
  {
    companyId = 1,
    shipmentId,
    trackingNumber,
    originBranchId,
    deliveryFee = 0,
    deductOperationalWallet = false,
    creditBookingCommission = false,
    actor = 'SHIPMENT_BOOKING',
  }
) {
  const bId = Number(originBranchId);
  const fee = round2(deliveryFee);
  if (!bId || fee <= 0) return { skipped: true };

  await ensureBranchWalletSchema(db);
  const results = {};

  // 1a. Optional upfront operational wallet debit for branch-booked prepaid shipments
  if (deductOperationalWallet) {
    results.deliveryDebit = await applyBranchWalletEntry(db, {
      branchId: bId,
      companyId,
      walletBucket: 'OPERATIONAL_WALLET',
      entryType: 'DEBIT',
      category: 'SHIPMENT_DELIVERY_CHARGE_DEBIT',
      amount: fee,
      referenceType: 'SHIPMENT',
      referenceId: trackingNumber || String(shipmentId),
      idempotencyKey: `DELIVERY_DEBIT:${shipmentId}:${bId}`,
      remarks: `Delivery charge deducted on booking shipment ${trackingNumber || `#${shipmentId}`}`,
      createdBy: actor,
    });
  }

  // 1b. Booking Commission credit to origin branch Earning Balance (only when explicitly requested, e.g. DELIVERED)
  if (creditBookingCommission) {
    const rates = await getBranchCommissionRates(db, companyId, bId);
    if (rates.enabled) {
      const bookingComm = calcCommissionAmount(fee, rates.bookingRate, rates.mode);
      if (bookingComm > 0) {
        results.bookingCommission = await applyBranchWalletEntry(db, {
          branchId: bId,
          companyId,
          walletBucket: 'EARNING_BALANCE',
          entryType: 'CREDIT',
          category: 'BOOKING_COMMISSION',
          amount: bookingComm,
          referenceType: 'SHIPMENT',
          referenceId: trackingNumber || String(shipmentId),
          idempotencyKey: `BOOKING_COMM:${shipmentId}:${bId}`,
          remarks: `Origin ${rates.tier.replace(/_/g, ' ')} Commission (${rates.mode === 'PERCENTAGE' ? `${rates.bookingRate}% of NPR ${fee}` : `Fixed NPR ${bookingComm}`}) for ${trackingNumber || `#${shipmentId}`}`,
          createdBy: actor,
        });
      }
    }
  }

  return results;
}

/**
 * Hook 2: On Shipment Pickup (PICKUP_COMMISSION) — idempotent per shipment + pickup branch
 */
export async function recordBranchShipmentPickupCommission(
  db,
  { companyId = 1, shipmentId, trackingNumber, pickupBranchId, deliveryFee = 0, actor = 'SHIPMENT_PICKUP' }
) {
  const bId = Number(pickupBranchId);
  const fee = round2(deliveryFee);
  if (!bId || fee <= 0) return { skipped: true };

  await ensureBranchWalletSchema(db);
  const rates = await getBranchCommissionRates(db, companyId, bId);
  if (!rates.enabled) return { skipped: true };

  const pickupComm = calcCommissionAmount(fee, rates.pickupRate, rates.mode);
  if (pickupComm <= 0) return { skipped: true };

  return applyBranchWalletEntry(db, {
    branchId: bId,
    companyId,
    walletBucket: 'EARNING_BALANCE',
    entryType: 'CREDIT',
    category: 'PICKUP_COMMISSION',
    amount: pickupComm,
    referenceType: 'SHIPMENT',
    referenceId: trackingNumber || String(shipmentId),
    idempotencyKey: `PICKUP_COMM:${shipmentId}:${bId}`,
    remarks: `Shipment Pickup Commission (${rates.mode === 'PERCENTAGE' ? `${rates.pickupRate}% of NPR ${fee}` : `Fixed NPR ${pickupComm}`}) for ${trackingNumber || `#${shipmentId}`}`,
    createdBy: actor,
  });
}

/**
 * Hook 3: On Shipment Delivery (DELIVERY_COMMISSION) — idempotent per shipment + destination branch
 */
export async function recordBranchShipmentDeliveryCommission(
  db,
  { companyId = 1, shipmentId, trackingNumber, deliveryBranchId, deliveryFee = 0, actor = 'SHIPMENT_DELIVERY' }
) {
  const bId = Number(deliveryBranchId);
  const fee = round2(deliveryFee);
  if (!bId || fee <= 0) return { skipped: true };

  await ensureBranchWalletSchema(db);
  const rates = await getBranchCommissionRates(db, companyId, bId);
  if (!rates.enabled) return { skipped: true };

  const deliveryComm = calcCommissionAmount(fee, rates.deliveryRate, rates.mode);
  if (deliveryComm <= 0) return { skipped: true };

  return applyBranchWalletEntry(db, {
    branchId: bId,
    companyId,
    walletBucket: 'EARNING_BALANCE',
    entryType: 'CREDIT',
    category: 'DELIVERY_COMMISSION',
    amount: deliveryComm,
    referenceType: 'SHIPMENT',
    referenceId: trackingNumber || String(shipmentId),
    idempotencyKey: `DELIVERY_COMM:${shipmentId}:${bId}`,
    remarks: `Destination ${rates.tier.replace(/_/g, ' ')} Delivery Commission (${rates.mode === 'PERCENTAGE' ? `${rates.deliveryRate}% of NPR ${fee}` : `Fixed NPR ${deliveryComm}`}) for ${trackingNumber || `#${shipmentId}`}`,
    createdBy: actor,
  });
}

/**
 * Hook 3b: Full Delivered Shipment Commission Settlement across Origin & Destination Tier Chains
 * Credits BOOKING_COMMISSION to Origin branch + parent District/Province hubs,
 * and DELIVERY_COMMISSION to Destination branch + parent District/Province hubs (all idempotent).
 */
export async function recordBranchShipmentDeliveredCommissions(
  db,
  {
    companyId = 1,
    shipmentId,
    trackingNumber,
    originBranchId,
    destinationBranchId,
    deliveryFee = 0,
    actor = 'SHIPMENT_DELIVERED',
  }
) {
  const fee = round2(deliveryFee);
  if (!shipmentId || fee <= 0) return { skipped: true };

  await ensureBranchWalletSchema(db);
  const credited = [];

  if (originBranchId) {
    const origChain = await getBranchAncestorChain(db, originBranchId);
    for (const node of origChain) {
      const rates = await getBranchCommissionRates(db, companyId, node.id);
      if (!rates.enabled) continue;
      const amt = calcCommissionAmount(fee, rates.bookingRate, rates.mode);
      if (amt <= 0) continue;
      const res = await applyBranchWalletEntry(db, {
        branchId: node.id,
        companyId,
        walletBucket: 'EARNING_BALANCE',
        entryType: 'CREDIT',
        category: 'BOOKING_COMMISSION',
        amount: amt,
        referenceType: 'SHIPMENT',
        referenceId: trackingNumber || String(shipmentId),
        idempotencyKey: `BOOKING_COMM:${shipmentId}:${node.id}`,
        remarks: `Origin ${rates.tier.replace(/_/g, ' ')} Commission (${rates.mode === 'PERCENTAGE' ? `${rates.bookingRate}% of NPR ${fee}` : `Fixed NPR ${amt}`}) for ${trackingNumber || `#${shipmentId}`}`,
        createdBy: actor,
      }).catch(() => null);
      if (res?.success && !res.duplicate) credited.push({ branchId: node.id, category: 'BOOKING_COMMISSION', amount: amt });
    }
  }

  const targetDestId = Number(destinationBranchId || originBranchId || 0);
  if (targetDestId) {
    const destChain = await getBranchAncestorChain(db, targetDestId);
    for (const node of destChain) {
      const rates = await getBranchCommissionRates(db, companyId, node.id);
      if (!rates.enabled) continue;
      const amt = calcCommissionAmount(fee, rates.deliveryRate, rates.mode);
      if (amt <= 0) continue;
      const res = await applyBranchWalletEntry(db, {
        branchId: node.id,
        companyId,
        walletBucket: 'EARNING_BALANCE',
        entryType: 'CREDIT',
        category: 'DELIVERY_COMMISSION',
        amount: amt,
        referenceType: 'SHIPMENT',
        referenceId: trackingNumber || String(shipmentId),
        idempotencyKey: `DELIVERY_COMM:${shipmentId}:${node.id}`,
        remarks: `Destination ${rates.tier.replace(/_/g, ' ')} Delivery Commission (${rates.mode === 'PERCENTAGE' ? `${rates.deliveryRate}% of NPR ${fee}` : `Fixed NPR ${amt}`}) for ${trackingNumber || `#${shipmentId}`}`,
        createdBy: actor,
      }).catch(() => null);
      if (res?.success && !res.duplicate) credited.push({ branchId: node.id, category: 'DELIVERY_COMMISSION', amount: amt });
    }
  }

  return { success: true, credited };
}

/**
 * Hook 4b: Reverse any premature/credited commissions when a shipment is cancelled, failed, or returned.
 */
export async function reverseBranchShipmentCommissions(
  db,
  { companyId = 1, shipmentId, trackingNumber, branchId = null, reason = 'Shipment cancelled/failed/returned', actor = 'COMMISSION_REVERSAL' }
) {
  await ensureBranchWalletSchema(db);
  const trk = trackingNumber ? String(trackingNumber).trim() : '';
  const sIdStr = shipmentId != null ? String(shipmentId).trim() : '';
  if (!trk && !sIdStr) return { reversed: [] };

  let sql = `
    SELECT * FROM branch_wallet_transactions
    WHERE wallet_bucket = 'EARNING_BALANCE'
      AND entry_type = 'CREDIT'
      AND category IN ('BOOKING_COMMISSION', 'PICKUP_COMMISSION', 'DELIVERY_COMMISSION')
      AND (reference_id = ? OR reference_id = ? OR idempotency_key LIKE ?)
  `;
  const params = [trk || '__NONE__', sIdStr || '__NONE__', `%:${sIdStr}:%`];
  if (branchId) {
    sql += ' AND branch_id = ?';
    params.push(Number(branchId));
  }

  const rowsRes = await db.prepare(sql).bind(...params).all().catch(() => ({ results: [] }));
  const reversed = [];

  for (const tx of rowsRes?.results || []) {
    const revKey = `COMM_REVERSAL:${tx.id}`;
    const res = await applyBranchWalletEntry(db, {
      branchId: tx.branch_id,
      companyId: tx.company_id || companyId,
      walletBucket: 'EARNING_BALANCE',
      entryType: 'DEBIT',
      category: tx.category,
      amount: Number(tx.amount),
      referenceType: 'SHIPMENT',
      referenceId: tx.reference_id || trk || sIdStr,
      idempotencyKey: revKey,
      remarks: `Commission Reversal of ${tx.category.replace(/_/g, ' ')} (${tx.transaction_code}) — ${reason}`,
      createdBy: actor,
      allowNegative: true,
    }).catch(() => null);
    if (res?.success && !res.duplicate) {
      reversed.push({ branchId: tx.branch_id, originalTx: tx.transaction_code, amount: Number(tx.amount) });
    }
  }

  return { success: true, reversed };
}

/**
 * Hook 4: Refund Operational Wallet Delivery Charge if a shipment is cancelled before dispatch
 */
export async function refundBranchShipmentDeliveryCharge(
  db,
  { companyId = 1, shipmentId, trackingNumber, originBranchId, actor = 'SHIPMENT_CANCEL_REFUND' }
) {
  const bId = Number(originBranchId);
  if (!bId || !shipmentId) return { skipped: true };

  await ensureBranchWalletSchema(db);
  const debitRow = await db
    .prepare(
      `SELECT * FROM branch_wallet_transactions
       WHERE idempotency_key = ? AND category = 'SHIPMENT_DELIVERY_CHARGE_DEBIT'`
    )
    .bind(`DELIVERY_DEBIT:${shipmentId}:${bId}`)
    .first();

  if (!debitRow) return { skipped: true, reason: 'No prior operational wallet debit for this shipment' };

  return applyBranchWalletEntry(db, {
    branchId: bId,
    companyId,
    walletBucket: 'OPERATIONAL_WALLET',
    entryType: 'CREDIT',
    category: 'SHIPMENT_DELIVERY_CHARGE_REFUND',
    amount: Number(debitRow.amount),
    referenceType: 'SHIPMENT',
    referenceId: trackingNumber || String(shipmentId),
    idempotencyKey: `DELIVERY_REFUND:${shipmentId}:${bId}`,
    remarks: `Delivery charge refunded for cancelled shipment ${trackingNumber || `#${shipmentId}`}`,
    createdBy: actor,
  });
}

/**
 * Fetch complete Three-Bucket Branch Wallet Dashboard payload
 */
export async function getBranchWalletDashboard(db, branchId, companyId = 1) {
  const bId = Number(branchId);
  await ensureBranchWalletSchema(db);

  const branch = await db
    .prepare('SELECT id, branch_code, name, tier, model_type, phone, bank_name, account_number, account_holder_name, bank_branch FROM branches WHERE id = ?')
    .bind(bId)
    .first();

  const wallet = await getOrCreateBranchWallet(db, bId, companyId);

  // Commission & bucket summary breakdown
  const aggRows = await db
    .prepare(
      `SELECT wallet_bucket, category, entry_type, COALESCE(SUM(amount), 0) AS total_amt, COUNT(*) AS tx_count
       FROM branch_wallet_transactions
       WHERE branch_id = ?
       GROUP BY wallet_bucket, category, entry_type`
    )
    .bind(bId)
    .all();

  let pickupCommissionTotal = 0;
  let bookingCommissionTotal = 0;
  let deliveryCommissionTotal = 0;
  let totalCommissionReversals = 0;
  let totalTransferredToWallet = 0;
  let totalPayoutsPaid = 0;
  let totalWalletTopups = 0;
  let totalDeliveryDebits = 0;
  let totalDeliveryRefunds = 0;
  let totalSecurityDeductions = 0;

  for (const r of aggRows?.results || []) {
    const val = round2(r.total_amt);
    const isDebit = String(r.entry_type || '').toUpperCase() === 'DEBIT';
    if (r.category === 'PICKUP_COMMISSION') {
      if (isDebit) {
        pickupCommissionTotal -= val;
        totalCommissionReversals += val;
      } else {
        pickupCommissionTotal += val;
      }
    } else if (r.category === 'BOOKING_COMMISSION') {
      if (isDebit) {
        bookingCommissionTotal -= val;
        totalCommissionReversals += val;
      } else {
        bookingCommissionTotal += val;
      }
    } else if (r.category === 'DELIVERY_COMMISSION') {
      if (isDebit) {
        deliveryCommissionTotal -= val;
        totalCommissionReversals += val;
      } else {
        deliveryCommissionTotal += val;
      }
    } else if (r.category === 'COMMISSION_REVERSAL') totalCommissionReversals += val;
    else if (r.category === 'EARNING_TO_WALLET_TRANSFER' && isDebit) totalTransferredToWallet += val;
    else if (r.category === 'EARNING_PAYOUT_PAID') totalPayoutsPaid += val;
    else if (r.category === 'WALLET_TOPUP') totalWalletTopups += val;
    else if (r.category === 'SHIPMENT_DELIVERY_CHARGE_DEBIT') totalDeliveryDebits += val;
    else if (r.category === 'SHIPMENT_DELIVERY_CHARGE_REFUND') totalDeliveryRefunds += val;
    else if (r.category === 'SECURITY_CLAIM_DEDUCTION') totalSecurityDeductions += val;
  }

  const activeRates = await getBranchCommissionRates(db, companyId, bId);

  const payoutRequestsRes = await db
    .prepare(
      `SELECT * FROM branch_earning_payout_requests
       WHERE branch_id = ?
       ORDER BY requested_at DESC, id DESC
       LIMIT 30`
    )
    .bind(bId)
    .all();
  const payoutRequests = payoutRequestsRes?.results || [];

  const pendingPayoutAmount = round2(
    payoutRequests
      .filter((p) => p.status === 'PENDING' || p.status === 'APPROVED')
      .reduce((sum, p) => sum + Number(p.requested_amount || 0), 0)
  );

  const loadRequestsRes = await db
    .prepare(
      `SELECT * FROM branch_wallet_load_requests
       WHERE branch_id = ?
       ORDER BY requested_at DESC, id DESC
       LIMIT 30`
    )
    .bind(bId)
    .all()
    .catch(() => ({ results: [] }));
  const loadRequests = loadRequestsRes?.results || [];

  const pendingLoadAmount = round2(
    loadRequests
      .filter((r) => r.status === 'PENDING')
      .reduce((sum, r) => sum + Number(r.amount || 0), 0)
  );

  const secBal = round2(wallet.security_deposit_balance);
  const secMin = round2(wallet.security_min_required);
  const securityStatus =
    secMin > 0 && secBal < secMin ? 'LOW_BALANCE' : secBal > 0 ? 'HEALTHY' : 'NO_DEPOSIT';

  return {
    success: true,
    branch: branch || { id: bId, name: `Branch #${bId}` },
    wallet: {
      branch_id: bId,
      company_id: wallet.company_id,
      security_deposit_balance: secBal,
      security_min_required: secMin,
      security_status: securityStatus,
      operational_wallet_balance: round2(wallet.operational_wallet_balance),
      credit_limit: round2(wallet.credit_limit),
      earning_balance: round2(wallet.earning_balance),
      available_earning_for_payout: Math.max(0, round2(Number(wallet.earning_balance || 0) - pendingPayoutAmount)),
      pending_payout_amount: pendingPayoutAmount,
      pending_load_amount: pendingLoadAmount,
      updated_at: wallet.updated_at,
    },
    commission_breakdown: {
      pickup_commission: round2(pickupCommissionTotal),
      booking_commission: round2(bookingCommissionTotal),
      delivery_commission: round2(deliveryCommissionTotal),
      commission_reversals: round2(totalCommissionReversals),
      total_earned: round2(pickupCommissionTotal + bookingCommissionTotal + deliveryCommissionTotal + totalCommissionReversals),
      net_earned: round2(pickupCommissionTotal + bookingCommissionTotal + deliveryCommissionTotal),
      total_transferred_to_wallet: round2(totalTransferredToWallet),
      total_payouts_paid: round2(totalPayoutsPaid),
    },
    active_rates: activeRates,
    operational_summary: {
      total_topups: round2(totalWalletTopups),
      total_delivery_debits: round2(totalDeliveryDebits),
      total_delivery_refunds: round2(totalDeliveryRefunds),
      total_security_deductions: round2(totalSecurityDeductions),
    },
    payout_requests: payoutRequests,
    load_requests: loadRequests,
  };
}

/**
 * Fetch all descendant branch IDs (including self) so District/Province hubs see their child branches' shipments.
 */
async function getDescendantBranchIds(db, branchId, companyId = 1) {
  const bId = Number(branchId);
  const ids = new Set([bId]);
  const selfRow = await db
    .prepare('SELECT id, tier, branch_type FROM branches WHERE id = ?')
    .bind(bId)
    .first()
    .catch(() => null);
  const tier = normalizeBranchTier(selfRow);
  if (tier === 'MUNICIPALITY_BRANCH' || tier === 'WARD_BRANCH') {
    // Only include direct child ward branches if any
    const children = await db
      .prepare('SELECT id FROM branches WHERE company_id = ? AND parent_branch_id = ?')
      .bind(Number(companyId), bId)
      .all()
      .catch(() => ({ results: [] }));
    (children?.results || []).forEach((c) => ids.add(Number(c.id)));
    return ids;
  }
  const allBranches = await db
    .prepare('SELECT id, parent_branch_id FROM branches WHERE company_id = ?')
    .bind(Number(companyId))
    .all()
    .catch(() => ({ results: [] }));
  const byParent = new Map();
  for (const row of allBranches?.results || []) {
    const pid = Number(row.parent_branch_id || 0);
    if (!pid) continue;
    if (!byParent.has(pid)) byParent.set(pid, []);
    byParent.get(pid).push(Number(row.id));
  }
  const queue = [bId];
  while (queue.length > 0) {
    const curr = queue.shift();
    for (const childId of byParent.get(curr) || []) {
      if (!ids.has(childId)) {
        ids.add(childId);
        queue.push(childId);
      }
    }
  }
  return ids;
}

/**
 * Reconcile & sync a branch's delivered shipments and failed/cancelled reversals directly against D1 shipments.
 */
export async function syncBranchDeliveredShipmentsToWallet(db, branchId, companyId = 1, actor = 'BRANCH_WALLET_SYNC') {
  const bId = Number(branchId);
  const cid = Number(companyId || 1);
  if (!bId) throw new Error('branch_id is required');

  await ensureBranchWalletSchema(db);
  await getOrCreateBranchWallet(db, bId, cid);
  const rates = await getBranchCommissionRates(db, cid, bId);
  const scopeBranchIds = await getDescendantBranchIds(db, bId, cid);

  // Fetch non-deleted shipments for this company
  const shipRes = await db
    .prepare(
      `SELECT id, tracking_number, branch_id, destination_branch_id, current_branch_id, status, delivery_fee, cod_amount, created_at, delivered_at
       FROM shipments
       WHERE company_id = ? AND (deleted_at IS NULL OR deleted_at = '')
       ORDER BY id ASC`
    )
    .bind(cid)
    .all()
    .catch(() =>
      db
        .prepare(
          `SELECT id, tracking_number, branch_id, destination_branch_id, current_branch_id, status, delivery_fee, cod_amount, created_at, delivered_at
           FROM shipments
           WHERE company_id = ?
           ORDER BY id ASC`
        )
        .bind(cid)
        .all()
        .catch(() => ({ results: [] }))
    );

  let creditedBookingCount = 0;
  let creditedDeliveryCount = 0;
  let creditedAmountTotal = 0;
  let reversedCount = 0;
  let reversedAmountTotal = 0;

  for (const s of shipRes?.results || []) {
    const origId = Number(s.branch_id || 0);
    const destId = Number(s.destination_branch_id || 0);
    const isOriginScope = scopeBranchIds.has(origId);
    const isDestScope = scopeBranchIds.has(destId);
    if (!isOriginScope && !isDestScope) continue;

    const st = String(s.status || '').toLowerCase().trim();
    const fee = round2(s.delivery_fee);

    if (st === 'delivered' && fee > 0 && rates.enabled) {
      if (isOriginScope && rates.bookingRate > 0) {
        const amt = calcCommissionAmount(fee, rates.bookingRate, rates.mode);
        if (amt > 0) {
          const res = await applyBranchWalletEntry(db, {
            branchId: bId,
            companyId: cid,
            walletBucket: 'EARNING_BALANCE',
            entryType: 'CREDIT',
            category: 'BOOKING_COMMISSION',
            amount: amt,
            referenceType: 'SHIPMENT',
            referenceId: s.tracking_number || String(s.id),
            idempotencyKey: `BOOKING_COMM:${s.id}:${bId}`,
            remarks: `Origin ${rates.tier.replace(/_/g, ' ')} Commission (${rates.mode === 'PERCENTAGE' ? `${rates.bookingRate}% of NPR ${fee}` : `Fixed NPR ${amt}`}) for ${s.tracking_number || `#${s.id}`}`,
            createdBy: actor,
          }).catch(() => null);
          if (res?.success && !res.duplicate) {
            creditedBookingCount += 1;
            creditedAmountTotal = round2(creditedAmountTotal + amt);
          }
        }
      }

      if (isDestScope && rates.deliveryRate > 0) {
        const amt = calcCommissionAmount(fee, rates.deliveryRate, rates.mode);
        if (amt > 0) {
          const res = await applyBranchWalletEntry(db, {
            branchId: bId,
            companyId: cid,
            walletBucket: 'EARNING_BALANCE',
            entryType: 'CREDIT',
            category: 'DELIVERY_COMMISSION',
            amount: amt,
            referenceType: 'SHIPMENT',
            referenceId: s.tracking_number || String(s.id),
            idempotencyKey: `DELIVERY_COMM:${s.id}:${bId}`,
            remarks: `Destination ${rates.tier.replace(/_/g, ' ')} Delivery Commission (${rates.mode === 'PERCENTAGE' ? `${rates.deliveryRate}% of NPR ${fee}` : `Fixed NPR ${amt}`}) for ${s.tracking_number || `#${s.id}`}`,
            createdBy: actor,
          }).catch(() => null);
          if (res?.success && !res.duplicate) {
            creditedDeliveryCount += 1;
            creditedAmountTotal = round2(creditedAmountTotal + amt);
          }
        }
      }
    } else if (['cancelled', 'canceled', 'failed', 'returned', 'rto'].includes(st)) {
      const revRes = await reverseBranchShipmentCommissions(db, {
        companyId: cid,
        shipmentId: s.id,
        trackingNumber: s.tracking_number,
        branchId: bId,
        reason: `Order marked ${st.toUpperCase()}`,
        actor,
      });
      for (const r of revRes?.reversed || []) {
        reversedCount += 1;
        reversedAmountTotal = round2(reversedAmountTotal + Number(r.amount || 0));
      }
    }
  }

  return {
    success: true,
    branch_id: bId,
    tier: rates.tier,
    rates,
    credited_booking_count: creditedBookingCount,
    credited_delivery_count: creditedDeliveryCount,
    credited_total: creditedAmountTotal,
    reversed_count: reversedCount,
    reversed_total: reversedAmountTotal,
    message:
      creditedBookingCount + creditedDeliveryCount + reversedCount > 0
        ? `D1 sync complete: credited ${creditedBookingCount + creditedDeliveryCount} delivered commission(s) (+NPR ${creditedAmountTotal.toFixed(2)})` +
          (reversedCount > 0 ? ` and reversed ${reversedCount} failed/cancelled order commission(s) (-NPR ${reversedAmountTotal.toFixed(2)}).` : '.')
        : 'All delivered shipments and commission reversals are already up to date with Cloudflare D1.',
  };
}

/**
 * Live D1 Branch Shipment Earnings & Wallet Reconciliation Report
 * Cross-checks every branch shipment against branch_wallet_transactions and active tier commission rates.
 */
export async function getBranchEarningsReport(
  db,
  branchId,
  companyId = 1,
  { dateFrom = '', dateTo = '', status = 'ALL', role = 'ALL', search = '' } = {}
) {
  const bId = Number(branchId);
  const cid = Number(companyId || 1);
  if (!bId) throw new Error('branch_id is required');

  await ensureBranchWalletSchema(db);
  const branch = await db
    .prepare('SELECT id, branch_code, name, tier, model_type FROM branches WHERE id = ?')
    .bind(bId)
    .first()
    .catch(() => null);
  const rates = await getBranchCommissionRates(db, cid, bId);
  const scopeBranchIds = await getDescendantBranchIds(db, bId, cid);

  const [shipRes, txRes] = await Promise.all([
    db
      .prepare(
        `SELECT id, tracking_number, customer_id, client_type, branch_id, destination_branch_id, current_branch_id,
                sender_name, receiver_name, status, delivery_fee, cod_amount, created_at, delivered_at
         FROM shipments
         WHERE company_id = ? AND (deleted_at IS NULL OR deleted_at = '')
         ORDER BY created_at DESC, id DESC`
      )
      .bind(cid)
      .all()
      .catch(() =>
        db
          .prepare(
            `SELECT id, tracking_number, customer_id, client_type, branch_id, destination_branch_id, current_branch_id,
                    sender_name, receiver_name, status, delivery_fee, cod_amount, created_at, delivered_at
             FROM shipments
             WHERE company_id = ?
             ORDER BY created_at DESC, id DESC`
          )
          .bind(cid)
          .all()
          .catch(() => ({ results: [] }))
      ),
    db
      .prepare(
        `SELECT id, transaction_code, category, entry_type, amount, reference_id, idempotency_key, created_at
         FROM branch_wallet_transactions
         WHERE branch_id = ? AND wallet_bucket = 'EARNING_BALANCE'`
      )
      .bind(bId)
      .all()
      .catch(() => ({ results: [] })),
  ]);

  // Index earning ledger transactions by reference_id (tracking_number) and shipment ID from idempotency_key
  const txByTracking = new Map();
  const txByShipId = new Map();
  for (const t of txRes?.results || []) {
    if (t.reference_id) {
      const k = String(t.reference_id).trim();
      if (!txByTracking.has(k)) txByTracking.set(k, []);
      txByTracking.get(k).push(t);
    }
    if (t.idempotency_key) {
      const m = String(t.idempotency_key).match(/^(?:BOOKING_COMM|PICKUP_COMM|DELIVERY_COMM):(\d+):/);
      if (m) {
        const sid = Number(m[1]);
        if (!txByShipId.has(sid)) txByShipId.set(sid, []);
        txByShipId.get(sid).push(t);
      }
    }
  }

  const rows = [];
  let deliveredCount = 0;
  let failedCancelledCount = 0;
  let inProgressCount = 0;
  let totalDeliveryFee = 0;
  let deliveredDeliveryFee = 0;
  let deliveredCod = 0;
  let expectedBookingTotal = 0;
  let expectedDeliveryTotal = 0;
  let ledgerCreditedTotal = 0;
  let ledgerReversedTotal = 0;
  let unsyncedDeliveredCount = 0;
  let reversibleFailedCount = 0;

  const statusFilter = String(status || 'ALL').toLowerCase().trim();
  const roleFilter = String(role || 'ALL').toUpperCase().trim();
  const q = String(search || '').toLowerCase().trim();

  for (const s of shipRes?.results || []) {
    const origId = Number(s.branch_id || 0);
    const destId = Number(s.destination_branch_id || 0);
    const currId = Number(s.current_branch_id || 0);
    const isOrigin = scopeBranchIds.has(origId);
    const isDest = scopeBranchIds.has(destId);
    const isTransit = !isOrigin && !isDest && currId === bId;
    if (!isOrigin && !isDest && !isTransit) continue;

    const shipRole = isOrigin && isDest ? 'ORIGIN_AND_DEST' : isOrigin ? 'ORIGIN' : isDest ? 'DESTINATION' : 'TRANSIT';

    // Apply report filters
    const shipDate = String(s.created_at || '').slice(0, 10);
    if (dateFrom && shipDate && shipDate < dateFrom) continue;
    if (dateTo && shipDate && shipDate > dateTo) continue;

    const st = String(s.status || 'pending').toLowerCase().trim();
    if (statusFilter && statusFilter !== 'all' && st !== statusFilter) continue;
    if (roleFilter && roleFilter !== 'ALL') {
      if (roleFilter === 'ORIGIN' && !isOrigin) continue;
      if (roleFilter === 'DESTINATION' && !isDest) continue;
      if (roleFilter === 'TRANSIT' && !isTransit) continue;
    }
    if (q) {
      const hay = `${s.tracking_number || ''} ${s.sender_name || ''} ${s.receiver_name || ''} ${s.status || ''}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }

    const fee = round2(s.delivery_fee);
    const cod = round2(s.cod_amount);
    const isDelivered = st === 'delivered';
    const isFailedOrCancelled = ['cancelled', 'canceled', 'failed', 'returned', 'rto'].includes(st);

    const expectedBooking = isDelivered && isOrigin && rates.enabled ? calcCommissionAmount(fee, rates.bookingRate, rates.mode) : 0;
    const expectedDelivery = isDelivered && isDest && rates.enabled ? calcCommissionAmount(fee, rates.deliveryRate, rates.mode) : 0;
    const expectedTotal = round2(expectedBooking + expectedDelivery);

    // Match ledger rows uniquely by id
    const seenTx = new Map();
    for (const t of txByTracking.get(String(s.tracking_number || '').trim()) || []) seenTx.set(t.id, t);
    for (const t of txByShipId.get(Number(s.id)) || []) seenTx.set(t.id, t);

    let credited = 0;
    let reversed = 0;
    const codes = [];
    for (const t of seenTx.values()) {
      codes.push(t.transaction_code);
      if (t.entry_type === 'CREDIT' && ['BOOKING_COMMISSION', 'PICKUP_COMMISSION', 'DELIVERY_COMMISSION'].includes(t.category)) {
        credited = round2(credited + Number(t.amount || 0));
      } else if (
        t.entry_type === 'DEBIT' &&
        ['COMMISSION_REVERSAL', 'BOOKING_COMMISSION', 'PICKUP_COMMISSION', 'DELIVERY_COMMISSION'].includes(t.category)
      ) {
        reversed = round2(reversed + Number(t.amount || 0));
      }
    }
    const netLedger = round2(credited - reversed);

    let syncStatus = 'NOT_DELIVERED';
    if (isDelivered) {
      deliveredCount += 1;
      deliveredDeliveryFee = round2(deliveredDeliveryFee + fee);
      deliveredCod = round2(deliveredCod + cod);
      if (expectedTotal > 0 && netLedger <= 0) {
        syncStatus = 'PENDING_SYNC';
        unsyncedDeliveredCount += 1;
      } else if (expectedTotal === 0 && netLedger === 0) {
        syncStatus = 'ZERO_RATE';
      } else {
        syncStatus = 'SYNCED';
      }
    } else if (isFailedOrCancelled) {
      failedCancelledCount += 1;
      if (netLedger > 0) {
        syncStatus = 'NEEDS_REVERSAL';
        reversibleFailedCount += 1;
      } else if (reversed > 0) {
        syncStatus = 'REVERSED';
      } else {
        syncStatus = 'NO_COMMISSION';
      }
    } else {
      inProgressCount += 1;
      syncStatus = netLedger > 0 ? 'EARLY_CREDIT' : 'IN_PROGRESS';
    }

    totalDeliveryFee = round2(totalDeliveryFee + fee);
    expectedBookingTotal = round2(expectedBookingTotal + expectedBooking);
    expectedDeliveryTotal = round2(expectedDeliveryTotal + expectedDelivery);
    ledgerCreditedTotal = round2(ledgerCreditedTotal + credited);
    ledgerReversedTotal = round2(ledgerReversedTotal + reversed);

    rows.push({
      id: s.id,
      tracking_number: s.tracking_number,
      created_at: s.created_at,
      delivered_at: s.delivered_at,
      status: st,
      client_type: s.client_type || (s.customer_id ? 'vendor' : 'walk_in'),
      sender_name: s.sender_name || '',
      receiver_name: s.receiver_name || '',
      delivery_fee: fee,
      cod_amount: cod,
      role: shipRole,
      expected_booking_commission: expectedBooking,
      expected_delivery_commission: expectedDelivery,
      expected_commission: expectedTotal,
      ledger_credited: credited,
      ledger_reversed: reversed,
      ledger_net: netLedger,
      sync_status: syncStatus,
      ledger_codes: codes,
    });
  }

  return {
    success: true,
    branch: branch || { id: bId, name: `Branch #${bId}` },
    rates,
    summary: {
      total_shipments: rows.length,
      delivered_shipments: deliveredCount,
      failed_or_cancelled_shipments: failedCancelledCount,
      in_progress_shipments: inProgressCount,
      total_delivery_fee: totalDeliveryFee,
      delivered_delivery_fee: deliveredDeliveryFee,
      delivered_cod: deliveredCod,
      expected_booking_commission: expectedBookingTotal,
      expected_delivery_commission: expectedDeliveryTotal,
      expected_total_commission: round2(expectedBookingTotal + expectedDeliveryTotal),
      ledger_credited_total: ledgerCreditedTotal,
      ledger_reversed_total: ledgerReversedTotal,
      ledger_net_earned: round2(ledgerCreditedTotal - ledgerReversedTotal),
      unsynced_delivered_count: unsyncedDeliveredCount,
      reversible_failed_count: reversibleFailedCount,
    },
    rows,
  };
}

/**
 * Filterable immutable transaction ledger query for a branch
 */
export async function getBranchWalletTransactions(
  db,
  branchId,
  { bucket = '', category = '', entryType = '', dateFrom = '', dateTo = '', search = '', limit = 100, offset = 0 } = {}
) {
  await ensureBranchWalletSchema(db);
  let sql = 'SELECT * FROM branch_wallet_transactions WHERE branch_id = ?';
  const params = [Number(branchId)];

  if (bucket && bucket !== 'ALL') {
    sql += ' AND wallet_bucket = ?';
    params.push(String(bucket).toUpperCase());
  }
  if (category && category !== 'ALL') {
    sql += ' AND category = ?';
    params.push(String(category).toUpperCase());
  }
  if (entryType && entryType !== 'ALL') {
    sql += ' AND entry_type = ?';
    params.push(String(entryType).toUpperCase());
  }
  if (dateFrom) {
    sql += ' AND date(created_at) >= date(?)';
    params.push(dateFrom);
  }
  if (dateTo) {
    sql += ' AND date(created_at) <= date(?)';
    params.push(dateTo);
  }
  if (search && search.trim()) {
    const like = `%${search.trim()}%`;
    sql += ' AND (transaction_code LIKE ? OR reference_id LIKE ? OR remarks LIKE ? OR category LIKE ?)';
    params.push(like, like, like, like);
  }

  sql += ' ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?';
  params.push(Math.min(500, Math.max(1, Number(limit) || 100)), Math.max(0, Number(offset) || 0));

  const res = await db.prepare(sql).bind(...params).all();
  return res?.results || [];
}

/**
 * Submit a branch earning payout withdrawal request
 */
export async function createBranchPayoutRequest(
  db,
  { branchId, companyId = 1, requestedAmount, branchNotes = '' }
) {
  const bId = Number(branchId);
  const amt = round2(requestedAmount);
  if (!bId) throw new Error('branchId is required');
  if (!Number.isFinite(amt) || amt <= 0) throw new Error('Requested payout amount must be greater than 0');

  await ensureBranchWalletSchema(db);
  const wallet = await getOrCreateBranchWallet(db, bId, companyId);

  const pendingRow = await db
    .prepare(
      `SELECT COALESCE(SUM(requested_amount), 0) AS pending_total
       FROM branch_earning_payout_requests
       WHERE branch_id = ? AND status IN ('PENDING', 'APPROVED')`
    )
    .bind(bId)
    .first();
  const pendingReserved = round2(pendingRow?.pending_total || 0);
  const available = round2(Number(wallet.earning_balance || 0) - pendingReserved);

  if (amt > available) {
    throw new Error(
      `Requested payout (NPR ${amt.toFixed(2)}) exceeds available Earning Balance (NPR ${Math.max(0, available).toFixed(2)}).`
    );
  }

  const insertRes = await db
    .prepare(
      `INSERT INTO branch_earning_payout_requests
        (company_id, branch_id, requested_amount, status, branch_notes, requested_at)
       VALUES (?, ?, ?, 'PENDING', ?, datetime('now'))`
    )
    .bind(Number(companyId || wallet.company_id || 1), bId, amt, branchNotes ? String(branchNotes).trim() : null)
    .run();

  const created = await db
    .prepare('SELECT * FROM branch_earning_payout_requests WHERE id = ?')
    .bind(insertRes.meta.last_row_id)
    .first();

  return { success: true, request: created };
}

/**
 * Admin processes a branch payout request (APPROVE, PAY, or REJECT).
 * When action === 'PAID', atomically debits EARNING_BALANCE + marks request PAID via db.batch().
 */
export async function processBranchPayoutRequest(
  db,
  { requestId, status, paymentReference = '', adminRemarks = '', actor = 'ADMIN' }
) {
  const rId = Number(requestId);
  const nextStatus = String(status || '').toUpperCase().trim();
  if (!rId) throw new Error('requestId is required');
  if (!['APPROVED', 'PAID', 'REJECTED'].includes(nextStatus)) {
    throw new Error('Status must be APPROVED, PAID, or REJECTED');
  }

  await ensureBranchWalletSchema(db);
  const reqRow = await db
    .prepare('SELECT * FROM branch_earning_payout_requests WHERE id = ?')
    .bind(rId)
    .first();
  if (!reqRow) throw new Error('Payout request not found');
  if (reqRow.status === 'PAID' || reqRow.status === 'REJECTED') {
    throw new Error(`Payout request #${rId} is already finalized (${reqRow.status})`);
  }

  if (nextStatus === 'PAID') {
    const wallet = await getOrCreateBranchWallet(db, reqRow.branch_id, reqRow.company_id);
    const amt = round2(reqRow.requested_amount);
    const earnBefore = round2(wallet.earning_balance);
    if (earnBefore < amt) {
      throw new Error(
        `Insufficient Earning Balance (NPR ${earnBefore.toFixed(2)}) to pay request #${rId} (NPR ${amt.toFixed(2)})`
      );
    }
    const earnAfter = round2(earnBefore - amt);
    const txCode = await generateTransactionCode(db, 0);
    const refText = paymentReference?.trim() || `PAYOUT-${rId}`;
    const note = adminRemarks?.trim() || `Branch earning payout disbursed (Req #${rId}, Ref: ${refText})`;

    const updateWalletStmt = db
      .prepare(
        `UPDATE branch_wallets
         SET earning_balance = ?, updated_at = datetime('now')
         WHERE branch_id = ? AND ROUND(earning_balance, 2) = ROUND(?, 2)`
      )
      .bind(earnAfter, reqRow.branch_id, earnBefore);

    const insertTxStmt = db
      .prepare(
        `INSERT INTO branch_wallet_transactions (
          transaction_code, company_id, branch_id, wallet_bucket, entry_type, category,
          amount, balance_before, balance_after, reference_type, reference_id, idempotency_key, remarks, created_by, created_at
        ) VALUES (?, ?, ?, 'EARNING_BALANCE', 'DEBIT', 'EARNING_PAYOUT_PAID', ?, ?, ?, 'PAYOUT_REQUEST', ?, ?, ?, ?, datetime('now'))`
      )
      .bind(
        txCode,
        reqRow.company_id || 1,
        reqRow.branch_id,
        amt,
        earnBefore,
        earnAfter,
        String(rId),
        `EARNING_PAYOUT_REQ:${rId}`,
        note,
        actor
      );

    const updateReqStmt = db
      .prepare(
        `UPDATE branch_earning_payout_requests
         SET status = 'PAID', payment_reference = ?, admin_remarks = ?, processed_at = datetime('now')
         WHERE id = ?`
      )
      .bind(refText, adminRemarks ? String(adminRemarks).trim() : null, rId);

    const batchRes = await db.batch([updateWalletStmt, insertTxStmt, updateReqStmt]);
    if ((batchRes?.[0]?.meta?.changes ?? 0) === 0) {
      throw new Error('Concurrent balance update detected. Please retry payout.');
    }

    const updatedReq = await db.prepare('SELECT * FROM branch_earning_payout_requests WHERE id = ?').bind(rId).first();
    const updatedWallet = await db.prepare('SELECT * FROM branch_wallets WHERE branch_id = ?').bind(reqRow.branch_id).first();
    return { success: true, request: updatedReq, wallet: updatedWallet, transaction_code: txCode };
  }

  await db
    .prepare(
      `UPDATE branch_earning_payout_requests
       SET status = ?, payment_reference = COALESCE(NULLIF(?, ''), payment_reference), admin_remarks = ?, processed_at = datetime('now')
       WHERE id = ?`
    )
    .bind(nextStatus, paymentReference ? String(paymentReference).trim() : '', adminRemarks ? String(adminRemarks).trim() : null, rId)
    .run();

  const updatedReq = await db.prepare('SELECT * FROM branch_earning_payout_requests WHERE id = ?').bind(rId).first();
  return { success: true, request: updatedReq };
}

/**
 * Admin overview: list all branches with their 3 segregated balances + company totals + pending payout requests
 */
export async function listAdminBranchWallets(db, companyId = 1, { search = '', lowSecurityOnly = false } = {}) {
  await ensureBranchWalletSchema(db);
  const cid = Number(companyId || 1);

  // Ensure every branch has a wallet row
  await db
    .prepare(
      `INSERT OR IGNORE INTO branch_wallets (branch_id, company_id, security_deposit_balance, security_min_required, operational_wallet_balance, credit_limit, earning_balance)
       SELECT id, COALESCE(company_id, ?), 0, 0, 0, 0, 0 FROM branches WHERE company_id = ?`
    )
    .bind(cid, cid)
    .run()
    .catch(() => {});

  let sql = `
    SELECT
      bw.branch_id,
      bw.company_id,
      bw.security_deposit_balance,
      bw.security_min_required,
      bw.operational_wallet_balance,
      bw.credit_limit,
      bw.earning_balance,
      bw.updated_at,
      b.name AS branch_name,
      b.branch_code,
      b.tier,
      b.model_type,
      b.phone,
      b.address_json,
      b.bank_name,
      b.account_number,
      b.account_holder_name
    FROM branch_wallets bw
    INNER JOIN branches b ON b.id = bw.branch_id
    WHERE b.company_id = ?
  `;
  const params = [cid];

  if (search && search.trim()) {
    const like = `%${search.trim()}%`;
    sql += ' AND (b.name LIKE ? OR b.branch_code LIKE ? OR b.phone LIKE ? OR COALESCE(b.address_json, \'\') LIKE ?)';
    params.push(like, like, like, like);
  }
  if (lowSecurityOnly) {
    sql += ' AND bw.security_min_required > 0 AND bw.security_deposit_balance < bw.security_min_required';
  }

  sql += ' ORDER BY (bw.security_deposit_balance + bw.operational_wallet_balance + bw.earning_balance) DESC, b.name ASC LIMIT 200';

  const rowsRes = await db.prepare(sql).bind(...params).all();
  const rows = rowsRes?.results || [];

  const totalsRes = await db
    .prepare(
      `SELECT
        COUNT(*) AS total_branches,
        COALESCE(SUM(security_deposit_balance), 0) AS total_security_deposit,
        COALESCE(SUM(operational_wallet_balance), 0) AS total_operational_wallet,
        COALESCE(SUM(earning_balance), 0) AS total_earning_balance,
        SUM(CASE WHEN security_min_required > 0 AND security_deposit_balance < security_min_required THEN 1 ELSE 0 END) AS low_security_count
       FROM branch_wallets
       WHERE company_id = ?`
    )
    .bind(cid)
    .first();

  const payoutRes = await db
    .prepare(
      `SELECT r.*, b.name AS branch_name, b.branch_code, b.phone AS branch_phone, b.bank_name, b.account_number, b.account_holder_name
       FROM branch_earning_payout_requests r
       LEFT JOIN branches b ON b.id = r.branch_id
       WHERE r.company_id = ?
       ORDER BY CASE WHEN r.status = 'PENDING' THEN 0 WHEN r.status = 'APPROVED' THEN 1 ELSE 2 END, r.requested_at DESC
       LIMIT 100`
    )
    .bind(cid)
    .all();

  const loadRes = await db
    .prepare(
      `SELECT l.*, b.name AS branch_name, b.branch_code, b.phone AS branch_phone
       FROM branch_wallet_load_requests l
       LEFT JOIN branches b ON b.id = l.branch_id
       WHERE l.company_id = ?
       ORDER BY CASE WHEN l.status = 'PENDING' THEN 0 ELSE 1 END, l.requested_at DESC, l.id DESC
       LIMIT 100`
    )
    .bind(cid)
    .all()
    .catch(() => ({ results: [] }));

  return {
    success: true,
    wallets: rows,
    summary: {
      total_branches: Number(totalsRes?.total_branches || 0),
      total_security_deposit: round2(totalsRes?.total_security_deposit || 0),
      total_operational_wallet: round2(totalsRes?.total_operational_wallet || 0),
      total_earning_balance: round2(totalsRes?.total_earning_balance || 0),
      low_security_count: Number(totalsRes?.low_security_count || 0),
    },
    payout_requests: payoutRes?.results || [],
    load_requests: loadRes?.results || [],
  };
}

/**
 * Branch submits a Load Balance request for their Operational Wallet Balance
 */
export async function createBranchLoadBalanceRequest(
  db,
  { branchId, companyId = 1, amount, paymentMethod = 'Bank Transfer', referenceNo = '', receiptUrl = '', branchNotes = '' }
) {
  const bId = Number(branchId);
  const amt = round2(amount);
  if (!bId) throw new Error('branch_id is required');
  if (!Number.isFinite(amt) || amt <= 0) throw new Error('Load amount must be greater than 0');

  const method = String(paymentMethod || 'Bank Transfer').trim() || 'Bank Transfer';
  const ref = String(referenceNo || '').trim();
  if (!ref) throw new Error('Transaction / Voucher Reference Number is required');

  await ensureBranchWalletSchema(db);
  await getOrCreateBranchWallet(db, bId, companyId);

  const ins = await db
    .prepare(
      `INSERT INTO branch_wallet_load_requests
        (company_id, branch_id, amount, payment_method, reference_no, receipt_url, branch_notes, status, requested_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING', datetime('now'))`
    )
    .bind(
      Number(companyId || 1),
      bId,
      amt,
      method,
      ref,
      receiptUrl ? String(receiptUrl).trim() : null,
      branchNotes ? String(branchNotes).trim() : null
    )
    .run();

  const created = await db
    .prepare('SELECT * FROM branch_wallet_load_requests WHERE id = ?')
    .bind(ins.meta?.last_row_id)
    .first();

  return { success: true, request: created };
}

/**
 * Admin processes a Branch Load Balance request: APPROVED (atomically credits OPERATIONAL_WALLET via db.batch) or REJECTED
 */
export async function processBranchLoadBalanceRequest(
  db,
  { requestId, status, adminRemarks = '', actor = 'ADMIN' }
) {
  const rId = Number(requestId);
  const nextStatus = String(status || '').toUpperCase().trim();
  if (!rId) throw new Error('request_id is required');
  if (!['APPROVED', 'REJECTED'].includes(nextStatus)) {
    throw new Error('Invalid status. Must be APPROVED or REJECTED.');
  }

  await ensureBranchWalletSchema(db);
  const reqRow = await db
    .prepare('SELECT * FROM branch_wallet_load_requests WHERE id = ?')
    .bind(rId)
    .first();
  if (!reqRow) throw new Error('Load balance request not found.');
  if (reqRow.status !== 'PENDING') {
    throw new Error(`Load balance request #${rId} is already ${reqRow.status}.`);
  }

  if (nextStatus === 'APPROVED') {
    const wallet = await getOrCreateBranchWallet(db, reqRow.branch_id, reqRow.company_id || 1);
    const amt = round2(reqRow.amount);
    const opBefore = round2(wallet.operational_wallet_balance);
    const opAfter = round2(opBefore + amt);
    const txCode = await generateTransactionCode(db, 0);
    const note =
      `Approved Load Balance #${rId} (${reqRow.payment_method || 'Bank Transfer'}${reqRow.reference_no ? ` · Ref: ${reqRow.reference_no}` : ''})` +
      (adminRemarks ? ` — ${String(adminRemarks).trim()}` : '');

    const updateWalletStmt = db
      .prepare(
        `UPDATE branch_wallets
         SET operational_wallet_balance = ?, updated_at = datetime('now')
         WHERE branch_id = ? AND ROUND(operational_wallet_balance, 2) = ROUND(?, 2)`
      )
      .bind(opAfter, reqRow.branch_id, opBefore);

    const insertTxStmt = db
      .prepare(
        `INSERT INTO branch_wallet_transactions (
          transaction_code, company_id, branch_id, wallet_bucket, entry_type, category,
          amount, balance_before, balance_after, reference_type, reference_id, idempotency_key, remarks, created_by, created_at
        ) VALUES (?, ?, ?, 'OPERATIONAL_WALLET', 'CREDIT', 'WALLET_TOPUP', ?, ?, ?, 'LOAD_REQUEST', ?, ?, ?, ?, datetime('now'))`
      )
      .bind(
        txCode,
        reqRow.company_id || 1,
        reqRow.branch_id,
        amt,
        opBefore,
        opAfter,
        reqRow.reference_no || `LOAD-${rId}`,
        `BRANCH_LOAD_REQ:${rId}`,
        note,
        actor
      );

    const updateReqStmt = db
      .prepare(
        `UPDATE branch_wallet_load_requests
         SET status = 'APPROVED', admin_remarks = ?, transaction_code = ?, processed_at = datetime('now')
         WHERE id = ? AND status = 'PENDING'`
      )
      .bind(adminRemarks ? String(adminRemarks).trim() : null, txCode, rId);

    const batchRes = await db.batch([updateWalletStmt, insertTxStmt, updateReqStmt]);
    if ((batchRes?.[0]?.meta?.changes ?? 0) === 0 || (batchRes?.[2]?.meta?.changes ?? 0) === 0) {
      throw new Error('Concurrent update detected while approving Load Balance request. Please refresh and retry.');
    }

    const updatedReq = await db.prepare('SELECT * FROM branch_wallet_load_requests WHERE id = ?').bind(rId).first();
    const updatedWallet = await db.prepare('SELECT * FROM branch_wallets WHERE branch_id = ?').bind(reqRow.branch_id).first();
    return {
      success: true,
      request: updatedReq,
      wallet: updatedWallet,
      transaction_code: txCode,
      message: `Approved Load Balance #${rId}: NPR ${amt.toFixed(2)} credited to Operational Wallet (${txCode}).`,
    };
  }

  await db
    .prepare(
      `UPDATE branch_wallet_load_requests
       SET status = 'REJECTED', admin_remarks = ?, processed_at = datetime('now')
       WHERE id = ? AND status = 'PENDING'`
    )
    .bind(adminRemarks ? String(adminRemarks).trim() : null, rId)
    .run();

  const updatedReq = await db.prepare('SELECT * FROM branch_wallet_load_requests WHERE id = ?').bind(rId).first();
  return {
    success: true,
    request: updatedReq,
    message: `Load Balance request #${rId} rejected.`,
  };
}
