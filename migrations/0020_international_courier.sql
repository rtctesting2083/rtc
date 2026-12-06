-- =========================================================================
-- Migration 0020: Isolated International Courier Module (Cloudflare D1)
-- R.T.C. Courier Pvt. Ltd. — Non-Disruptive Cross-Border Logistics
-- =========================================================================

-- 1. Destination Countries & Rate Zones
CREATE TABLE IF NOT EXISTS intl_countries_and_zones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL DEFAULT 1,
  country_code TEXT NOT NULL UNIQUE,
  country_name TEXT NOT NULL,
  zone_code TEXT NOT NULL,
  service_tier TEXT NOT NULL DEFAULT 'STANDARD_AIR',
  estimated_transit_days TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_intl_countries_zone ON intl_countries_and_zones (zone_code, is_active);
CREATE INDEX IF NOT EXISTS idx_intl_countries_active ON intl_countries_and_zones (is_active, country_name);

-- 2. Weight-Slab & Volumetric Pricing Rate Cards
CREATE TABLE IF NOT EXISTS intl_rate_cards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL DEFAULT 1,
  zone_code TEXT NOT NULL,
  service_tier TEXT NOT NULL,
  base_weight_kg REAL NOT NULL DEFAULT 0.5,
  base_rate_npr REAL NOT NULL,
  extra_slab_kg REAL NOT NULL DEFAULT 0.5,
  extra_slab_rate_npr REAL NOT NULL,
  volumetric_divisor REAL NOT NULL DEFAULT 5000,
  fuel_surcharge_pct REAL NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(company_id, zone_code, service_tier)
);

CREATE INDEX IF NOT EXISTS idx_intl_rates_lookup ON intl_rate_cards (zone_code, service_tier, is_active);

-- 3. International Shipments (Isolated from domestic `shipments` table)
CREATE TABLE IF NOT EXISTS intl_shipments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL DEFAULT 1,
  intl_awb_number TEXT NOT NULL UNIQUE,
  shipment_mode TEXT NOT NULL DEFAULT 'INTERNATIONAL',
  source_portal TEXT NOT NULL DEFAULT 'ADMIN',
  origin_branch_id INTEGER,
  vendor_id INTEGER,
  shipper_name TEXT NOT NULL,
  shipper_phone TEXT NOT NULL,
  shipper_address TEXT NOT NULL,
  receiver_name TEXT NOT NULL,
  receiver_phone TEXT NOT NULL,
  receiver_email TEXT,
  destination_country_code TEXT NOT NULL,
  receiver_city TEXT NOT NULL,
  receiver_postal_code TEXT,
  receiver_address TEXT NOT NULL,
  service_tier TEXT NOT NULL DEFAULT 'STANDARD_AIR',
  content_description TEXT NOT NULL,
  hs_code TEXT,
  declared_value_npr REAL NOT NULL DEFAULT 0,
  currency_code TEXT NOT NULL DEFAULT 'NPR',
  actual_weight_kg REAL NOT NULL,
  length_cm REAL,
  width_cm REAL,
  height_cm REAL,
  volumetric_weight_kg REAL NOT NULL DEFAULT 0,
  chargeable_weight_kg REAL NOT NULL,
  base_charge_npr REAL NOT NULL DEFAULT 0,
  extra_weight_charge_npr REAL NOT NULL DEFAULT 0,
  fuel_surcharge_npr REAL NOT NULL DEFAULT 0,
  calculated_charge_npr REAL NOT NULL,
  carrier_partner TEXT,
  external_awb TEXT,
  status TEXT NOT NULL DEFAULT 'BOOKED',
  wallet_deducted INTEGER NOT NULL DEFAULT 0,
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (destination_country_code) REFERENCES intl_countries_and_zones(country_code)
);

CREATE INDEX IF NOT EXISTS idx_intl_shipments_awb ON intl_shipments (intl_awb_number);
CREATE INDEX IF NOT EXISTS idx_intl_shipments_portal_scope ON intl_shipments (company_id, source_portal, origin_branch_id, vendor_id);
CREATE INDEX IF NOT EXISTS idx_intl_shipments_status ON intl_shipments (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_intl_shipments_country ON intl_shipments (destination_country_code);

-- 4. International Tracking & Customs Timeline Events
CREATE TABLE IF NOT EXISTS intl_shipment_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  intl_shipment_id INTEGER NOT NULL,
  status TEXT NOT NULL,
  location_label TEXT NOT NULL,
  remarks TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (intl_shipment_id) REFERENCES intl_shipments(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_intl_events_shipment ON intl_shipment_events (intl_shipment_id, id);

-- =========================================================================
-- Seed Data: Major Nepal Cross-Border Destination Corridors & Zones
-- =========================================================================
INSERT OR IGNORE INTO intl_countries_and_zones (company_id, country_code, country_name, zone_code, service_tier, estimated_transit_days, is_active) VALUES
  (1, 'IN', 'India', 'ZONE_1', 'STANDARD_AIR', '3-5 business days', 1),
  (1, 'BD', 'Bangladesh', 'ZONE_1', 'STANDARD_AIR', '4-6 business days', 1),
  (1, 'AE', 'United Arab Emirates (UAE)', 'ZONE_2', 'EXPRESS_AIR', '4-6 business days', 1),
  (1, 'QA', 'Qatar', 'ZONE_2', 'EXPRESS_AIR', '4-6 business days', 1),
  (1, 'SA', 'Saudi Arabia', 'ZONE_2', 'STANDARD_AIR', '5-7 business days', 1),
  (1, 'KW', 'Kuwait', 'ZONE_2', 'STANDARD_AIR', '5-7 business days', 1),
  (1, 'MY', 'Malaysia', 'ZONE_2', 'STANDARD_AIR', '5-7 business days', 1),
  (1, 'SG', 'Singapore', 'ZONE_2', 'EXPRESS_AIR', '4-6 business days', 1),
  (1, 'JP', 'Japan', 'ZONE_3', 'EXPRESS_AIR', '5-8 business days', 1),
  (1, 'KR', 'South Korea', 'ZONE_3', 'STANDARD_AIR', '5-8 business days', 1),
  (1, 'GB', 'United Kingdom', 'ZONE_3', 'EXPRESS_AIR', '5-8 business days', 1),
  (1, 'DE', 'Germany', 'ZONE_3', 'STANDARD_AIR', '6-9 business days', 1),
  (1, 'FR', 'France', 'ZONE_3', 'STANDARD_AIR', '6-9 business days', 1),
  (1, 'AU', 'Australia', 'ZONE_4', 'EXPRESS_AIR', '6-9 business days', 1),
  (1, 'US', 'United States', 'ZONE_4', 'EXPRESS_AIR', '6-10 business days', 1),
  (1, 'CA', 'Canada', 'ZONE_4', 'STANDARD_AIR', '7-10 business days', 1);

-- =========================================================================
-- Seed Data: Weight-Slab & Volumetric Pricing Rate Cards (NPR)
-- =========================================================================
INSERT OR IGNORE INTO intl_rate_cards (company_id, zone_code, service_tier, base_weight_kg, base_rate_npr, extra_slab_kg, extra_slab_rate_npr, volumetric_divisor, fuel_surcharge_pct, is_active) VALUES
  -- ZONE_1 (South Asia: India, Bangladesh)
  (1, 'ZONE_1', 'EXPRESS_AIR', 0.5, 1800, 0.5, 450, 5000, 8, 1),
  (1, 'ZONE_1', 'STANDARD_AIR', 0.5, 1350, 0.5, 350, 5000, 5, 1),
  (1, 'ZONE_1', 'CARGO', 5.0, 4200, 1.0, 550, 5000, 5, 1),
  -- ZONE_2 (Gulf / Middle East & SE Asia: UAE, Qatar, Saudi, Malaysia, Singapore)
  (1, 'ZONE_2', 'EXPRESS_AIR', 0.5, 3200, 0.5, 850, 5000, 10, 1),
  (1, 'ZONE_2', 'STANDARD_AIR', 0.5, 2500, 0.5, 680, 5000, 8, 1),
  (1, 'ZONE_2', 'CARGO', 5.0, 8500, 1.0, 1250, 5000, 8, 1),
  -- ZONE_3 (Europe & East Asia: UK, Germany, France, Japan, South Korea)
  (1, 'ZONE_3', 'EXPRESS_AIR', 0.5, 4500, 0.5, 1150, 5000, 12, 1),
  (1, 'ZONE_3', 'STANDARD_AIR', 0.5, 3600, 0.5, 920, 5000, 10, 1),
  (1, 'ZONE_3', 'CARGO', 5.0, 12800, 1.0, 1850, 5000, 10, 1),
  -- ZONE_4 (Americas & Oceania: USA, Canada, Australia)
  (1, 'ZONE_4', 'EXPRESS_AIR', 0.5, 5200, 0.5, 1350, 5000, 12, 1),
  (1, 'ZONE_4', 'STANDARD_AIR', 0.5, 4200, 0.5, 1080, 5000, 10, 1),
  (1, 'ZONE_4', 'CARGO', 5.0, 15200, 1.0, 2150, 5000, 10, 1);
