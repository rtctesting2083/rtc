-- =========================================================================
-- Migration 0022: Vendor Edit Requests (Branch -> Admin Approval Workflow)
-- Enforces edit lock on Admin-verified vendor accounts for Branch Portal
-- users and tracks structured edit requests for Head Office Admin review.
-- =========================================================================

CREATE TABLE IF NOT EXISTS vendor_edit_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL DEFAULT 1,
  vendor_id INTEGER NOT NULL,
  vendor_name TEXT NOT NULL,
  vendor_code TEXT,
  branch_id INTEGER NOT NULL,
  branch_name TEXT NOT NULL,
  requested_by TEXT,
  reason TEXT NOT NULL,
  proposed_changes_json TEXT NOT NULL,
  current_snapshot_json TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_remarks TEXT,
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_vendor_edit_requests_company_status
  ON vendor_edit_requests(company_id, status, id DESC);

CREATE INDEX IF NOT EXISTS idx_vendor_edit_requests_vendor_status
  ON vendor_edit_requests(vendor_id, status);

CREATE INDEX IF NOT EXISTS idx_vendor_edit_requests_branch_status
  ON vendor_edit_requests(branch_id, status);
