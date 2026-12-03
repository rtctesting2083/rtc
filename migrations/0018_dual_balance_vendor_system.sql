-- Migration 0018: Ledger-Backed Dual-Balance Vendor System
-- Strictly segregates Vendor Wallet Balance (delivery charges) and Vendor COD Balance (collected COD cash)
-- with immutable audit ledger and atomic COD settlement payout requests.

CREATE TABLE IF NOT EXISTS vendor_balances (
  vendor_id INTEGER PRIMARY KEY,
  company_id INTEGER NOT NULL DEFAULT 1,
  wallet_balance REAL NOT NULL DEFAULT 0,
  credit_limit REAL NOT NULL DEFAULT 0,
  cod_available_balance REAL NOT NULL DEFAULT 0,
  cod_locked_balance REAL NOT NULL DEFAULT 0,
  cod_settled_total REAL NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_vendor_balances_company
  ON vendor_balances (company_id);

CREATE TABLE IF NOT EXISTS vendor_balance_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entry_code TEXT UNIQUE NOT NULL,
  company_id INTEGER NOT NULL DEFAULT 1,
  vendor_id INTEGER NOT NULL,
  balance_type TEXT NOT NULL CHECK (balance_type IN ('WALLET_BALANCE', 'COD_BALANCE')),
  direction TEXT NOT NULL CHECK (direction IN ('CREDIT', 'DEBIT')),
  reason_code TEXT NOT NULL CHECK (reason_code IN (
    'WALLET_TOPUP',
    'SHIPMENT_DELIVERY_CHARGE_DEBIT',
    'SHIPMENT_DELIVERY_CHARGE_REFUND',
    'COD_COLLECTED',
    'COD_TO_WALLET_TRANSFER',
    'COD_PAYOUT_LOCK',
    'COD_PAYOUT_SETTLED',
    'COD_PAYOUT_RELEASED',
    'ADMIN_ADJUSTMENT'
  )),
  amount REAL NOT NULL,
  balance_before REAL NOT NULL,
  balance_after REAL NOT NULL,
  shipment_id TEXT,
  reference_id TEXT,
  idempotency_key TEXT UNIQUE,
  remarks TEXT,
  created_by TEXT,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_vbl_vendor_created
  ON vendor_balance_ledger (vendor_id, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_vbl_vendor_type
  ON vendor_balance_ledger (vendor_id, balance_type, reason_code, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_vbl_shipment
  ON vendor_balance_ledger (shipment_id, reason_code);

CREATE TABLE IF NOT EXISTS vendor_cod_settlement_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_code TEXT UNIQUE NOT NULL,
  company_id INTEGER NOT NULL DEFAULT 1,
  vendor_id INTEGER NOT NULL,
  requested_cod_amount REAL NOT NULL,
  payout_method TEXT NOT NULL DEFAULT 'BANK_TRANSFER',
  payout_details_json TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'PAID', 'REJECTED')),
  payment_reference TEXT,
  vendor_notes TEXT,
  admin_remarks TEXT,
  requested_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  processed_at DATETIME
);

CREATE INDEX IF NOT EXISTS idx_vcsr_vendor_status
  ON vendor_cod_settlement_requests (vendor_id, status, requested_at DESC);

CREATE INDEX IF NOT EXISTS idx_vcsr_company_status
  ON vendor_cod_settlement_requests (company_id, status, requested_at DESC);

-- Seed vendor_balances for all existing vendors
INSERT OR IGNORE INTO vendor_balances (
  vendor_id, company_id, wallet_balance, credit_limit, cod_available_balance, cod_locked_balance, cod_settled_total, updated_at
)
SELECT
  v.id,
  COALESCE(v.company_id, 1),
  0,
  0,
  0,
  0,
  0,
  datetime('now')
FROM vendors v;
