-- Migration 0026: Branch Online Presence Tracking for Admin "Branch Support Chat"
-- Tracks lightweight branch heartbeat timestamps and explicit logout state with low D1 write overhead.

CREATE TABLE IF NOT EXISTS branch_presence (
  branch_id INTEGER PRIMARY KEY,
  company_id INTEGER NOT NULL DEFAULT 1,
  last_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
  active_user_name TEXT,
  is_explicitly_offline INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_branch_presence_last_seen
  ON branch_presence (last_seen_at, is_explicitly_offline);

CREATE INDEX IF NOT EXISTS idx_branch_presence_company_online
  ON branch_presence (company_id, is_explicitly_offline, last_seen_at DESC);
