-- =========================================================================
-- Migration 0029: Isolated DHL Express (MyDHL API v3.4.1) Module (D1)
-- R.T.C. Courier Pvt. Ltd. — Strictly Additive Cross-Border Carrier Module
--
-- Zero alterations to existing domestic tables, branch wallets, COD
-- settlements, rider GPS tables, NCM, Upaya, or existing intl_* schemas.
-- =========================================================================

-- 1. DHL Express Carrier Configuration & Feature Flags (Non-secret defaults + optional rotated override)
CREATE TABLE IF NOT EXISTS dhl_settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL UNIQUE DEFAULT 1,
  is_enabled INTEGER NOT NULL DEFAULT 0,
  environment TEXT NOT NULL DEFAULT 'UAT', -- 'UAT' | 'PRODUCTION'
  uat_base_url TEXT NOT NULL DEFAULT 'https://express.api.dhl.com/mydhlapi/test',
  production_base_url TEXT NOT NULL DEFAULT 'https://express.api.dhl.com/mydhlapi',
  api_version TEXT NOT NULL DEFAULT '3.4.1',
  default_shipper_account TEXT,
  default_payer_account TEXT,
  default_duties_account TEXT,
  default_origin_country TEXT NOT NULL DEFAULT 'NP',
  default_origin_city TEXT NOT NULL DEFAULT 'Kathmandu',
  default_origin_postal_code TEXT DEFAULT '',
  default_incoterm TEXT NOT NULL DEFAULT 'DAP',
  default_unit_of_measurement TEXT NOT NULL DEFAULT 'metric',
  default_label_format TEXT NOT NULL DEFAULT 'PDF',
  default_label_template TEXT NOT NULL DEFAULT 'ECOM26_84_001',
  default_invoice_template TEXT NOT NULL DEFAULT 'COMMERCIAL_INVOICE_P_10',
  enable_plt_by_default INTEGER NOT NULL DEFAULT 1,
  allow_branch_portal INTEGER NOT NULL DEFAULT 1,
  allow_vendor_portal INTEGER NOT NULL DEFAULT 1,
  plugin_name TEXT NOT NULL DEFAULT 'RTCCourierMyDHL',
  plugin_version TEXT NOT NULL DEFAULT '3.4.1',
  shipping_system_name TEXT NOT NULL DEFAULT 'RTCCourierSaaS',
  shipping_system_version TEXT NOT NULL DEFAULT '1.0.0',
  tpv_headers_json TEXT, -- Optional 3PV* header configuration JSON
  credential_source TEXT NOT NULL DEFAULT 'ENV', -- 'ENV' (recommended) | 'ENV_WITH_DB_FALLBACK'
  -- Optional encrypted/rotated override fields (only used if ENV vars are absent; never returned in API responses)
  override_api_key TEXT,
  override_api_secret TEXT,
  last_password_rotated_at TEXT,
  last_health_check_at TEXT,
  last_health_check_status TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. DHL Express Shipments (Isolated from domestic `shipments` & lean for fast list queries)
CREATE TABLE IF NOT EXISTS dhl_shipments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL DEFAULT 1,
  environment TEXT NOT NULL DEFAULT 'UAT',
  shipment_tracking_number TEXT NOT NULL UNIQUE, -- DHL 10-digit Waybill / AWB
  intl_shipment_awb TEXT, -- Optional soft reference to `intl_shipments.intl_awb_number`
  source_portal TEXT NOT NULL DEFAULT 'ADMIN',
  origin_branch_id INTEGER,
  vendor_id INTEGER,
  product_code TEXT NOT NULL,
  local_product_code TEXT,
  product_name TEXT,
  shipper_account_number TEXT,
  incoterm TEXT,
  is_customs_declarable INTEGER NOT NULL DEFAULT 1,
  plt_enabled INTEGER NOT NULL DEFAULT 0,
  shipper_name TEXT NOT NULL,
  shipper_company TEXT,
  shipper_country_code TEXT NOT NULL DEFAULT 'NP',
  shipper_city TEXT NOT NULL,
  shipper_postal_code TEXT,
  receiver_name TEXT NOT NULL,
  receiver_company TEXT,
  receiver_country_code TEXT NOT NULL,
  receiver_city TEXT NOT NULL,
  receiver_postal_code TEXT,
  receiver_phone TEXT,
  receiver_email TEXT,
  description TEXT NOT NULL,
  declared_value REAL DEFAULT 0,
  declared_value_currency TEXT DEFAULT 'USD',
  total_weight REAL NOT NULL DEFAULT 0,
  unit_of_measurement TEXT NOT NULL DEFAULT 'metric',
  pieces_count INTEGER NOT NULL DEFAULT 1,
  packages_json TEXT, -- Lightweight JSON array of piece IDs, weights, dims
  dispatch_confirmation_number TEXT,
  estimated_delivery_date TEXT,
  total_price REAL,
  total_price_currency TEXT,
  tracking_status TEXT NOT NULL DEFAULT 'BOOKED',
  last_event_code TEXT,
  last_event_description TEXT,
  last_event_location TEXT,
  last_event_at TEXT,
  warnings_json TEXT,
  request_summary_json TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_dhl_shipments_company_env ON dhl_shipments (company_id, environment, id DESC);
CREATE INDEX IF NOT EXISTS idx_dhl_shipments_tracking ON dhl_shipments (shipment_tracking_number);
CREATE INDEX IF NOT EXISTS idx_dhl_shipments_intl_link ON dhl_shipments (intl_shipment_awb);
CREATE INDEX IF NOT EXISTS idx_dhl_shipments_portal_scope ON dhl_shipments (company_id, source_portal, origin_branch_id, vendor_id);

-- 3. DHL Shipment Documents & Labels (Separated from `dhl_shipments` to prevent list query bloat)
CREATE TABLE IF NOT EXISTS dhl_shipment_documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL DEFAULT 1,
  dhl_shipment_id INTEGER,
  shipment_tracking_number TEXT NOT NULL,
  document_type TEXT NOT NULL, -- 'label' | 'waybillDoc' | 'invoice' | 'receipt' | 'epod' | 'plt_upload' | 'customs'
  image_format TEXT NOT NULL DEFAULT 'PDF', -- 'PDF' | 'ZPL' | 'EPL' | 'LP2' | 'PNG' | 'TIFF'
  file_name TEXT,
  content_base64 TEXT NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  source_endpoint TEXT, -- 'POST /shipments' | 'GET /get-image' | 'GET /proof-of-delivery' | 'PATCH /upload-image'
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (dhl_shipment_id) REFERENCES dhl_shipments(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_dhl_docs_tracking ON dhl_shipment_documents (shipment_tracking_number, document_type);
CREATE INDEX IF NOT EXISTS idx_dhl_docs_shipment_id ON dhl_shipment_documents (dhl_shipment_id);

-- 4. DHL Pickups (Standalone & shipment-linked pickup schedules)
CREATE TABLE IF NOT EXISTS dhl_pickups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL DEFAULT 1,
  environment TEXT NOT NULL DEFAULT 'UAT',
  dispatch_confirmation_number TEXT NOT NULL UNIQUE,
  shipment_tracking_number TEXT,
  shipper_account_number TEXT,
  planned_pickup_datetime TEXT NOT NULL,
  close_time TEXT,
  location TEXT,
  pickup_country_code TEXT NOT NULL DEFAULT 'NP',
  pickup_city TEXT NOT NULL,
  pickup_postal_code TEXT,
  pickup_address TEXT,
  contact_name TEXT,
  contact_phone TEXT,
  status TEXT NOT NULL DEFAULT 'SCHEDULED', -- 'SCHEDULED' | 'UPDATED' | 'CANCELLED'
  cancel_reason TEXT,
  response_json TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_dhl_pickups_company ON dhl_pickups (company_id, environment, id DESC);
CREATE INDEX IF NOT EXISTS idx_dhl_pickups_conf ON dhl_pickups (dispatch_confirmation_number);

-- 5. DHL API Audit & Error Logs (Never stores Basic Auth headers or secrets)
CREATE TABLE IF NOT EXISTS dhl_api_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL DEFAULT 1,
  environment TEXT NOT NULL DEFAULT 'UAT',
  operation TEXT NOT NULL,
  http_method TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  message_reference TEXT,
  tracking_number TEXT,
  http_status INTEGER,
  success INTEGER NOT NULL DEFAULT 0,
  dhl_error_code TEXT,
  error_summary TEXT,
  warnings_json TEXT,
  duration_ms INTEGER,
  request_excerpt TEXT,
  response_excerpt TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_dhl_logs_company_time ON dhl_api_logs (company_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_dhl_logs_tracking ON dhl_api_logs (tracking_number);
