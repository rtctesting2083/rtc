-- =========================================================================
-- Migration 0021: Multi-Branch Upaya Sender Accounts & Origin Verification
-- Allows R.T.C. Courier Pvt. Ltd. to configure branch-specific Upaya Client
-- API v1 keys (e.g., Kathmandu, Butwal, Pokhara, Biratnagar) so orders
-- dispatched from any Sender Branch are created under that exact origin hub
-- in the Upaya Solution Portal.
-- =========================================================================

CREATE TABLE IF NOT EXISTS upaya_sender_accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  environment TEXT NOT NULL DEFAULT 'PRODUCTION' CHECK (environment IN ('STAGING', 'PRODUCTION')),
  location_id INTEGER NOT NULL,
  branch_name TEXT NOT NULL,
  hub_name TEXT,
  account_label TEXT,
  api_key TEXT NOT NULL,
  verified_from_location_id INTEGER,
  verified_from_branch_name TEXT,
  is_prepaid_account INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  last_verified_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(environment, location_id)
);

CREATE INDEX IF NOT EXISTS idx_upaya_sender_accounts_env_loc
  ON upaya_sender_accounts(environment, location_id, is_active);

CREATE INDEX IF NOT EXISTS idx_upaya_sender_accounts_env_name
  ON upaya_sender_accounts(environment, branch_name);
