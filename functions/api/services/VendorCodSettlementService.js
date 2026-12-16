// =========================================================================
// functions/api/services/VendorCodSettlementService.js
// Enterprise Vendor COD Payment Settlement Engine (Cloudflare D1)
// R.T.C. Courier Pvt. Ltd.
//
// Features:
//   - Authoritative server-side math calculation & validation (never trusts client totals)
//   - DB-enforced single-payout lock via partial unique index on `vendor_cod_settlement_items`
//   - Idempotent batch finalization (`idempotency_key UNIQUE`) preventing double-submission
//   - Per-shipment Dispute / Hold / Unverified locks (`vendor_cod_shipment_holds`)
//   - Mandatory reason enforcement on manual adjustments & batch reversals
//   - Role / permission guard for sensitive settlement actions
//   - Immutable financial snapshot + append-only audit log (`vendor_cod_settlement_audit_logs`)
//   - Backward-compatible sync with `shipments`, `cod_settlements`, and optional `WALLET_CREDIT`
// =========================================================================

export const PAYMENT_METHODS = [
  'BANK_TRANSFER',
  'MOBILE_WALLET_QR',
  'CASH',
  'WALLET_CREDIT',
];

export const HOLD_STATUSES = ['ON_HOLD', 'DISPUTED', 'UNVERIFIED', 'RELEASED'];
export const ACTIVE_HOLD_STATUSES = ['ON_HOLD', 'DISPUTED', 'UNVERIFIED'];

const ALLOWED_SETTLEMENT_ROLES = [
  'super administrator',
  'super admin',
  'admin',
  'administrator',
  'accountant',
  'finance',
  'finance manager',
  'accounts manager',
  'company',
];

export function round2(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

function safeJsonParse(str, fallback = {}) {
  if (!str) return fallback;
  if (typeof str === 'object') return str;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

let schemaBootstrapped = false;

export async function ensureVendorCodSettlementSchema(db) {
  if (schemaBootstrapped) return;
  try {
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS vendor_cod_settlement_batches (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          company_id INTEGER NOT NULL DEFAULT 1,
          settlement_code TEXT NOT NULL UNIQUE,
          idempotency_key TEXT NOT NULL UNIQUE,
          vendor_id INTEGER NOT NULL,
          vendor_name TEXT NOT NULL,
          vendor_phone TEXT,
          vendor_bank_json TEXT,
          branch_id INTEGER,
          paying_branch_id INTEGER,
          paying_branch_name TEXT,
          paying_account_label TEXT,
          status TEXT NOT NULL DEFAULT 'SETTLED',
          shipments_count INTEGER NOT NULL DEFAULT 0,
          gross_cod_total REAL NOT NULL DEFAULT 0,
          delivery_fee_total REAL NOT NULL DEFAULT 0,
          cod_handling_fee_total REAL NOT NULL DEFAULT 0,
          other_deductions_total REAL NOT NULL DEFAULT 0,
          adjustments_total REAL NOT NULL DEFAULT 0,
          batch_adjustment_amount REAL NOT NULL DEFAULT 0,
          batch_adjustment_reason TEXT,
          net_payable_total REAL NOT NULL DEFAULT 0,
          payment_method TEXT NOT NULL DEFAULT 'BANK_TRANSFER',
          payment_reference TEXT,
          payout_date TEXT NOT NULL,
          notes TEXT,
          legacy_settlement_id INTEGER,
          wallet_ledger_entry_code TEXT,
          created_by_user_id INTEGER,
          created_by_name TEXT NOT NULL DEFAULT 'Super Administrator',
          created_by_role TEXT NOT NULL DEFAULT 'Super Administrator',
          approved_by_name TEXT,
          settled_by_name TEXT NOT NULL DEFAULT 'Super Administrator',
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          settled_at TEXT NOT NULL DEFAULT (datetime('now')),
          reversed_at TEXT,
          reversed_by_name TEXT,
          reversal_reason TEXT
        )`
      )
      .run();

    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS vendor_cod_settlement_items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          company_id INTEGER NOT NULL DEFAULT 1,
          batch_id INTEGER NOT NULL,
          settlement_code TEXT NOT NULL,
          vendor_id INTEGER NOT NULL,
          shipment_id INTEGER NOT NULL,
          tracking_number TEXT NOT NULL,
          order_reference TEXT,
          receiver_name TEXT,
          receiver_phone TEXT,
          delivery_address TEXT,
          delivered_at TEXT,
          gross_cod_amount REAL NOT NULL DEFAULT 0,
          delivery_fee_amount REAL NOT NULL DEFAULT 0,
          cod_handling_fee_amount REAL NOT NULL DEFAULT 0,
          other_deduction_amount REAL NOT NULL DEFAULT 0,
          adjustment_amount REAL NOT NULL DEFAULT 0,
          adjustment_reason TEXT,
          net_payout_amount REAL NOT NULL DEFAULT 0,
          is_active INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`
      )
      .run();

    await db
      .prepare(
        `CREATE UNIQUE INDEX IF NOT EXISTS uq_vcs_active_shipment
         ON vendor_cod_settlement_items (shipment_id)
         WHERE is_active = 1`
      )
      .run();

    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS vendor_cod_shipment_holds (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          company_id INTEGER NOT NULL DEFAULT 1,
          shipment_id INTEGER NOT NULL UNIQUE,
          tracking_number TEXT,
          vendor_id INTEGER NOT NULL,
          hold_status TEXT NOT NULL DEFAULT 'ON_HOLD',
          reason TEXT NOT NULL,
          flagged_by_name TEXT NOT NULL,
          flagged_by_role TEXT,
          flagged_at TEXT NOT NULL DEFAULT (datetime('now')),
          released_by_name TEXT,
          released_at TEXT,
          release_note TEXT,
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`
      )
      .run();

    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS vendor_cod_settlement_audit_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          company_id INTEGER NOT NULL DEFAULT 1,
          batch_id INTEGER,
          settlement_code TEXT,
          vendor_id INTEGER,
          shipment_id INTEGER,
          action TEXT NOT NULL,
          actor_user_id INTEGER,
          actor_name TEXT NOT NULL,
          actor_role TEXT,
          summary TEXT NOT NULL,
          metadata_json TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`
      )
      .run();

    schemaBootstrapped = true;
  } catch (e) {
    console.warn('ensureVendorCodSettlementSchema notice:', e?.message || e);
  }
}

/**
 * Role / Permission Verification for sensitive COD Settlement mutations.
 * Checks `company_users` + `company_roles` when `actorUserId` is provided,
 * and falls back to validating authorized Admin/Finance role labels.
 */
export async function assertAuthorizedAdminActor(db, actor = {}) {
  const userId = actor.userId ? Number(actor.userId) : null;
  const roleLabel = String(actor.role || '').trim();
  const actorType = String(actor.sessionType || 'company').trim().toLowerCase();

  if (actorType && actorType !== 'company' && actorType !== 'admin') {
    const err = new Error('Forbidden: Only authorized Admin Portal users may execute or modify vendor COD settlements.');
    err.status = 403;
    throw err;
  }

  if (db && userId) {
    const userRow = await db
      .prepare('SELECT id, name, role_id, role_name, active FROM company_users WHERE id = ?')
      .bind(userId)
      .first()
      .catch(() => null);

    if (userRow) {
      if (Number(userRow.active) === 0) {
        const err = new Error('Forbidden: Your admin user account is deactivated.');
        err.status = 403;
        throw err;
      }
      const roleRow = userRow.role_id
        ? await db.prepare('SELECT name, permissions_json FROM company_roles WHERE id = ?').bind(userRow.role_id).first().catch(() => null)
        : null;

      const resolvedRoleName = String(roleRow?.name || userRow.role_name || roleLabel || '').trim();
      const perms = safeJsonParse(roleRow?.permissions_json, null);
      const hasPerm = Array.isArray(perms)
        ? perms.includes('cod-settlement') || perms.includes('all') || perms.includes('*')
        : ALLOWED_SETTLEMENT_ROLES.includes(resolvedRoleName.toLowerCase());

      if (!hasPerm) {
        const err = new Error(
          `Forbidden: Role "${resolvedRoleName || 'Unknown'}" does not have 'cod-settlement' permission to finalize or modify COD payouts.`
        );
        err.status = 403;
        throw err;
      }

      return {
        userId: userRow.id,
        name: userRow.name || actor.name || 'Admin User',
        role: resolvedRoleName || 'Admin',
      };
    }
  }

  // Primary company Super Administrator session (without sub-user ID) or explicitly verified role
  const normalizedRole = roleLabel.toLowerCase();
  if (roleLabel && !ALLOWED_SETTLEMENT_ROLES.includes(normalizedRole)) {
    const err = new Error(
      `Forbidden: Role "${roleLabel}" is not authorized to finalize COD settlements or apply manual adjustments.`
    );
    err.status = 403;
    throw err;
  }

  return {
    userId: userId || null,
    name: String(actor.name || 'Super Administrator').trim() || 'Super Administrator',
    role: roleLabel || 'Super Administrator',
  };
}

/**
 * Derives vendor queue status badge from shipment counts & settlement history.
 */
export function deriveVendorQueueStatus({ eligibleCount = 0, heldCount = 0, settledCount = 0, hasPastSettlement = false } = {}) {
  if (eligibleCount === 0 && heldCount > 0) return 'ON_HOLD';
  if (eligibleCount === 0 && (settledCount > 0 || hasPastSettlement)) return 'SETTLED';
  if (eligibleCount > 0 && (settledCount > 0 || hasPastSettlement)) return 'PARTIALLY_SETTLED';
  if (eligibleCount > 0 && heldCount === 0) return 'READY';
  return 'PENDING';
}

/**
 * Pure, authoritative server-side settlement math calculator.
 * Never trusts client totals — recomputes every line item and batch total from scratch.
 */
export function calculateSettlementPreviewMath({
  shipments = [],
  adjustmentsByShipmentId = {},
  defaultCodFeePct = 0,
  batchAdjustmentAmount = 0,
  batchAdjustmentReason = '',
} = {}) {
  const errors = [];
  const lineItems = [];

  const codFeePct = Math.max(0, Math.min(25, Number(defaultCodFeePct) || 0));
  const batchAdj = round2(batchAdjustmentAmount);
  const cleanBatchAdjReason = String(batchAdjustmentReason || '').trim();

  if (batchAdj !== 0 && !cleanBatchAdjReason) {
    errors.push('A reason/note is required whenever a batch-level manual adjustment is applied.');
  }

  let grossCodTotal = 0;
  let deliveryFeeTotal = 0;
  let codHandlingFeeTotal = 0;
  let otherDeductionsTotal = 0;
  let shipmentAdjustmentsTotal = 0;
  let itemsNetSum = 0;

  for (const s of shipments) {
    const override = adjustmentsByShipmentId[String(s.id)] || adjustmentsByShipmentId[Number(s.id)] || {};
    const grossCod = round2(Math.max(0, Number(s.cod_amount) || 0));
    const deliveryFee = round2(Math.max(0, Number(s.delivery_fee) || 0));

    const codHandlingFee =
      override.cod_handling_fee !== undefined && override.cod_handling_fee !== '' && override.cod_handling_fee !== null
        ? round2(Math.max(0, Number(override.cod_handling_fee) || 0))
        : codFeePct > 0
        ? round2((grossCod * codFeePct) / 100)
        : 0;

    const otherDeduction = round2(Math.max(0, Number(override.other_deduction) || 0));
    const adjustment = round2(Number(override.adjustment_amount) || 0);
    const reason = String(override.adjustment_reason || '').trim();

    if ((otherDeduction > 0 || adjustment !== 0) && !reason) {
      errors.push(`Shipment ${s.tracking_number} requires a reason/note for manual deduction or adjustment.`);
    }

    const netPayout = round2(grossCod - deliveryFee - codHandlingFee - otherDeduction + adjustment);

    grossCodTotal = round2(grossCodTotal + grossCod);
    deliveryFeeTotal = round2(deliveryFeeTotal + deliveryFee);
    codHandlingFeeTotal = round2(codHandlingFeeTotal + codHandlingFee);
    otherDeductionsTotal = round2(otherDeductionsTotal + otherDeduction);
    shipmentAdjustmentsTotal = round2(shipmentAdjustmentsTotal + adjustment);
    itemsNetSum = round2(itemsNetSum + netPayout);

    lineItems.push({
      shipment_id: Number(s.id),
      tracking_number: s.tracking_number,
      order_reference: s.vendor_reference_id || '',
      receiver_name: s.receiver_name || '',
      receiver_phone: s.receiver_phone || '',
      delivery_address: s.delivery_address || '',
      delivered_at: s.delivered_at || s.status_updated_at || s.updated_at || s.created_at || null,
      gross_cod_amount: grossCod,
      delivery_fee_amount: deliveryFee,
      cod_handling_fee_amount: codHandlingFee,
      other_deduction_amount: otherDeduction,
      adjustment_amount: adjustment,
      adjustment_reason: reason || null,
      net_payout_amount: netPayout,
    });
  }

  const totalFeesAndDeductions = round2(deliveryFeeTotal + codHandlingFeeTotal + otherDeductionsTotal);
  const adjustmentsTotal = round2(shipmentAdjustmentsTotal + batchAdj);
  const netPayableTotal = round2(itemsNetSum + batchAdj);

  if (lineItems.length === 0) {
    errors.push('At least one eligible COD shipment must be selected.');
  }
  if (netPayableTotal < 0) {
    errors.push(`Net payable amount cannot be negative (${netPayableTotal.toFixed(2)}). Review deductions and adjustments.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    lineItems,
    totals: {
      shipments_count: lineItems.length,
      gross_cod_total: grossCodTotal,
      delivery_fee_total: deliveryFeeTotal,
      cod_handling_fee_total: codHandlingFeeTotal,
      other_deductions_total: otherDeductionsTotal,
      total_fees_and_deductions: totalFeesAndDeductions,
      shipment_adjustments_total: shipmentAdjustmentsTotal,
      batch_adjustment_amount: batchAdj,
      batch_adjustment_reason: cleanBatchAdjReason || null,
      adjustments_total: adjustmentsTotal,
      net_payable_total: netPayableTotal,
    },
  };
}

async function fetchVendorDirectory(db, companyId) {
  const map = new Map();
  const vRows = await db
    .prepare('SELECT * FROM vendors WHERE company_id = ?')
    .bind(companyId)
    .all()
    .then((r) => r?.results || [])
    .catch(() => []);

  vRows.forEach((v) => {
    const bankJson = safeJsonParse(v.bank_details_json, {});
    map.set(Number(v.id), {
      id: Number(v.id),
      vendor_code: v.vendor_code || `VND-${v.id}`,
      name: v.name || `Vendor #${v.id}`,
      phone: v.phone || '',
      email: v.email || '',
      contact_person: v.contact_person || '',
      branch_id: v.branch_id ? Number(v.branch_id) : null,
      status: v.status || 'active',
      bank_details: {
        bank_name: v.bank_name || bankJson.bank_name || '',
        bank_branch: v.bank_branch || bankJson.bank_branch || '',
        account_holder_name: v.account_holder_name || bankJson.account_holder_name || v.bank_account_holder || '',
        account_number: v.account_number || bankJson.account_number || v.bank_account_number || '',
        esewa_id: bankJson.esewa_id || '',
        khalti_id: bankJson.khalti_id || '',
      },
    });
  });

  // Fallback for legacy customers table rows not yet copied
  const cRows = await db
    .prepare('SELECT * FROM customers WHERE company_id = ?')
    .bind(companyId)
    .all()
    .then((r) => r?.results || [])
    .catch(() => []);

  cRows.forEach((c) => {
    const id = Number(c.id);
    if (map.has(id)) return;
    const bankJson = safeJsonParse(c.bank_details_json, {});
    map.set(id, {
      id,
      vendor_code: c.vendor_id || `VND-${id}`,
      name: c.name || `Vendor #${id}`,
      phone: c.phone || '',
      email: c.email || '',
      contact_person: c.contact_person || '',
      branch_id: c.branch_id ? Number(c.branch_id) : null,
      status: 'active',
      bank_details: bankJson,
    });
  });

  return map;
}

function isShipmentSettled(s, activeSettledSet) {
  return (
    activeSettledSet.has(Number(s.id)) ||
    Number(s.cod_settled) === 1 ||
    String(s.cod_settlement_status || '').toLowerCase() === 'settled'
  );
}

/**
 * 1. Dashboard Summary KPIs + Filterable, Paginated, Sortable Vendor Settlement Queue
 */
export async function getVendorCodDashboard(db, companyId = 1, filters = {}) {
  await ensureVendorCodSettlementSchema(db);
  const cid = Number(companyId || 1);

  const [vendorMap, shipmentsRes, activeItemsRes, holdsRes, batchesRes] = await Promise.all([
    fetchVendorDirectory(db, cid),
    db
      .prepare(
        `SELECT id, tracking_number, customer_id, client_type, branch_id, destination_branch_id,
                sender_name, sender_phone, receiver_name, receiver_phone, delivery_address,
                vendor_reference_id, status, cod_amount, delivery_fee, cod_settled,
                cod_settlement_status, cod_settlement_ref, payout_request_id,
                delivered_at, status_updated_at, created_at, updated_at
         FROM shipments
         WHERE company_id = ? AND COALESCE(cod_amount, 0) > 0`
      )
      .bind(cid)
      .all()
      .catch(() => ({ results: [] })),
    db
      .prepare('SELECT shipment_id FROM vendor_cod_settlement_items WHERE company_id = ? AND is_active = 1')
      .bind(cid)
      .all()
      .catch(() => ({ results: [] })),
    db
      .prepare("SELECT * FROM vendor_cod_shipment_holds WHERE company_id = ? AND hold_status IN ('ON_HOLD','DISPUTED','UNVERIFIED')")
      .bind(cid)
      .all()
      .catch(() => ({ results: [] })),
    db
      .prepare(
        `SELECT vendor_id, status, settled_at, payout_date, gross_cod_total,
                delivery_fee_total, cod_handling_fee_total, other_deductions_total,
                adjustments_total, net_payable_total, shipments_count
         FROM vendor_cod_settlement_batches
         WHERE company_id = ?
         ORDER BY id DESC`
      )
      .bind(cid)
      .all()
      .catch(() => ({ results: [] })),
  ]);

  const activeSettledSet = new Set((activeItemsRes?.results || []).map((r) => Number(r.shipment_id)));
  const holdByShipmentId = new Map((holdsRes?.results || []).map((h) => [Number(h.shipment_id), h]));

  const dateFrom = String(filters.date_from || '').trim();
  const dateTo = String(filters.date_to || '').trim();
  const filterVendorId = filters.vendor_id ? Number(filters.vendor_id) : null;
  const filterBranchId = filters.branch_id ? Number(filters.branch_id) : null;
  const filterStatus = String(filters.status || 'ALL').trim().toUpperCase();
  const search = String(filters.search || '').trim().toLowerCase();

  // Group past batches by vendor
  const lastSettlementByVendor = new Map();
  let settledBatchesNetTotal = 0;
  let settledBatchesCount = 0;
  for (const b of batchesRes?.results || []) {
    if (b.status !== 'SETTLED') continue;
    const vid = Number(b.vendor_id);
    if (!lastSettlementByVendor.has(vid)) {
      lastSettlementByVendor.set(vid, b.settled_at || b.payout_date);
    }
    const bDate = String(b.payout_date || b.settled_at || '').slice(0, 10);
    if (dateFrom && bDate && bDate < dateFrom) continue;
    if (dateTo && bDate && bDate > dateTo) continue;
    if (filterVendorId && vid !== filterVendorId) continue;
    settledBatchesNetTotal = round2(settledBatchesNetTotal + Number(b.net_payable_total || 0));
    settledBatchesCount += 1;
  }

  // Aggregate per-vendor metrics from delivered COD shipments
  const queueMap = new Map();
  let summaryPendingCollectible = 0;
  let summaryReadyToSettleGross = 0;
  let summaryHeldAmount = 0;
  let summaryFeesDeductions = 0;
  let summaryNetPayable = 0;
  let summaryLegacySettledNet = 0;
  let summaryEligibleShipments = 0;
  let summaryHeldShipments = 0;

  for (const s of shipmentsRes?.results || []) {
    const vid = Number(s.customer_id || 0);
    if (!vid) continue;
    if (filterVendorId && vid !== filterVendorId) continue;

    const vendor = vendorMap.get(vid) || {
      id: vid,
      vendor_code: `VND-${vid}`,
      name: s.sender_name || `Vendor #${vid}`,
      phone: s.sender_phone || '',
      branch_id: s.branch_id ? Number(s.branch_id) : null,
      bank_details: {},
    };

    const shipBranchId = Number(s.branch_id || 0);
    const destBranchId = Number(s.destination_branch_id || 0);
    const vendorBranchId = Number(vendor.branch_id || 0);
    if (filterBranchId && shipBranchId !== filterBranchId && destBranchId !== filterBranchId && vendorBranchId !== filterBranchId) {
      continue;
    }

    const refDate = String(s.delivered_at || s.status_updated_at || s.created_at || '').slice(0, 10);
    if (dateFrom && refDate && refDate < dateFrom) continue;
    if (dateTo && refDate && refDate > dateTo) continue;

    const stLower = String(s.status || '').toLowerCase();
    const cod = round2(s.cod_amount);
    const fee = round2(s.delivery_fee);
    const settled = isShipmentSettled(s, activeSettledSet);
    const hold = holdByShipmentId.get(Number(s.id)) || null;

    if (!queueMap.has(vid)) {
      queueMap.set(vid, {
        vendor_id: vid,
        vendor_code: vendor.vendor_code,
        vendor_name: vendor.name,
        vendor_phone: vendor.phone,
        branch_id: vendor.branch_id,
        bank_details: vendor.bank_details,
        eligible_shipments_count: 0,
        held_shipments_count: 0,
        settled_shipments_count: 0,
        in_transit_cod_count: 0,
        gross_cod_collected: 0,
        applicable_fees_deductions: 0,
        held_cod_amount: 0,
        net_payable_amount: 0,
        settled_net_amount: 0,
        last_settlement_date: lastSettlementByVendor.get(vid) || null,
      });
    }
    const row = queueMap.get(vid);

    if (stLower !== 'delivered') {
      if (!['cancelled', 'returned', 'return_to_origin', 'failed'].includes(stLower)) {
        row.in_transit_cod_count += 1;
        summaryPendingCollectible = round2(summaryPendingCollectible + cod);
      }
      continue;
    }

    if (settled) {
      row.settled_shipments_count += 1;
      const net = round2(Math.max(0, cod - fee));
      row.settled_net_amount = round2(row.settled_net_amount + net);
      if (!activeSettledSet.has(Number(s.id))) {
        summaryLegacySettledNet = round2(summaryLegacySettledNet + net);
      }
      continue;
    }

    if (hold) {
      row.held_shipments_count += 1;
      row.held_cod_amount = round2(row.held_cod_amount + cod);
      summaryHeldShipments += 1;
      summaryHeldAmount = round2(summaryHeldAmount + cod);
      summaryPendingCollectible = round2(summaryPendingCollectible + cod);
      continue;
    }

    // Eligible delivered & unsettled COD shipment
    row.eligible_shipments_count += 1;
    row.gross_cod_collected = round2(row.gross_cod_collected + cod);
    row.applicable_fees_deductions = round2(row.applicable_fees_deductions + fee);
    const net = round2(cod - fee);
    row.net_payable_amount = round2(row.net_payable_amount + net);

    summaryEligibleShipments += 1;
    summaryReadyToSettleGross = round2(summaryReadyToSettleGross + cod);
    summaryFeesDeductions = round2(summaryFeesDeductions + fee);
    summaryNetPayable = round2(summaryNetPayable + net);
    summaryPendingCollectible = round2(summaryPendingCollectible + cod);
  }

  let queue = Array.from(queueMap.values()).map((row) => ({
    ...row,
    status: deriveVendorQueueStatus({
      eligibleCount: row.eligible_shipments_count,
      heldCount: row.held_shipments_count,
      settledCount: row.settled_shipments_count,
      hasPastSettlement: Boolean(row.last_settlement_date),
    }),
  }));

  if (filterStatus !== 'ALL') {
    queue = queue.filter((r) => r.status === filterStatus);
  }
  if (search) {
    queue = queue.filter(
      (r) =>
        r.vendor_name.toLowerCase().includes(search) ||
        String(r.vendor_code || '').toLowerCase().includes(search) ||
        String(r.vendor_id).includes(search) ||
        String(r.vendor_phone || '').toLowerCase().includes(search)
    );
  }

  // Sorting
  const sortBy = String(filters.sort_by || 'net_payable_amount');
  const sortDir = String(filters.sort_dir || 'desc').toLowerCase() === 'asc' ? 1 : -1;
  queue.sort((a, b) => {
    if (sortBy === 'vendor_name') return a.vendor_name.localeCompare(b.vendor_name) * sortDir;
    if (sortBy === 'eligible_shipments_count') return (a.eligible_shipments_count - b.eligible_shipments_count) * sortDir;
    if (sortBy === 'gross_cod_collected') return (a.gross_cod_collected - b.gross_cod_collected) * sortDir;
    if (sortBy === 'last_settlement_date') return String(a.last_settlement_date || '').localeCompare(String(b.last_settlement_date || '')) * sortDir;
    return (a.net_payable_amount - b.net_payable_amount) * sortDir;
  });

  const totalVendors = queue.length;
  const page = Math.max(1, Number(filters.page || 1));
  const limit = Math.min(100, Math.max(5, Number(filters.limit || 25)));
  const offset = (page - 1) * limit;
  const pagedQueue = queue.slice(offset, offset + limit);

  return {
    success: true,
    summary: {
      total_pending_cod_collectible: summaryPendingCollectible,
      ready_to_settle_gross_cod: summaryReadyToSettleGross,
      held_or_disputed_cod: summaryHeldAmount,
      total_fees_and_deductions: summaryFeesDeductions,
      net_payable_to_vendors: round2(Math.max(0, summaryNetPayable)),
      settled_amount: round2(settledBatchesNetTotal + summaryLegacySettledNet),
      settled_batches_count: settledBatchesCount,
      eligible_shipments_count: summaryEligibleShipments,
      held_shipments_count: summaryHeldShipments,
      vendors_ready_count: queue.filter((q) => q.eligible_shipments_count > 0).length,
    },
    queue: pagedQueue,
    pagination: {
      page,
      limit,
      total: totalVendors,
      total_pages: Math.max(1, Math.ceil(totalVendors / limit)),
    },
  };
}

/**
 * 2. Vendor Eligible & Held COD Shipments Breakdown (For Settlement Creation Workspace)
 */
export async function getVendorEligibleCodShipments(db, companyId = 1, vendorId, filters = {}) {
  await ensureVendorCodSettlementSchema(db);
  const cid = Number(companyId || 1);
  const vid = Number(vendorId);
  if (!vid) throw new Error('Valid vendor_id is required.');

  const [vendorMap, shipRes, activeItemsRes, holdsRes] = await Promise.all([
    fetchVendorDirectory(db, cid),
    db
      .prepare(
        `SELECT id, tracking_number, vendor_reference_id, customer_id, branch_id, destination_branch_id,
                receiver_name, receiver_phone, delivery_address, status, cod_amount, delivery_fee,
                cod_settled, cod_settlement_status, payout_request_id, delivered_at, status_updated_at, created_at
         FROM shipments
         WHERE company_id = ? AND customer_id = ? AND LOWER(status) = 'delivered' AND COALESCE(cod_amount, 0) > 0
         ORDER BY COALESCE(delivered_at, created_at) DESC, id DESC`
      )
      .bind(cid, vid)
      .all()
      .catch(() => ({ results: [] })),
    db
      .prepare('SELECT shipment_id FROM vendor_cod_settlement_items WHERE company_id = ? AND vendor_id = ? AND is_active = 1')
      .bind(cid, vid)
      .all()
      .catch(() => ({ results: [] })),
    db
      .prepare('SELECT * FROM vendor_cod_shipment_holds WHERE company_id = ? AND vendor_id = ?')
      .bind(cid, vid)
      .all()
      .catch(() => ({ results: [] })),
  ]);

  const activeSettledSet = new Set((activeItemsRes?.results || []).map((r) => Number(r.shipment_id)));
  const holdMap = new Map((holdsRes?.results || []).map((h) => [Number(h.shipment_id), h]));
  const dateFrom = String(filters.date_from || '').trim();
  const dateTo = String(filters.date_to || '').trim();

  const shipments = [];
  for (const s of shipRes?.results || []) {
    if (isShipmentSettled(s, activeSettledSet)) continue;
    const delivDate = String(s.delivered_at || s.status_updated_at || s.created_at || '').slice(0, 10);
    if (dateFrom && delivDate && delivDate < dateFrom) continue;
    if (dateTo && delivDate && delivDate > dateTo) continue;

    const hold = holdMap.get(Number(s.id)) || null;
    const isHeld = Boolean(hold && ACTIVE_HOLD_STATUSES.includes(hold.hold_status));
    const gross = round2(s.cod_amount);
    const fee = round2(s.delivery_fee);

    shipments.push({
      id: Number(s.id),
      tracking_number: s.tracking_number,
      order_reference: s.vendor_reference_id || '',
      receiver_name: s.receiver_name || '—',
      receiver_phone: s.receiver_phone || '',
      delivery_address: s.delivery_address || '',
      delivered_at: s.delivered_at || s.status_updated_at || s.created_at,
      cod_amount: gross,
      delivery_fee: fee,
      default_net_payout: round2(gross - fee),
      is_held: isHeld,
      hold: isHeld
        ? {
            hold_status: hold.hold_status,
            reason: hold.reason,
            flagged_by_name: hold.flagged_by_name,
            flagged_at: hold.flagged_at,
          }
        : null,
    });
  }

  const vendor = vendorMap.get(vid) || {
    id: vid,
    vendor_code: `VND-${vid}`,
    name: `Vendor #${vid}`,
    phone: '',
    bank_details: {},
  };

  return {
    success: true,
    vendor,
    shipments,
    counts: {
      total_unsettled: shipments.length,
      eligible: shipments.filter((x) => !x.is_held).length,
      held: shipments.filter((x) => x.is_held).length,
    },
  };
}

/**
 * 3. Server-Side Authoritative Preview (Validates eligibility, holds & math)
 */
export async function previewVendorCodSettlement(db, companyId = 1, body = {}) {
  await ensureVendorCodSettlementSchema(db);
  const cid = Number(companyId || 1);
  const vendorId = Number(body.vendor_id);
  const shipmentIds = Array.from(new Set((body.shipment_ids || []).map((id) => Number(id)).filter((id) => id > 0)));

  if (!vendorId) return { success: false, status: 400, error: 'vendor_id is required.' };
  if (shipmentIds.length === 0) return { success: false, status: 400, error: 'Select at least one eligible COD shipment.' };

  const placeholders = shipmentIds.map(() => '?').join(',');
  const [shipRes, activeRes, holdsRes] = await Promise.all([
    db
      .prepare(
        `SELECT id, tracking_number, vendor_reference_id, customer_id, receiver_name, receiver_phone,
                delivery_address, status, cod_amount, delivery_fee, cod_settled, cod_settlement_status,
                delivered_at, status_updated_at, created_at
         FROM shipments
         WHERE company_id = ? AND id IN (${placeholders})`
      )
      .bind(cid, ...shipmentIds)
      .all(),
    db
      .prepare(`SELECT shipment_id, settlement_code FROM vendor_cod_settlement_items WHERE is_active = 1 AND shipment_id IN (${placeholders})`)
      .bind(...shipmentIds)
      .all(),
    db
      .prepare(`SELECT shipment_id, hold_status, reason FROM vendor_cod_shipment_holds WHERE hold_status IN ('ON_HOLD','DISPUTED','UNVERIFIED') AND shipment_id IN (${placeholders})`)
      .bind(...shipmentIds)
      .all(),
  ]);

  const foundRows = shipRes?.results || [];
  const activeMap = new Map((activeRes?.results || []).map((r) => [Number(r.shipment_id), r.settlement_code]));
  const holdMap = new Map((holdsRes?.results || []).map((r) => [Number(r.shipment_id), r]));

  const blockingErrors = [];
  if (foundRows.length !== shipmentIds.length) {
    blockingErrors.push('One or more selected shipments could not be found in Cloudflare D1.');
  }

  for (const s of foundRows) {
    if (Number(s.customer_id) !== vendorId) {
      blockingErrors.push(`Shipment ${s.tracking_number} does not belong to vendor #${vendorId}.`);
    }
    if (String(s.status || '').toLowerCase() !== 'delivered') {
      blockingErrors.push(`Shipment ${s.tracking_number} is not delivered (current status: ${s.status}).`);
    }
    if (!(Number(s.cod_amount) > 0)) {
      blockingErrors.push(`Shipment ${s.tracking_number} has no COD amount collected.`);
    }
    if (activeMap.has(Number(s.id)) || Number(s.cod_settled) === 1 || String(s.cod_settlement_status || '').toLowerCase() === 'settled') {
      blockingErrors.push(
        `Shipment ${s.tracking_number} is already settled${activeMap.has(Number(s.id)) ? ` (${activeMap.get(Number(s.id))})` : ''}. Double-settlement blocked.`
      );
    }
    if (holdMap.has(Number(s.id))) {
      const h = holdMap.get(Number(s.id));
      blockingErrors.push(`Shipment ${s.tracking_number} is locked (${h.hold_status}: ${h.reason}). Release hold before settling.`);
    }
  }

  const math = calculateSettlementPreviewMath({
    shipments: foundRows,
    adjustmentsByShipmentId: body.adjustments_by_shipment || {},
    defaultCodFeePct: body.default_cod_fee_pct || 0,
    batchAdjustmentAmount: body.batch_adjustment_amount || 0,
    batchAdjustmentReason: body.batch_adjustment_reason || '',
  });

  const allErrors = [...blockingErrors, ...math.errors];
  return {
    success: allErrors.length === 0,
    status: allErrors.length === 0 ? 200 : 422,
    error: allErrors[0] || null,
    validation_errors: allErrors,
    line_items: math.lineItems,
    totals: math.totals,
  };
}

async function generateSettlementCode(db, companyId) {
  const now = new Date();
  const ym = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const prefix = `VCS-${ym}-`;
  const last = await db
    .prepare('SELECT settlement_code FROM vendor_cod_settlement_batches WHERE company_id = ? AND settlement_code LIKE ? ORDER BY id DESC LIMIT 1')
    .bind(companyId, `${prefix}%`)
    .first()
    .catch(() => null);
  let seq = 1;
  if (last?.settlement_code) {
    const n = parseInt(String(last.settlement_code).slice(prefix.length), 10);
    if (Number.isFinite(n) && n >= 1) seq = n + 1;
  }
  return `${prefix}${String(seq).padStart(4, '0')}`;
}

/**
 * 4. Finalize & Execute Vendor COD Settlement Batch (Idempotent + Atomic + Audited)
 */
export async function finalizeVendorCodSettlementBatch(db, companyId = 1, body = {}, actorInput = {}) {
  await ensureVendorCodSettlementSchema(db);
  const cid = Number(companyId || 1);

  // 1. Permission & role verification
  const actor = await assertAuthorizedAdminActor(db, actorInput);

  // 2. Idempotency check (returns existing batch cleanly on rapid clicks / network retries)
  const idempotencyKey = String(body.idempotency_key || '').trim();
  if (!idempotencyKey || idempotencyKey.length < 8) {
    return { success: false, status: 400, error: 'A valid idempotency_key is required to prevent duplicate payout submission.' };
  }

  const existingBatch = await db
    .prepare('SELECT * FROM vendor_cod_settlement_batches WHERE idempotency_key = ?')
    .bind(idempotencyKey)
    .first()
    .catch(() => null);

  if (existingBatch) {
    const full = await getVendorCodBatchDetail(db, cid, existingBatch.id);
    return {
      ...full,
      idempotent_replay: true,
      message: `Settlement ${existingBatch.settlement_code} was already finalized (duplicate submission prevented).`,
    };
  }

  // 3. Payment details validation
  const paymentMethod = String(body.payment_method || 'BANK_TRANSFER').trim().toUpperCase();
  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    return { success: false, status: 400, error: `Invalid payment_method "${paymentMethod}". Allowed: ${PAYMENT_METHODS.join(', ')}.` };
  }
  const paymentReference = String(body.payment_reference || '').trim();
  if (['BANK_TRANSFER', 'MOBILE_WALLET_QR'].includes(paymentMethod) && !paymentReference) {
    return { success: false, status: 400, error: 'Transaction / Payment Reference ID is required for Bank Transfer and Mobile Wallet/QR payouts.' };
  }
  const payoutDate = String(body.payout_date || new Date().toISOString().slice(0, 10)).trim().slice(0, 10);
  const payingBranchId = body.paying_branch_id ? Number(body.paying_branch_id) : null;
  const payingAccountLabel = String(body.paying_account_label || '').trim() || null;
  const notes = String(body.notes || '').trim() || null;

  // 4. Authoritative server-side recalculation & eligibility lock check
  const preview = await previewVendorCodSettlement(db, cid, body);
  if (!preview.success) {
    return preview;
  }

  const vendorId = Number(body.vendor_id);
  const vendorMap = await fetchVendorDirectory(db, cid);
  const vendor = vendorMap.get(vendorId) || {
    id: vendorId,
    name: `Vendor #${vendorId}`,
    phone: '',
    branch_id: null,
    bank_details: {},
  };

  let payingBranchName = 'Head Office (Admin)';
  if (payingBranchId) {
    const bRow = await db.prepare('SELECT name FROM branches WHERE id = ?').bind(payingBranchId).first().catch(() => null);
    if (bRow?.name) payingBranchName = bRow.name;
  }

  const settlementCode = await generateSettlementCode(db, cid);
  const settledAt = new Date().toISOString();
  const { totals, lineItems } = preview;

  // 5. Optional Wallet Credit integration if payment_method === 'WALLET_CREDIT'
  let walletLedgerEntryCode = null;
  if (paymentMethod === 'WALLET_CREDIT' && totals.net_payable_total > 0) {
    try {
      const vdb = await import('./VendorDualBalanceService.js');
      const creditRes = await vdb.applyVendorBalanceEntry(db, {
        vendorId,
        companyId: cid,
        balanceType: 'WALLET_BALANCE',
        direction: 'CREDIT',
        reasonCode: 'COD_SETTLEMENT_CREDIT',
        amount: totals.net_payable_total,
        referenceId: settlementCode,
        remarks: `COD Settlement ${settlementCode} (${totals.shipments_count} shipments) credited to Vendor Wallet`,
        createdBy: actor.name,
      });
      walletLedgerEntryCode = creditRes?.entry?.entry_code || settlementCode;
    } catch (wErr) {
      return { success: false, status: 400, error: `Wallet credit failed: ${wErr?.message || wErr}` };
    }
  }

  // 6. Insert mirrored compatibility voucher into legacy `cod_settlements` so Vendor Portal statements stay synced
  let legacySettlementId = null;
  try {
    const legRes = await db
      .prepare(
        `INSERT INTO cod_settlements (
          company_id, settlement_number, customer_id, branch_id,
          vendor_name, vendor_phone, bank_details_json, total_cod,
          delivery_charges_deducted, other_deductions, net_payable,
          parcels_count, shipment_ids_json, payment_method,
          payment_reference, notes, status, settled_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?)`
      )
      .bind(
        cid,
        settlementCode,
        vendorId,
        payingBranchId || vendor.branch_id || null,
        vendor.name,
        vendor.phone || '',
        JSON.stringify(vendor.bank_details || {}),
        totals.gross_cod_total,
        totals.delivery_fee_total,
        round2(totals.cod_handling_fee_total + totals.other_deductions_total - totals.adjustments_total),
        totals.net_payable_total,
        totals.shipments_count,
        JSON.stringify(lineItems.map((li) => li.shipment_id)),
        paymentMethod,
        paymentReference || walletLedgerEntryCode || settlementCode,
        notes || '',
        settledAt
      )
      .run();
    legacySettlementId = legRes?.meta?.last_row_id || null;
  } catch (legErr) {
    console.warn('Legacy cod_settlements mirror notice:', legErr?.message || legErr);
  }

  // 7. Atomic DB Batch: insert header, all line items (enforcing uq_vcs_active_shipment), mark shipments settled, and write audit log
  const stmts = [];
  stmts.push(
    db
      .prepare(
        `INSERT INTO vendor_cod_settlement_batches (
          company_id, settlement_code, idempotency_key, vendor_id, vendor_name, vendor_phone,
          vendor_bank_json, branch_id, paying_branch_id, paying_branch_name, paying_account_label,
          status, shipments_count, gross_cod_total, delivery_fee_total, cod_handling_fee_total,
          other_deductions_total, adjustments_total, batch_adjustment_amount, batch_adjustment_reason,
          net_payable_total, payment_method, payment_reference, payout_date, notes,
          legacy_settlement_id, wallet_ledger_entry_code,
          created_by_user_id, created_by_name, created_by_role, approved_by_name, settled_by_name,
          created_at, settled_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?,
          'SETTLED', ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?, ?,
          ?, ?,
          ?, ?, ?, ?, ?,
          datetime('now'), ?
        )`
      )
      .bind(
        cid,
        settlementCode,
        idempotencyKey,
        vendorId,
        vendor.name,
        vendor.phone || '',
        JSON.stringify(vendor.bank_details || {}),
        vendor.branch_id || null,
        payingBranchId,
        payingBranchName,
        payingAccountLabel,
        totals.shipments_count,
        totals.gross_cod_total,
        totals.delivery_fee_total,
        totals.cod_handling_fee_total,
        totals.other_deductions_total,
        totals.adjustments_total,
        totals.batch_adjustment_amount,
        totals.batch_adjustment_reason,
        totals.net_payable_total,
        paymentMethod,
        paymentReference || walletLedgerEntryCode || null,
        payoutDate,
        notes,
        legacySettlementId,
        walletLedgerEntryCode,
        actor.userId,
        actor.name,
        actor.role,
        actor.name,
        actor.name,
        settledAt
      )
  );

  for (const li of lineItems) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO vendor_cod_settlement_items (
            company_id, batch_id, settlement_code, vendor_id, shipment_id,
            tracking_number, order_reference, receiver_name, receiver_phone,
            delivery_address, delivered_at, gross_cod_amount, delivery_fee_amount,
            cod_handling_fee_amount, other_deduction_amount, adjustment_amount,
            adjustment_reason, net_payout_amount, is_active, created_at
          ) VALUES (
            ?, (SELECT id FROM vendor_cod_settlement_batches WHERE settlement_code = ?), ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?,
            ?, ?, 1, datetime('now')
          )`
        )
        .bind(
          cid,
          settlementCode,
          settlementCode,
          vendorId,
          li.shipment_id,
          li.tracking_number,
          li.order_reference,
          li.receiver_name,
          li.receiver_phone,
          li.delivery_address,
          li.delivered_at,
          li.gross_cod_amount,
          li.delivery_fee_amount,
          li.cod_handling_fee_amount,
          li.other_deduction_amount,
          li.adjustment_amount,
          li.adjustment_reason,
          li.net_payout_amount
        )
    );

    stmts.push(
      db
        .prepare(
          `UPDATE shipments
           SET cod_settled = 1,
               cod_settlement_status = 'settled',
               cod_settlement_ref = ?,
               cod_settlement_method = ?,
               cod_settled_at = ?,
               updated_at = datetime('now')
           WHERE id = ? AND company_id = ?`
        )
        .bind(settlementCode, paymentMethod, settledAt, li.shipment_id, cid)
    );
  }

  stmts.push(
    db
      .prepare(
        `INSERT INTO vendor_cod_settlement_audit_logs (
          company_id, batch_id, settlement_code, vendor_id, action,
          actor_user_id, actor_name, actor_role, summary, metadata_json, created_at
        ) VALUES (
          ?, (SELECT id FROM vendor_cod_settlement_batches WHERE settlement_code = ?), ?, ?, 'BATCH_SETTLED',
          ?, ?, ?, ?, ?, datetime('now')
        )`
      )
      .bind(
        cid,
        settlementCode,
        settlementCode,
        vendorId,
        actor.userId,
        actor.name,
        actor.role,
        `Settled ${totals.shipments_count} COD shipment(s) for ${vendor.name} — Net Payable NPR ${totals.net_payable_total.toFixed(2)} via ${paymentMethod} (Ref: ${paymentReference || walletLedgerEntryCode || 'N/A'}).`,
        JSON.stringify({
          gross_cod_total: totals.gross_cod_total,
          total_fees_and_deductions: totals.total_fees_and_deductions,
          adjustments_total: totals.adjustments_total,
          net_payable_total: totals.net_payable_total,
          payment_method: paymentMethod,
          payment_reference: paymentReference || walletLedgerEntryCode || null,
        })
      )
  );

  try {
    await db.batch(stmts);
  } catch (batchErr) {
    const msg = String(batchErr?.message || batchErr);
    if (/UNIQUE constraint failed.*shipment_id/i.test(msg)) {
      return {
        success: false,
        status: 409,
        error: 'Double-settlement prevented: One or more selected shipments were already settled in another batch.',
      };
    }
    if (/UNIQUE constraint failed.*idempotency_key/i.test(msg)) {
      const replay = await db
        .prepare('SELECT id FROM vendor_cod_settlement_batches WHERE idempotency_key = ?')
        .bind(idempotencyKey)
        .first();
      if (replay?.id) {
        const full = await getVendorCodBatchDetail(db, cid, replay.id);
        return { ...full, idempotent_replay: true };
      }
    }
    throw batchErr;
  }

  const saved = await db
    .prepare('SELECT id FROM vendor_cod_settlement_batches WHERE settlement_code = ?')
    .bind(settlementCode)
    .first();

  const detail = await getVendorCodBatchDetail(db, cid, saved.id);
  return {
    ...detail,
    idempotent_replay: false,
    message: `Vendor COD Settlement ${settlementCode} finalized cleanly.`,
  };
}

/**
 * 5. Paginated, Searchable, Filterable Settlement History
 */
export async function listVendorCodBatches(db, companyId = 1, filters = {}) {
  await ensureVendorCodSettlementSchema(db);
  const cid = Number(companyId || 1);

  let where = 'WHERE company_id = ?';
  const params = [cid];

  if (filters.vendor_id) {
    where += ' AND vendor_id = ?';
    params.push(Number(filters.vendor_id));
  }
  if (filters.branch_id) {
    where += ' AND (branch_id = ? OR paying_branch_id = ?)';
    params.push(Number(filters.branch_id), Number(filters.branch_id));
  }
  if (filters.status && filters.status !== 'ALL') {
    where += ' AND status = ?';
    params.push(String(filters.status).toUpperCase());
  }
  if (filters.payment_method && filters.payment_method !== 'ALL') {
    where += ' AND payment_method = ?';
    params.push(String(filters.payment_method).toUpperCase());
  }
  if (filters.date_from) {
    where += ' AND substr(payout_date, 1, 10) >= ?';
    params.push(String(filters.date_from).slice(0, 10));
  }
  if (filters.date_to) {
    where += ' AND substr(payout_date, 1, 10) <= ?';
    params.push(String(filters.date_to).slice(0, 10));
  }
  if (filters.actor && String(filters.actor).trim()) {
    const a = `%${String(filters.actor).trim().toLowerCase()}%`;
    where += ' AND (LOWER(settled_by_name) LIKE ? OR LOWER(created_by_name) LIKE ?)';
    params.push(a, a);
  }
  if (filters.search && String(filters.search).trim()) {
    const q = `%${String(filters.search).trim().toLowerCase()}%`;
    where += ` AND (
      LOWER(settlement_code) LIKE ? OR
      LOWER(vendor_name) LIKE ? OR
      LOWER(COALESCE(vendor_phone, '')) LIKE ? OR
      LOWER(COALESCE(payment_reference, '')) LIKE ? OR
      LOWER(COALESCE(settled_by_name, '')) LIKE ?
    )`;
    params.push(q, q, q, q, q);
  }

  const page = Math.max(1, Number(filters.page || 1));
  const limit = Math.min(100, Math.max(5, Number(filters.limit || 20)));
  const offset = (page - 1) * limit;

  const [countRow, listRes] = await Promise.all([
    db.prepare(`SELECT COUNT(*) AS cnt FROM vendor_cod_settlement_batches ${where}`).bind(...params).first().catch(() => ({ cnt: 0 })),
    db
      .prepare(`SELECT * FROM vendor_cod_settlement_batches ${where} ORDER BY id DESC LIMIT ? OFFSET ?`)
      .bind(...params, limit, offset)
      .all()
      .catch(() => ({ results: [] })),
  ]);

  const total = Number(countRow?.cnt || 0);
  const batches = (listRes?.results || []).map((b) => ({
    ...b,
    vendor_bank: safeJsonParse(b.vendor_bank_json, {}),
  }));

  return {
    success: true,
    batches,
    pagination: {
      page,
      limit,
      total,
      total_pages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

/**
 * 6. Full Immutable Drill-Down View (Batch Snapshot + Line Items + Audit Trail)
 */
export async function getVendorCodBatchDetail(db, companyId = 1, batchIdOrCode) {
  await ensureVendorCodSettlementSchema(db);
  const cid = Number(companyId || 1);
  const key = String(batchIdOrCode || '').trim();
  const isNum = /^\d+$/.test(key);

  const batch = await db
    .prepare(
      `SELECT * FROM vendor_cod_settlement_batches
       WHERE company_id = ? AND ${isNum ? 'id = ?' : 'UPPER(settlement_code) = UPPER(?)'}
       LIMIT 1`
    )
    .bind(cid, isNum ? Number(key) : key)
    .first();

  if (!batch) return { success: false, found: false, status: 404, error: `Settlement batch "${key}" not found.` };

  const [itemsRes, auditRes] = await Promise.all([
    db.prepare('SELECT * FROM vendor_cod_settlement_items WHERE batch_id = ? ORDER BY id ASC').bind(batch.id).all(),
    db.prepare('SELECT * FROM vendor_cod_settlement_audit_logs WHERE batch_id = ? ORDER BY id DESC').bind(batch.id).all(),
  ]);

  return {
    success: true,
    found: true,
    batch: {
      ...batch,
      vendor_bank: safeJsonParse(batch.vendor_bank_json, {}),
    },
    items: itemsRes?.results || [],
    audit_logs: (auditRes?.results || []).map((a) => ({
      ...a,
      metadata: safeJsonParse(a.metadata_json, {}),
    })),
  };
}

/**
 * 7. Authorized Reversal of a Settled Batch (Releases Shipment Locks + Immutable Audit Entry)
 */
export async function reverseVendorCodBatch(db, companyId = 1, batchIdOrCode, body = {}, actorInput = {}) {
  await ensureVendorCodSettlementSchema(db);
  const cid = Number(companyId || 1);
  const actor = await assertAuthorizedAdminActor(db, actorInput);

  const reason = String(body.reversal_reason || body.reason || '').trim();
  if (reason.length < 5) {
    return { success: false, status: 400, error: 'A detailed reversal reason (minimum 5 characters) is required.' };
  }

  const detail = await getVendorCodBatchDetail(db, cid, batchIdOrCode);
  if (!detail.found) return detail;
  const { batch, items } = detail;

  if (batch.status === 'REVERSED') {
    return { success: false, status: 409, error: `Settlement ${batch.settlement_code} is already reversed.` };
  }

  const stmts = [
    db
      .prepare(
        `UPDATE vendor_cod_settlement_batches
         SET status = 'REVERSED', reversed_at = datetime('now'), reversed_by_name = ?, reversal_reason = ?
         WHERE id = ? AND company_id = ?`
      )
      .bind(actor.name, reason, batch.id, cid),
    db
      .prepare('UPDATE vendor_cod_settlement_items SET is_active = 0 WHERE batch_id = ?')
      .bind(batch.id),
  ];

  for (const li of items) {
    stmts.push(
      db
        .prepare(
          `UPDATE shipments
           SET cod_settled = 0,
               cod_settlement_status = 'unsettled',
               cod_settlement_ref = NULL,
               cod_settled_at = NULL,
               updated_at = datetime('now')
           WHERE id = ? AND company_id = ? AND cod_settlement_ref = ?`
        )
        .bind(li.shipment_id, cid, batch.settlement_code)
    );
  }

  if (batch.legacy_settlement_id) {
    stmts.push(
      db
        .prepare("UPDATE cod_settlements SET status = 'reversed', notes = COALESCE(notes, '') || ? WHERE id = ?")
        .bind(` [REVERSED by ${actor.name}: ${reason}]`, batch.legacy_settlement_id)
    );
  }

  stmts.push(
    db
      .prepare(
        `INSERT INTO vendor_cod_settlement_audit_logs (
          company_id, batch_id, settlement_code, vendor_id, action,
          actor_user_id, actor_name, actor_role, summary, metadata_json, created_at
        ) VALUES (?, ?, ?, ?, 'BATCH_REVERSED', ?, ?, ?, ?, ?, datetime('now'))`
      )
      .bind(
        cid,
        batch.id,
        batch.settlement_code,
        batch.vendor_id,
        actor.userId,
        actor.name,
        actor.role,
        `Reversed settlement ${batch.settlement_code} (${items.length} shipment(s) unlocked). Reason: ${reason}`,
        JSON.stringify({ reversal_reason: reason, unlocked_shipments: items.map((x) => x.shipment_id) })
      )
  );

  await db.batch(stmts);
  const updated = await getVendorCodBatchDetail(db, cid, batch.id);
  return { ...updated, message: `Settlement ${batch.settlement_code} reversed and ${items.length} shipment(s) unlocked.` };
}

/**
 * 8. Place or Release a Hold / Dispute / Unverified Lock on a COD Shipment
 */
export async function setShipmentCodHold(db, companyId = 1, body = {}, actorInput = {}) {
  await ensureVendorCodSettlementSchema(db);
  const cid = Number(companyId || 1);
  const actor = await assertAuthorizedAdminActor(db, actorInput);

  const shipmentId = Number(body.shipment_id);
  const holdStatus = String(body.hold_status || 'ON_HOLD').trim().toUpperCase();
  const reason = String(body.reason || '').trim();

  if (!shipmentId) return { success: false, status: 400, error: 'shipment_id is required.' };
  if (!HOLD_STATUSES.includes(holdStatus)) {
    return { success: false, status: 400, error: `Invalid hold_status. Allowed: ${HOLD_STATUSES.join(', ')}.` };
  }
  if (!reason) {
    return { success: false, status: 400, error: 'A clear reason/note is required when flagging or releasing a shipment hold.' };
  }

  const ship = await db
    .prepare('SELECT id, tracking_number, customer_id, cod_settled, cod_settlement_status FROM shipments WHERE id = ? AND company_id = ?')
    .bind(shipmentId, cid)
    .first();

  if (!ship) return { success: false, status: 404, error: 'Shipment not found.' };
  if (Number(ship.cod_settled) === 1 || String(ship.cod_settlement_status || '').toLowerCase() === 'settled') {
    return { success: false, status: 409, error: 'Cannot change hold status on a shipment that is already settled.' };
  }

  const isRelease = holdStatus === 'RELEASED';
  const stmts = [
    db
      .prepare(
        `INSERT INTO vendor_cod_shipment_holds (
          company_id, shipment_id, tracking_number, vendor_id, hold_status,
          reason, flagged_by_name, flagged_by_role, flagged_at,
          released_by_name, released_at, release_note, updated_at
        ) VALUES (
          ?, ?, ?, ?, ?,
          ?, ?, ?, datetime('now'),
          ?, ?, ?, datetime('now')
        )
        ON CONFLICT(shipment_id) DO UPDATE SET
          hold_status = excluded.hold_status,
          reason = CASE WHEN excluded.hold_status = 'RELEASED' THEN vendor_cod_shipment_holds.reason ELSE excluded.reason END,
          flagged_by_name = CASE WHEN excluded.hold_status = 'RELEASED' THEN vendor_cod_shipment_holds.flagged_by_name ELSE excluded.flagged_by_name END,
          flagged_at = CASE WHEN excluded.hold_status = 'RELEASED' THEN vendor_cod_shipment_holds.flagged_at ELSE datetime('now') END,
          released_by_name = CASE WHEN excluded.hold_status = 'RELEASED' THEN excluded.released_by_name ELSE NULL END,
          released_at = CASE WHEN excluded.hold_status = 'RELEASED' THEN datetime('now') ELSE NULL END,
          release_note = CASE WHEN excluded.hold_status = 'RELEASED' THEN excluded.release_note ELSE NULL END,
          updated_at = datetime('now')`
      )
      .bind(
        cid,
        shipmentId,
        ship.tracking_number,
        Number(ship.customer_id || 0),
        holdStatus,
        reason,
        actor.name,
        actor.role,
        isRelease ? actor.name : null,
        isRelease ? new Date().toISOString() : null,
        isRelease ? reason : null
      ),
    db
      .prepare(
        `INSERT INTO vendor_cod_settlement_audit_logs (
          company_id, vendor_id, shipment_id, action,
          actor_user_id, actor_name, actor_role, summary, metadata_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
      )
      .bind(
        cid,
        Number(ship.customer_id || 0),
        shipmentId,
        isRelease ? 'HOLD_RELEASED' : 'HOLD_PLACED',
        actor.userId,
        actor.name,
        actor.role,
        isRelease
          ? `Released COD hold on ${ship.tracking_number}. Note: ${reason}`
          : `Flagged ${ship.tracking_number} as ${holdStatus}. Reason: ${reason}`,
        JSON.stringify({ hold_status: holdStatus, reason })
      ),
  ];

  await db.batch(stmts);
  return {
    success: true,
    shipment_id: shipmentId,
    tracking_number: ship.tracking_number,
    hold_status: holdStatus,
    message: isRelease
      ? `Hold released on ${ship.tracking_number}; shipment is now eligible for settlement.`
      : `Shipment ${ship.tracking_number} locked as ${holdStatus}.`,
  };
}

/**
 * 9. Global COD Settlement Audit Trail Feed
 */
export async function listVendorCodAuditLogs(db, companyId = 1, { limit = 80, vendorId = null } = {}) {
  await ensureVendorCodSettlementSchema(db);
  let sql = 'SELECT * FROM vendor_cod_settlement_audit_logs WHERE company_id = ?';
  const params = [Number(companyId || 1)];
  if (vendorId) {
    sql += ' AND vendor_id = ?';
    params.push(Number(vendorId));
  }
  sql += ` ORDER BY id DESC LIMIT ${Math.min(200, Math.max(10, Number(limit || 80)))}`;
  const { results } = await db.prepare(sql).bind(...params).all().catch(() => ({ results: [] }));
  return {
    success: true,
    logs: (results || []).map((l) => ({ ...l, metadata: safeJsonParse(l.metadata_json, {}) })),
  };
}
