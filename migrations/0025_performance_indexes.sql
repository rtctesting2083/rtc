-- Migration 0025: System-Wide Cloudflare D1 Performance Composite Indexes
-- Eliminates full table scans across shipments, branches, riders, comments, 3PL links, wallets & ledgers.

-- 1. Core Shipments table hot query paths
CREATE INDEX IF NOT EXISTS idx_shipments_company_id_desc
  ON shipments(company_id, id DESC);

CREATE INDEX IF NOT EXISTS idx_shipments_company_status_id
  ON shipments(company_id, status, id DESC);

CREATE INDEX IF NOT EXISTS idx_shipments_company_branch_id
  ON shipments(company_id, branch_id, id DESC);

CREATE INDEX IF NOT EXISTS idx_shipments_company_dest_branch_id
  ON shipments(company_id, destination_branch_id, id DESC);

CREATE INDEX IF NOT EXISTS idx_shipments_company_curr_branch_id
  ON shipments(company_id, current_branch_id, id DESC);

CREATE INDEX IF NOT EXISTS idx_shipments_company_customer_id
  ON shipments(company_id, customer_id, id DESC);

CREATE INDEX IF NOT EXISTS idx_shipments_company_courier_id
  ON shipments(company_id, courier_id, id DESC);

CREATE INDEX IF NOT EXISTS idx_shipments_tracking_number
  ON shipments(tracking_number);

CREATE INDEX IF NOT EXISTS idx_shipments_third_party_order_id
  ON shipments(third_party_order_id);

-- 2. Vendor orders & legacy comments
CREATE INDEX IF NOT EXISTS idx_vendor_order_company_vendor_id
  ON vendor_order(company_id, vendor_id, id DESC);

CREATE INDEX IF NOT EXISTS idx_vendor_order_tracking_number
  ON vendor_order(tracking_number);

CREATE INDEX IF NOT EXISTS idx_order_comments_tracking_id
  ON order_comments(tracking_number, id ASC);

CREATE INDEX IF NOT EXISTS idx_order_comments_company_shipment
  ON order_comments(company_id, shipment_id, id ASC);

-- 3. Branches, Riders & Vendors
CREATE INDEX IF NOT EXISTS idx_branches_company_id_asc
  ON branches(company_id, id ASC);

CREATE INDEX IF NOT EXISTS idx_branches_company_parent
  ON branches(company_id, parent_branch_id);

CREATE INDEX IF NOT EXISTS idx_branches_company_tier
  ON branches(company_id, tier);

CREATE INDEX IF NOT EXISTS idx_riders_company_branch
  ON riders(company_id, branch_id);

CREATE INDEX IF NOT EXISTS idx_vendors_company_branch
  ON vendors(company_id, branch_id);

-- 4. Upaya 3PL tracking & sync lookups
CREATE INDEX IF NOT EXISTS idx_upaya_links_final_synced
  ON upaya_shipment_links(is_final_status, last_synced_at);

CREATE INDEX IF NOT EXISTS idx_upaya_links_order_ref
  ON upaya_shipment_links(order_reference_id);

CREATE INDEX IF NOT EXISTS idx_upaya_links_internal_ship
  ON upaya_shipment_links(internal_shipment_id);

-- 5. Wallets, Commission Ledgers & Notices
CREATE INDEX IF NOT EXISTS idx_ship_comm_ledger_company_ship
  ON shipment_commission_ledger(company_id, shipment_id);

CREATE INDEX IF NOT EXISTS idx_bwt_branch_created_desc
  ON branch_wallet_transactions(branch_id, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_notices_company_status_id
  ON notices(company_id, status, id DESC);
