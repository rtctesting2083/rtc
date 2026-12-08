-- Migration 0023: Granular 11-Tier Core Delivery Charge Allocation (100% Split)
-- Adds explicit Destination & Origin shares for Province Hub, District Hub,
-- Municipality Branch, and Ward Branch tiers to commission_distribution_settings
-- and shipment_commission_ledger while keeping legacy aggregate columns in sync.

ALTER TABLE commission_distribution_settings ADD COLUMN dest_province_hub_share REAL DEFAULT NULL;
ALTER TABLE commission_distribution_settings ADD COLUMN origin_province_hub_share REAL DEFAULT NULL;
ALTER TABLE commission_distribution_settings ADD COLUMN dest_district_hub_share REAL DEFAULT NULL;
ALTER TABLE commission_distribution_settings ADD COLUMN origin_district_hub_share REAL DEFAULT NULL;
ALTER TABLE commission_distribution_settings ADD COLUMN dest_municipality_branch_share REAL DEFAULT NULL;
ALTER TABLE commission_distribution_settings ADD COLUMN origin_municipality_branch_share REAL DEFAULT NULL;
ALTER TABLE commission_distribution_settings ADD COLUMN dest_ward_branch_share REAL DEFAULT NULL;
ALTER TABLE commission_distribution_settings ADD COLUMN origin_ward_branch_share REAL DEFAULT NULL;

-- Backfill existing rows cleanly so existing 100% totals stay balanced without data loss
UPDATE commission_distribution_settings
SET
  dest_province_hub_share = COALESCE(dest_province_hub_share, 0.0),
  origin_province_hub_share = COALESCE(origin_province_hub_share, 0.0),
  dest_district_hub_share = COALESCE(dest_district_hub_share, 0.0),
  origin_district_hub_share = COALESCE(origin_district_hub_share, 0.0),
  dest_municipality_branch_share = COALESCE(dest_municipality_branch_share, destination_branch_share, 0.0),
  origin_municipality_branch_share = COALESCE(origin_municipality_branch_share, origin_branch_share, 0.0),
  dest_ward_branch_share = COALESCE(dest_ward_branch_share, 0.0),
  origin_ward_branch_share = COALESCE(origin_ward_branch_share, 0.0)
WHERE dest_province_hub_share IS NULL
   OR origin_province_hub_share IS NULL
   OR dest_district_hub_share IS NULL
   OR origin_district_hub_share IS NULL
   OR dest_municipality_branch_share IS NULL
   OR origin_municipality_branch_share IS NULL
   OR dest_ward_branch_share IS NULL
   OR origin_ward_branch_share IS NULL;

-- Track detailed Destination & Origin tier amounts on shipment_commission_ledger
ALTER TABLE shipment_commission_ledger ADD COLUMN dest_province_hub_amount REAL NOT NULL DEFAULT 0.0;
ALTER TABLE shipment_commission_ledger ADD COLUMN origin_province_hub_amount REAL NOT NULL DEFAULT 0.0;
ALTER TABLE shipment_commission_ledger ADD COLUMN dest_district_hub_amount REAL NOT NULL DEFAULT 0.0;
ALTER TABLE shipment_commission_ledger ADD COLUMN origin_district_hub_amount REAL NOT NULL DEFAULT 0.0;
ALTER TABLE shipment_commission_ledger ADD COLUMN dest_municipality_branch_amount REAL NOT NULL DEFAULT 0.0;
ALTER TABLE shipment_commission_ledger ADD COLUMN origin_municipality_branch_amount REAL NOT NULL DEFAULT 0.0;
ALTER TABLE shipment_commission_ledger ADD COLUMN dest_ward_branch_amount REAL NOT NULL DEFAULT 0.0;
ALTER TABLE shipment_commission_ledger ADD COLUMN origin_ward_branch_amount REAL NOT NULL DEFAULT 0.0;
