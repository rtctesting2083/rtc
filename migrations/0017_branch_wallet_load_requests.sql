-- Migration 0017: Branch Operational Wallet Load Balance Requests
-- Supports Branch Portal Load Balance submissions (Bank/QR/eSewa/Khalti/ConnectIPS/Cash + receipt)
-- and atomic Admin approval crediting operational_wallet_balance (WALLET_TOPUP).

CREATE TABLE IF NOT EXISTS branch_wallet_load_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL DEFAULT 1,
  branch_id INTEGER NOT NULL,
  amount REAL NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'Bank Transfer',
  reference_no TEXT,
  receipt_url TEXT,
  branch_notes TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  admin_remarks TEXT,
  transaction_code TEXT,
  requested_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  processed_at DATETIME
);

CREATE INDEX IF NOT EXISTS idx_bw_load_req_branch_status
  ON branch_wallet_load_requests (branch_id, status, requested_at DESC);

CREATE INDEX IF NOT EXISTS idx_bw_load_req_company_status
  ON branch_wallet_load_requests (company_id, status, requested_at DESC);
