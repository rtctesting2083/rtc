-- Migration 0024: All Shipments Comments Management & Chronological Tracking Events
-- Non-disruptive normalized tables with fast search/timeline indexes and legacy order_comments bridge.

CREATE TABLE IF NOT EXISTS shipment_comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL DEFAULT 1,
  shipment_id TEXT NOT NULL,
  tracking_code TEXT,
  author_role TEXT NOT NULL DEFAULT 'ADMIN' CHECK (author_role IN ('ADMIN', 'BRANCH', 'VENDOR', 'RIDER', 'SYSTEM', 'EXTERNAL_3PL')),
  author_id TEXT,
  author_name TEXT NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'SHARED_PORTAL' CHECK (visibility IN ('INTERNAL_ADMIN', 'SHARED_PORTAL', 'EXTERNAL_3PL_SYNC')),
  comment_type TEXT NOT NULL DEFAULT 'GENERAL' CHECK (comment_type IN ('GENERAL', 'DELIVERY_INSTRUCTION', 'ADDRESS_ISSUE', 'COD_QUERY', 'RETURN_FOLLOWUP', 'ESCALATION')),
  message TEXT NOT NULL,
  is_pinned INTEGER NOT NULL DEFAULT 0,
  is_resolved INTEGER NOT NULL DEFAULT 0,
  resolved_by TEXT,
  resolved_at TEXT,
  is_deleted INTEGER NOT NULL DEFAULT 0,
  deleted_by TEXT,
  deleted_at TEXT,
  synced_to_3pl INTEGER NOT NULL DEFAULT 0,
  external_source TEXT,
  legacy_order_comment_id INTEGER UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_shipment_comments_ship_created
  ON shipment_comments(shipment_id, created_at);

CREATE INDEX IF NOT EXISTS idx_shipment_comments_tracking
  ON shipment_comments(tracking_code);

CREATE INDEX IF NOT EXISTS idx_shipment_comments_resolved_pinned
  ON shipment_comments(is_resolved, is_pinned);

CREATE INDEX IF NOT EXISTS idx_shipment_comments_company_active
  ON shipment_comments(company_id, is_deleted, created_at DESC);

CREATE TABLE IF NOT EXISTS shipment_tracking_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL DEFAULT 1,
  shipment_id TEXT NOT NULL,
  tracking_code TEXT,
  status_code TEXT NOT NULL,
  status_label TEXT NOT NULL,
  hub_or_location TEXT,
  actor_name TEXT,
  remarks TEXT,
  source TEXT NOT NULL DEFAULT 'INTERNAL' CHECK (source IN ('INTERNAL', 'RIDER_APP', 'WEBHOOK', 'API_SYNC', 'ADMIN')),
  event_time TEXT NOT NULL DEFAULT (datetime('now')),
  event_fingerprint TEXT UNIQUE
);

CREATE INDEX IF NOT EXISTS idx_shipment_tracking_events_ship_time
  ON shipment_tracking_events(shipment_id, event_time);

CREATE INDEX IF NOT EXISTS idx_shipment_tracking_events_tracking
  ON shipment_tracking_events(tracking_code);

-- Non-destructive backfill of any existing legacy order_comments into shipment_comments
INSERT OR IGNORE INTO shipment_comments (
  company_id, shipment_id, tracking_code, author_role, author_id, author_name,
  visibility, comment_type, message, is_pinned, is_resolved, synced_to_3pl,
  external_source, legacy_order_comment_id, created_at
)
SELECT
  COALESCE(oc.company_id, 1),
  COALESCE(CAST(oc.shipment_id AS TEXT), oc.tracking_number),
  oc.tracking_number,
  CASE
    WHEN LOWER(COALESCE(oc.external_source, '')) LIKE '%upaya%' OR LOWER(COALESCE(oc.external_source, '')) LIKE '%3pl%' THEN 'EXTERNAL_3PL'
    WHEN UPPER(COALESCE(oc.author_type, '')) IN ('ADMIN', 'BRANCH', 'VENDOR', 'RIDER', 'SYSTEM', 'EXTERNAL_3PL') THEN UPPER(oc.author_type)
    ELSE 'ADMIN'
  END,
  CASE WHEN oc.author_id IS NOT NULL THEN CAST(oc.author_id AS TEXT) ELSE NULL END,
  COALESCE(NULLIF(TRIM(oc.author_name), ''), 'Staff'),
  CASE
    WHEN LOWER(COALESCE(oc.external_source, '')) LIKE '%upaya%' THEN 'EXTERNAL_3PL_SYNC'
    ELSE 'SHARED_PORTAL'
  END,
  'GENERAL',
  oc.comment,
  0,
  0,
  CASE WHEN LOWER(COALESCE(oc.external_source, '')) LIKE '%upaya%' THEN 1 ELSE 0 END,
  oc.external_source,
  oc.id,
  COALESCE(oc.created_at, datetime('now'))
FROM order_comments oc
WHERE oc.comment IS NOT NULL AND TRIM(oc.comment) != '';
