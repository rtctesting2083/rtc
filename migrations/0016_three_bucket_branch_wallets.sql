-- Migration 0016: Three-Bucket Branch Wallet System (Cloudflare D1 / SQLite)
-- Strictly segregates Security Deposit Wallet, Operational Wallet Balance, and Earning Balance per branch
-- with immutable audit ledger and branch earning payout requests.

CREATE TABLE IF NOT EXISTS branch_wallets (
  branch_id INTEGER PRIMARY KEY,
  company_id INTEGER NOT NULL DEFAULT 1,
  security_deposit_balance REAL NOT NULL DEFAULT 0,
  security_min_required REAL NOT NULL DEFAULT 0,
  operational_wallet_balance REAL NOT NULL DEFAULT 0,
  credit_limit REAL NOT NULL DEFAULT 0,
  earning_balance REAL NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (branch_id) REFERENCES branches(id)
);

CREATE INDEX IF NOT EXISTS idx_branch_wallets_company
  ON branch_wallets(company_id);

CREATE TABLE IF NOT EXISTS branch_wallet_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  transaction_code TEXT UNIQUE NOT NULL,
  company_id INTEGER NOT NULL DEFAULT 1,
  branch_id INTEGER NOT NULL,
  wallet_bucket TEXT NOT NULL CHECK(wallet_bucket IN ('SECURITY_DEPOSIT', 'OPERATIONAL_WALLET', 'EARNING_BALANCE')),
  entry_type TEXT NOT NULL CHECK(entry_type IN ('CREDIT', 'DEBIT')),
  category TEXT NOT NULL CHECK(category IN (
    'SECURITY_DEPOSIT_TOPUP',
    'SECURITY_CLAIM_DEDUCTION',
    'SECURITY_RELEASE_REFUND',
    'WALLET_TOPUP',
    'SHIPMENT_DELIVERY_CHARGE_DEBIT',
    'SHIPMENT_DELIVERY_CHARGE_REFUND',
    'PICKUP_COMMISSION',
    'BOOKING_COMMISSION',
    'DELIVERY_COMMISSION',
    'EARNING_TO_WALLET_TRANSFER',
    'EARNING_PAYOUT_PAID'
  )),
  amount REAL NOT NULL CHECK(amount > 0),
  balance_before REAL NOT NULL,
  balance_after REAL NOT NULL,
  reference_type TEXT,
  reference_id TEXT,
  idempotency_key TEXT UNIQUE,
  remarks TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (branch_id) REFERENCES branches(id)
);

CREATE INDEX IF NOT EXISTS idx_bwt_branch_bucket_created
  ON branch_wallet_transactions(branch_id, wallet_bucket, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bwt_branch_category
  ON branch_wallet_transactions(branch_id, category);

CREATE INDEX IF NOT EXISTS idx_bwt_reference
  ON branch_wallet_transactions(reference_type, reference_id);

CREATE TABLE IF NOT EXISTS branch_earning_payout_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL DEFAULT 1,
  branch_id INTEGER NOT NULL,
  requested_amount REAL NOT NULL CHECK(requested_amount > 0),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING', 'APPROVED', 'PAID', 'REJECTED')),
  payment_reference TEXT,
  admin_remarks TEXT,
  branch_notes TEXT,
  requested_at TEXT NOT NULL DEFAULT (datetime('now')),
  processed_at TEXT,
  FOREIGN KEY (branch_id) REFERENCES branches(id)
);

CREATE INDEX IF NOT EXISTS idx_bepr_branch_status
  ON branch_earning_payout_requests(branch_id, status, requested_at DESC);

CREATE INDEX IF NOT EXISTS idx_bepr_company_status
  ON branch_earning_payout_requests(company_id, status, requested_at DESC);

-- Seed zero-balance three-bucket wallets for all existing branches
INSERT OR IGNORE INTO branch_wallets (branch_id, company_id, security_deposit_balance, security_min_required, operational_wallet_balance, credit_limit, earning_balance)
SELECT id, COALESCE(company_id, 1), 0, 0, 0, 0, 0 FROM branches;
