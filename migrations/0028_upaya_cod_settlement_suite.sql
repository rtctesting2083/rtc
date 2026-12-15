-- ============================================================================
-- Migration 0028: Complete Upaya COD Settlement & Reconciliation Suite
-- R.T.C. Courier Pvt. Ltd. — Cloudflare D1 (SQLite)
-- Zero-disruption additive schema for Upaya Client API v1 COD Requests
-- ============================================================================

-- 1. Ensure base upaya_cod_requests exists (safe for fresh environments)
CREATE TABLE IF NOT EXISTS upaya_cod_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_code TEXT UNIQUE NOT NULL,
  tracking_codes_json TEXT NOT NULL DEFAULT '[]',
  order_count INTEGER NOT NULL DEFAULT 0,
  total_cod_amount REAL NOT NULL DEFAULT 0,
  total_service_charge REAL NOT NULL DEFAULT 0,
  net_receivable_amount REAL NOT NULL DEFAULT 0,
  bank_name TEXT,
  bank_branch TEXT,
  account_holder_name TEXT,
  account_number TEXT,
  upaya_ticket_ref TEXT,
  notify_via_comments INTEGER NOT NULL DEFAULT 0,
  comment_sync_summary TEXT,
  status TEXT NOT NULL DEFAULT 'requested',
  notes TEXT,
  requested_by TEXT,
  settled_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. Extend upaya_cod_requests with multi-branch, reconciliation & audit columns
-- (Handled idempotently by ensureUpayaTables at runtime as well)
ALTER TABLE upaya_cod_requests ADD COLUMN sender_account_id INTEGER;
ALTER TABLE upaya_cod_requests ADD COLUMN sender_branch_name TEXT;
ALTER TABLE upaya_cod_requests ADD COLUMN payment_method TEXT DEFAULT 'Bank Transfer';
ALTER TABLE upaya_cod_requests ADD COLUMN bank_reference_no TEXT;
ALTER TABLE upaya_cod_requests ADD COLUMN received_amount REAL;
ALTER TABLE upaya_cod_requests ADD COLUMN variance_amount REAL DEFAULT 0;
ALTER TABLE upaya_cod_requests ADD COLUMN settlement_remarks TEXT;
ALTER TABLE upaya_cod_requests ADD COLUMN settled_by TEXT;
ALTER TABLE upaya_cod_requests ADD COLUMN order_snapshot_json TEXT;

-- 3. Persistent Payout Bank / Wallet Profiles (Shared across all Admin devices)
CREATE TABLE IF NOT EXISTS upaya_cod_bank_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  label TEXT NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'Bank Transfer',
  bank_name TEXT,
  bank_branch TEXT,
  account_holder_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  sender_branch_name TEXT,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 4. Immutable Audit Log for every Upaya COD Settlement Request
CREATE TABLE IF NOT EXISTS upaya_cod_request_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id INTEGER NOT NULL,
  request_code TEXT NOT NULL,
  event_type TEXT NOT NULL,
  description TEXT NOT NULL,
  meta_json TEXT,
  actor TEXT DEFAULT 'Admin',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 5. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_upaya_cod_requests_status_created
  ON upaya_cod_requests(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_upaya_cod_requests_sender
  ON upaya_cod_requests(sender_branch_name, status);

CREATE INDEX IF NOT EXISTS idx_upaya_cod_events_req_created
  ON upaya_cod_request_events(request_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_upaya_cod_bank_profiles_default
  ON upaya_cod_bank_profiles(is_default DESC, id DESC);
