-- =========================================================================
-- Migration 0015: Upaya Client API v1 3PL Integration Module
-- R.T.C. Courier Pvt. Ltd. (Cloudflare D1 / SQLite)
-- =========================================================================

-- 1. Integration Settings Table for Upaya Client API v1
CREATE TABLE IF NOT EXISTS integration_upaya_settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  is_enabled INTEGER NOT NULL DEFAULT 0,
  environment TEXT NOT NULL DEFAULT 'STAGING' CHECK (environment IN ('STAGING', 'PRODUCTION')),
  staging_base_url TEXT NOT NULL DEFAULT 'https://staging-api.upaya.com.np/api/v1/client',
  production_base_url TEXT NOT NULL DEFAULT 'https://portal-api.upaya.com.np/api/v1/client',
  staging_api_key TEXT,
  production_api_key TEXT,
  default_service_type_id INTEGER NOT NULL DEFAULT 3, -- 3: Door To Door, 9: Door To Branch, 5: Branch To Branch, 6: Activation, 7: Bulk
  is_prepaid_account INTEGER NOT NULL DEFAULT 0,      -- if 1, enforce cod_amount = 0 on all outbound orders
  webhook_secret_slug TEXT NOT NULL,                  -- Unguessable slug for /api/webhooks/upaya/:slug
  auto_sync_order_status INTEGER NOT NULL DEFAULT 1,
  last_reference_sync_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Seed initial settings row if not present
INSERT OR IGNORE INTO integration_upaya_settings (
  id,
  is_enabled,
  environment,
  staging_base_url,
  production_base_url,
  staging_api_key,
  production_api_key,
  default_service_type_id,
  is_prepaid_account,
  webhook_secret_slug,
  auto_sync_order_status,
  updated_at
) VALUES (
  1,
  0,
  'STAGING',
  'https://staging-api.upaya.com.np/api/v1/client',
  'https://portal-api.upaya.com.np/api/v1/client',
  '',
  '',
  3,
  0,
  'rtc_upaya_sec_' || lower(hex(randomblob(8))),
  1,
  datetime('now')
);

-- 2. Upaya Cached Locations Table (Daily Refreshed Cache from GET /locations)
CREATE TABLE IF NOT EXISTS upaya_cached_locations (
  area_id INTEGER PRIMARY KEY,           -- Upaya areas[].id
  area_name TEXT NOT NULL,
  search_title TEXT,
  location_id INTEGER NOT NULL,          -- Upaya parent location id (used for /order-rates)
  location_name TEXT NOT NULL,
  hub_name TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_upaya_loc_search ON upaya_cached_locations(search_title);
CREATE INDEX IF NOT EXISTS idx_upaya_loc_parent ON upaya_cached_locations(location_id);

-- 3. Upaya Cached Product Categories (Cache from GET /productCategories)
CREATE TABLE IF NOT EXISTS upaya_cached_categories (
  category_id INTEGER PRIMARY KEY,       -- Category key ID (e.g., 1, 2, 5, 15)
  category_name TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 4. Upaya Shipment Links (Tracks dispatched orders, prevents duplicates & handles state machine)
CREATE TABLE IF NOT EXISTS upaya_shipment_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  internal_shipment_id TEXT UNIQUE NOT NULL, -- FK to shipments or vendor_order tracking number/id
  order_reference_id TEXT UNIQUE NOT NULL,   -- Alphanumeric + underscore/space only, max 250 chars
  tracking_code TEXT UNIQUE,                 -- Upaya trackingCode, e.g. KTMURL8303-204512
  upaya_order_id INTEGER,
  order_type TEXT NOT NULL DEFAULT 'delivery_order' CHECK (order_type IN ('delivery_order', 'return_order', 'exchange_order')),
  area_id INTEGER NOT NULL,
  service_type_id INTEGER NOT NULL DEFAULT 3,
  product_category_id INTEGER NOT NULL DEFAULT 1,
  cod_amount REAL NOT NULL DEFAULT 0,
  estimated_delivery_charge REAL NOT NULL DEFAULT 0,
  final_service_charge REAL NOT NULL DEFAULT 0,
  current_status TEXT NOT NULL DEFAULT 'unassigned-pickup', -- Exact hyphenated status slug
  cod_settlement_status TEXT,
  is_final_status INTEGER NOT NULL DEFAULT 0, -- 1 for delivered, returned-to-vendor, cancelled, loss-and-damage, dispose
  raw_details_json TEXT,                      -- Latest raw details, proofs, and comments from /track-order
  last_synced_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_upaya_links_tracking ON upaya_shipment_links(tracking_code);
CREATE INDEX IF NOT EXISTS idx_upaya_links_internal ON upaya_shipment_links(internal_shipment_id);
CREATE INDEX IF NOT EXISTS idx_upaya_links_status ON upaya_shipment_links(current_status);
CREATE INDEX IF NOT EXISTS idx_upaya_links_final ON upaya_shipment_links(is_final_status, last_synced_at);

-- 5. Upaya API & Webhook Audit & Debugging Logs
CREATE TABLE IF NOT EXISTS upaya_api_and_webhook_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK (type IN ('OUTBOUND_API', 'INBOUND_WEBHOOK')),
  endpoint TEXT NOT NULL,
  tracking_code TEXT,
  http_status INTEGER NOT NULL,
  payload_json TEXT,
  error_detail TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_upaya_logs_type ON upaya_api_and_webhook_logs(type);
CREATE INDEX IF NOT EXISTS idx_upaya_logs_status ON upaya_api_and_webhook_logs(http_status);
CREATE INDEX IF NOT EXISTS idx_upaya_logs_tracking ON upaya_api_and_webhook_logs(tracking_code);
CREATE INDEX IF NOT EXISTS idx_upaya_logs_created ON upaya_api_and_webhook_logs(created_at DESC);
