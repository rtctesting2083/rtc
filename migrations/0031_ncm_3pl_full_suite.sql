-- ============================================================================
-- Migration 0031: NCM (Nepal Can Move) 3PL Full Integration & COD Suite
-- R.T.C. Courier Pvt. Ltd. — Cloudflare D1 (SQLite)
-- Zero-disruption additive upgrade bringing NCM 3PL to full parity with
-- Upaya Client API v1 (Environments, Multi-Branch Sender Accounts, Branches
-- Cache, Rate Estimation, 1-Click Dispatch, Live Tracking & Comments,
-- 48h Stale Reconciliation, COD Settlement & Financial Reports, Audit Logs)
-- ============================================================================

-- 1. Extend existing integration_ncm_settings with full environment & policy fields
--    (Legacy columns is_enabled, webhook_secret_token, auto_sync_order_status,
--     auto_sync_cod_charges, ncm_api_token remain 100% preserved)
ALTER TABLE integration_ncm_settings ADD COLUMN environment TEXT NOT NULL DEFAULT 'PRODUCTION';
ALTER TABLE integration_ncm_settings ADD COLUMN staging_base_url TEXT NOT NULL DEFAULT 'https://demo.nepalcanmove.com/api';
ALTER TABLE integration_ncm_settings ADD COLUMN production_base_url TEXT NOT NULL DEFAULT 'https://portal.nepalcanmove.com/api';
ALTER TABLE integration_ncm_settings ADD COLUMN staging_api_token TEXT DEFAULT '';
ALTER TABLE integration_ncm_settings ADD COLUMN production_api_token TEXT DEFAULT '';
ALTER TABLE integration_ncm_settings ADD COLUMN default_delivery_type TEXT NOT NULL DEFAULT 'Door2Door';
ALTER TABLE integration_ncm_settings ADD COLUMN default_from_branch TEXT DEFAULT 'BUTWAL';
ALTER TABLE integration_ncm_settings ADD COLUMN is_prepaid_account INTEGER NOT NULL DEFAULT 0;
ALTER TABLE integration_ncm_settings ADD COLUMN last_reference_sync_at TEXT;

-- Backfill production_api_token from legacy ncm_api_token if already configured
UPDATE integration_ncm_settings
SET production_api_token = ncm_api_token
WHERE (production_api_token IS NULL OR production_api_token = '')
  AND ncm_api_token IS NOT NULL
  AND ncm_api_token != '';

-- 2. NCM Cached Branches Directory (Synced from GET /v2/branches or /v1/branchlist)
CREATE TABLE IF NOT EXISTS ncm_cached_branches (
  branch_name TEXT PRIMARY KEY,
  branch_code TEXT,
  district TEXT,
  municipality TEXT,
  province TEXT,
  phone TEXT,
  areas_covered TEXT,
  is_pickup_branch INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_ncm_branches_district ON ncm_cached_branches(district);
CREATE INDEX IF NOT EXISTS idx_ncm_branches_province ON ncm_cached_branches(province);

-- 3. Multi-Branch NCM Sender Accounts (Per-Branch API Tokens)
CREATE TABLE IF NOT EXISTS ncm_sender_accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  environment TEXT NOT NULL DEFAULT 'PRODUCTION' CHECK (environment IN ('STAGING', 'PRODUCTION')),
  branch_name TEXT NOT NULL,
  account_label TEXT,
  api_token TEXT NOT NULL,
  verified_branch_name TEXT,
  is_prepaid_account INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  last_verified_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(environment, branch_name)
);

CREATE INDEX IF NOT EXISTS idx_ncm_sender_accounts_env_branch
  ON ncm_sender_accounts(environment, branch_name, is_active);

-- 4. NCM Shipment Links (Duplicate-safe tracking, billing & status state machine)
CREATE TABLE IF NOT EXISTS ncm_shipment_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  internal_shipment_id TEXT UNIQUE NOT NULL,
  order_reference_id TEXT UNIQUE NOT NULL,
  ncm_order_id TEXT UNIQUE,
  order_type TEXT NOT NULL DEFAULT 'delivery_order' CHECK (order_type IN ('delivery_order', 'return_order', 'exchange_order')),
  from_branch TEXT NOT NULL DEFAULT 'BUTWAL',
  to_branch TEXT NOT NULL,
  delivery_type TEXT NOT NULL DEFAULT 'Door2Door',
  sender_account_id INTEGER,
  sender_branch_name TEXT,
  cod_amount REAL NOT NULL DEFAULT 0,
  estimated_delivery_charge REAL NOT NULL DEFAULT 0,
  final_delivery_charge REAL NOT NULL DEFAULT 0,
  current_status TEXT NOT NULL DEFAULT 'pickup-order-created',
  cod_settlement_status TEXT,
  is_final_status INTEGER NOT NULL DEFAULT 0,
  return_reason TEXT,
  raw_details_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_synced_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_ncm_links_order_id ON ncm_shipment_links(ncm_order_id);
CREATE INDEX IF NOT EXISTS idx_ncm_links_internal ON ncm_shipment_links(internal_shipment_id);
CREATE INDEX IF NOT EXISTS idx_ncm_links_status ON ncm_shipment_links(current_status);
CREATE INDEX IF NOT EXISTS idx_ncm_links_final ON ncm_shipment_links(is_final_status, last_synced_at);

-- 5. NCM Outbound API & Inbound Webhook Audit Trail
CREATE TABLE IF NOT EXISTS ncm_api_and_webhook_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK (type IN ('OUTBOUND_API', 'INBOUND_WEBHOOK')),
  endpoint TEXT NOT NULL,
  ncm_order_id TEXT,
  http_status INTEGER NOT NULL,
  payload_json TEXT,
  error_detail TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_ncm_api_logs_type ON ncm_api_and_webhook_logs(type);
CREATE INDEX IF NOT EXISTS idx_ncm_api_logs_status ON ncm_api_and_webhook_logs(http_status);
CREATE INDEX IF NOT EXISTS idx_ncm_api_logs_order ON ncm_api_and_webhook_logs(ncm_order_id);
CREATE INDEX IF NOT EXISTS idx_ncm_api_logs_created ON ncm_api_and_webhook_logs(created_at DESC);

-- 6. NCM COD Settlement Requests & Reconciliation Suite
CREATE TABLE IF NOT EXISTS ncm_cod_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_code TEXT UNIQUE NOT NULL,
  ncm_order_ids_json TEXT NOT NULL DEFAULT '[]',
  order_count INTEGER NOT NULL DEFAULT 0,
  total_cod_amount REAL NOT NULL DEFAULT 0,
  total_service_charge REAL NOT NULL DEFAULT 0,
  net_receivable_amount REAL NOT NULL DEFAULT 0,
  sender_account_id INTEGER,
  sender_branch_name TEXT,
  payment_method TEXT DEFAULT 'Bank Transfer',
  bank_name TEXT,
  bank_branch TEXT,
  account_holder_name TEXT,
  account_number TEXT,
  ncm_ticket_ref TEXT,
  notify_via_comments INTEGER NOT NULL DEFAULT 0,
  comment_sync_summary TEXT,
  status TEXT NOT NULL DEFAULT 'requested',
  bank_reference_no TEXT,
  received_amount REAL,
  variance_amount REAL DEFAULT 0,
  settlement_remarks TEXT,
  settled_by TEXT,
  order_snapshot_json TEXT,
  notes TEXT,
  requested_by TEXT,
  settled_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_ncm_cod_requests_status_created
  ON ncm_cod_requests(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ncm_cod_requests_sender
  ON ncm_cod_requests(sender_branch_name, status);

-- 7. NCM COD Persistent Payout Bank / Wallet Profiles
CREATE TABLE IF NOT EXISTS ncm_cod_bank_profiles (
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

CREATE INDEX IF NOT EXISTS idx_ncm_cod_bank_profiles_default
  ON ncm_cod_bank_profiles(is_default DESC, id DESC);

-- 8. Immutable Audit Trail for NCM COD Settlement Requests
CREATE TABLE IF NOT EXISTS ncm_cod_request_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id INTEGER NOT NULL,
  request_code TEXT NOT NULL,
  event_type TEXT NOT NULL,
  description TEXT NOT NULL,
  meta_json TEXT,
  actor TEXT DEFAULT 'Admin',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_ncm_cod_events_req_created
  ON ncm_cod_request_events(request_id, created_at DESC);
