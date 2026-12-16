-- =========================================================================
-- Migration 0030: Vendor COD Payment Settlement Engine (Cloudflare D1)
-- R.T.C. Courier Pvt. Ltd. — Strictly Additive, Immutable Audit Trail
--
-- Zero alterations to existing shipments, orders, branch wallets,
-- cod_settlements, cod_payout_requests, or accounting schemas.
-- =========================================================================

-- 1. Vendor COD Settlement Batches (Immutable Payout Header + Financial Snapshot)
CREATE TABLE IF NOT EXISTS vendor_cod_settlement_batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL DEFAULT 1,
  settlement_code TEXT NOT NULL UNIQUE,           -- e.g. VCS-202612-0001
  idempotency_key TEXT NOT NULL UNIQUE,           -- Prevents duplicate batches on retries/double-clicks
  vendor_id INTEGER NOT NULL,
  vendor_name TEXT NOT NULL,
  vendor_phone TEXT,
  vendor_bank_json TEXT,                          -- Snapshot of vendor bank/wallet details at payout time
  branch_id INTEGER,                              -- Vendor's home branch (if any)
  paying_branch_id INTEGER,                       -- Branch / HQ executing payout
  paying_branch_name TEXT,
  paying_account_label TEXT,                      -- Bank account / cash drawer / wallet source label
  status TEXT NOT NULL DEFAULT 'SETTLED',         -- 'SETTLED' | 'REVERSED'
  shipments_count INTEGER NOT NULL DEFAULT 0,
  gross_cod_total REAL NOT NULL DEFAULT 0,
  delivery_fee_total REAL NOT NULL DEFAULT 0,
  cod_handling_fee_total REAL NOT NULL DEFAULT 0,
  other_deductions_total REAL NOT NULL DEFAULT 0,
  adjustments_total REAL NOT NULL DEFAULT 0,      -- Net signed sum of shipment + batch adjustments
  batch_adjustment_amount REAL NOT NULL DEFAULT 0,
  batch_adjustment_reason TEXT,
  net_payable_total REAL NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'BANK_TRANSFER', -- 'BANK_TRANSFER' | 'MOBILE_WALLET_QR' | 'CASH' | 'WALLET_CREDIT'
  payment_reference TEXT,
  payout_date TEXT NOT NULL,
  notes TEXT,
  legacy_settlement_id INTEGER,                   -- Soft link to mirrored `cod_settlements.id` row
  wallet_ledger_entry_code TEXT,                  -- Populated if payment_method = 'WALLET_CREDIT'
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
);

CREATE INDEX IF NOT EXISTS idx_vcs_batches_company_date ON vendor_cod_settlement_batches (company_id, settled_at DESC);
CREATE INDEX IF NOT EXISTS idx_vcs_batches_vendor ON vendor_cod_settlement_batches (company_id, vendor_id, status);
CREATE INDEX IF NOT EXISTS idx_vcs_batches_branch ON vendor_cod_settlement_batches (company_id, branch_id, status);
CREATE INDEX IF NOT EXISTS idx_vcs_batches_method ON vendor_cod_settlement_batches (company_id, payment_method);

-- 2. Settlement Line Items (Immutable Shipment-Level Snapshot + Single-Payout DB Lock)
CREATE TABLE IF NOT EXISTS vendor_cod_settlement_items (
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
  is_active INTEGER NOT NULL DEFAULT 1,           -- 1 = active/settled, 0 = released via batch reversal
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (batch_id) REFERENCES vendor_cod_settlement_batches(id) ON DELETE CASCADE
);

-- DB-Level Double-Settlement Lock: a shipment can belong to AT MOST ONE active settlement item
CREATE UNIQUE INDEX IF NOT EXISTS uq_vcs_active_shipment
  ON vendor_cod_settlement_items (shipment_id)
  WHERE is_active = 1;

CREATE INDEX IF NOT EXISTS idx_vcs_items_batch ON vendor_cod_settlement_items (batch_id);
CREATE INDEX IF NOT EXISTS idx_vcs_items_vendor ON vendor_cod_settlement_items (company_id, vendor_id, is_active);

-- 3. Disputed / Unverified / On-Hold COD Shipment Locks
CREATE TABLE IF NOT EXISTS vendor_cod_shipment_holds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL DEFAULT 1,
  shipment_id INTEGER NOT NULL UNIQUE,
  tracking_number TEXT,
  vendor_id INTEGER NOT NULL,
  hold_status TEXT NOT NULL DEFAULT 'ON_HOLD',    -- 'ON_HOLD' | 'DISPUTED' | 'UNVERIFIED' | 'RELEASED'
  reason TEXT NOT NULL,
  flagged_by_name TEXT NOT NULL,
  flagged_by_role TEXT,
  flagged_at TEXT NOT NULL DEFAULT (datetime('now')),
  released_by_name TEXT,
  released_at TEXT,
  release_note TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_vcs_holds_vendor_status ON vendor_cod_shipment_holds (company_id, vendor_id, hold_status);

-- 4. Append-Only COD Settlement Audit Trail
CREATE TABLE IF NOT EXISTS vendor_cod_settlement_audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL DEFAULT 1,
  batch_id INTEGER,
  settlement_code TEXT,
  vendor_id INTEGER,
  shipment_id INTEGER,
  action TEXT NOT NULL,                           -- 'BATCH_SETTLED' | 'BATCH_REVERSED' | 'HOLD_PLACED' | 'HOLD_RELEASED'
  actor_user_id INTEGER,
  actor_name TEXT NOT NULL,
  actor_role TEXT,
  summary TEXT NOT NULL,
  metadata_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_vcs_audit_company ON vendor_cod_settlement_audit_logs (company_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_vcs_audit_batch ON vendor_cod_settlement_audit_logs (batch_id, id DESC);
