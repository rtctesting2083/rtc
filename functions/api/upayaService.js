// =========================================================================
// functions/api/upayaService.js
// Isolated Upaya Client API v1 3PL Integration Service for Cloudflare D1
// R.T.C. Courier Pvt. Ltd.
// =========================================================================

export const FINAL_UPAYA_STATUSES = [
  'delivered',
  'returned-to-vendor',
  'cancelled',
  'loss-and-damage',
  'dispose',
];

export const UPAYA_SERVICE_TYPES = [
  { id: 3, title: 'Door To Door Delivery', slug: 'door-to-door-delivery' },
  { id: 9, title: 'Door To Branch Delivery', slug: 'door-to-branch-delivery' },
  { id: 5, title: 'Branch To Branch Delivery', slug: 'branch-to-branch-delivery' },
  { id: 6, title: 'Activation Delivery', slug: 'activation-delivery' },
  { id: 7, title: 'Bulk Delivery', slug: 'bulk-delivery' },
];

export const DEFAULT_UPAYA_CATEGORIES = {
  1: 'Clothing and Apparels',
  2: 'Bags and Accessories',
  3: 'Footwear & Shoes',
  4: 'Sports & Fitness',
  5: 'Electronic and Gadgets',
  6: 'Beauty and Personal Care',
  7: 'Books & Stationery',
  8: 'Home & Kitchen',
  9: 'Food & Grocery',
  10: 'Baby & Kids',
  15: 'Documents',
};

export const DEFAULT_UPAYA_LOCATIONS = [
  {
    id: 603,
    name: 'Baneshwor',
    hub: 'Kathmandu',
    areas: [
      { id: 9118, name: 'New Baneshwor', searchTitle: 'New Baneshwor, Kathmandu' },
      { id: 9119, name: 'Shankhamul', searchTitle: 'Shankhamul, Kathmandu' },
      { id: 9120, name: 'Minbhawan', searchTitle: 'Minbhawan, Kathmandu' },
      { id: 9121, name: 'Tinkune', searchTitle: 'Tinkune, Kathmandu' },
      { id: 9122, name: 'Koteshwor', searchTitle: 'Koteshwor, Kathmandu' },
      { id: 9123, name: 'Maitighar', searchTitle: 'Maitighar, Kathmandu' },
      { id: 9124, name: 'Babarmahal', searchTitle: 'Babarmahal, Kathmandu' },
      { id: 9125, name: 'Thapathali', searchTitle: 'Thapathali, Kathmandu' },
    ],
  },
  {
    id: 601,
    name: 'Thamel',
    hub: 'Kathmandu',
    areas: [
      { id: 9101, name: 'Thamel', searchTitle: 'Thamel, Kathmandu' },
      { id: 9102, name: 'Chhetrapati', searchTitle: 'Chhetrapati, Kathmandu' },
      { id: 9103, name: 'Paknajol', searchTitle: 'Paknajol, Kathmandu' },
      { id: 9104, name: 'Jyatha', searchTitle: 'Jyatha, Kathmandu' },
      { id: 9105, name: 'Sorhakhutte', searchTitle: 'Sorhakhutte, Kathmandu' },
      { id: 9106, name: 'Nayabazar', searchTitle: 'Nayabazar, Kathmandu' },
      { id: 9107, name: 'Asan', searchTitle: 'Asan, Kathmandu' },
    ],
  },
  {
    id: 602,
    name: 'Chabahil',
    hub: 'Kathmandu',
    areas: [
      { id: 9110, name: 'Chabahil', searchTitle: 'Chabahil, Kathmandu' },
      { id: 9111, name: 'Boudha', searchTitle: 'Boudha, Kathmandu' },
      { id: 9112, name: 'Gaushala', searchTitle: 'Gaushala, Kathmandu' },
      { id: 9113, name: 'Mitrapark', searchTitle: 'Mitrapark, Kathmandu' },
      { id: 9114, name: 'Jorpati', searchTitle: 'Jorpati, Kathmandu' },
      { id: 9115, name: 'Kapan', searchTitle: 'Kapan, Kathmandu' },
      { id: 9116, name: 'Sukedhara', searchTitle: 'Sukedhara, Kathmandu' },
    ],
  },
  {
    id: 604,
    name: 'Kalanki',
    hub: 'Kathmandu',
    areas: [
      { id: 9130, name: 'Kalanki', searchTitle: 'Kalanki, Kathmandu' },
      { id: 9131, name: 'Kuleshwor', searchTitle: 'Kuleshwor, Kathmandu' },
      { id: 9132, name: 'Balkhu', searchTitle: 'Balkhu, Kathmandu' },
      { id: 9133, name: 'Kalimati', searchTitle: 'Kalimati, Kathmandu' },
      { id: 9134, name: 'Sitapaila', searchTitle: 'Sitapaila, Kathmandu' },
      { id: 9135, name: 'Syuchatar', searchTitle: 'Syuchatar, Kathmandu' },
      { id: 9136, name: 'Thankot', searchTitle: 'Thankot, Kathmandu' },
    ],
  },
  {
    id: 605,
    name: 'Maharajgunj',
    hub: 'Kathmandu',
    areas: [
      { id: 9140, name: 'Maharajgunj', searchTitle: 'Maharajgunj, Kathmandu' },
      { id: 9141, name: 'Baluwatar', searchTitle: 'Baluwatar, Kathmandu' },
      { id: 9142, name: 'Lazimpat', searchTitle: 'Lazimpat, Kathmandu' },
      { id: 9143, name: 'Panipokhari', searchTitle: 'Panipokhari, Kathmandu' },
      { id: 9144, name: 'Samakhusi', searchTitle: 'Samakhusi, Kathmandu' },
      { id: 9145, name: 'Gongabu', searchTitle: 'Gongabu, Kathmandu' },
      { id: 9146, name: 'Tokha', searchTitle: 'Tokha, Kathmandu' },
      { id: 9147, name: 'Dhapasi', searchTitle: 'Dhapasi, Kathmandu' },
    ],
  },
  {
    id: 610,
    name: 'Patan',
    hub: 'Lalitpur',
    areas: [
      { id: 9201, name: 'Patan Durbar Square', searchTitle: 'Patan Durbar Square, Lalitpur' },
      { id: 9202, name: 'Jawalakhel', searchTitle: 'Jawalakhel, Lalitpur' },
      { id: 9203, name: 'Kupondole', searchTitle: 'Kupondole, Lalitpur' },
      { id: 9204, name: 'Pulchowk', searchTitle: 'Pulchowk, Lalitpur' },
      { id: 9205, name: 'Jhamsikhel', searchTitle: 'Jhamsikhel, Lalitpur' },
      { id: 9206, name: 'Lagankhel', searchTitle: 'Lagankhel, Lalitpur' },
      { id: 9207, name: 'Kumaripati', searchTitle: 'Kumaripati, Lalitpur' },
      { id: 9208, name: 'Satdobato', searchTitle: 'Satdobato, Lalitpur' },
      { id: 9209, name: 'Gwarko', searchTitle: 'Gwarko, Lalitpur' },
      { id: 9210, name: 'Imadol', searchTitle: 'Imadol, Lalitpur' },
      { id: 9211, name: 'Balkumari', searchTitle: 'Balkumari, Lalitpur' },
    ],
  },
  {
    id: 620,
    name: 'Suryabinayak',
    hub: 'Bhaktapur',
    areas: [
      { id: 9301, name: 'Suryabinayak', searchTitle: 'Suryabinayak, Bhaktapur' },
      { id: 9302, name: 'Sallaghari', searchTitle: 'Sallaghari, Bhaktapur' },
      { id: 9303, name: 'Radhe Radhe', searchTitle: 'Radhe Radhe, Bhaktapur' },
      { id: 9304, name: 'Thimi', searchTitle: 'Thimi, Bhaktapur' },
      { id: 9305, name: 'Lokanthali', searchTitle: 'Lokanthali, Bhaktapur' },
      { id: 9306, name: 'Gatthaghar', searchTitle: 'Gatthaghar, Bhaktapur' },
      { id: 9307, name: 'Kamalbinayak', searchTitle: 'Kamalbinayak, Bhaktapur' },
      { id: 9308, name: 'Bhaktapur Durbar', searchTitle: 'Bhaktapur Durbar, Bhaktapur' },
    ],
  },
  {
    id: 756,
    name: 'Pokhara',
    hub: 'Pokhara',
    areas: [
      { id: 6822, name: 'Lakeside Baidam', searchTitle: 'Lakeside Baidam, Pokhara' },
      { id: 6823, name: 'Mahendrapool', searchTitle: 'Mahendrapool, Pokhara' },
      { id: 6824, name: 'Prithvi Chowk', searchTitle: 'Prithvi Chowk, Pokhara' },
      { id: 6825, name: 'Chipledhunga', searchTitle: 'Chipledhunga, Pokhara' },
      { id: 6826, name: 'Birauta', searchTitle: 'Birauta, Pokhara' },
      { id: 6827, name: 'Bagar', searchTitle: 'Bagar, Pokhara' },
      { id: 6828, name: 'Amar Singh Chowk', searchTitle: 'Amar Singh Chowk, Pokhara' },
      { id: 6829, name: 'New Road Pokhara', searchTitle: 'New Road, Pokhara' },
    ],
  },
  {
    id: 801,
    name: 'Biratnagar',
    hub: 'Biratnagar',
    areas: [
      { id: 7001, name: 'Main Road Biratnagar', searchTitle: 'Main Road, Biratnagar' },
      { id: 7002, name: 'Traffic Chowk', searchTitle: 'Traffic Chowk, Biratnagar' },
      { id: 7003, name: 'Bargachhi', searchTitle: 'Bargachhi, Biratnagar' },
      { id: 7004, name: 'Rani', searchTitle: 'Rani, Biratnagar' },
      { id: 7005, name: 'Kanchanbari', searchTitle: 'Kanchanbari, Biratnagar' },
    ],
  },
  {
    id: 810,
    name: 'Birgunj',
    hub: 'Birgunj',
    areas: [
      { id: 7101, name: 'Adarshanagar', searchTitle: 'Adarshanagar, Birgunj' },
      { id: 7102, name: 'Ghantaghar Birgunj', searchTitle: 'Ghantaghar, Birgunj' },
      { id: 7103, name: 'Maisthan', searchTitle: 'Maisthan, Birgunj' },
      { id: 7104, name: 'Dry Port Birgunj', searchTitle: 'Dry Port, Birgunj' },
      { id: 7105, name: 'Powerhouse Birgunj', searchTitle: 'Powerhouse, Birgunj' },
    ],
  },
  {
    id: 820,
    name: 'Butwal',
    hub: 'Butwal',
    areas: [
      { id: 7201, name: 'Traffic Chowk Butwal', searchTitle: 'Traffic Chowk, Butwal' },
      { id: 7202, name: 'Milan Chowk', searchTitle: 'Milan Chowk, Butwal' },
      { id: 7203, name: 'Golpark', searchTitle: 'Golpark, Butwal' },
      { id: 7204, name: 'Kalikanagar', searchTitle: 'Kalikanagar, Butwal' },
      { id: 7205, name: 'Devinagar', searchTitle: 'Devinagar, Butwal' },
    ],
  },
  {
    id: 830,
    name: 'Narayangarh',
    hub: 'Chitwan',
    areas: [
      { id: 7301, name: 'Narayangarh', searchTitle: 'Narayangarh, Chitwan' },
      { id: 7302, name: 'Bharatpur', searchTitle: 'Bharatpur, Chitwan' },
      { id: 7303, name: 'Chaubiskothi', searchTitle: 'Chaubiskothi, Chitwan' },
      { id: 7304, name: 'Lions Chowk', searchTitle: 'Lions Chowk, Chitwan' },
      { id: 7305, name: 'Tandi', searchTitle: 'Tandi, Chitwan' },
    ],
  },
  {
    id: 840,
    name: 'Dharan',
    hub: 'Dharan',
    areas: [
      { id: 7401, name: 'Bhanu Chowk Dharan', searchTitle: 'Bhanu Chowk, Dharan' },
      { id: 7402, name: 'Putali Line', searchTitle: 'Putali Line, Dharan' },
      { id: 7403, name: 'Bhedetar Road', searchTitle: 'Bhedetar Road, Dharan' },
      { id: 7404, name: 'Chatara Line', searchTitle: 'Chatara Line, Dharan' },
    ],
  },
  {
    id: 850,
    name: 'Itahari',
    hub: 'Itahari',
    areas: [
      { id: 7501, name: 'Main Chowk Itahari', searchTitle: 'Main Chowk, Itahari' },
      { id: 7502, name: 'Dharan Line Itahari', searchTitle: 'Dharan Line, Itahari' },
      { id: 7503, name: 'Biratnagar Line Itahari', searchTitle: 'Biratnagar Line, Itahari' },
    ],
  },
  {
    id: 860,
    name: 'Nepalgunj',
    hub: 'Nepalgunj',
    areas: [
      { id: 7601, name: 'Tribhuvan Chowk', searchTitle: 'Tribhuvan Chowk, Nepalgunj' },
      { id: 7602, name: 'Dhamboji', searchTitle: 'Dhamboji, Nepalgunj' },
      { id: 7603, name: 'Birendra Chowk', searchTitle: 'Birendra Chowk, Nepalgunj' },
      { id: 7604, name: 'Kohalpur', searchTitle: 'Kohalpur, Banke' },
    ],
  },
  {
    id: 870,
    name: 'Dhangadhi',
    hub: 'Dhangadhi',
    areas: [
      { id: 7701, name: 'Main Road Dhangadhi', searchTitle: 'Main Road, Dhangadhi' },
      { id: 7702, name: 'Chauraha Dhangadhi', searchTitle: 'Chauraha, Dhangadhi' },
      { id: 7703, name: 'Campus Road', searchTitle: 'Campus Road, Dhangadhi' },
      { id: 7704, name: 'Attariya', searchTitle: 'Attariya, Kailali' },
    ],
  },
  {
    id: 880,
    name: 'Hetauda',
    hub: 'Hetauda',
    areas: [
      { id: 7801, name: 'Seema Chowk', searchTitle: 'Seema Chowk, Hetauda' },
      { id: 7802, name: 'Buddha Chowk Hetauda', searchTitle: 'Buddha Chowk, Hetauda' },
      { id: 7803, name: 'Huprachaur', searchTitle: 'Huprachaur, Hetauda' },
      { id: 7804, name: 'Sanopokhara', searchTitle: 'Sanopokhara, Hetauda' },
    ],
  },
];

let _upayaTablesReady = false;

/**
 * Ensure all Upaya tables are initialized in D1 safely (memoized per isolate)
 */
export async function ensureUpayaTables(db) {
  if (_upayaTablesReady) return;
  try {
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS integration_upaya_settings (
        id INTEGER PRIMARY KEY DEFAULT 1,
        is_enabled INTEGER NOT NULL DEFAULT 0,
        environment TEXT NOT NULL DEFAULT 'STAGING' CHECK (environment IN ('STAGING', 'PRODUCTION')),
        staging_base_url TEXT NOT NULL DEFAULT 'https://staging-api.upaya.com.np/api/v1/client',
        production_base_url TEXT NOT NULL DEFAULT 'https://portal-api.upaya.com.np/api/v1/client',
        staging_api_key TEXT,
        production_api_key TEXT,
        default_service_type_id INTEGER NOT NULL DEFAULT 3,
        is_prepaid_account INTEGER NOT NULL DEFAULT 0,
        webhook_secret_slug TEXT NOT NULL,
        auto_sync_order_status INTEGER NOT NULL DEFAULT 1,
        last_reference_sync_at TEXT,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `).run();

    await db.prepare(`
      CREATE TABLE IF NOT EXISTS upaya_cached_locations (
        area_id INTEGER PRIMARY KEY,
        area_name TEXT NOT NULL,
        search_title TEXT,
        location_id INTEGER NOT NULL,
        location_name TEXT NOT NULL,
        hub_name TEXT,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `).run();

    await db.prepare(`
      CREATE TABLE IF NOT EXISTS upaya_cached_branches (
        location_id INTEGER PRIMARY KEY,
        branch_name TEXT NOT NULL,
        hub_name TEXT,
        area_id INTEGER,
        area_name TEXT,
        search_title TEXT,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `).run();

    await db.prepare(`
      CREATE TABLE IF NOT EXISTS upaya_cached_categories (
        category_id INTEGER PRIMARY KEY,
        category_name TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `).run();

    await db.prepare(`
      CREATE TABLE IF NOT EXISTS upaya_shipment_links (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        internal_shipment_id TEXT UNIQUE NOT NULL,
        order_reference_id TEXT UNIQUE NOT NULL,
        tracking_code TEXT UNIQUE,
        upaya_order_id INTEGER,
        order_type TEXT NOT NULL DEFAULT 'delivery_order',
        area_id INTEGER NOT NULL,
        service_type_id INTEGER NOT NULL DEFAULT 3,
        product_category_id INTEGER NOT NULL DEFAULT 1,
        cod_amount REAL NOT NULL DEFAULT 0,
        estimated_delivery_charge REAL NOT NULL DEFAULT 0,
        final_service_charge REAL NOT NULL DEFAULT 0,
        current_status TEXT NOT NULL DEFAULT 'unassigned-pickup',
        cod_settlement_status TEXT,
        is_final_status INTEGER NOT NULL DEFAULT 0,
        raw_details_json TEXT,
        sender_location_id INTEGER,
        sender_area_id INTEGER,
        sender_branch_name TEXT,
        last_synced_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `).run();

    // Idempotent column upgrades for existing upaya_shipment_links & settings tables
    await db.prepare('ALTER TABLE upaya_shipment_links ADD COLUMN sender_location_id INTEGER').run().catch(() => {});
    await db.prepare('ALTER TABLE upaya_shipment_links ADD COLUMN sender_area_id INTEGER').run().catch(() => {});
    await db.prepare('ALTER TABLE upaya_shipment_links ADD COLUMN sender_branch_name TEXT').run().catch(() => {});
    await db.prepare('ALTER TABLE upaya_shipment_links ADD COLUMN sender_account_id INTEGER').run().catch(() => {});
    await db.prepare('ALTER TABLE integration_upaya_settings ADD COLUMN default_from_location_id INTEGER').run().catch(() => {});
    await db.prepare('ALTER TABLE integration_upaya_settings ADD COLUMN default_from_branch_name TEXT').run().catch(() => {});

    await db.prepare(`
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
      )
    `).run();

    await db.prepare(`
      CREATE INDEX IF NOT EXISTS idx_upaya_sender_accounts_env_loc
      ON upaya_sender_accounts(environment, location_id, is_active)
    `).run();

    await db.prepare(`
      CREATE TABLE IF NOT EXISTS upaya_api_and_webhook_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL CHECK (type IN ('OUTBOUND_API', 'INBOUND_WEBHOOK')),
        endpoint TEXT NOT NULL,
        tracking_code TEXT,
        http_status INTEGER NOT NULL,
        payload_json TEXT,
        error_detail TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `).run();

    await db.prepare(`
      CREATE TABLE IF NOT EXISTS upaya_cod_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        request_code TEXT UNIQUE NOT NULL,
        tracking_codes_json TEXT NOT NULL DEFAULT '[]',
        order_count INTEGER NOT NULL DEFAULT 0,
        total_cod_amount REAL NOT NULL DEFAULT 0,
        total_service_charge REAL NOT NULL DEFAULT 0,
        net_receivable_amount REAL NOT NULL DEFAULT 0,
        bank_name TEXT,
        bank_branch TEXT,
        account_holder_name TEXT,
        account_number TEXT,
        upaya_ticket_ref TEXT,
        notify_via_comments INTEGER NOT NULL DEFAULT 0,
        comment_sync_summary TEXT,
        status TEXT NOT NULL DEFAULT 'requested',
        notes TEXT,
        requested_by TEXT,
        settled_at TEXT,
        sender_account_id INTEGER,
        sender_branch_name TEXT,
        payment_method TEXT DEFAULT 'Bank Transfer',
        bank_reference_no TEXT,
        received_amount REAL,
        variance_amount REAL DEFAULT 0,
        settlement_remarks TEXT,
        settled_by TEXT,
        order_snapshot_json TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `).run();

    // Idempotent column upgrades for existing upaya_cod_requests tables
    await db.prepare('ALTER TABLE upaya_cod_requests ADD COLUMN sender_account_id INTEGER').run().catch(() => {});
    await db.prepare('ALTER TABLE upaya_cod_requests ADD COLUMN sender_branch_name TEXT').run().catch(() => {});
    await db.prepare("ALTER TABLE upaya_cod_requests ADD COLUMN payment_method TEXT DEFAULT 'Bank Transfer'").run().catch(() => {});
    await db.prepare('ALTER TABLE upaya_cod_requests ADD COLUMN bank_reference_no TEXT').run().catch(() => {});
    await db.prepare('ALTER TABLE upaya_cod_requests ADD COLUMN received_amount REAL').run().catch(() => {});
    await db.prepare('ALTER TABLE upaya_cod_requests ADD COLUMN variance_amount REAL DEFAULT 0').run().catch(() => {});
    await db.prepare('ALTER TABLE upaya_cod_requests ADD COLUMN settlement_remarks TEXT').run().catch(() => {});
    await db.prepare('ALTER TABLE upaya_cod_requests ADD COLUMN settled_by TEXT').run().catch(() => {});
    await db.prepare('ALTER TABLE upaya_cod_requests ADD COLUMN order_snapshot_json TEXT').run().catch(() => {});

    await db.prepare(`
      CREATE TABLE IF NOT EXISTS upaya_cod_bank_profiles (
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
      )
    `).run();

    await db.prepare(`
      CREATE TABLE IF NOT EXISTS upaya_cod_request_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        request_id INTEGER NOT NULL,
        request_code TEXT NOT NULL,
        event_type TEXT NOT NULL,
        description TEXT NOT NULL,
        meta_json TEXT,
        actor TEXT DEFAULT 'Admin',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `).run();

    await db.prepare(`
      CREATE INDEX IF NOT EXISTS idx_upaya_cod_requests_status_created
      ON upaya_cod_requests(status, created_at DESC)
    `).run().catch(() => {});
    await db.prepare(`
      CREATE INDEX IF NOT EXISTS idx_upaya_cod_events_req_created
      ON upaya_cod_request_events(request_id, created_at DESC)
    `).run().catch(() => {});

    // Check if initial row exists
    const existing = await db.prepare('SELECT id FROM integration_upaya_settings WHERE id = 1').first();
    if (!existing) {
      const randomSlug = 'rtc_upaya_' + Math.random().toString(36).substring(2, 10) + Math.random().toString(36).substring(2, 10);
      await db.prepare(`
        INSERT INTO integration_upaya_settings (
          id, is_enabled, environment, staging_base_url, production_base_url,
          staging_api_key, production_api_key, default_service_type_id,
          is_prepaid_account, webhook_secret_slug, auto_sync_order_status
        ) VALUES (
          1, 0, 'STAGING', 'https://staging-api.upaya.com.np/api/v1/client',
          'https://portal-api.upaya.com.np/api/v1/client', '', '', 3, 0, ?, 1
        )
      `).bind(randomSlug).run();
    }
    _upayaTablesReady = true;
  } catch (err) {
    console.error('ensureUpayaTables error:', err);
  }
}

/**
 * Get current settings (with API key masked for client safety)
 */
export async function getUpayaSettings(db, includeSecrets = false) {
  await ensureUpayaTables(db);
  const row = await db.prepare('SELECT * FROM integration_upaya_settings WHERE id = 1').first();
  if (!row) return null;

  if (includeSecrets) {
    return row;
  }

  // Mask API keys for browser safety
  const maskKey = (key) => {
    if (!key) return '';
    if (key.length <= 8) return '********';
    return key.substring(0, 4) + '•'.repeat(Math.max(4, key.length - 8)) + key.substring(key.length - 4);
  };

  const locCount = await db.prepare('SELECT COUNT(*) as cnt FROM upaya_cached_locations').first().catch(() => ({ cnt: 0 }));
  const catCount = await db.prepare('SELECT COUNT(*) as cnt FROM upaya_cached_categories').first().catch(() => ({ cnt: 0 }));
  const senderAccountsCount = await db
    .prepare('SELECT COUNT(*) as cnt FROM upaya_sender_accounts WHERE environment = ? AND is_active = 1')
    .bind(row.environment || 'STAGING')
    .first()
    .catch(() => ({ cnt: 0 }));

  return {
    ...row,
    staging_api_key: maskKey(row.staging_api_key),
    production_api_key: maskKey(row.production_api_key),
    has_staging_key: Boolean(row.staging_api_key && row.staging_api_key.trim().length >= 24),
    has_production_key: Boolean(row.production_api_key && row.production_api_key.trim().length >= 24),
    cached_locations_count: locCount?.cnt || 0,
    cached_categories_count: catCount?.cnt || 0,
    sender_accounts_count: senderAccountsCount?.cnt || 0,
  };
}

/**
 * Update Upaya Settings
 */
export async function updateUpayaSettings(db, updates) {
  await ensureUpayaTables(db);
  const current = await db.prepare('SELECT * FROM integration_upaya_settings WHERE id = 1').first();

  const isEnabled = updates.is_enabled !== undefined ? (updates.is_enabled ? 1 : 0) : current.is_enabled;
  const environment = updates.environment === 'PRODUCTION' ? 'PRODUCTION' : 'STAGING';
  const stagingBaseUrl = updates.staging_base_url || current.staging_base_url;
  const productionBaseUrl = updates.production_base_url || current.production_base_url;

  // Only update keys if new non-masked string provided
  let stagingKey = current.staging_api_key;
  if (updates.staging_api_key !== undefined && !updates.staging_api_key.includes('•') && updates.staging_api_key.trim()) {
    stagingKey = updates.staging_api_key.trim();
  }

  let productionKey = current.production_api_key;
  if (updates.production_api_key !== undefined && !updates.production_api_key.includes('•') && updates.production_api_key.trim()) {
    productionKey = updates.production_api_key.trim();
  }

  const defaultServiceTypeId = updates.default_service_type_id ? Number(updates.default_service_type_id) : current.default_service_type_id;
  const isPrepaid = updates.is_prepaid_account !== undefined ? (updates.is_prepaid_account ? 1 : 0) : current.is_prepaid_account;
  const autoSync = updates.auto_sync_order_status !== undefined ? (updates.auto_sync_order_status ? 1 : 0) : current.auto_sync_order_status;
  const webhookSlug = updates.webhook_secret_slug || current.webhook_secret_slug;

  await db.prepare(`
    UPDATE integration_upaya_settings SET
      is_enabled = ?,
      environment = ?,
      staging_base_url = ?,
      production_base_url = ?,
      staging_api_key = ?,
      production_api_key = ?,
      default_service_type_id = ?,
      is_prepaid_account = ?,
      webhook_secret_slug = ?,
      auto_sync_order_status = ?,
      updated_at = datetime('now')
    WHERE id = 1
  `).bind(
    isEnabled,
    environment,
    stagingBaseUrl,
    productionBaseUrl,
    stagingKey,
    productionKey,
    defaultServiceTypeId,
    isPrepaid,
    webhookSlug,
    autoSync
  ).run();

  return getUpayaSettings(db, false);
}

/**
 * Regenerate Webhook Secret Slug
 */
export async function regenerateWebhookSlug(db) {
  await ensureUpayaTables(db);
  const newSlug = 'rtc_upaya_' + Math.random().toString(36).substring(2, 10) + Math.random().toString(36).substring(2, 10);
  await db.prepare(`
    UPDATE integration_upaya_settings SET webhook_secret_slug = ?, updated_at = datetime('now') WHERE id = 1
  `).bind(newSlug).run();
  return newSlug;
}

/**
 * Get active credentials and base URL based on active environment
 */
export async function getActiveUpayaConfig(db) {
  const settings = await getUpayaSettings(db, true);
  if (!settings) {
    throw new Error('Upaya settings not found. Please configure Upaya settings first.');
  }

  const isProd = settings.environment === 'PRODUCTION';
  const baseUrl = (isProd ? settings.production_base_url : settings.staging_base_url).replace(/\/+$/, '');
  const apiKey = (isProd ? settings.production_api_key : settings.staging_api_key) || '';

  if (!apiKey || apiKey.trim().length === 0) {
    throw new Error(`Upaya ${settings.environment} API Key is not set. Please enter the 32-character key in Settings.`);
  }

  return {
    settings,
    environment: settings.environment,
    baseUrl,
    apiKey: apiKey.trim(),
    isEnabled: Boolean(settings.is_enabled),
    isPrepaid: Boolean(settings.is_prepaid_account),
    defaultServiceTypeId: settings.default_service_type_id || 3,
    defaultFromLocationId: settings.default_from_location_id ? Number(settings.default_from_location_id) : null,
    defaultFromBranchName: settings.default_from_branch_name || null,
  };
}

function maskApiKeyValue(key) {
  if (!key) return '';
  if (key.length <= 8) return '********';
  return key.substring(0, 4) + '•'.repeat(Math.max(4, key.length - 8)) + key.substring(key.length - 4);
}

async function resolveBranchMetaByLocationId(db, locationId) {
  if (!locationId) return null;
  const locNum = Number(locationId);
  if (!locNum) return null;
  const cached = await db
    .prepare('SELECT location_id, branch_name, hub_name FROM upaya_cached_branches WHERE location_id = ? LIMIT 1')
    .bind(locNum)
    .first()
    .catch(() => null);
  if (cached) {
    return { locationId: cached.location_id, branchName: cached.branch_name, hubName: cached.hub_name || '' };
  }
  const locRow = await db
    .prepare('SELECT location_id, location_name, hub_name FROM upaya_cached_locations WHERE location_id = ? LIMIT 1')
    .bind(locNum)
    .first()
    .catch(() => null);
  if (locRow) {
    return { locationId: locRow.location_id, branchName: locRow.location_name, hubName: locRow.hub_name || '' };
  }
  return { locationId: locNum, branchName: `Location #${locNum}`, hubName: '' };
}

/**
 * Read-only probe against Upaya POST /order-rates to verify what exact origin location (fromLocationId)
 * an Upaya API Key belongs to on Upaya's server (creates ZERO orders).
 */
export async function probeUpayaKeyOrigin(db, { baseUrl, apiKey, testLocationId = 792 }) {
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) throw new Error('API key is required to verify Upaya sender origin.');
  const url = `${String(baseUrl).replace(/\/+$/, '')}/order-rates`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'X-API-Key': cleanKey,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36 RTC-Courier/1.0',
    },
    body: JSON.stringify({
      initial_weight: 1,
      location_id: Number(testLocationId) || 792,
      service_type_id: 3,
      order_type: 'delivery_order',
      length: null,
      breadth: null,
      height: null,
    }),
  });
  const text = await resp.text();
  let parsed = {};
  try { parsed = JSON.parse(text); } catch {}
  if (!resp.ok) {
    const detail = parsed?.errors?.[0]?.detail || parsed?.message || `Upaya HTTP ${resp.status}`;
    throw new Error(`Upaya API Key verification failed: ${detail}`);
  }
  const fromLocId = Number(parsed?.data?.fromLocationId || 0) || null;
  const meta = fromLocId ? await resolveBranchMetaByLocationId(db, fromLocId) : null;
  return {
    fromLocationId: fromLocId,
    fromBranchName: meta?.branchName || (fromLocId ? `Location #${fromLocId}` : null),
    fromHubName: meta?.hubName || '',
  };
}

/**
 * Detect & persist the origin branch of the primary global Upaya API key
 */
export async function detectDefaultUpayaOrigin(db, { force = false } = {}) {
  const config = await getActiveUpayaConfig(db);
  if (!force && config.defaultFromLocationId && config.defaultFromBranchName) {
    return {
      fromLocationId: config.defaultFromLocationId,
      fromBranchName: config.defaultFromBranchName,
      environment: config.environment,
    };
  }
  const probed = await probeUpayaKeyOrigin(db, {
    baseUrl: config.baseUrl,
    apiKey: config.apiKey,
    testLocationId: 792,
  });
  if (probed.fromLocationId) {
    await db.prepare(`
      UPDATE integration_upaya_settings
      SET default_from_location_id = ?, default_from_branch_name = ?, updated_at = datetime('now')
      WHERE id = 1
    `).bind(probed.fromLocationId, probed.fromBranchName).run().catch(() => {});
  }
  return {
    ...probed,
    environment: config.environment,
  };
}

/**
 * List branch-specific Upaya sender accounts (masked for browser safety)
 */
export async function listUpayaSenderAccounts(db, { environment = null, includeSecrets = false } = {}) {
  await ensureUpayaTables(db);
  const settings = await db.prepare('SELECT environment FROM integration_upaya_settings WHERE id = 1').first().catch(() => null);
  const env = environment || settings?.environment || 'PRODUCTION';
  const { results } = await db
    .prepare('SELECT * FROM upaya_sender_accounts WHERE environment = ? ORDER BY branch_name ASC, id ASC')
    .bind(env)
    .all()
    .catch(() => ({ results: [] }));

  return (results || []).map((row) => ({
    ...row,
    api_key: includeSecrets ? row.api_key : maskApiKeyValue(row.api_key),
    has_api_key: Boolean(row.api_key && row.api_key.trim().length >= 24),
  }));
}

/**
 * Create or update a branch-specific Upaya Sender Account with live Upaya origin verification
 */
export async function upsertUpayaSenderAccount(db, body = {}) {
  await ensureUpayaTables(db);
  const baseConfig = await getActiveUpayaConfig(db).catch(() => null);
  const settingsRow = await db.prepare('SELECT * FROM integration_upaya_settings WHERE id = 1').first();
  const environment = body.environment === 'STAGING' ? 'STAGING' : (body.environment === 'PRODUCTION' ? 'PRODUCTION' : (settingsRow?.environment || 'PRODUCTION'));
  const baseUrl = (environment === 'PRODUCTION'
    ? (settingsRow?.production_base_url || 'https://portal-api.upaya.com.np/api/v1/client')
    : (settingsRow?.staging_base_url || 'https://staging-api.upaya.com.np/api/v1/client')
  ).replace(/\/+$/, '');

  const locationId = Number(body.location_id || 0);
  const branchName = String(body.branch_name || '').trim();
  const hubName = String(body.hub_name || '').trim();
  const accountLabel = String(body.account_label || `${branchName} Upaya Account`).trim();
  const isPrepaid = body.is_prepaid_account ? 1 : 0;
  const isActive = body.is_active === false || body.is_active === 0 ? 0 : 1;

  if (!locationId || !branchName) {
    throw new Error('Upaya Sender Branch (location_id and branch_name) is required.');
  }

  let existing = null;
  if (body.id) {
    existing = await db.prepare('SELECT * FROM upaya_sender_accounts WHERE id = ?').bind(Number(body.id)).first().catch(() => null);
  }
  if (!existing) {
    existing = await db
      .prepare('SELECT * FROM upaya_sender_accounts WHERE environment = ? AND location_id = ?')
      .bind(environment, locationId)
      .first()
      .catch(() => null);
  }

  let finalApiKey = existing?.api_key || '';
  if (body.api_key && !String(body.api_key).includes('•') && String(body.api_key).trim()) {
    finalApiKey = String(body.api_key).trim();
  }
  if (!finalApiKey || finalApiKey.length < 16) {
    throw new Error('A valid 32-character Upaya Client API Key is required for this Sender Branch.');
  }

  // Live read-only origin verification against Upaya
  let verifiedFromLocationId = existing?.verified_from_location_id || null;
  let verifiedFromBranchName = existing?.verified_from_branch_name || null;
  let verificationWarning = null;
  try {
    const probed = await probeUpayaKeyOrigin(db, {
      baseUrl,
      apiKey: finalApiKey,
      testLocationId: locationId === 792 ? 764 : 792,
    });
    verifiedFromLocationId = probed.fromLocationId;
    verifiedFromBranchName = probed.fromBranchName;
    if (verifiedFromLocationId && verifiedFromLocationId !== locationId) {
      verificationWarning = `Note: Upaya reports this API Key's origin account is "${verifiedFromBranchName}" (Location #${verifiedFromLocationId}), not "${branchName}" (Location #${locationId}).`;
    }
  } catch (probeErr) {
    throw new Error(probeErr.message);
  }

  if (existing) {
    await db.prepare(`
      UPDATE upaya_sender_accounts SET
        environment = ?,
        location_id = ?,
        branch_name = ?,
        hub_name = ?,
        account_label = ?,
        api_key = ?,
        verified_from_location_id = ?,
        verified_from_branch_name = ?,
        is_prepaid_account = ?,
        is_active = ?,
        last_verified_at = datetime('now'),
        updated_at = datetime('now')
      WHERE id = ?
    `).bind(
      environment,
      locationId,
      branchName,
      hubName || null,
      accountLabel,
      finalApiKey,
      verifiedFromLocationId,
      verifiedFromBranchName,
      isPrepaid,
      isActive,
      existing.id
    ).run();
  } else {
    await db.prepare(`
      INSERT INTO upaya_sender_accounts (
        environment, location_id, branch_name, hub_name, account_label,
        api_key, verified_from_location_id, verified_from_branch_name,
        is_prepaid_account, is_active, last_verified_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `).bind(
      environment,
      locationId,
      branchName,
      hubName || null,
      accountLabel,
      finalApiKey,
      verifiedFromLocationId,
      verifiedFromBranchName,
      isPrepaid,
      isActive
    ).run();
  }

  const saved = await db
    .prepare('SELECT * FROM upaya_sender_accounts WHERE environment = ? AND location_id = ?')
    .bind(environment, locationId)
    .first();

  return {
    account: saved ? { ...saved, api_key: maskApiKeyValue(saved.api_key), has_api_key: true } : null,
    verifiedFromLocationId,
    verifiedFromBranchName,
    verificationWarning,
  };
}

/**
 * Delete a branch-specific Upaya Sender Account
 */
export async function deleteUpayaSenderAccount(db, accountId) {
  await ensureUpayaTables(db);
  await db.prepare('DELETE FROM upaya_sender_accounts WHERE id = ?').bind(Number(accountId)).run();
  return { deleted: true, id: Number(accountId) };
}

/**
 * Resolve which Upaya API Key & Origin Account should be used for a given Sender Branch or Tracking Code
 */
export async function resolveUpayaConfigForSender(db, {
  senderLocationId = null,
  senderBranchName = '',
  senderAccountId = null,
  trackingCode = null,
} = {}) {
  const baseConfig = await getActiveUpayaConfig(db);
  const env = baseConfig.environment;

  let effectiveAccountId = senderAccountId ? Number(senderAccountId) : null;
  let effectiveLocId = senderLocationId ? Number(senderLocationId) : null;
  let effectiveBranchName = String(senderBranchName || '').trim();

  if (trackingCode && !effectiveAccountId && !effectiveLocId) {
    const linkRow = await db
      .prepare('SELECT sender_account_id, sender_location_id, sender_branch_name FROM upaya_shipment_links WHERE tracking_code = ? LIMIT 1')
      .bind(trackingCode)
      .first()
      .catch(() => null);
    if (linkRow) {
      if (linkRow.sender_account_id) effectiveAccountId = Number(linkRow.sender_account_id);
      if (linkRow.sender_location_id) effectiveLocId = Number(linkRow.sender_location_id);
      if (linkRow.sender_branch_name) effectiveBranchName = String(linkRow.sender_branch_name).trim();
    }
  }

  let matchedAccount = null;
  if (effectiveAccountId) {
    matchedAccount = await db
      .prepare('SELECT * FROM upaya_sender_accounts WHERE id = ? AND is_active = 1 LIMIT 1')
      .bind(effectiveAccountId)
      .first()
      .catch(() => null);
  }

  if (!matchedAccount && effectiveLocId) {
    matchedAccount = await db
      .prepare(`
        SELECT * FROM upaya_sender_accounts
        WHERE environment = ? AND is_active = 1
          AND (location_id = ? OR verified_from_location_id = ?)
        ORDER BY CASE WHEN verified_from_location_id = ? THEN 0 ELSE 1 END, id ASC
        LIMIT 1
      `)
      .bind(env, effectiveLocId, effectiveLocId, effectiveLocId)
      .first()
      .catch(() => null);
  }

  if (!matchedAccount && effectiveBranchName) {
    const lowerName = effectiveBranchName.toLowerCase();
    const { results } = await db
      .prepare('SELECT * FROM upaya_sender_accounts WHERE environment = ? AND is_active = 1')
      .bind(env)
      .all()
      .catch(() => ({ results: [] }));
    matchedAccount = (results || []).find((acc) => {
      const b = String(acc.branch_name || '').toLowerCase();
      const vb = String(acc.verified_from_branch_name || '').toLowerCase();
      const h = String(acc.hub_name || '').toLowerCase().replace(/ hub$/i, '').trim();
      return (b && (b === lowerName || lowerName.includes(b) || b.includes(lowerName))) ||
        (vb && (vb === lowerName || lowerName.includes(vb) || vb.includes(lowerName))) ||
        (h && (h === lowerName || lowerName.includes(h)));
    }) || null;
  }

  if (matchedAccount && matchedAccount.api_key) {
    return {
      ...baseConfig,
      apiKey: matchedAccount.api_key.trim(),
      isPrepaid: Boolean(matchedAccount.is_prepaid_account),
      senderAccountId: matchedAccount.id,
      resolvedFromLocationId: Number(matchedAccount.verified_from_location_id || matchedAccount.location_id) || null,
      resolvedFromBranchName: matchedAccount.verified_from_branch_name || matchedAccount.branch_name,
      isBranchSpecificAccount: true,
      accountLabel: matchedAccount.account_label || matchedAccount.branch_name,
    };
  }

  return {
    ...baseConfig,
    senderAccountId: null,
    resolvedFromLocationId: baseConfig.defaultFromLocationId,
    resolvedFromBranchName: baseConfig.defaultFromBranchName,
    isBranchSpecificAccount: false,
    accountLabel: baseConfig.defaultFromBranchName ? `Default (${baseConfig.defaultFromBranchName})` : 'Default Global Account',
  };
}

/**
 * Low-level HTTP executor against Upaya Client API
 */
export async function callUpayaApi(db, {
  endpoint,
  method = 'GET',
  body = null,
  timeoutMs = 30000,
  trackingCode = null,
  apiKeyOverride = null,
  senderLocationId = null,
  senderBranchName = '',
  senderAccountId = null,
}) {
  const config = apiKeyOverride
    ? { ...(await getActiveUpayaConfig(db)), apiKey: String(apiKeyOverride).trim() }
    : await resolveUpayaConfigForSender(db, {
        senderLocationId,
        senderBranchName,
        senderAccountId,
        trackingCode,
      });
  const url = `${config.baseUrl}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

  const headers = {
    'X-API-Key': config.apiKey,
    'Accept': 'application/json',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36 RTC-Courier/1.0',
  };

  let serializedBody = null;
  if (body && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
    headers['Content-Type'] = 'application/json';
    serializedBody = typeof body === 'string' ? body : JSON.stringify(body);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  let responseText = '';
  let responseData = null;
  let httpStatus = 0;
  let errorDetail = null;

  try {
    response = await fetch(url, {
      method,
      headers,
      body: serializedBody,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    httpStatus = response.status;
    responseText = await response.text();

    try {
      responseData = JSON.parse(responseText);
    } catch {
      responseData = { raw: responseText.slice(0, 500) };
    }

    if (!response.ok) {
      if (httpStatus === 429) {
        const retryAfter = response.headers.get('retry-after') || '60';
        errorDetail = `Upaya Rate Limit Exceeded (100 req/min). Retry after ${retryAfter} seconds.`;
      } else if (responseData && responseData.errors && Array.isArray(responseData.errors) && responseData.errors.length > 0) {
        errorDetail = responseData.errors[0].detail || responseData.errors[0].title || response.statusText;
      } else if (responseData && responseData.data && responseData.data.message) {
        errorDetail = responseData.data.message;
      } else if (responseData && responseData.message) {
        errorDetail = responseData.message;
      } else if (httpStatus === 500 && (responseText.includes('<!DOCTYPE') || responseText.includes('<html'))) {
        errorDetail = `Upaya Remote Server Internal Error (HTTP 500). Upaya's server encountered an internal issue. Check that your API key is valid for ${config.environment}.`;
      } else {
        errorDetail = `Upaya HTTP ${httpStatus}: ${responseText.slice(0, 150)}`;
      }
    }
  } catch (err) {
    clearTimeout(timeoutId);
    httpStatus = err.name === 'AbortError' ? 408 : 500;
    errorDetail = err.name === 'AbortError' ? `Request timeout after ${timeoutMs / 1000}s` : err.message;
  }

  // Log in upaya_api_and_webhook_logs asynchronously
  try {
    await db.prepare(`
      INSERT INTO upaya_api_and_webhook_logs (type, endpoint, tracking_code, http_status, payload_json, error_detail, created_at)
      VALUES ('OUTBOUND_API', ?, ?, ?, ?, ?, datetime('now'))
    `).bind(
      `${method} ${endpoint}`,
      trackingCode,
      httpStatus,
      JSON.stringify({
        request: body,
        response: responseData,
      }),
      errorDetail
    ).run();
  } catch (logErr) {
    console.error('Failed to log Upaya API call:', logErr);
  }

  if (httpStatus >= 400) {
    const error = new Error(errorDetail || `Upaya API error (${httpStatus})`);
    error.status = httpStatus;
    error.data = responseData;
    throw error;
  }

  return responseData;
}

/**
 * Helper to execute an array of D1 prepared statements in batches of up to batchSize
 */
async function executeBatchStatements(db, statements, batchSize = 80) {
  if (!statements || statements.length === 0) return;
  for (let i = 0; i < statements.length; i += batchSize) {
    const chunk = statements.slice(i, i + batchSize);
    try {
      await db.batch(chunk);
    } catch (batchErr) {
      console.warn('db.batch chunk error:', batchErr.message);
      // Fallback: execute individually if a batch fails
      for (const stmt of chunk) {
        try {
          await stmt.run();
        } catch (itemErr) {
          // ignore duplicate/constraint errors
        }
      }
    }
  }
}

/**
 * 1. Reference Sync: GET /productCategories and GET /locations (with D1 batching & safe timeout)
 */
export async function syncUpayaReferences(db) {
  await ensureUpayaTables(db);
  const now = new Date().toISOString();
  let locWarning = null;

  // 1. Fetch and Cache Product Categories
  try {
    const catRes = await callUpayaApi(db, { endpoint: '/productCategories', timeoutMs: 12000 });
    const categoriesObj = catRes?.data?.productCategories || {};
    const catStatements = [];

    for (const [catIdStr, catName] of Object.entries(categoriesObj)) {
      const catId = parseInt(catIdStr, 10);
      if (!isNaN(catId) && catName) {
        catStatements.push(
          db.prepare(`
            INSERT INTO upaya_cached_categories (category_id, category_name, updated_at)
            VALUES (?, ?, ?)
            ON CONFLICT(category_id) DO UPDATE SET
              category_name = excluded.category_name,
              updated_at = excluded.updated_at
          `).bind(catId, String(catName), now)
        );
      }
    }

    if (catStatements.length > 0) {
      await executeBatchStatements(db, catStatements, 80);
    }
  } catch (catErr) {
    console.warn('GET /productCategories failed, falling back to defaults:', catErr.message);
  }

  // Ensure categories table is never empty
  const existingCats = await db.prepare('SELECT COUNT(*) as cnt FROM upaya_cached_categories').first().catch(() => ({ cnt: 0 }));
  if (!existingCats || existingCats.cnt === 0) {
    const defaultCatStatements = [];
    for (const [catId, catName] of Object.entries(DEFAULT_UPAYA_CATEGORIES)) {
      defaultCatStatements.push(
        db.prepare(`
          INSERT INTO upaya_cached_categories (category_id, category_name, updated_at)
          VALUES (?, ?, ?)
          ON CONFLICT(category_id) DO UPDATE SET category_name = excluded.category_name
        `).bind(Number(catId), catName, now)
      );
    }
    await executeBatchStatements(db, defaultCatStatements, 80);
  }

  // 2. Fetch All 906 Destination Branches & Locations directly from Upaya
  const branchStatements = [];
  const areaStatements = [];
  try {
    const locRes = await callUpayaApi(db, {
      endpoint: '/locations',
      timeoutMs: 30000,
    });

    const list = Array.isArray(locRes?.data) ? locRes.data : [];
    for (const loc of list) {
      const locId = loc.id;
      const branchName = loc.name || '';
      const hubName = loc.hub || loc.hubName || '';
      const areas = Array.isArray(loc.areas) ? loc.areas : [];

      let primaryArea = areas.find((a) => a.name && a.name.toLowerCase() === branchName.toLowerCase()) || areas[0] || null;
      if (!primaryArea || !primaryArea.id) continue;
      const areaId = Number(primaryArea.id);
      const areaName = primaryArea.name || branchName;
      const searchTitle = `${branchName}${hubName ? ', ' + hubName : ''}`;

      branchStatements.push(
        db.prepare(`
          INSERT INTO upaya_cached_branches (location_id, branch_name, hub_name, area_id, area_name, search_title, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(location_id) DO UPDATE SET
            branch_name = excluded.branch_name,
            hub_name = excluded.hub_name,
            area_id = excluded.area_id,
            area_name = excluded.area_name,
            search_title = excluded.search_title,
            updated_at = excluded.updated_at
        `).bind(locId, branchName, hubName, areaId, areaName, searchTitle, now)
      );

      for (const area of areas) {
        if (!area || !area.id) continue;
        areaStatements.push(
          db.prepare(`
            INSERT INTO upaya_cached_locations (area_id, area_name, search_title, location_id, location_name, hub_name, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(area_id) DO UPDATE SET
              area_name = excluded.area_name,
              search_title = excluded.search_title,
              location_id = excluded.location_id,
              location_name = excluded.location_name,
              hub_name = excluded.hub_name,
              updated_at = excluded.updated_at
          `).bind(
            area.id,
            area.name || '',
            area.searchTitle || `${area.name}, ${branchName}`,
            locId,
            branchName,
            hubName,
            now
          )
        );
      }
    }

    // Execute in fast D1 batch and remove any stale/synthetic rows (e.g. legacy 597/599/600)
    // whose area_id does not belong to that exact location_id in upaya_cached_locations.
    if (branchStatements.length > 0) {
      await executeBatchStatements(db, branchStatements, 80);
    }
    if (areaStatements.length > 0) {
      await executeBatchStatements(db, areaStatements, 80);
    }
    if (branchStatements.length > 0 && areaStatements.length > 0) {
      await db
        .prepare(
          `DELETE FROM upaya_cached_branches
           WHERE NOT EXISTS (
             SELECT 1 FROM upaya_cached_locations l
             WHERE l.area_id = upaya_cached_branches.area_id
               AND l.location_id = upaya_cached_branches.location_id
           )`
        )
        .run()
        .catch(() => {});
    }
  } catch (locErr) {
    locWarning = locErr.message;
    console.warn('Upaya /locations remote fetch warning:', locErr.message);
  }

  // Ensure default locations catalog if table has few locations
  const existingLocs = await db.prepare('SELECT COUNT(*) as cnt FROM upaya_cached_locations').first().catch(() => ({ cnt: 0 }));
  if (!existingLocs || existingLocs.cnt < 20) {
    const defaultLocStatements = [];
    for (const loc of DEFAULT_UPAYA_LOCATIONS) {
      for (const a of loc.areas) {
        defaultLocStatements.push(
          db.prepare(`
            INSERT INTO upaya_cached_locations (area_id, area_name, search_title, location_id, location_name, hub_name, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(area_id) DO UPDATE SET
              area_name = excluded.area_name,
              search_title = excluded.search_title,
              location_id = excluded.location_id,
              location_name = excluded.location_name,
              hub_name = excluded.hub_name,
              updated_at = excluded.updated_at
          `).bind(a.id, a.name, a.searchTitle, loc.id, loc.name, loc.hub, now)
        );
      }
    }
    await executeBatchStatements(db, defaultLocStatements, 80);
  }

  // Update last sync timestamp in settings
  await db.prepare(`
    UPDATE integration_upaya_settings SET last_reference_sync_at = datetime('now'), updated_at = datetime('now') WHERE id = 1
  `).run().catch((e) => console.warn('Could not update last_reference_sync_at:', e.message));

  // Get final cached counts from D1
  const locCountRow = await db.prepare('SELECT COUNT(*) as cnt FROM upaya_cached_locations').first().catch(() => ({ cnt: 0 }));
  const catCountRow = await db.prepare('SELECT COUNT(*) as cnt FROM upaya_cached_categories').first().catch(() => ({ cnt: 0 }));

  return {
    success: true,
    locationsSynced: locCountRow?.cnt || 0,
    areasSynced: locCountRow?.cnt || 0,
    categoriesSynced: catCountRow?.cnt || 0,
    syncedAt: now,
    message: locWarning
      ? `Synchronized with ${locCountRow?.cnt || 0} locations/areas and ${catCountRow?.cnt || 0} categories cached in D1.`
      : `Successfully synchronized ${locCountRow?.cnt || 0} locations/areas and ${catCountRow?.cnt || 0} product categories into D1!`,
  };
}

/**
 * 2. Rate Estimator: POST /order-rates
 */
export async function estimateUpayaRate(db, {
  initial_weight,
  location_id,
  service_type_id,
  order_type = 'delivery_order',
  length = null,
  breadth = null,
  height = null,
  sender_location_id = null,
  sender_branch_name = '',
}) {
  if (!location_id) throw new Error('location_id is required for estimating Upaya rates.');
  if (!initial_weight || initial_weight <= 0) throw new Error('initial_weight must be greater than 0.');

  const resolvedCfg = await resolveUpayaConfigForSender(db, {
    senderLocationId: sender_location_id,
    senderBranchName: sender_branch_name,
  });

  const payload = {
    initial_weight: Number(initial_weight),
    location_id: Number(location_id),
    service_type_id: Number(service_type_id || 3),
    order_type: order_type || 'delivery_order',
    length: length ? Number(length) : null,
    breadth: breadth ? Number(breadth) : null,
    height: height ? Number(height) : null,
  };

  const res = await callUpayaApi(db, {
    endpoint: '/order-rates',
    method: 'POST',
    body: payload,
    apiKeyOverride: resolvedCfg.apiKey,
  });

  const data = res?.data || res || {};
  const actualFromLocId = Number(data.fromLocationId || 0) || null;
  const fromMeta = actualFromLocId ? await resolveBranchMetaByLocationId(db, actualFromLocId) : null;

  // Persist detected default account origin when using the default global key
  if (!resolvedCfg.isBranchSpecificAccount && actualFromLocId) {
    await db.prepare(`
      UPDATE integration_upaya_settings
      SET default_from_location_id = ?, default_from_branch_name = ?, updated_at = datetime('now')
      WHERE id = 1
    `).bind(actualFromLocId, fromMeta?.branchName || `Location #${actualFromLocId}`).run().catch(() => {});
  }

  const reqSenderLocId = sender_location_id ? Number(sender_location_id) : null;
  const senderMismatch = Boolean(
    reqSenderLocId && actualFromLocId && reqSenderLocId !== actualFromLocId
  );

  return {
    ...data,
    fromLocationId: actualFromLocId || data.fromLocationId,
    fromBranchName: fromMeta?.branchName || resolvedCfg.resolvedFromBranchName || null,
    usedBranchAccount: resolvedCfg.isBranchSpecificAccount,
    accountLabel: resolvedCfg.accountLabel,
    senderMismatch,
  };
}

/**
 * Helper to check Upaya /order-lists for duplicate prevention on timeout or 500
 */
async function findExistingUpayaOrder(db, referenceId, apiKeyOverride = null) {
  try {
    const res = await callUpayaApi(db, {
      endpoint: `/order-lists?keyword=${encodeURIComponent(referenceId)}`,
      method: 'GET',
      apiKeyOverride,
    });
    const list = res?.data || [];
    if (Array.isArray(list) && list.length > 0) {
      const match = list.find((o) => (o.orderReferenceId || '').trim() === referenceId.trim());
      if (match) {
        return {
          trackingCode: match.trackingCode,
          orderId: match.id,
          currentStatus: match.currentStatus,
        };
      }
    }
  } catch (err) {
    console.warn(`findExistingUpayaOrder check failed for ref ${referenceId}:`, err.message);
  }
  return null;
}

/**
 * 3. Duplicate-Safe Order Creation: POST /add-order
 */
export async function dispatchOrdersToUpaya(db, rawOrders) {
  await ensureUpayaTables(db);
  const ordersArray = Array.isArray(rawOrders) ? rawOrders : [rawOrders];
  if (ordersArray.length === 0) throw new Error('No orders provided for dispatch.');
  if (ordersArray.length > 100) throw new Error('Upaya accepts at most 100 orders per request.');

  const firstOrder = ordersArray[0] || {};
  const requestedSenderLocId = firstOrder.sender_location_id ? Number(firstOrder.sender_location_id) : null;
  const requestedSenderBranchName = firstOrder.sender_branch_name ? String(firstOrder.sender_branch_name).trim() : '';
  const allowFallbackSender = Boolean(firstOrder.allow_fallback_sender_account);

  // Resolve exact Upaya Sender Account & API Key for the chosen Sender Branch
  let config = await resolveUpayaConfigForSender(db, {
    senderLocationId: requestedSenderLocId,
    senderBranchName: requestedSenderBranchName,
    senderAccountId: firstOrder.sender_account_id || null,
  });

  // If using the default global key and its Upaya origin hasn't been probed yet, detect it now (read-only)
  if (!config.isBranchSpecificAccount && !config.resolvedFromLocationId && (requestedSenderLocId || requestedSenderBranchName)) {
    try {
      const detected = await detectDefaultUpayaOrigin(db, { force: true });
      if (detected?.fromLocationId) {
        config = {
          ...config,
          resolvedFromLocationId: detected.fromLocationId,
          resolvedFromBranchName: detected.fromBranchName,
        };
      }
    } catch (detectErr) {
      console.warn('Could not auto-detect default Upaya origin:', detectErr.message);
    }
  }

  // Strict Sender Branch Mismatch Guard: prevent silently creating Kathmandu orders under Butwal's Upaya account
  if (
    requestedSenderLocId &&
    config.resolvedFromLocationId &&
    Number(requestedSenderLocId) !== Number(config.resolvedFromLocationId) &&
    !allowFallbackSender
  ) {
    const reqLabel = requestedSenderBranchName || `Location #${requestedSenderLocId}`;
    const actualLabel = config.resolvedFromBranchName || `Location #${config.resolvedFromLocationId}`;
    throw new Error(
      `Sender Branch Mismatch: Upaya Client API v1 binds every order's Sender Branch to the API Key's account. ` +
      `You selected Sender Branch "${reqLabel}", but no "${reqLabel}" Upaya API Key is configured (active key belongs to "${actualLabel}"). ` +
      `Please add your "${reqLabel}" Upaya Client API Key in Upaya Settings → Configuration & Keys → Branch-Specific Sender Accounts so Upaya sets Sender Branch = "${reqLabel}".`
    );
  }

  const isPrepaid = config.isPrepaid;

  const sanitizedOrders = [];
  const internalIdsMap = new Map();

  for (let i = 0; i < ordersArray.length; i++) {
    const o = ordersArray[i];

    const cleanPhone = String(o.receiver_contact || '').replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      throw new Error(`Order #${i + 1} (${o.order_reference_id || 'unnamed'}): receiver_contact must be exactly 10 digits (got "${o.receiver_contact}").`);
    }

    if (!o.receiver_name || !o.receiver_name.trim()) {
      throw new Error(`Order #${i + 1}: receiver_name is required.`);
    }

    if (!o.receiver_address || !o.receiver_address.trim()) {
      throw new Error(`Order #${i + 1}: receiver_address is required.`);
    }

    if (!o.area_id && !o.destination_location_id) {
      throw new Error(`Order #${i + 1}: area_id or destination_location_id is required.`);
    }

    // Authoritative server-side destination area_id integrity check:
    // Guarantees the area_id sent to Upaya strictly belongs to the chosen destination branch/location_id
    // and blocks/repairs stale or mismatched area_id values (such as legacy synthetic IDs 9118/9119/9120).
    let resolvedAreaId = Number(o.area_id || 0);
    const requestedDestLocId = o.destination_location_id ? Number(o.destination_location_id) : null;
    const requestedDestName = String(o.destination_branch_name || '').trim();

    if (requestedDestLocId || requestedDestName) {
      const areaRow = resolvedAreaId
        ? await db
            .prepare('SELECT area_id, location_id, location_name, area_name, hub_name FROM upaya_cached_locations WHERE area_id = ? LIMIT 1')
            .bind(resolvedAreaId)
            .first()
            .catch(() => null)
        : null;

      const locMatches = Boolean(
        areaRow &&
        (!requestedDestLocId || Number(areaRow.location_id) === requestedDestLocId)
      );

      const cleanName = (val) =>
        String(val || '')
          .toLowerCase()
          .replace(/\b(central|hub|branch)\b/g, '')
          .replace(/\s+/g, ' ')
          .trim();

      const nameMatches = Boolean(
        !requestedDestName ||
        !areaRow ||
        cleanName(areaRow.location_name) === cleanName(requestedDestName) ||
        cleanName(areaRow.area_name) === cleanName(requestedDestName) ||
        cleanName(areaRow.location_name).includes(cleanName(requestedDestName)) ||
        cleanName(requestedDestName).includes(cleanName(areaRow.location_name))
      );

      if (!areaRow || !locMatches || !nameMatches) {
        let repaired = null;

        // 1. Try authoritative area for the requested destination_location_id
        if (requestedDestLocId) {
          repaired = await db
            .prepare(
              `SELECT area_id, location_id, location_name, area_name
               FROM upaya_cached_locations
               WHERE location_id = ?
               ORDER BY CASE WHEN LOWER(area_name) = LOWER(location_name) THEN 0 ELSE 1 END, area_id ASC
               LIMIT 1`
            )
            .bind(requestedDestLocId)
            .first()
            .catch(() => null);
        }

        // 2. Fallback: match exact destination_branch_name in upaya_cached_locations (handles stale browser tabs)
        if (!repaired && requestedDestName) {
          const normReq = cleanName(requestedDestName);
          repaired = await db
            .prepare(
              `SELECT area_id, location_id, location_name, area_name
               FROM upaya_cached_locations
               WHERE LOWER(location_name) = LOWER(?) OR LOWER(location_name) = LOWER(?)
               ORDER BY CASE WHEN LOWER(area_name) = LOWER(location_name) THEN 0 ELSE 1 END, area_id ASC
               LIMIT 1`
            )
            .bind(requestedDestName, normReq)
            .first()
            .catch(() => null);
        }

        if (repaired && repaired.area_id) {
          console.warn(
            `[Upaya Destination Guard] Corrected mismatched area_id ${resolvedAreaId} -> ${repaired.area_id} (${repaired.location_name}, loc #${repaired.location_id}) for requested "${requestedDestName || requestedDestLocId}".`
          );
          resolvedAreaId = Number(repaired.area_id);
        } else if (!areaRow) {
          throw new Error(
            `Order #${i + 1}: Invalid Upaya destination branch "${requestedDestName || requestedDestLocId}" (area_id=${resolvedAreaId}). Please refresh Upaya Branches and re-select the destination branch.`
          );
        }
      }
    }

    if (!resolvedAreaId) {
      throw new Error(`Order #${i + 1}: Unable to resolve a valid Upaya destination area_id.`);
    }

    const rawRef = String(o.order_reference_id || o.tracking_number || `RTC_${Date.now()}_${i}`)
      .replace(/[^a-zA-Z0-9_ ]/g, '_')
      .substring(0, 250);

    const orderType = o.order_type || 'delivery_order';

    let codAmount = Number(o.cod_amount || 0);
    if (isPrepaid || orderType === 'return_order') {
      codAmount = 0;
    }

    const senderBranchName = o.sender_branch_name ? String(o.sender_branch_name).trim() : '';
    const senderLocationId = o.sender_location_id ? Number(o.sender_location_id) : null;
    const senderAreaId = o.sender_area_id ? Number(o.sender_area_id) : null;
    const baseClientNote = o.client_note ? String(o.client_note).trim() : '';
    const combinedClientNote = senderBranchName
      ? (baseClientNote
          ? `[Sender Branch: ${senderBranchName}] ${baseClientNote}`
          : `Sender Branch: ${senderBranchName}`
        ).substring(0, 250)
      : baseClientNote
        ? baseClientNote.substring(0, 250)
        : undefined;

    const payloadItem = {
      receiver_name: String(o.receiver_name).trim().substring(0, 100),
      receiver_contact: cleanPhone,
      receiver_alternate_number: o.receiver_alternate_number ? String(o.receiver_alternate_number).trim() : undefined,
      receiver_address: String(o.receiver_address).trim().substring(0, 100),
      receiver_landmark: o.receiver_landmark ? String(o.receiver_landmark).trim().substring(0, 250) : undefined,
      area_id: resolvedAreaId,
      service_type_id: Number(o.service_type_id || config.defaultServiceTypeId || 3),
      product_category_id: Number(o.product_category_id || 1),
      product_description: o.product_description ? String(o.product_description).substring(0, 2500) : undefined,
      product_price: Math.max(1, Number(o.product_price || codAmount || 100)),
      cod_amount: codAmount,
      weight: Math.max(0.1, Number(o.weight || 1)),
      length: o.length ? Number(o.length) : 0,
      breadth: o.breadth ? Number(o.breadth) : 0,
      height: o.height ? Number(o.height) : 0,
      order_type: orderType,
      order_reference_id: rawRef,
      client_note: combinedClientNote,
    };

    if (orderType === 'exchange_order') {
      payloadItem.return_product_name = String(o.return_product_name || o.product_description || 'Exchanged Item');
      payloadItem.return_product_weight = Math.max(0.1, Number(o.return_product_weight || o.weight || 1));
      payloadItem.return_product_category_id = Number(o.return_product_category_id || o.product_category_id || 1);
      payloadItem.return_item_value = Math.max(1, Number(o.return_item_value || o.product_price || 100));
      payloadItem.return_product_description = o.return_product_description ? String(o.return_product_description).substring(0, 250) : undefined;
      payloadItem.return_product_length = o.return_product_length ? Number(o.return_product_length) : null;
      payloadItem.return_product_breadth = o.return_product_breadth ? Number(o.return_product_breadth) : null;
      payloadItem.return_product_height = o.return_product_height ? Number(o.return_product_height) : null;
    }

    sanitizedOrders.push(payloadItem);
    internalIdsMap.set(rawRef, {
      internalShipmentId: String(o.internal_shipment_id || o.id || rawRef),
      payloadItem,
      senderLocationId,
      senderAreaId,
      senderBranchName: senderBranchName || null,
    });
  }

  for (const item of sanitizedOrders) {
    const existingLink = await db.prepare('SELECT id, tracking_code FROM upaya_shipment_links WHERE order_reference_id = ?').bind(item.order_reference_id).first();
    if (existingLink && existingLink.tracking_code) {
      throw new Error(`Order with reference "${item.order_reference_id}" has already been dispatched to Upaya (Tracking Code: ${existingLink.tracking_code}).`);
    }
  }

  let responseData;
  try {
    responseData = await callUpayaApi(db, {
      endpoint: '/add-order',
      method: 'POST',
      body: { orders: sanitizedOrders },
      timeoutMs: 35000,
      apiKeyOverride: config.apiKey,
    });
  } catch (err) {
    console.warn('POST /add-order failed or timed out. Initiating Duplicate Guard Check...', err.message);

    const firstRef = sanitizedOrders[0].order_reference_id;
    const existingRemote = await findExistingUpayaOrder(db, firstRef, config.apiKey);

    if (existingRemote && existingRemote.trackingCode) {
      console.log(`Duplicate Guard: Found order ${firstRef} already created with trackingCode ${existingRemote.trackingCode}.`);
      responseData = {
        data: {
          message: 'Order recovered via Duplicate Guard check.',
          data: [{ trackingCode: existingRemote.trackingCode, orderReferenceId: firstRef }],
        },
      };
    } else {
      console.log('Duplicate Guard: Order not found remotely. Retrying once after 2s backoff...');
      await new Promise((r) => setTimeout(r, 2000));
      responseData = await callUpayaApi(db, {
        endpoint: '/add-order',
        method: 'POST',
        body: { orders: sanitizedOrders },
        timeoutMs: 35000,
        apiKeyOverride: config.apiKey,
      });
    }
  }

  const results = responseData?.data?.data || [];
  const dispatchedList = [];

  for (const resItem of results) {
    const trackingCode = resItem.trackingCode;
    const refId = resItem.orderReferenceId;
    const meta = internalIdsMap.get(refId);

    if (meta && trackingCode) {
      const p = meta.payloadItem;
      await db.prepare(`
        INSERT INTO upaya_shipment_links (
          internal_shipment_id, order_reference_id, tracking_code, order_type,
          area_id, service_type_id, product_category_id, cod_amount,
          sender_location_id, sender_area_id, sender_branch_name, sender_account_id,
          current_status, is_final_status, last_synced_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unassigned-pickup', 0, datetime('now'))
        ON CONFLICT(order_reference_id) DO UPDATE SET
          tracking_code = excluded.tracking_code,
          sender_location_id = COALESCE(excluded.sender_location_id, upaya_shipment_links.sender_location_id),
          sender_area_id = COALESCE(excluded.sender_area_id, upaya_shipment_links.sender_area_id),
          sender_branch_name = COALESCE(excluded.sender_branch_name, upaya_shipment_links.sender_branch_name),
          sender_account_id = COALESCE(excluded.sender_account_id, upaya_shipment_links.sender_account_id),
          current_status = 'unassigned-pickup',
          last_synced_at = datetime('now')
      `).bind(
        meta.internalShipmentId,
        refId,
        trackingCode,
        p.order_type,
        p.area_id,
        p.service_type_id,
        p.product_category_id,
        p.cod_amount,
        meta.senderLocationId,
        meta.senderAreaId,
        meta.senderBranchName,
        config.senderAccountId || null
      ).run();

      try {
        await db.prepare(`
          UPDATE shipments SET
            third_party_order_id = ?,
            third_party_courier_name = 'Upaya City Cargo',
            updated_at = datetime('now')
          WHERE tracking_number = ? OR id = ?
        `).bind(trackingCode, meta.internalShipmentId, meta.internalShipmentId).run();
      } catch (shipErr) {
        console.warn('Could not update core shipment third_party fields:', shipErr.message);
      }

      try {
        const refWithDash = refId.replace(/_/g, '-');
        await db.prepare(`
          UPDATE vendor_order SET
            third_party_order_id = ?,
            third_party_courier_name = 'Upaya City Cargo',
            updated_at = datetime('now')
          WHERE tracking_number = ? OR tracking_number = ? OR id = ?
        `).bind(trackingCode, refId, refWithDash, meta.internalShipmentId).run();
      } catch (voErr) {
        console.warn('Could not update vendor_order third_party fields:', voErr.message);
      }

      dispatchedList.push({
        internalShipmentId: meta.internalShipmentId,
        orderReferenceId: refId,
        trackingCode,
        currentStatus: 'unassigned-pickup',
        codAmount: p.cod_amount,
        senderBranchName: meta.senderBranchName,
      });
    }
  }

  return {
    success: true,
    message: responseData?.data?.message || 'Orders dispatched successfully to Upaya.',
    dispatchedCount: dispatchedList.length,
    orders: dispatchedList,
  };
}

/**
 * 4. Update COD amount: PUT /update-order/{tracking_code}
 */
export async function updateUpayaOrderCod(db, trackingCode, newCodAmount) {
  if (!trackingCode) throw new Error('trackingCode is required.');
  const cod = Math.max(0, Number(newCodAmount));

  const link = await db.prepare('SELECT current_status FROM upaya_shipment_links WHERE tracking_code = ?').bind(trackingCode).first();
  if (link && link.current_status !== 'unassigned-pickup') {
    throw new Error(`Cannot update COD. Order is in "${link.current_status}" status. Upaya only allows COD updates while order is "unassigned-pickup".`);
  }

  const res = await callUpayaApi(db, {
    endpoint: `/update-order/${encodeURIComponent(trackingCode)}`,
    method: 'PUT',
    body: { cod_amount: cod },
    trackingCode,
  });

  await db.prepare(`
    UPDATE upaya_shipment_links SET cod_amount = ?, last_synced_at = datetime('now') WHERE tracking_code = ?
  `).bind(cod, trackingCode).run();

  return res;
}

/**
 * Helper: Map Upaya hyphenated status slug to core RTC internal status
 */
export function mapUpayaStatusToInternal(rawStatusOrSlug) {
  const s = String(rawStatusOrSlug || '').trim().toLowerCase().replace(/[\s_]+/g, '-');
  if (!s || s === 'pending' || s === 'unassigned-pickup' || s === 'order-created' || s === 'created') {
    return 'pending';
  }
  if (s === 'delivered' || s === 'completed' || (s.includes('deliver') && !s.includes('out') && !s.includes('fail') && !s.includes('attempt') && !s.includes('resched') && !s.includes('undeliver'))) {
    return 'delivered';
  }
  if (s === 'returned-to-vendor' || s === 'returned' || s.includes('return') || s === 'rto') {
    return 'returned';
  }
  if (s === 'cancelled' || s === 'canceled' || s === 'dispose' || s === 'loss-and-damage') {
    return 'cancelled';
  }
  if (s === 'dispatched-with-rider' || s === 'out-for-delivery' || s === 'assigned-for-delivery' || s.includes('out-for-delivery') || s.includes('with-rider')) {
    return 'out_for_delivery';
  }
  if (s.includes('fail') || s.includes('attempt') || s.includes('hold') || s.includes('resched') || s.includes('undeliver')) {
    return 'failed';
  }
  if (s.includes('destination') || s === 'arrived-at-destination' || s === 'received-at-destination-hub') {
    return 'arrived_at_destination';
  }
  if (
    s === 'received-at-hub' ||
    s === 'received-at-branch' ||
    s === 'hub-received' ||
    s === 'at-hub' ||
    s === 'at-branch' ||
    s === 'arrived-at-hub' ||
    s.includes('received-at-hub') ||
    s.includes('hub-received') ||
    s.includes('origin-hub') ||
    s.includes('sorted-at-hub')
  ) {
    return 'received_at_branch';
  }
  if (s.includes('transit') || s.includes('dispatch') || s.includes('manifest') || s.includes('linehaul') || s.includes('forwarded')) {
    return 'in_transit';
  }
  if (s === 'picked-up' || s.includes('picked') || s.includes('collected')) {
    return 'picked_up';
  }
  if (s === 'assigned-pickup' || s.includes('assigned') || s.includes('pickup')) {
    return 'assigned';
  }
  return 'in_transit';
}

/**
 * Helper: Format Upaya status slug or title into clean human-readable Title Case
 */
export function formatUpayaStatusLabel(rawStatusOrSlug) {
  const str = String(rawStatusOrSlug || '').trim();
  if (!str) return 'Pending';
  return str
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : ''))
    .join(' ');
}

/**
 * Helper: Sanitize Upaya remarks so zero 3PL/Upaya internal names leak to vendor portal
 */
function sanitizeUpayaRemark(text, fallbackHub = '') {
  const raw = String(text || '').trim();
  if (raw && !/upaya|3pl|third[- ]?party|waybill|external/i.test(raw)) {
    return fallbackHub ? `${fallbackHub} — ${raw}` : raw;
  }
  return fallbackHub ? `Processed at ${fallbackHub}` : '';
}

/**
 * Helper: Normalize carrier local Nepal timestamps ("03-Dec-2026, 10:29:47") to strict ISO-8601 with +05:45 offset
 */
export function normalizeCarrierTimestampToNepalISO(raw) {
  if (!raw) return new Date().toISOString();
  const str = String(raw).trim();
  if (!str) return new Date().toISOString();

  // Already ISO with explicit timezone (Z or +/-HH:MM)
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/.test(str)) {
    return str;
  }

  // Carrier Nepal local format: "YYYY-MM-DD HH:MM:SS" or "YYYY-MM-DDTHH:MM:SS" (no TZ offset -> Nepal +05:45)
  const ymd = str.match(/^(\d{4}-\d{2}-\d{2})[T\s](\d{2}:\d{2}(?::\d{2})?)$/);
  if (ymd) {
    const timePart = ymd[2].length === 5 ? `${ymd[2]}:00` : ymd[2];
    return `${ymd[1]}T${timePart}+05:45`;
  }

  // Carrier format: "03-Dec-2026, 10:29:47" or "03-Dec-2026 10:29:47" (Nepal Standard Time +05:45)
  const dmy = str.match(/^(\d{1,2})[-\s]([A-Za-z]{3})[-\s](\d{4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (dmy) {
    const months = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };
    const mStr = months[dmy[2].toLowerCase()];
    if (mStr) {
      const dd = String(dmy[1]).padStart(2, '0');
      const hh = String(dmy[4]).padStart(2, '0');
      const mm = String(dmy[5]).padStart(2, '0');
      const ss = String(dmy[6] || '00').padStart(2, '0');
      return `${dmy[3]}-${mStr}-${dd}T${hh}:${mm}:${ss}+05:45`;
    }
  }

  return str;
}

/**
 * Helper: Build chronological (oldest -> newest) vendor-safe tracking events from Upaya trackingHistory
 */
export function buildSanitizedUpayaEvents(rawDetails, fallbackStatus = '', fallbackUpdatedAt = '', baseEvents = []) {
  const history = Array.isArray(rawDetails?.trackingHistory) ? rawDetails.trackingHistory : [];

  // Convert Upaya trackingHistory (Upaya returns newest first -> reverse to oldest first)
  const carrierEvents = [...history]
    .reverse()
    .map((item) => {
      const title = formatUpayaStatusLabel(item.status || 'In Transit');
      const internalStatus = mapUpayaStatusToInternal(item.status);
      const hub = String(item.hubName || '').trim();
      const notes = sanitizeUpayaRemark(item.actionRemarks, hub);
      return {
        status: internalStatus,
        title,
        preserve_title: true,
        source: 'carrier_tracking',
        location: hub,
        notes,
        at: normalizeCarrierTimestampToNepalISO(item.createdAt || fallbackUpdatedAt || new Date().toISOString()),
      };
    });

  // If no trackingHistory array yet, synthesize single status node from current_status
  if (carrierEvents.length === 0 && fallbackStatus) {
    const title = formatUpayaStatusLabel(rawDetails?.status || fallbackStatus);
    const hub = String(rawDetails?.receiverHub || rawDetails?.clientHub || '').trim();
    carrierEvents.push({
      status: mapUpayaStatusToInternal(fallbackStatus),
      title,
      preserve_title: true,
      source: 'carrier_tracking',
      location: hub,
      notes: hub ? `Updated at ${hub}` : 'Order status updated.',
      at: normalizeCarrierTimestampToNepalISO(rawDetails?.latestUpdateDate || fallbackUpdatedAt || new Date().toISOString()),
    });
  }

  // Keep ONLY genuine initial booking/creation event(s) when authoritative carrierEvents exist,
  // stripping stale/accidental manual status clicks ("Advanced to out for delivery", etc.)
  const preservedBase = (Array.isArray(baseEvents) ? baseEvents : []).filter((ev) => {
    if (!ev) return false;
    if (ev.source === 'carrier_tracking' || ev.partner) return false;
    const notes = String(ev.notes || '');
    if (/3pl|third[- ]?party|upaya|external courier|external waybill/i.test(notes)) return false;
    if (carrierEvents.length > 0) {
      const st = String(ev.status || '').toLowerCase().trim();
      const isInitialBooking =
        st === 'pending' ||
        /order created|shipment booked|order received in system|booked via/i.test(notes);
      return isInitialBooking;
    }
    return true;
  });

  return [...preservedBase, ...carrierEvents];
}

/**
 * Helper: Sync Upaya live status & sanitized tracking timeline into core D1 tables ('shipments' & 'vendor_order')
 */
export async function syncUpayaTrackingToCoreTables(db, trackingCode, trackingData = {}) {
  if (!trackingCode) return;

  const normalizedStatus = String(trackingData.normalizedStatus || trackingData.status || '')
    .toLowerCase()
    .replace(/\s+/g, '-');
  const internalStatus = mapUpayaStatusToInternal(normalizedStatus);
  const latestUpdate = normalizeCarrierTimestampToNepalISO(trackingData.latestUpdateDate || new Date().toISOString());

  // Resolve internal shipment / tracking number
  const link = await db
    .prepare('SELECT internal_shipment_id, order_reference_id, last_synced_at FROM upaya_shipment_links WHERE tracking_code = ?')
    .bind(trackingCode)
    .first()
    .catch(() => null);

  let shipmentRow = await db
    .prepare('SELECT id, company_id, tracking_number, status, branch_id, destination_branch_id, delivery_fee, tracking_events_json FROM shipments WHERE third_party_order_id = ?')
    .bind(trackingCode)
    .first()
    .catch(() => null);

  if (!shipmentRow && link?.internal_shipment_id) {
    shipmentRow = await db
      .prepare('SELECT id, company_id, tracking_number, status, branch_id, destination_branch_id, delivery_fee, tracking_events_json FROM shipments WHERE id = ? OR tracking_number = ?')
      .bind(link.internal_shipment_id, link.internal_shipment_id)
      .first()
      .catch(() => null);
  }

  const refWithDash = link?.order_reference_id ? String(link.order_reference_id).replace(/_/g, '-') : null;
  const targetTrackingNumber = shipmentRow?.tracking_number || refWithDash || link?.order_reference_id || null;

  // 1. Update 'shipments' table
  if (shipmentRow?.id) {
    let existingShipEvents = [];
    if (shipmentRow.tracking_events_json) {
      try { existingShipEvents = JSON.parse(shipmentRow.tracking_events_json); } catch {}
    }
    const mergedShipEvents = buildSanitizedUpayaEvents(trackingData, normalizedStatus, latestUpdate, existingShipEvents);
    const latestMergedEv = mergedShipEvents.length > 0 ? mergedShipEvents[mergedShipEvents.length - 1] : null;
    const resolvedStatusUpdatedAt = normalizeCarrierTimestampToNepalISO(latestMergedEv?.at || latestUpdate);
    const carrierDeliveredEv = [...mergedShipEvents]
      .reverse()
      .find((ev) => String(ev?.status || '').toLowerCase() === 'delivered');
    const resolvedDeliveredAt = carrierDeliveredEv?.at || resolvedStatusUpdatedAt;
    try {
      if (internalStatus === 'delivered') {
        await db.prepare(`
          UPDATE shipments SET
            status = ?,
            tracking_events_json = ?,
            status_updated_at = ?,
            delivered_at = ?,
            updated_at = datetime('now')
          WHERE id = ?
        `).bind(internalStatus, JSON.stringify(mergedShipEvents), resolvedStatusUpdatedAt, resolvedDeliveredAt, shipmentRow.id).run();

        // Settle branch tier commissions idempotently when 3PL marks shipment delivered
        if (String(shipmentRow.status || '').toLowerCase() !== 'delivered' && Number(shipmentRow.delivery_fee || 0) > 0) {
          try {
            const bw = await import('./services/BranchWalletLedgerService.js');
            await bw.recordBranchShipmentDeliveredCommissions(db, {
              companyId: shipmentRow.company_id || 1,
              shipmentId: shipmentRow.id,
              trackingNumber: shipmentRow.tracking_number,
              originBranchId: shipmentRow.branch_id,
              destinationBranchId: shipmentRow.destination_branch_id || shipmentRow.branch_id,
              deliveryFee: Number(shipmentRow.delivery_fee || 0),
              actor: 'UPAYA_LIVE_DELIVERED',
            });
          } catch {}
        }
      } else {
        await db.prepare(`
          UPDATE shipments SET
            status = ?,
            tracking_events_json = ?,
            status_updated_at = ?,
            delivered_at = NULL,
            updated_at = datetime('now')
          WHERE id = ?
        `).bind(internalStatus, JSON.stringify(mergedShipEvents), resolvedStatusUpdatedAt, shipmentRow.id).run();
      }
    } catch (e) {
      console.warn('Could not sync Upaya tracking into shipments:', e.message);
    }
  }

  // 2. Update 'vendor_order' table
  try {
    let voRow = null;
    if (targetTrackingNumber) {
      voRow = await db
        .prepare('SELECT id, tracking_events_json FROM vendor_order WHERE tracking_number = ? OR third_party_order_id = ?')
        .bind(targetTrackingNumber, trackingCode)
        .first()
        .catch(() => null);
    } else {
      voRow = await db
        .prepare('SELECT id, tracking_events_json FROM vendor_order WHERE third_party_order_id = ?')
        .bind(trackingCode)
        .first()
        .catch(() => null);
    }

    if (voRow?.id) {
      let existingVoEvents = [];
      if (voRow.tracking_events_json) {
        try { existingVoEvents = JSON.parse(voRow.tracking_events_json); } catch {}
      }
      const mergedVoEvents = buildSanitizedUpayaEvents(trackingData, normalizedStatus, latestUpdate, existingVoEvents);
      if (internalStatus === 'delivered') {
        await db.prepare(`
          UPDATE vendor_order SET
            status = ?,
            tracking_events_json = ?,
            status_updated_at = ?,
            delivered_at = COALESCE(delivered_at, datetime('now')),
            updated_at = datetime('now')
          WHERE id = ?
        `).bind(internalStatus, JSON.stringify(mergedVoEvents), latestUpdate, voRow.id).run();
      } else {
        await db.prepare(`
          UPDATE vendor_order SET
            status = ?,
            tracking_events_json = ?,
            status_updated_at = ?,
            updated_at = datetime('now')
          WHERE id = ?
        `).bind(internalStatus, JSON.stringify(mergedVoEvents), latestUpdate, voRow.id).run();
      }
    }
  } catch (e) {
    console.warn('Could not sync Upaya tracking into vendor_order:', e.message);
  }
}

/**
 * Helper: Fetch vendor-safe Upaya tracking status & timeline for a given order (no 3PL/Upaya leakage)
 */
export async function getVendorSafeUpayaTracking(db, { trackingNumber = '', shipmentId = null, refreshLive = true, existingEvents = [] } = {}) {
  await ensureUpayaTables(db);
  const trk = String(trackingNumber || '').trim();
  const trkUnderscore = trk.replace(/[^a-zA-Z0-9_ ]/g, '_');

  let link = null;
  if (trk) {
    link = await db.prepare(`
      SELECT * FROM upaya_shipment_links
      WHERE order_reference_id = ? OR order_reference_id = ? OR internal_shipment_id = ?
      ORDER BY id DESC LIMIT 1
    `).bind(trk, trkUnderscore, trk).first().catch(() => null);
  }

  if (!link && shipmentId) {
    const candidateById = await db.prepare(`
      SELECT * FROM upaya_shipment_links WHERE internal_shipment_id = ? ORDER BY id DESC LIMIT 1
    `).bind(String(shipmentId)).first().catch(() => null);
    if (candidateById) {
      const candRef = String(candidateById.order_reference_id || '').trim().replace(/_/g, '-').toUpperCase();
      const reqRef = trk.replace(/_/g, '-').toUpperCase();
      // Guard against vendor_order.id colliding with an unrelated shipments.id
      if (!reqRef || !candRef || candRef === reqRef) {
        link = candidateById;
      }
    }
  }

  if (!link && trk) {
    const ship = await db.prepare(`
      SELECT id, third_party_order_id FROM shipments WHERE tracking_number = ? LIMIT 1
    `).bind(trk).first().catch(() => null);
    if (ship?.third_party_order_id) {
      link = await db.prepare(`
        SELECT * FROM upaya_shipment_links WHERE tracking_code = ? ORDER BY id DESC LIMIT 1
      `).bind(ship.third_party_order_id).first().catch(() => null);
    }
    if (!link && ship?.id) {
      link = await db.prepare(`
        SELECT * FROM upaya_shipment_links WHERE internal_shipment_id = ? ORDER BY id DESC LIMIT 1
      `).bind(String(ship.id)).first().catch(() => null);
    }
  }

  if (!link || !link.tracking_code) return null;

  let rawDetails = null;
  if (link.raw_details_json) {
    try { rawDetails = JSON.parse(link.raw_details_json); } catch {}
  }

  // Refresh live from Upaya if non-final or not yet fetched
  if (refreshLive && (!link.is_final_status || !rawDetails || !Array.isArray(rawDetails.trackingHistory))) {
    try {
      const live = await trackUpayaOrder(db, link.tracking_code);
      if (live) {
        rawDetails = live;
        link.current_status = live.normalizedStatus || link.current_status;
        link.is_final_status = live.isFinalStatus ? 1 : 0;
      }
    } catch (e) {
      console.warn('Live Upaya track refresh fell back to cached D1 state:', e.message);
    }
  }

  const normalizedStatus = String(rawDetails?.normalizedStatus || rawDetails?.status || link.current_status || '')
    .toLowerCase()
    .replace(/\s+/g, '-');
  const liveStatusLabel = formatUpayaStatusLabel(rawDetails?.status || link.current_status || 'Pending');
  const internalStatus = mapUpayaStatusToInternal(normalizedStatus);
  const latestUpdateDate = rawDetails?.latestUpdateDate || link.last_synced_at || null;
  const latestHistoryItem = Array.isArray(rawDetails?.trackingHistory) && rawDetails.trackingHistory.length > 0
    ? rawDetails.trackingHistory[0]
    : null;
  const currentHub = String(latestHistoryItem?.hubName || rawDetails?.receiverHub || rawDetails?.clientHub || '').trim();

  const mergedEvents = buildSanitizedUpayaEvents(rawDetails, normalizedStatus, latestUpdateDate, existingEvents);

  const proof = rawDetails?.proof || null;
  const hasRealProof = Boolean(
    proof?.proofOfDelivery?.signature ||
    (Array.isArray(proof?.proofOfDelivery?.images) && proof.proofOfDelivery.images.length > 0) ||
    proof?.proofOfPickup?.signature ||
    (Array.isArray(proof?.proofOfPickup?.images) && proof.proofOfPickup.images.length > 0)
  );

  return {
    hasCarrierTracking: true,
    internalStatus,
    liveStatusLabel,
    latestUpdateDate,
    currentHub,
    events: mergedEvents,
    proof: hasRealProof ? proof : null,
    isFinalStatus: Boolean(link.is_final_status),
  };
}

/**
 * Helper: Batch-enrich a list of vendor_order or shipments rows with live Upaya status & sanitized timeline
 */
export async function enrichOrdersWithUpayaTracking(
  db,
  rows = [],
  { isSingleLookup = false, stripThirdParty = false, waitUntil = null, forceLive = false, sourceTable = 'shipments' } = {}
) {
  if (!Array.isArray(rows) || rows.length === 0) return rows;
  const sanitizeOutput = (r) =>
    stripThirdParty ? { ...r, third_party_courier_name: null, third_party_order_id: null } : r;
  try {
    await ensureUpayaTables(db);
    const { results: links } = await db
      .prepare(
        `SELECT id, internal_shipment_id, order_reference_id, tracking_code,
                current_status, is_final_status, raw_details_json, last_synced_at
         FROM upaya_shipment_links
         ORDER BY id DESC
         LIMIT 500`
      )
      .all()
      .catch(() => ({ results: [] }));

    if (!links || links.length === 0) return rows.map(sanitizeOutput);

    // Build fast lookup maps
    const normalizeRefKey = (val) =>
      String(val || '')
        .trim()
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .toUpperCase();

    const byRef = new Map();
    const byShipId = new Map();
    const byTrkCode = new Map();
    for (const l of links) {
      if (l.order_reference_id) {
        const ref = String(l.order_reference_id).trim();
        byRef.set(ref, l);
        byRef.set(ref.replace(/_/g, '-'), l);
        byRef.set(ref.replace(/[^a-zA-Z0-9_ ]/g, '_'), l);
        const normKey = normalizeRefKey(ref);
        if (normKey) byRef.set(normKey, l);
      }
      if (l.internal_shipment_id) {
        byShipId.set(String(l.internal_shipment_id).trim(), l);
      }
      if (l.tracking_code) {
        byTrkCode.set(String(l.tracking_code).trim(), l);
      }
    }

    // Match rows to links strictly:
    // 1. Exact third_party_order_id (Upaya tracking_code)
    // 2. Exact normalized tracking_number <-> order_reference_id (globally unique across shipments & vendor_order)
    // 3. internal_shipment_id ONLY for 'shipments' rows AND ONLY when order_reference_id does not contradict tracking_number
    //    (NEVER match vendor_order.id against internal_shipment_id because they use separate autoincrement sequences!)
    const matchedPairs = rows.map((row) => {
      const trk = String(row.tracking_number || '').trim();
      const trkUnderscore = trk.replace(/[^a-zA-Z0-9_ ]/g, '_');
      const trkNorm = normalizeRefKey(trk);
      const byWaybill = row.third_party_order_id ? byTrkCode.get(String(row.third_party_order_id).trim()) : null;
      const byReference = trk
        ? (byRef.get(trk) || byRef.get(trkUnderscore) || (trkNorm ? byRef.get(trkNorm) : null) || byShipId.get(trk))
        : null;

      let link = byWaybill || byReference || null;

      if (!link && sourceTable === 'shipments' && row.id) {
        const candidateById = byShipId.get(String(row.id));
        if (candidateById) {
          const candRefNorm = normalizeRefKey(candidateById.order_reference_id);
          // Only accept numeric ID match if tracking_number is absent or matches the link's reference
          if (!trkNorm || !candRefNorm || candRefNorm === trkNorm) {
            link = candidateById;
          }
        }
      }
      return { row, link };
    });

    // Live-refresh stale non-final links (always refresh on single lookup; refresh up to 5 stale >2 min on list lookup)
    const nowMs = Date.now();
    const toRefresh = [];
    const seenCodes = new Set();
    for (const { link } of matchedPairs) {
      if (!link || !link.tracking_code || seenCodes.has(link.tracking_code)) continue;
      let hasHistory = false;
      if (link.raw_details_json) {
        try {
          const parsed = JSON.parse(link.raw_details_json);
          hasHistory = Array.isArray(parsed?.trackingHistory) && parsed.trackingHistory.length > 0;
        } catch {}
      }
      const lastSyncMs = link.last_synced_at ? Date.parse(String(link.last_synced_at).replace(' ', 'T') + (String(link.last_synced_at).includes('Z') ? '' : 'Z')) : 0;
      const staleWindowMs = isSingleLookup || forceLive ? 60 * 1000 : 3 * 60 * 1000;
      const isStale = !lastSyncMs || Number.isNaN(lastSyncMs) || nowMs - lastSyncMs > staleWindowMs;

      if ((isSingleLookup || forceLive) && (!link.is_final_status || !hasHistory)) {
        seenCodes.add(link.tracking_code);
        toRefresh.push(link);
      } else if (!isSingleLookup && !link.is_final_status && (isStale || !hasHistory) && toRefresh.length < 6) {
        seenCodes.add(link.tracking_code);
        toRefresh.push(link);
      }
    }

    if (toRefresh.length > 0) {
      const runRefresh = () =>
        Promise.allSettled(
          toRefresh.map(async (lnk) => {
            try {
              const live = await trackUpayaOrder(db, lnk.tracking_code);
              if (live) {
                lnk.current_status = live.normalizedStatus || lnk.current_status;
                lnk.is_final_status = live.isFinalStatus ? 1 : 0;
                lnk.raw_details_json = JSON.stringify(live);
                lnk.last_synced_at = new Date().toISOString();
              }
            } catch (err) {
              console.warn(`Live Upaya refresh skipped for ${lnk.tracking_code}:`, err.message);
            }
          })
        );

      // On single-order lookup or explicit ?refresh_live=1, await fresh Upaya data.
      // On list endpoints, refresh in background via waitUntil so response is instant (<200ms).
      if (isSingleLookup || forceLive) {
        await runRefresh();
      } else if (typeof waitUntil === 'function') {
        waitUntil(runRefresh());
      }
    }

    return matchedPairs.map(({ row, link }) => {
      if (!link) return sanitizeOutput(row);

      let rawDetails = null;
      if (link.raw_details_json) {
        try { rawDetails = JSON.parse(link.raw_details_json); } catch {}
      }

      const rawNorm = String(rawDetails?.normalizedStatus || rawDetails?.status || '')
        .toLowerCase()
        .replace(/\s+/g, '-');
      const linkNorm = String(link.current_status || '')
        .toLowerCase()
        .replace(/\s+/g, '-');
      // Prefer link.current_status if webhook updated it more recently than raw_details_json
      const normalizedStatus = linkNorm && linkNorm !== rawNorm ? linkNorm : (rawNorm || linkNorm);
      const liveStatusLabel = formatUpayaStatusLabel(
        linkNorm && linkNorm !== rawNorm ? linkNorm : (rawDetails?.status || link.current_status || 'Pending')
      );
      const internalStatus = mapUpayaStatusToInternal(normalizedStatus);
      const latestHistoryItem = Array.isArray(rawDetails?.trackingHistory) && rawDetails.trackingHistory.length > 0
        ? rawDetails.trackingHistory[0]
        : null;
      const latestUpdateDate = normalizeCarrierTimestampToNepalISO(
        latestHistoryItem?.createdAt || rawDetails?.latestUpdateDate || link.last_synced_at || row.status_updated_at || ''
      );
      const currentHub = String(latestHistoryItem?.hubName || rawDetails?.receiverHub || rawDetails?.clientHub || '').trim();

      const existingEvents = Array.isArray(row.tracking_events) ? row.tracking_events : [];
      const mergedEvents = buildSanitizedUpayaEvents(rawDetails, normalizedStatus, latestUpdateDate, existingEvents);

      const proof = rawDetails?.proof || null;
      const hasRealProof = Boolean(
        proof?.proofOfDelivery?.signature ||
        (Array.isArray(proof?.proofOfDelivery?.images) && proof.proofOfDelivery.images.length > 0) ||
        proof?.proofOfPickup?.signature ||
        (Array.isArray(proof?.proofOfPickup?.images) && proof.proofOfPickup.images.length > 0)
      );

      const enrichedRow = {
        ...row,
        status: internalStatus,
        live_tracking_status: liveStatusLabel,
        live_tracking_hub: currentHub || undefined,
        status_updated_at: latestUpdateDate || row.status_updated_at,
        tracking_events: mergedEvents,
        delivery_proof: hasRealProof ? proof : (row.delivery_proof || null),
      };

      if (stripThirdParty) {
        enrichedRow.third_party_courier_name = null;
        enrichedRow.third_party_order_id = null;
      }

      return enrichedRow;
    });
  } catch (err) {
    console.warn('enrichOrdersWithUpayaTracking warning:', err.message);
    return rows.map(sanitizeOutput);
  }
}

/**
 * 5. Track Order: GET /track-order/{tracking_code}
 */
export async function trackUpayaOrder(db, trackingCode) {
  if (!trackingCode) throw new Error('trackingCode is required.');

  const res = await callUpayaApi(db, {
    endpoint: `/track-order/${encodeURIComponent(trackingCode)}`,
    method: 'GET',
    trackingCode,
  });

  const data = res?.data || {};
  const rawStatus = data.status || '';
  const normalizedStatus = rawStatus.toLowerCase().replace(/\s+/g, '-');
  const isFinal = FINAL_UPAYA_STATUSES.includes(normalizedStatus) ? 1 : 0;
  const parsedServiceCharge = Number(data.serviceCharge);
  const serviceCharge = Number.isFinite(parsedServiceCharge) && parsedServiceCharge > 0 ? parsedServiceCharge : 0;
  const hasCodAmount = data.codAmount !== undefined && data.codAmount !== null && data.codAmount !== '';
  const parsedCodAmount = hasCodAmount ? Number(data.codAmount) : NaN;

  if (Number.isFinite(parsedCodAmount) && parsedCodAmount >= 0) {
    await db.prepare(`
      UPDATE upaya_shipment_links SET
        current_status = ?,
        is_final_status = ?,
        cod_amount = ?,
        cod_settlement_status = ?,
        final_service_charge = ?,
        raw_details_json = ?,
        last_synced_at = datetime('now')
      WHERE tracking_code = ?
    `).bind(
      normalizedStatus,
      isFinal,
      parsedCodAmount,
      data.codSettlementStatus || null,
      serviceCharge,
      JSON.stringify(data),
      trackingCode
    ).run();
  } else {
    await db.prepare(`
      UPDATE upaya_shipment_links SET
        current_status = ?,
        is_final_status = ?,
        cod_settlement_status = ?,
        final_service_charge = ?,
        raw_details_json = ?,
        last_synced_at = datetime('now')
      WHERE tracking_code = ?
    `).bind(
      normalizedStatus,
      isFinal,
      data.codSettlementStatus || null,
      serviceCharge,
      JSON.stringify(data),
      trackingCode
    ).run();
  }

  const enriched = {
    ...data,
    normalizedStatus,
    isFinalStatus: Boolean(isFinal),
  };

  // Sync status & sanitized tracking timeline into core shipments & vendor_order tables
  await syncUpayaTrackingToCoreTables(db, trackingCode, enriched);

  // Sync Upaya comments into unified order_comments table (for both Admin & Vendor portals)
  if (Array.isArray(data.comments) && data.comments.length > 0) {
    await syncUpayaCommentsToOrderComments(db, trackingCode, data.comments);
  }

  // Auto-reconcile any open COD settlement batch if Upaya now marks this order Settled
  if (String(data.codSettlementStatus || '').toLowerCase() === 'settled') {
    try {
      await autoReconcileOpenCodRequests(db, 'UPAYA_LIVE_SYNC');
    } catch {}
  }

  return enriched;
}

/**
 * Helper: Ensure order_comments table exists and has external_source column
 */
async function ensureOrderCommentsTable(db) {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS order_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shipment_id INTEGER,
      tracking_number TEXT NOT NULL,
      company_id INTEGER DEFAULT 1,
      author_type TEXT NOT NULL,
      author_id INTEGER,
      author_name TEXT NOT NULL,
      comment TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_at_formatted TEXT,
      external_source TEXT
    )
  `).run().catch(() => {});
  await db.prepare('ALTER TABLE order_comments ADD COLUMN external_source TEXT').run().catch(() => {});
}

/**
 * Helper: Sync Upaya comments into D1 'order_comments' table idempotently (no duplicates)
 */
export async function syncUpayaCommentsToOrderComments(db, trackingCode, commentsArray = [], fallbackTrackingNumber = null) {
  if (!trackingCode || !Array.isArray(commentsArray) || commentsArray.length === 0) return;

  try {
    await ensureOrderCommentsTable(db);

    const link = await db
      .prepare('SELECT internal_shipment_id, order_reference_id FROM upaya_shipment_links WHERE tracking_code = ?')
      .bind(trackingCode)
      .first()
      .catch(() => null);

    let shipmentRow = await db
      .prepare('SELECT id, tracking_number, company_id FROM shipments WHERE third_party_order_id = ?')
      .bind(trackingCode)
      .first()
      .catch(() => null);

    if (!shipmentRow && link?.internal_shipment_id) {
      shipmentRow = await db
        .prepare('SELECT id, tracking_number, company_id FROM shipments WHERE id = ? OR tracking_number = ?')
        .bind(link.internal_shipment_id, link.internal_shipment_id)
        .first()
        .catch(() => null);
    }

    const refWithDash = link?.order_reference_id ? String(link.order_reference_id).replace(/_/g, '-') : null;
    const targetTrackingNumber =
      shipmentRow?.tracking_number || fallbackTrackingNumber || refWithDash || link?.order_reference_id || null;
    const targetShipmentId = shipmentRow?.id || (link?.internal_shipment_id && /^\d+$/.test(String(link.internal_shipment_id)) ? Number(link.internal_shipment_id) : null);
    const companyId = shipmentRow?.company_id || 1;

    if (!targetTrackingNumber) return;

    // Fetch existing comments for deduplication
    const { results: existingRows } = await db
      .prepare('SELECT comment, author_type, external_source FROM order_comments WHERE tracking_number = ?')
      .bind(targetTrackingNumber)
      .all()
      .catch(() => ({ results: [] }));

    const existingTexts = new Set(
      (existingRows || []).map((r) => String(r.comment || '').trim().toLowerCase())
    );

    let latestCommentText = null;
    for (const c of commentsArray) {
      const commentText = String(c?.comment || c?.text || '').trim();
      if (!commentText) continue;

      const normKey = commentText.toLowerCase();
      if (existingTexts.has(normKey)) continue;
      existingTexts.add(normKey);

      const isClient = Boolean(c?.isClient);
      const authorType = isClient ? 'admin' : 'branch';
      const rawAuthor = String(c?.userName || c?.commented_by || '').trim();
      const authorName = isClient
        ? (rawAuthor || 'R.T.C. Admin')
        : (rawAuthor || 'Hub Operations');
      const createdAtRaw = c?.commentedAt || c?.commented_at || c?.createdAt || c?.created_at || null;
      const formattedTime = createdAtRaw || new Date().toISOString();

      await db.prepare(`
        INSERT INTO order_comments (
          shipment_id, tracking_number, company_id,
          author_type, author_id, author_name,
          comment, created_at, created_at_formatted, external_source
        ) VALUES (?, ?, ?, ?, NULL, ?, ?, COALESCE(?, datetime('now')), ?, 'upaya')
      `).bind(
        targetShipmentId,
        targetTrackingNumber,
        companyId,
        authorType,
        authorName,
        commentText,
        createdAtRaw,
        formattedTime
      ).run();

      latestCommentText = commentText;
    }

    if (latestCommentText) {
      try {
        await db.prepare(`
          UPDATE vendor_order SET notes = ?, updated_at = datetime('now') WHERE tracking_number = ?
        `).bind(latestCommentText, targetTrackingNumber).run();
      } catch {}
    }
  } catch (err) {
    console.warn('syncUpayaCommentsToOrderComments warning:', err.message);
  }
}

/**
 * Helper: Pull live Upaya comments for an order when opening Order Comments on Admin or Vendor portal
 */
export async function getSyncedUpayaCommentsForOrder(db, { trackingNumber = '', shipmentId = null, refreshLive = true } = {}) {
  try {
    await ensureUpayaTables(db);
    const trk = String(trackingNumber || '').trim();
    const trkUnderscore = trk.replace(/[^a-zA-Z0-9_ ]/g, '_');

    let link = null;
    if (trk) {
      link = await db.prepare(`
        SELECT * FROM upaya_shipment_links
        WHERE order_reference_id = ? OR order_reference_id = ? OR internal_shipment_id = ?
        ORDER BY id DESC LIMIT 1
      `).bind(trk, trkUnderscore, trk).first().catch(() => null);
    }

    if (!link && shipmentId) {
      link = await db.prepare(`
        SELECT * FROM upaya_shipment_links WHERE internal_shipment_id = ? ORDER BY id DESC LIMIT 1
      `).bind(String(shipmentId)).first().catch(() => null);
    }

    if (!link && trk) {
      const ship = await db.prepare(`
        SELECT id, third_party_order_id FROM shipments WHERE tracking_number = ? LIMIT 1
      `).bind(trk).first().catch(() => null);
      if (ship?.third_party_order_id) {
        link = await db.prepare(`
          SELECT * FROM upaya_shipment_links WHERE tracking_code = ? ORDER BY id DESC LIMIT 1
        `).bind(ship.third_party_order_id).first().catch(() => null);
      }
      if (!link && ship?.id) {
        link = await db.prepare(`
          SELECT * FROM upaya_shipment_links WHERE internal_shipment_id = ? ORDER BY id DESC LIMIT 1
        `).bind(String(ship.id)).first().catch(() => null);
      }
    }

    if (!link || !link.tracking_code) return null;

    // Live-refresh from Upaya so any newly posted Upaya hub/rider comments appear immediately
    let fetchedLive = false;
    if (refreshLive) {
      try {
        await trackUpayaOrder(db, link.tracking_code);
        fetchedLive = true;
      } catch (e) {
        console.warn('Live Upaya comment sync fell back to cached D1 data:', e.message);
      }
    }

    // Fallback: sync cached comments from raw_details_json if live call was skipped or failed
    if (!fetchedLive && link.raw_details_json) {
      try {
        const parsed = JSON.parse(link.raw_details_json);
        if (Array.isArray(parsed?.comments) && parsed.comments.length > 0) {
          await syncUpayaCommentsToOrderComments(db, link.tracking_code, parsed.comments, trk);
        }
      } catch {}
    }

    return { trackingCode: link.tracking_code, synced: true };
  } catch (err) {
    console.warn('getSyncedUpayaCommentsForOrder warning:', err.message);
    return null;
  }
}

/**
 * Helper: Forward a comment posted from Admin or Vendor portal to Upaya if order is linked & active
 */
export async function forwardCommentToUpayaIfLinked(db, { trackingNumber = '', shipmentId = null, comment = '' } = {}) {
  const text = String(comment || '').trim();
  if (!text) return null;
  try {
    await ensureUpayaTables(db);
    const trk = String(trackingNumber || '').trim();
    const trkUnderscore = trk.replace(/[^a-zA-Z0-9_ ]/g, '_');

    let link = null;
    if (trk) {
      link = await db.prepare(`
        SELECT tracking_code, is_final_status FROM upaya_shipment_links
        WHERE order_reference_id = ? OR order_reference_id = ? OR internal_shipment_id = ?
        ORDER BY id DESC LIMIT 1
      `).bind(trk, trkUnderscore, trk).first().catch(() => null);
    }
    if (!link && shipmentId) {
      link = await db.prepare(`
        SELECT tracking_code, is_final_status FROM upaya_shipment_links WHERE internal_shipment_id = ? ORDER BY id DESC LIMIT 1
      `).bind(String(shipmentId)).first().catch(() => null);
    }
    if (!link?.tracking_code || link.is_final_status) return null;

    return await addUpayaOrderComment(db, link.tracking_code, text, { skipLocalSync: true });
  } catch (err) {
    console.warn('Forwarding comment to Upaya skipped:', err.message);
    return null;
  }
}

/**
 * 6. Add Order Comment: POST /orders/{tracking_code}/comments
 */
export async function addUpayaOrderComment(db, trackingCode, comment, { skipLocalSync = false } = {}) {
  if (!trackingCode) throw new Error('trackingCode is required.');
  if (!comment || !comment.trim()) throw new Error('comment text is required.');

  const trimmed = comment.trim();
  const res = await callUpayaApi(db, {
    endpoint: `/orders/${encodeURIComponent(trackingCode)}/comments`,
    method: 'POST',
    body: { comment: trimmed },
    trackingCode,
  });

  if (!skipLocalSync) {
    await syncUpayaCommentsToOrderComments(db, trackingCode, [
      {
        userName: 'R.T.C. Admin',
        comment: trimmed,
        isClient: true,
        commentedAt: new Date().toISOString(),
      },
    ]);
  }

  return res;
}

/**
 * 7. Set Webhook URL on Upaya: PUT /update-webhook (Primary + All Active Branch Sender Accounts)
 */
export async function registerUpayaWebhookOnRemote(db, webhookUrl) {
  if (!webhookUrl || !webhookUrl.startsWith('https://')) {
    throw new Error('Valid HTTPS Webhook URL is required.');
  }

  const baseConfig = await getActiveUpayaConfig(db);
  const res = await callUpayaApi(db, {
    endpoint: '/update-webhook',
    method: 'PUT',
    body: { webhook_url: webhookUrl },
    apiKeyOverride: baseConfig.apiKey,
  });

  // Also register webhook URL on all active branch-specific sender accounts
  const branchAccounts = await listUpayaSenderAccounts(db, {
    environment: baseConfig.environment,
    includeSecrets: true,
  });
  const branchResults = [];
  for (const acc of branchAccounts) {
    if (!acc.is_active || !acc.api_key || acc.api_key.trim() === baseConfig.apiKey) continue;
    try {
      await callUpayaApi(db, {
        endpoint: '/update-webhook',
        method: 'PUT',
        body: { webhook_url: webhookUrl },
        apiKeyOverride: acc.api_key.trim(),
      });
      branchResults.push({ branch: acc.branch_name, ok: true });
    } catch (bErr) {
      branchResults.push({ branch: acc.branch_name, ok: false, error: bErr.message });
    }
  }

  return {
    ...(res || {}),
    branchAccountsSynced: branchResults,
  };
}

/**
 * Unlink an unassigned-pickup or cancelled Upaya order so it can be re-dispatched
 * (e.g., after cancelling a wrong-origin Upaya order in Upaya Solution Portal)
 */
export async function unlinkUpayaOrderForRedispatch(db, trackingCode) {
  await ensureUpayaTables(db);
  const code = String(trackingCode || '').trim();
  if (!code) throw new Error('tracking_code is required.');

  const link = await db
    .prepare('SELECT * FROM upaya_shipment_links WHERE tracking_code = ? LIMIT 1')
    .bind(code)
    .first();
  if (!link) throw new Error(`Upaya shipment link not found for ${code}.`);

  const allowedStatuses = ['unassigned-pickup', 'cancelled', 'canceled', 'failed-pickup'];
  const currSt = String(link.current_status || '').toLowerCase();
  if (!allowedStatuses.includes(currSt)) {
    throw new Error(
      `Only orders in "unassigned-pickup" or "cancelled" status can be unlinked for re-dispatch (current status: "${link.current_status}").`
    );
  }

  await db.prepare('DELETE FROM upaya_shipment_links WHERE id = ?').bind(link.id).run();

  const refDash = String(link.order_reference_id || '').replace(/_/g, '-');
  await db.prepare(`
    UPDATE shipments SET
      third_party_order_id = NULL,
      third_party_courier_name = NULL,
      updated_at = datetime('now')
    WHERE third_party_order_id = ? OR tracking_number = ? OR id = ?
  `).bind(code, refDash, link.internal_shipment_id).run().catch(() => {});

  await db.prepare(`
    UPDATE vendor_order SET
      third_party_order_id = NULL,
      third_party_courier_name = NULL,
      updated_at = datetime('now')
    WHERE third_party_order_id = ? OR tracking_number = ? OR tracking_number = ? OR id = ?
  `).bind(code, link.order_reference_id, refDash, link.internal_shipment_id).run().catch(() => {});

  return {
    success: true,
    unlinkedTrackingCode: code,
    orderReferenceId: link.order_reference_id,
    message: `Unlinked ${code}. Order ${refDash || link.order_reference_id} is now back in Pending Orders Ready for Upaya Handover.`,
  };
}

/**
 * 8. Inbound Webhook Processor: POST /api/webhooks/upaya/:slug
 */
export async function handleUpayaInboundWebhook(db, slug, request, payload) {
  await ensureUpayaTables(db);
  const settings = await db.prepare('SELECT * FROM integration_upaya_settings WHERE id = 1').first();

  if (!settings || settings.webhook_secret_slug !== slug) {
    await db.prepare(`
      INSERT INTO upaya_api_and_webhook_logs (type, endpoint, tracking_code, http_status, payload_json, error_detail, created_at)
      VALUES ('INBOUND_WEBHOOK', ?, NULL, 403, ?, 'Invalid webhook secret slug', datetime('now'))
    `).bind(`/api/webhooks/upaya/${slug}`, JSON.stringify(payload)).run();

    return new Response(JSON.stringify({ error: 'Unauthorized: Invalid webhook slug.' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const isTestHeader = request.headers.get('x-upaya-test') === 'true';
  const isTestBody = payload?.test === true || payload?.test === 'true';

  if (isTestHeader || isTestBody) {
    await db.prepare(`
      INSERT INTO upaya_api_and_webhook_logs (type, endpoint, tracking_code, http_status, payload_json, error_detail, created_at)
      VALUES ('INBOUND_WEBHOOK', ?, NULL, 200, ?, 'Test Event - Ignored from updating database', datetime('now'))
    `).bind(`/api/webhooks/upaya/${slug}`, JSON.stringify(payload)).run();

    return new Response(JSON.stringify({ ok: true, is_test: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const updateType = payload?.update_type;
  const trackingCode = payload?.tracking_code;

  let processingError = null;

  try {
    if (updateType === 'order_status' && trackingCode) {
      const rawStatus = payload.status || '';
      const normalizedStatus = rawStatus.toLowerCase().replace(/\s+/g, '-');
      const isFinal = FINAL_UPAYA_STATUSES.includes(normalizedStatus) ? 1 : 0;

      // Always pull fresh live trackingHistory & hubName from Upaya on every status webhook
      let refreshedLive = false;
      try {
        await trackUpayaOrder(db, trackingCode);
        refreshedLive = true;
      } catch (verifyErr) {
        console.warn(`Webhook live track-order fallback for ${trackingCode} (${normalizedStatus}):`, verifyErr.message);
      }

      if (!refreshedLive) {
        const existingLink = await db
          .prepare('SELECT raw_details_json FROM upaya_shipment_links WHERE tracking_code = ?')
          .bind(trackingCode)
          .first()
          .catch(() => null);
        let mergedRaw = {};
        if (existingLink?.raw_details_json) {
          try { mergedRaw = JSON.parse(existingLink.raw_details_json) || {}; } catch {}
        }
        const isoUpdateAt = normalizeCarrierTimestampToNepalISO(payload.updated_at || new Date().toISOString());
        mergedRaw.status = formatUpayaStatusLabel(rawStatus || normalizedStatus);
        mergedRaw.normalizedStatus = normalizedStatus;
        mergedRaw.latestUpdateDate = isoUpdateAt;

        await db.prepare(`
          UPDATE upaya_shipment_links SET
            current_status = ?,
            is_final_status = ?,
            raw_details_json = ?,
            last_synced_at = datetime('now')
          WHERE tracking_code = ?
        `).bind(normalizedStatus, isFinal, JSON.stringify(mergedRaw), trackingCode).run();

        try {
          await syncUpayaTrackingToCoreTables(db, trackingCode, {
            ...mergedRaw,
            status: rawStatus || normalizedStatus,
            normalizedStatus,
            latestUpdateDate: isoUpdateAt,
          });
        } catch (syncErr) {
          console.warn('Webhook core table sync warning:', syncErr.message);
        }
      }
    } else if (updateType === 'comment' && trackingCode) {
      const existing = await db.prepare('SELECT raw_details_json FROM upaya_shipment_links WHERE tracking_code = ?').bind(trackingCode).first();
      let details = {};
      if (existing?.raw_details_json) {
        try { details = JSON.parse(existing.raw_details_json); } catch {}
      }
      details.comments = details.comments || [];
      details.comments.push({
        comment: payload.comment,
        commentedAt: payload.commented_at,
        userName: payload.commented_by,
        isClient: false,
      });

      await db.prepare(`
        UPDATE upaya_shipment_links SET raw_details_json = ?, last_synced_at = datetime('now') WHERE tracking_code = ?
      `).bind(JSON.stringify(details), trackingCode).run();

      await syncUpayaCommentsToOrderComments(db, trackingCode, [
        {
          comment: payload.comment,
          commentedAt: payload.commented_at,
          userName: payload.commented_by,
          isClient: false,
        },
      ]);
    }
  } catch (err) {
    processingError = err.message;
    console.error('Webhook processing exception:', err);
  }

  await db.prepare(`
    INSERT INTO upaya_api_and_webhook_logs (type, endpoint, tracking_code, http_status, payload_json, error_detail, created_at)
    VALUES ('INBOUND_WEBHOOK', ?, ?, 200, ?, ?, datetime('now'))
  `).bind(
    `/api/webhooks/upaya/${slug}`,
    trackingCode,
    JSON.stringify(payload),
    processingError
  ).run();

  return new Response(JSON.stringify({ ok: true, processed: !processingError }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

/**
 * 9. 48-Hour Fallback Reconcile Tool
 */
export async function reconcileUpayaStaleOrders(db, limit = 50) {
  await ensureUpayaTables(db);
  const staleOrders = await db.prepare(`
    SELECT tracking_code FROM upaya_shipment_links
    WHERE is_final_status = 0
      AND tracking_code IS NOT NULL
      AND (last_synced_at <= datetime('now', '-48 hours') OR last_synced_at IS NULL)
    LIMIT ?
  `).bind(limit).all();

  const results = [];
  const list = staleOrders?.results || [];

  for (const row of list) {
    try {
      const res = await trackUpayaOrder(db, row.tracking_code);
      results.push({ trackingCode: row.tracking_code, status: res.normalizedStatus, success: true });
    } catch (err) {
      results.push({ trackingCode: row.tracking_code, success: false, error: err.message });
    }
  }

  return {
    totalChecked: list.length,
    reconciledCount: results.filter((r) => r.success).length,
    results,
  };
}

/**
 * 10. Audit & Logs Query
 */
export async function getUpayaLogs(db, { type = '', status = '', tracking_code = '', limit = 50, offset = 0 } = {}) {
  await ensureUpayaTables(db);
  let query = 'SELECT * FROM upaya_api_and_webhook_logs WHERE 1=1';
  const params = [];

  if (type) {
    query += ' AND type = ?';
    params.push(type);
  }
  if (status) {
    query += ' AND http_status = ?';
    params.push(Number(status));
  }
  if (tracking_code) {
    query += ' AND tracking_code LIKE ?';
    params.push(`%${tracking_code}%`);
  }

  query += ' ORDER BY id DESC LIMIT ? OFFSET ?';
  params.push(Number(limit) || 50);
  params.push(Number(offset) || 0);

  const stmt = db.prepare(query);
  const rows = await stmt.bind(...params).all();

  return rows?.results || [];
}

// =========================================================================
// 11. COD SETTLEMENT REQUESTS & RECONCILIATION (UPAYA CLIENT API v1)
// Complete workflow: multi-branch account grouping, live codSettlementStatus
// & serviceCharge sync (GET /track-order), optional order comments
// (POST /orders/{code}/comments), D1-persisted payout bank profiles,
// bank voucher reconciliation with variance check, and immutable audit log.
// =========================================================================

async function logUpayaCodEvent(db, { requestId, requestCode, eventType, description, meta = null, actor = 'Admin' }) {
  try {
    await db.prepare(`
      INSERT INTO upaya_cod_request_events (request_id, request_code, event_type, description, meta_json, actor, created_at)
      VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
    `).bind(
      Number(requestId),
      String(requestCode || ''),
      String(eventType || 'UPDATED'),
      String(description || ''),
      meta ? JSON.stringify(meta) : null,
      String(actor || 'Admin')
    ).run();
  } catch (e) {
    console.warn('logUpayaCodEvent notice:', e?.message || e);
  }
}

function formatCodOrderRow(row, activeRequestMap, defaultOriginName = 'Primary Account') {
  let raw = {};
  if (row.raw_details_json) {
    try {
      raw = JSON.parse(row.raw_details_json) || {};
    } catch {}
  }

  const statusNorm = String(row.current_status || raw.status || '').toLowerCase().replace(/\s+/g, '-');
  const codAmount = Number(row.cod_amount ?? raw.codAmount ?? 0) || 0;
  const finalCharge = Number(row.final_service_charge || 0) || 0;
  const rawCharge = Number(raw.serviceCharge || 0) || 0;
  const estCharge = Number(row.estimated_delivery_charge || 0) || 0;
  const effectiveServiceCharge = finalCharge > 0 ? finalCharge : (rawCharge > 0 ? rawCharge : estCharge);
  const netReceivable = Math.max(0, codAmount - effectiveServiceCharge);

  const settlementStatus = row.cod_settlement_status || raw.codSettlementStatus || 'Not Settled';
  const isSettled = String(settlementStatus).toLowerCase() === 'settled';
  const isDelivered = statusNorm === 'delivered';
  const isCancelledOrReturned = [
    'cancelled',
    'canceled',
    'returned-to-vendor',
    'return-initiated',
    'returned',
    'dispose',
    'loss-and-damage',
  ].includes(statusNorm);

  const trackingCode = row.tracking_code || '';
  const openRequestCode = activeRequestMap?.get(trackingCode) || null;

  const resolvedLocation =
    row.joined_dest_location ||
    raw.deliveryLocation ||
    raw.delivery_location ||
    raw.destinationLocation ||
    raw.receiverHub ||
    raw.deliveryAddress ||
    raw.delivery_address ||
    row.joined_delivery_address ||
    '';

  const resolvedSenderBranch =
    row.sender_branch_name ||
    raw.clientLocation ||
    raw.clientHub ||
    defaultOriginName ||
    'Primary Account';

  const resolvedReceiverName =
    raw.receiverName || raw.receiver_name || row.joined_receiver_name || '';
  const resolvedReceiverPhone =
    raw.receiverContact || raw.receiver_contact || row.joined_receiver_phone || '';

  return {
    id: row.id,
    tracking_code: trackingCode,
    order_reference_id: row.order_reference_id || '',
    internal_shipment_id: row.internal_shipment_id || '',
    sender_account_id: row.sender_account_id || null,
    sender_branch_name: resolvedSenderBranch,
    receiver_name: resolvedReceiverName,
    receiver_phone: resolvedReceiverPhone,
    delivery_location: resolvedLocation,
    current_status: statusNorm || 'unassigned-pickup',
    cod_amount: codAmount,
    service_charge: effectiveServiceCharge,
    net_receivable: netReceivable,
    cod_settlement_status: settlementStatus,
    service_charge_status: raw.serviceChargeStatus || null,
    is_delivered: isDelivered,
    is_settled: isSettled,
    is_cancelled_or_returned: isCancelledOrReturned,
    is_eligible: codAmount > 0 && isDelivered && !isSettled,
    open_request_code: openRequestCode,
    delivered_at: row.joined_delivered_at || raw.deliveredDate || raw.latestUpdateDate || null,
    last_synced_at: row.last_synced_at || null,
  };
}

function buildUpayaCodTicketSummary(reqRow, orderDetails = []) {
  const createdDate = (reqRow.created_at || new Date().toISOString()).slice(0, 10);
  const lines = [
    `COD Settlement Request — ${reqRow.request_code}`,
    `Date: ${createdDate}`,
    `Client: R.T.C. Courier Pvt. Ltd.`,
  ];

  if (reqRow.sender_branch_name) {
    lines.push(`Upaya Origin Branch / Account: ${reqRow.sender_branch_name}`);
  }

  lines.push(
    `Total Orders: ${reqRow.order_count || orderDetails.length || 0}`,
    `Gross COD Amount: NPR ${Number(reqRow.total_cod_amount || 0).toLocaleString()}`,
    `Less Upaya Delivery Charges: NPR ${Number(reqRow.total_service_charge || 0).toLocaleString()}`,
    `Net COD Receivable: NPR ${Number(reqRow.net_receivable_amount || 0).toLocaleString()}`
  );

  if (reqRow.bank_name || reqRow.account_number || reqRow.account_holder_name) {
    lines.push('');
    lines.push(`Payout Details (${reqRow.payment_method || 'Bank Transfer'}):`);
    if (reqRow.bank_name) lines.push(`- Bank / Wallet: ${reqRow.bank_name}`);
    if (reqRow.bank_branch) lines.push(`- Branch: ${reqRow.bank_branch}`);
    if (reqRow.account_holder_name) lines.push(`- Account Holder: ${reqRow.account_holder_name}`);
    if (reqRow.account_number) lines.push(`- Account / Wallet No.: ${reqRow.account_number}`);
  }

  let codes = [];
  try {
    codes = Array.isArray(reqRow.tracking_codes)
      ? reqRow.tracking_codes
      : JSON.parse(reqRow.tracking_codes_json || '[]');
  } catch {
    codes = [];
  }

  let resolvedDetails = Array.isArray(orderDetails) && orderDetails.length > 0 ? orderDetails : [];
  if (resolvedDetails.length === 0 && reqRow.order_snapshot_json) {
    try {
      const snap = JSON.parse(reqRow.order_snapshot_json);
      if (Array.isArray(snap)) resolvedDetails = snap;
    } catch {}
  }

  if (resolvedDetails.length > 0) {
    lines.push('');
    lines.push('Order Breakdown:');
    resolvedDetails.forEach((o, idx) => {
      const loc = o.delivery_location ? ` | ${o.delivery_location}` : '';
      lines.push(
        `${idx + 1}. ${o.tracking_code} (Ref: ${o.order_reference_id || '-'}${loc}) — COD: NPR ${Number(o.cod_amount || 0).toLocaleString()} | Charge: NPR ${Number(o.service_charge || 0).toLocaleString()} | Net: NPR ${Number(o.net_receivable || 0).toLocaleString()}`
      );
    });
  } else if (codes.length > 0) {
    lines.push('');
    lines.push(`Tracking Codes (${codes.length}): ${codes.join(', ')}`);
  }

  if (reqRow.upaya_ticket_ref) {
    lines.push('');
    lines.push(`Upaya Ticket Reference: ${reqRow.upaya_ticket_ref}`);
  }

  if (reqRow.notes) {
    lines.push('');
    lines.push(`Notes: ${reqRow.notes}`);
  }

  lines.push('');
  lines.push('Please process this COD settlement at your earliest convenience. Thank you.');

  return lines.join('\n');
}

async function autoReconcileOpenCodRequests(db, actor = 'UPAYA_AUTO_SYNC') {
  const openReqsRes = await db.prepare(`
    SELECT id, request_code, tracking_codes_json, net_receivable_amount FROM upaya_cod_requests
    WHERE status IN ('requested', 'in_review')
  `).all().catch(() => ({ results: [] }));

  const autoSettledRequests = [];
  for (const req of openReqsRes?.results || []) {
    let codes = [];
    try {
      codes = JSON.parse(req.tracking_codes_json || '[]');
    } catch {}
    if (codes.length === 0) continue;

    const placeholders = codes.map(() => '?').join(', ');
    const linkStates = await db.prepare(`
      SELECT tracking_code, cod_settlement_status FROM upaya_shipment_links
      WHERE tracking_code IN (${placeholders})
    `).bind(...codes).all().catch(() => ({ results: [] }));

    const rows = linkStates?.results || [];
    if (
      rows.length === codes.length &&
      rows.every((r) => String(r.cod_settlement_status || '').toLowerCase() === 'settled')
    ) {
      await db.prepare(`
        UPDATE upaya_cod_requests
        SET status = 'settled',
            received_amount = COALESCE(received_amount, net_receivable_amount),
            variance_amount = COALESCE(received_amount, net_receivable_amount) - net_receivable_amount,
            settled_by = COALESCE(settled_by, ?),
            settled_at = COALESCE(settled_at, datetime('now')),
            updated_at = datetime('now')
        WHERE id = ?
      `).bind(actor, req.id).run();

      await logUpayaCodEvent(db, {
        requestId: req.id,
        requestCode: req.request_code,
        eventType: 'AUTO_SETTLED',
        description: `All ${codes.length} orders reported codSettlementStatus = Settled by Upaya Client API v1.`,
        meta: { orderCount: codes.length, netReceivable: Number(req.net_receivable_amount || 0) },
        actor,
      });

      autoSettledRequests.push(req.request_code);
    }
  }
  return autoSettledRequests;
}

export async function listUpayaCodBankProfiles(db) {
  await ensureUpayaTables(db);
  const res = await db.prepare(`
    SELECT * FROM upaya_cod_bank_profiles
    ORDER BY is_default DESC, id DESC
  `).all().catch(() => ({ results: [] }));
  return (res?.results || []).map((r) => ({
    ...r,
    is_default: Number(r.is_default || 0) === 1,
  }));
}

export async function saveUpayaCodBankProfile(db, body = {}) {
  await ensureUpayaTables(db);
  const id = body.id ? Number(body.id) : null;
  const paymentMethod = String(body.payment_method || 'Bank Transfer').trim() || 'Bank Transfer';
  const bankName = String(body.bank_name || '').trim();
  const bankBranch = String(body.bank_branch || '').trim();
  const accountHolderName = String(body.account_holder_name || 'R.T.C. Courier Pvt. Ltd.').trim();
  const accountNumber = String(body.account_number || '').trim();
  const senderBranchName = String(body.sender_branch_name || '').trim();
  const isDefault = Boolean(body.is_default);
  const label =
    String(body.label || '').trim() ||
    [bankName || paymentMethod, accountNumber ? `••••${accountNumber.slice(-4)}` : ''].filter(Boolean).join(' ');

  if (!accountNumber) {
    throw new Error('Account / Wallet Number is required.');
  }

  if (isDefault) {
    await db.prepare('UPDATE upaya_cod_bank_profiles SET is_default = 0').run().catch(() => {});
  }

  let savedId = id;
  if (id) {
    await db.prepare(`
      UPDATE upaya_cod_bank_profiles SET
        label = ?, payment_method = ?, bank_name = ?, bank_branch = ?,
        account_holder_name = ?, account_number = ?, sender_branch_name = ?,
        is_default = ?, updated_at = datetime('now')
      WHERE id = ?
    `).bind(
      label,
      paymentMethod,
      bankName || null,
      bankBranch || null,
      accountHolderName,
      accountNumber,
      senderBranchName || null,
      isDefault ? 1 : 0,
      id
    ).run();
  } else {
    // Upsert by account_number + payment_method so duplicates aren't created
    const existing = await db.prepare(`
      SELECT id FROM upaya_cod_bank_profiles
      WHERE account_number = ? AND payment_method = ?
      LIMIT 1
    `).bind(accountNumber, paymentMethod).first().catch(() => null);

    if (existing?.id) {
      savedId = existing.id;
      await db.prepare(`
        UPDATE upaya_cod_bank_profiles SET
          label = ?, bank_name = ?, bank_branch = ?,
          account_holder_name = ?, sender_branch_name = ?,
          is_default = CASE WHEN ? = 1 THEN 1 ELSE is_default END,
          updated_at = datetime('now')
        WHERE id = ?
      `).bind(
        label,
        bankName || null,
        bankBranch || null,
        accountHolderName,
        senderBranchName || null,
        isDefault ? 1 : 0,
        existing.id
      ).run();
    } else {
      const countRow = await db.prepare('SELECT COUNT(*) AS cnt FROM upaya_cod_bank_profiles').first().catch(() => ({ cnt: 0 }));
      const effectiveDefault = isDefault || Number(countRow?.cnt || 0) === 0 ? 1 : 0;
      const ins = await db.prepare(`
        INSERT INTO upaya_cod_bank_profiles (
          label, payment_method, bank_name, bank_branch,
          account_holder_name, account_number, sender_branch_name, is_default
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        label,
        paymentMethod,
        bankName || null,
        bankBranch || null,
        accountHolderName,
        accountNumber,
        senderBranchName || null,
        effectiveDefault
      ).run();
      savedId = ins?.meta?.last_row_id || null;
    }
  }

  const profiles = await listUpayaCodBankProfiles(db);
  const profile = savedId ? profiles.find((p) => p.id === savedId) || profiles[0] : profiles[0];
  return { profile, profiles };
}

export async function deleteUpayaCodBankProfile(db, profileId) {
  await ensureUpayaTables(db);
  const id = Number(profileId);
  if (!Number.isFinite(id) || id <= 0) throw new Error('Invalid bank profile ID.');
  await db.prepare('DELETE FROM upaya_cod_bank_profiles WHERE id = ?').bind(id).run();
  const profiles = await listUpayaCodBankProfiles(db);
  return { deletedId: id, profiles };
}

export async function getUpayaCodDashboard(db) {
  await ensureUpayaTables(db);

  const settings = await getUpayaSettings(db, false);
  const env = settings?.environment || 'STAGING';
  const portalUrl = env === 'PRODUCTION' ? 'https://portal.upaya.com.np' : 'https://staging-api.upaya.com.np';
  const defaultOriginName = settings?.default_from_branch_name || 'Primary Account';

  const [linksRes, requestsRes, eventsRes, bankProfiles] = await Promise.all([
    db.prepare(`
      SELECT l.*,
             loc.name AS joined_dest_location,
             s.receiver_name AS joined_receiver_name,
             s.receiver_phone AS joined_receiver_phone,
             s.delivery_address AS joined_delivery_address,
             s.delivered_at AS joined_delivered_at
      FROM upaya_shipment_links l
      LEFT JOIN upaya_locations loc ON loc.area_id = l.area_id
      LEFT JOIN shipments s ON s.third_party_order_id = l.tracking_code
      ORDER BY l.id DESC
    `).all().catch(async () =>
      db.prepare('SELECT * FROM upaya_shipment_links ORDER BY id DESC').all().catch(() => ({ results: [] }))
    ),
    db.prepare(`
      SELECT * FROM upaya_cod_requests
      ORDER BY id DESC
    `).all().catch(() => ({ results: [] })),
    db.prepare(`
      SELECT * FROM upaya_cod_request_events
      ORDER BY id DESC
      LIMIT 300
    `).all().catch(() => ({ results: [] })),
    listUpayaCodBankProfiles(db),
  ]);

  const rawLinks = linksRes?.results || [];
  const rawRequests = requestsRes?.results || [];
  const rawEvents = eventsRes?.results || [];

  // Map request_id -> events[]
  const eventsByReqId = new Map();
  for (const ev of rawEvents) {
    const rid = Number(ev.request_id);
    if (!eventsByReqId.has(rid)) eventsByReqId.set(rid, []);
    let meta = null;
    if (ev.meta_json) {
      try { meta = JSON.parse(ev.meta_json); } catch {}
    }
    eventsByReqId.get(rid).push({
      id: ev.id,
      event_type: ev.event_type,
      description: ev.description,
      meta,
      actor: ev.actor || 'Admin',
      created_at: ev.created_at,
    });
  }

  // Map tracking_code -> active open COD request code
  const activeRequestMap = new Map();
  for (const req of rawRequests) {
    if (req.status === 'requested' || req.status === 'in_review') {
      let codes = [];
      try {
        codes = JSON.parse(req.tracking_codes_json || '[]');
      } catch {}
      for (const code of codes) {
        if (code && !activeRequestMap.has(code)) {
          activeRequestMap.set(code, req.request_code);
        }
      }
    }
  }

  const allOrdersFormatted = rawLinks.map((row) => formatCodOrderRow(row, activeRequestMap, defaultOriginName));
  const linkByCode = new Map(allOrdersFormatted.map((o) => [o.tracking_code, o]));

  const allCodOrders = allOrdersFormatted.filter((o) => o.cod_amount > 0);
  const eligibleOrders = allCodOrders.filter((o) => o.is_eligible);
  const unrequestedEligibleOrders = eligibleOrders.filter((o) => !o.open_request_code);

  const inTransitCodOrders = allCodOrders.filter(
    (o) => !o.is_delivered && !o.is_settled && !o.is_cancelled_or_returned
  );
  const cancelledOrReturnedOrders = allCodOrders.filter((o) => o.is_cancelled_or_returned);
  const settledOnUpayaOrders = allCodOrders.filter((o) => o.is_settled);

  // Per-Sender-Branch breakdown (critical for multi-branch Upaya accounts!)
  const senderMap = new Map();
  for (const o of allCodOrders) {
    const key = o.sender_branch_name || defaultOriginName;
    if (!senderMap.has(key)) {
      senderMap.set(key, {
        sender_branch_name: key,
        sender_account_id: o.sender_account_id || null,
        total_orders: 0,
        eligible_count: 0,
        eligible_gross_cod: 0,
        eligible_service_charge: 0,
        eligible_net_receivable: 0,
        in_transit_count: 0,
        in_transit_cod: 0,
        settled_count: 0,
      });
    }
    const bucket = senderMap.get(key);
    bucket.total_orders += 1;
    if (o.is_eligible && !o.open_request_code) {
      bucket.eligible_count += 1;
      bucket.eligible_gross_cod += o.cod_amount;
      bucket.eligible_service_charge += o.service_charge;
      bucket.eligible_net_receivable += o.net_receivable;
    } else if (!o.is_delivered && !o.is_settled && !o.is_cancelled_or_returned) {
      bucket.in_transit_count += 1;
      bucket.in_transit_cod += o.cod_amount;
    } else if (o.is_settled) {
      bucket.settled_count += 1;
    }
  }
  const senderAccountsSummary = Array.from(senderMap.values()).sort(
    (a, b) => b.eligible_net_receivable - a.eligible_net_receivable || b.total_orders - a.total_orders
  );

  const openRequests = rawRequests.filter((r) => r.status === 'requested' || r.status === 'in_review');
  const settledRequests = rawRequests.filter((r) => r.status === 'settled');

  const totalReceivedAmount = settledRequests.reduce(
    (s, r) => s + (r.received_amount !== null && r.received_amount !== undefined ? Number(r.received_amount) : Number(r.net_receivable_amount || 0)),
    0
  );
  const totalVarianceAmount = settledRequests.reduce((s, r) => s + (Number(r.variance_amount) || 0), 0);

  const summary = {
    eligibleOrderCount: unrequestedEligibleOrders.length,
    totalUnsettledDeliveredCount: eligibleOrders.length,
    eligibleGrossCod: unrequestedEligibleOrders.reduce((s, o) => s + o.cod_amount, 0),
    eligibleServiceCharge: unrequestedEligibleOrders.reduce((s, o) => s + o.service_charge, 0),
    eligibleNetReceivable: unrequestedEligibleOrders.reduce((s, o) => s + o.net_receivable, 0),

    inTransitOrderCount: inTransitCodOrders.length,
    inTransitCod: inTransitCodOrders.reduce((s, o) => s + o.cod_amount, 0),
    cancelledOrReturnedCount: cancelledOrReturnedOrders.length,

    pendingRequestCount: openRequests.length,
    pendingRequestedGrossCod: openRequests.reduce((s, r) => s + (Number(r.total_cod_amount) || 0), 0),
    pendingRequestedAmount: openRequests.reduce((s, r) => s + (Number(r.net_receivable_amount) || 0), 0),

    settledRequestCount: settledRequests.length,
    totalSettledAmount: settledRequests.reduce((s, r) => s + (Number(r.net_receivable_amount) || 0), 0),
    totalReceivedAmount,
    totalVarianceAmount,
    settledOnUpayaCount: settledOnUpayaOrders.length,
    settledOnUpayaNet: settledOnUpayaOrders.reduce((s, o) => s + o.net_receivable, 0),
  };

  const requests = rawRequests.map((req) => {
    let trackingCodes = [];
    let commentSummary = null;
    let snapshotOrders = [];
    try {
      trackingCodes = JSON.parse(req.tracking_codes_json || '[]');
    } catch {}
    try {
      commentSummary = req.comment_sync_summary ? JSON.parse(req.comment_sync_summary) : null;
    } catch {}
    try {
      snapshotOrders = req.order_snapshot_json ? JSON.parse(req.order_snapshot_json) : [];
    } catch {}

    // Merge live link status onto snapshot so admin sees both snapshot amounts AND live Upaya codSettlementStatus
    const liveDetails = trackingCodes.map((c) => {
      const live = linkByCode.get(c);
      const snap = snapshotOrders.find((s) => s.tracking_code === c);
      if (live) return live;
      if (snap) return snap;
      return { tracking_code: c, cod_amount: 0, service_charge: 0, net_receivable: 0, cod_settlement_status: 'Unknown' };
    });

    const settledOrdersInBatch = liveDetails.filter((o) => String(o.cod_settlement_status || '').toLowerCase() === 'settled').length;

    return {
      ...req,
      tracking_codes: trackingCodes,
      order_details: liveDetails,
      settled_orders_in_batch: settledOrdersInBatch,
      notify_via_comments: Boolean(req.notify_via_comments),
      comment_sync_summary: commentSummary,
      events: eventsByReqId.get(Number(req.id)) || [],
      ticket_summary_text: buildUpayaCodTicketSummary(req, liveDetails),
    };
  });

  return {
    environment: env,
    portalUrl,
    defaultOriginName,
    summary,
    senderAccountsSummary,
    bankProfiles,
    eligibleOrders,
    inTransitOrders: inTransitCodOrders,
    settledOrders: settledOnUpayaOrders,
    allCodOrders,
    requests,
  };
}

export async function createUpayaCodRequest(db, body = {}) {
  await ensureUpayaTables(db);

  const settings = await getUpayaSettings(db, false);
  const defaultOriginName = settings?.default_from_branch_name || 'Primary Account';

  const requestedCodes = Array.isArray(body.tracking_codes)
    ? [...new Set(body.tracking_codes.map((c) => String(c || '').trim()).filter(Boolean))]
    : [];

  const paymentMethod = String(body.payment_method || 'Bank Transfer').trim() || 'Bank Transfer';
  const bankName = String(body.bank_name || '').trim();
  const bankBranch = String(body.bank_branch || '').trim();
  const accountHolderName = String(body.account_holder_name || '').trim();
  const accountNumber = String(body.account_number || '').trim();
  const upayaTicketRef = String(body.upaya_ticket_ref || '').trim();
  const notes = String(body.notes || '').trim();
  const requestedBy = String(body.requested_by || 'Super Administrator').trim();
  const notifyViaComments = Boolean(body.notify_via_comments);
  const saveBankProfile = Boolean(body.save_bank_profile);

  // Check for active open requests to prevent duplicate COD requests for same order
  const openReqs = await db.prepare(`
    SELECT request_code, tracking_codes_json FROM upaya_cod_requests
    WHERE status IN ('requested', 'in_review')
  `).all().catch(() => ({ results: [] }));

  const openCodeMap = new Map();
  for (const r of openReqs?.results || []) {
    try {
      const codes = JSON.parse(r.tracking_codes_json || '[]');
      for (const c of codes) openCodeMap.set(c, r.request_code);
    } catch {}
  }

  let selectedOrders = [];
  if (requestedCodes.length > 0) {
    const conflicts = requestedCodes.filter((c) => openCodeMap.has(c));
    if (conflicts.length > 0) {
      throw new Error(
        `Order ${conflicts[0]} is already included in an active COD request (${openCodeMap.get(conflicts[0])}).`
      );
    }

    const placeholders = requestedCodes.map(() => '?').join(', ');
    const rowsRes = await db.prepare(`
      SELECT l.*,
             loc.name AS joined_dest_location,
             s.receiver_name AS joined_receiver_name,
             s.receiver_phone AS joined_receiver_phone,
             s.delivery_address AS joined_delivery_address,
             s.delivered_at AS joined_delivered_at
      FROM upaya_shipment_links l
      LEFT JOIN upaya_locations loc ON loc.area_id = l.area_id
      LEFT JOIN shipments s ON s.third_party_order_id = l.tracking_code
      WHERE l.tracking_code IN (${placeholders})
    `).bind(...requestedCodes).all().catch(async () =>
      db.prepare(`SELECT * FROM upaya_shipment_links WHERE tracking_code IN (${placeholders})`).bind(...requestedCodes).all()
    );

    selectedOrders = (rowsRes?.results || []).map((row) => formatCodOrderRow(row, openCodeMap, defaultOriginName));
    if (selectedOrders.length === 0) {
      throw new Error('None of the selected Upaya tracking codes were found in the system.');
    }

    const alreadySettled = selectedOrders.find((o) => o.is_settled);
    if (alreadySettled) {
      throw new Error(`Order ${alreadySettled.tracking_code} is already marked Settled on Upaya.`);
    }
  }

  let orderCount = selectedOrders.length;
  let totalCodAmount = selectedOrders.reduce((sum, o) => sum + o.cod_amount, 0);
  let totalServiceCharge = selectedOrders.reduce((sum, o) => sum + o.service_charge, 0);
  let netReceivableAmount = selectedOrders.reduce((sum, o) => sum + o.net_receivable, 0);

  if (orderCount === 0) {
    const manualCod = Number(body.manual_cod_amount || 0);
    const manualCharge = Number(body.manual_service_charge || 0);
    if (!Number.isFinite(manualCod) || manualCod <= 0) {
      throw new Error('Please select at least one Upaya COD order (or enter a valid COD amount).');
    }
    totalCodAmount = manualCod;
    totalServiceCharge = Number.isFinite(manualCharge) && manualCharge > 0 ? manualCharge : 0;
    netReceivableAmount = Math.max(0, totalCodAmount - totalServiceCharge);
  }

  // Determine Sender Account / Branch metadata for the batch
  const distinctSenders = [...new Set(selectedOrders.map((o) => o.sender_branch_name).filter(Boolean))];
  const senderBranchName =
    String(body.sender_branch_name || '').trim() ||
    (distinctSenders.length === 1 ? distinctSenders[0] : distinctSenders.length > 1 ? `Mixed (${distinctSenders.join(', ')})` : defaultOriginName);
  const senderAccountId =
    selectedOrders.length > 0 && distinctSenders.length === 1
      ? selectedOrders[0].sender_account_id || null
      : null;

  const now = new Date();
  const datePart = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(now.getUTCDate()).padStart(2, '0')}`;
  const randPart = Math.random().toString(36).substring(2, 6).toUpperCase();
  const requestCode = `UP-COD-${datePart}-${randPart}`;

  const finalCodes = selectedOrders.map((o) => o.tracking_code);
  const orderSnapshot = selectedOrders.map((o) => ({
    tracking_code: o.tracking_code,
    order_reference_id: o.order_reference_id,
    sender_branch_name: o.sender_branch_name,
    receiver_name: o.receiver_name,
    delivery_location: o.delivery_location,
    cod_amount: o.cod_amount,
    service_charge: o.service_charge,
    net_receivable: o.net_receivable,
    cod_settlement_status: o.cod_settlement_status,
    current_status: o.current_status,
  }));

  // Optional: persist bank profile to D1 for all admins
  if (saveBankProfile && accountNumber) {
    try {
      await saveUpayaCodBankProfile(db, {
        payment_method: paymentMethod,
        bank_name: bankName,
        bank_branch: bankBranch,
        account_holder_name: accountHolderName || 'R.T.C. Courier Pvt. Ltd.',
        account_number: accountNumber,
        sender_branch_name: distinctSenders.length === 1 ? senderBranchName : '',
        is_default: true,
      });
    } catch {}
  }

  // Optional: send COD settlement request comment to Upaya on selected orders
  let commentNotifications = null;
  if (notifyViaComments && finalCodes.length > 0) {
    const commentResults = { attempted: 0, succeeded: 0, failed: 0, errors: [] };
    const maxNotify = finalCodes.slice(0, 20);
    const bankLine = bankName && accountNumber ? ` ${paymentMethod}: ${bankName} (${accountNumber}).` : (accountNumber ? ` ${paymentMethod}: ${accountNumber}.` : '');
    const ticketLine = upayaTicketRef ? ` Ticket: ${upayaTicketRef}.` : '';
    const commentText = `COD Settlement Requested (${requestCode}) by R.T.C. Courier.${bankLine}${ticketLine}`;

    for (const code of maxNotify) {
      commentResults.attempted += 1;
      try {
        await addUpayaOrderComment(db, code, commentText);
        commentResults.succeeded += 1;
      } catch (err) {
        commentResults.failed += 1;
        commentResults.errors.push({ trackingCode: code, error: err.message });
      }
    }
    commentNotifications = commentResults;
  }

  const insertRes = await db.prepare(`
    INSERT INTO upaya_cod_requests (
      request_code, tracking_codes_json, order_count,
      total_cod_amount, total_service_charge, net_receivable_amount,
      payment_method, bank_name, bank_branch, account_holder_name, account_number,
      sender_account_id, sender_branch_name, order_snapshot_json,
      upaya_ticket_ref, notify_via_comments, comment_sync_summary,
      status, notes, requested_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'requested', ?, ?)
  `).bind(
    requestCode,
    JSON.stringify(finalCodes),
    orderCount,
    totalCodAmount,
    totalServiceCharge,
    netReceivableAmount,
    paymentMethod,
    bankName || null,
    bankBranch || null,
    accountHolderName || null,
    accountNumber || null,
    senderAccountId,
    senderBranchName || null,
    JSON.stringify(orderSnapshot),
    upayaTicketRef || null,
    notifyViaComments ? 1 : 0,
    commentNotifications ? JSON.stringify(commentNotifications) : null,
    notes || null,
    requestedBy
  ).run();

  const createdId = insertRes?.meta?.last_row_id;
  const createdRow = createdId
    ? await db.prepare('SELECT * FROM upaya_cod_requests WHERE id = ?').bind(createdId).first()
    : await db.prepare('SELECT * FROM upaya_cod_requests WHERE request_code = ?').bind(requestCode).first();

  if (createdRow?.id) {
    await logUpayaCodEvent(db, {
      requestId: createdRow.id,
      requestCode,
      eventType: 'CREATED',
      description: `Created COD settlement batch (${orderCount} order${orderCount === 1 ? '' : 's'}, Gross NPR ${totalCodAmount.toLocaleString()}, Charge NPR ${totalServiceCharge.toLocaleString()}, Net NPR ${netReceivableAmount.toLocaleString()}).`,
      meta: { orderCount, totalCodAmount, totalServiceCharge, netReceivableAmount, senderBranchName, paymentMethod },
      actor: requestedBy,
    });

    if (commentNotifications && commentNotifications.attempted > 0) {
      await logUpayaCodEvent(db, {
        requestId: createdRow.id,
        requestCode,
        eventType: 'COMMENT_PUSHED',
        description: `Pushed Upaya order comments via Client API v1: ${commentNotifications.succeeded}/${commentNotifications.attempted} succeeded.`,
        meta: commentNotifications,
        actor: requestedBy,
      });
    }
  }

  const ticketSummaryText = buildUpayaCodTicketSummary(createdRow || {
    request_code: requestCode,
    order_count: orderCount,
    total_cod_amount: totalCodAmount,
    total_service_charge: totalServiceCharge,
    net_receivable_amount: netReceivableAmount,
    payment_method: paymentMethod,
    bank_name: bankName,
    bank_branch: bankBranch,
    account_holder_name: accountHolderName,
    account_number: accountNumber,
    sender_branch_name: senderBranchName,
    upaya_ticket_ref: upayaTicketRef,
    notes,
  }, selectedOrders);

  return {
    request: {
      ...(createdRow || {}),
      tracking_codes: finalCodes,
      order_details: selectedOrders,
      notify_via_comments: notifyViaComments,
      comment_sync_summary: commentNotifications,
      ticket_summary_text: ticketSummaryText,
    },
    ticketSummaryText,
    commentNotifications,
  };
}

export async function updateUpayaCodRequest(db, requestId, body = {}) {
  await ensureUpayaTables(db);
  const id = Number(requestId);
  if (!Number.isFinite(id) || id <= 0) {
    throw new Error('Invalid COD request ID.');
  }

  const existing = await db.prepare('SELECT * FROM upaya_cod_requests WHERE id = ?').bind(id).first();
  if (!existing) {
    throw new Error('COD request not found.');
  }

  const allowedStatuses = ['requested', 'in_review', 'settled', 'cancelled'];
  const nextStatus = body.status !== undefined ? String(body.status).trim().toLowerCase() : existing.status;
  if (!allowedStatuses.includes(nextStatus)) {
    throw new Error(`Invalid status. Must be one of: ${allowedStatuses.join(', ')}`);
  }

  const actor = String(body.actor || body.settled_by || 'Super Administrator').trim();
  const nextTicketRef = body.upaya_ticket_ref !== undefined ? String(body.upaya_ticket_ref || '').trim() : existing.upaya_ticket_ref;
  const nextNotes = body.notes !== undefined ? String(body.notes || '').trim() : existing.notes;
  const nextPaymentMethod = body.payment_method !== undefined ? String(body.payment_method || 'Bank Transfer').trim() : (existing.payment_method || 'Bank Transfer');
  const nextBankName = body.bank_name !== undefined ? String(body.bank_name || '').trim() : existing.bank_name;
  const nextBankBranch = body.bank_branch !== undefined ? String(body.bank_branch || '').trim() : existing.bank_branch;
  const nextHolder = body.account_holder_name !== undefined ? String(body.account_holder_name || '').trim() : existing.account_holder_name;
  const nextAccountNum = body.account_number !== undefined ? String(body.account_number || '').trim() : existing.account_number;
  const nextBankRefNo = body.bank_reference_no !== undefined ? String(body.bank_reference_no || '').trim() : existing.bank_reference_no;
  const nextSettlementRemarks = body.settlement_remarks !== undefined ? String(body.settlement_remarks || '').trim() : existing.settlement_remarks;

  const isBecomingSettled = nextStatus === 'settled' && existing.status !== 'settled';
  const isReopening = (nextStatus === 'requested' || nextStatus === 'in_review') && existing.status === 'cancelled';

  let trackingCodes = [];
  try {
    trackingCodes = JSON.parse(existing.tracking_codes_json || '[]');
  } catch {}

  // If reopening a cancelled batch, make sure none of its tracking codes are in another active batch
  if (isReopening && trackingCodes.length > 0) {
    const otherOpen = await db.prepare(`
      SELECT request_code, tracking_codes_json FROM upaya_cod_requests
      WHERE id != ? AND status IN ('requested', 'in_review')
    `).bind(id).all().catch(() => ({ results: [] }));
    const openSet = new Map();
    for (const r of otherOpen?.results || []) {
      try {
        for (const c of JSON.parse(r.tracking_codes_json || '[]')) openSet.set(c, r.request_code);
      } catch {}
    }
    const conflict = trackingCodes.find((c) => openSet.has(c));
    if (conflict) {
      throw new Error(`Cannot reopen: order ${conflict} is already in open request ${openSet.get(conflict)}.`);
    }
  }

  let nextReceivedAmount = existing.received_amount;
  if (body.received_amount !== undefined && body.received_amount !== '' && body.received_amount !== null) {
    const parsedRec = Number(body.received_amount);
    if (Number.isFinite(parsedRec) && parsedRec >= 0) {
      nextReceivedAmount = parsedRec;
    }
  } else if (isBecomingSettled && (nextReceivedAmount === null || nextReceivedAmount === undefined)) {
    nextReceivedAmount = Number(existing.net_receivable_amount || 0);
  }

  const nextVarianceAmount =
    nextReceivedAmount !== null && nextReceivedAmount !== undefined
      ? Number((Number(nextReceivedAmount) - Number(existing.net_receivable_amount || 0)).toFixed(2))
      : Number(existing.variance_amount || 0);

  const settledAt =
    nextStatus === 'settled'
      ? (body.settled_at ? String(body.settled_at).trim() : (existing.settled_at || new Date().toISOString()))
      : (nextStatus === 'cancelled' || isReopening ? null : existing.settled_at);

  const nextSettledBy =
    nextStatus === 'settled'
      ? (existing.settled_by || actor)
      : (nextStatus === 'cancelled' || isReopening ? null : existing.settled_by);

  const batchStmts = [
    db.prepare(`
      UPDATE upaya_cod_requests SET
        status = ?,
        upaya_ticket_ref = ?,
        notes = ?,
        payment_method = ?,
        bank_name = ?,
        bank_branch = ?,
        account_holder_name = ?,
        account_number = ?,
        bank_reference_no = ?,
        received_amount = ?,
        variance_amount = ?,
        settlement_remarks = ?,
        settled_by = ?,
        settled_at = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).bind(
      nextStatus,
      nextTicketRef || null,
      nextNotes || null,
      nextPaymentMethod || 'Bank Transfer',
      nextBankName || null,
      nextBankBranch || null,
      nextHolder || null,
      nextAccountNum || null,
      nextBankRefNo || null,
      nextReceivedAmount !== undefined ? nextReceivedAmount : null,
      nextVarianceAmount,
      nextSettlementRemarks || null,
      nextSettledBy || null,
      settledAt,
      id
    ),
  ];

  // When marked settled, reflect Settled status on linked Upaya orders atomically
  if (isBecomingSettled && trackingCodes.length > 0) {
    const placeholders = trackingCodes.map(() => '?').join(', ');
    batchStmts.push(
      db.prepare(`
        UPDATE upaya_shipment_links
        SET cod_settlement_status = 'Settled', last_synced_at = datetime('now')
        WHERE tracking_code IN (${placeholders})
      `).bind(...trackingCodes)
    );
  }

  await db.batch(batchStmts);

  // Write audit event describing what changed
  if (nextStatus !== existing.status) {
    const evType =
      nextStatus === 'settled' ? 'SETTLED'
      : nextStatus === 'in_review' ? 'IN_REVIEW'
      : nextStatus === 'cancelled' ? 'CANCELLED'
      : isReopening ? 'REOPENED' : 'UPDATED';
    let desc = `Status changed from ${existing.status} to ${nextStatus}.`;
    if (nextStatus === 'settled') {
      const refPart = nextBankRefNo ? ` Voucher/Ref: ${nextBankRefNo}.` : '';
      const varPart = nextVarianceAmount !== 0 ? ` Variance: NPR ${nextVarianceAmount.toLocaleString()}.` : '';
      desc = `Confirmed bank settlement of NPR ${Number(nextReceivedAmount || 0).toLocaleString()} (expected NPR ${Number(existing.net_receivable_amount || 0).toLocaleString()}).${refPart}${varPart}`;
    }
    await logUpayaCodEvent(db, {
      requestId: id,
      requestCode: existing.request_code,
      eventType: evType,
      description: desc,
      meta: { bank_reference_no: nextBankRefNo || null, received_amount: nextReceivedAmount, variance_amount: nextVarianceAmount, settlement_remarks: nextSettlementRemarks || null },
      actor,
    });
  } else if (body.upaya_ticket_ref !== undefined && nextTicketRef !== (existing.upaya_ticket_ref || '')) {
    await logUpayaCodEvent(db, {
      requestId: id,
      requestCode: existing.request_code,
      eventType: 'TICKET_LINKED',
      description: nextTicketRef ? `Linked Upaya Support Ticket Ref # ${nextTicketRef}.` : 'Cleared Upaya Support Ticket Ref #.',
      meta: { upaya_ticket_ref: nextTicketRef || null },
      actor,
    });
  } else {
    await logUpayaCodEvent(db, {
      requestId: id,
      requestCode: existing.request_code,
      eventType: 'UPDATED',
      description: 'Updated COD request reconciliation / payout details.',
      actor,
    });
  }

  const updated = await db.prepare('SELECT * FROM upaya_cod_requests WHERE id = ?').bind(id).first();
  let commentSummary = null;
  let snapshotOrders = [];
  try {
    commentSummary = updated?.comment_sync_summary ? JSON.parse(updated.comment_sync_summary) : null;
  } catch {}
  try {
    snapshotOrders = updated?.order_snapshot_json ? JSON.parse(updated.order_snapshot_json) : [];
  } catch {}

  return {
    ...updated,
    tracking_codes: trackingCodes,
    order_details: snapshotOrders,
    notify_via_comments: Boolean(updated?.notify_via_comments),
    comment_sync_summary: commentSummary,
    ticket_summary_text: buildUpayaCodTicketSummary(updated, snapshotOrders),
  };
}

/**
 * Sync live Upaya API v1 status (GET /track-order) for a SPECIFIC COD Request Batch
 */
export async function syncSingleUpayaCodRequest(db, requestId, actor = 'Super Administrator') {
  await ensureUpayaTables(db);
  const id = Number(requestId);
  if (!Number.isFinite(id) || id <= 0) throw new Error('Invalid COD request ID.');

  const req = await db.prepare('SELECT * FROM upaya_cod_requests WHERE id = ?').bind(id).first();
  if (!req) throw new Error('COD request not found.');

  let codes = [];
  try {
    codes = JSON.parse(req.tracking_codes_json || '[]');
  } catch {}
  if (codes.length === 0) {
    return {
      requestCode: req.request_code,
      totalChecked: 0,
      syncedCount: 0,
      settledCount: 0,
      autoSettled: false,
      results: [],
    };
  }

  const results = [];
  const CHUNK_SIZE = 5;
  for (let i = 0; i < codes.length; i += CHUNK_SIZE) {
    const chunk = codes.slice(i, i + CHUNK_SIZE);
    const settledChunk = await Promise.all(
      chunk.map(async (code) => {
        try {
          const tracked = await trackUpayaOrder(db, code);
          return {
            trackingCode: code,
            status: tracked.normalizedStatus,
            codAmount: Number(tracked.codAmount ?? 0),
            codSettlementStatus: tracked.codSettlementStatus || 'Not Settled',
            serviceCharge: Number(tracked.serviceCharge) || 0,
            serviceChargeStatus: tracked.serviceChargeStatus || null,
            success: true,
          };
        } catch (err) {
          return { trackingCode: code, success: false, error: err.message };
        }
      })
    );
    results.push(...settledChunk);
  }

  // Recompute live figures from upaya_shipment_links if request is still open
  const placeholders = codes.map(() => '?').join(', ');
  const freshLinks = await db.prepare(`
    SELECT * FROM upaya_shipment_links WHERE tracking_code IN (${placeholders})
  `).bind(...codes).all().catch(() => ({ results: [] }));

  const formatted = (freshLinks?.results || []).map((row) => formatCodOrderRow(row, null));
  const settledCount = formatted.filter((o) => o.is_settled).length;

  let autoSettled = false;
  if (req.status === 'requested' || req.status === 'in_review') {
    const nextGross = formatted.reduce((s, o) => s + o.cod_amount, 0);
    const nextCharge = formatted.reduce((s, o) => s + o.service_charge, 0);
    const nextNet = formatted.reduce((s, o) => s + o.net_receivable, 0);
    const allSettledNow = formatted.length === codes.length && settledCount === codes.length;

    if (allSettledNow) {
      autoSettled = true;
      await db.prepare(`
        UPDATE upaya_cod_requests SET
          total_cod_amount = ?,
          total_service_charge = ?,
          net_receivable_amount = ?,
          status = 'settled',
          received_amount = COALESCE(received_amount, ?),
          variance_amount = COALESCE(received_amount, ?) - ?,
          settled_by = COALESCE(settled_by, 'UPAYA_LIVE_SYNC'),
          settled_at = COALESCE(settled_at, datetime('now')),
          updated_at = datetime('now')
        WHERE id = ?
      `).bind(nextGross, nextCharge, nextNet, nextNet, nextNet, nextNet, id).run();
    } else if (formatted.length > 0) {
      await db.prepare(`
        UPDATE upaya_cod_requests SET
          total_cod_amount = ?,
          total_service_charge = ?,
          net_receivable_amount = ?,
          updated_at = datetime('now')
        WHERE id = ?
      `).bind(nextGross, nextCharge, nextNet, id).run();
    }
  }

  const syncedCount = results.filter((r) => r.success).length;
  await logUpayaCodEvent(db, {
    requestId: id,
    requestCode: req.request_code,
    eventType: autoSettled ? 'AUTO_SETTLED' : 'STATUS_SYNCED',
    description: autoSettled
      ? `Live batch sync verified all ${settledCount}/${codes.length} orders Settled on Upaya — batch automatically marked Settled.`
      : `Live batch sync refreshed ${syncedCount}/${codes.length} orders from Upaya (${settledCount}/${codes.length} settled on Upaya).`,
    meta: { syncedCount, totalChecked: codes.length, settledCount, autoSettled },
    actor,
  });

  return {
    requestCode: req.request_code,
    totalChecked: codes.length,
    syncedCount,
    settledCount,
    autoSettled,
    results,
  };
}

/**
 * Push or Retry Upaya Order Comments (POST /orders/{code}/comments) for an existing COD Request Batch
 */
export async function pushCommentsForUpayaCodRequest(db, requestId, body = {}) {
  await ensureUpayaTables(db);
  const id = Number(requestId);
  if (!Number.isFinite(id) || id <= 0) throw new Error('Invalid COD request ID.');

  const req = await db.prepare('SELECT * FROM upaya_cod_requests WHERE id = ?').bind(id).first();
  if (!req) throw new Error('COD request not found.');

  let codes = [];
  try {
    codes = JSON.parse(req.tracking_codes_json || '[]');
  } catch {}
  if (codes.length === 0) {
    throw new Error('This COD request has no linked Upaya tracking codes.');
  }

  const actor = String(body.actor || 'Super Administrator').trim();
  const customMessage = String(body.message || '').trim();
  const bankLine = req.bank_name && req.account_number
    ? ` ${req.payment_method || 'Bank'}: ${req.bank_name} (${req.account_number}).`
    : (req.account_number ? ` Account: ${req.account_number}.` : '');
  const ticketLine = req.upaya_ticket_ref ? ` Upaya Ticket: ${req.upaya_ticket_ref}.` : '';
  const commentText =
    customMessage ||
    `COD Settlement Request (${req.request_code}) — Net NPR ${Number(req.net_receivable_amount || 0).toLocaleString()} by R.T.C. Courier.${bankLine}${ticketLine}`;

  const commentResults = { attempted: 0, succeeded: 0, failed: 0, errors: [] };
  const targetCodes = codes.slice(0, 25);

  for (const code of targetCodes) {
    commentResults.attempted += 1;
    try {
      await addUpayaOrderComment(db, code, commentText);
      commentResults.succeeded += 1;
    } catch (err) {
      commentResults.failed += 1;
      commentResults.errors.push({ trackingCode: code, error: err.message });
    }
  }

  await db.prepare(`
    UPDATE upaya_cod_requests
    SET notify_via_comments = 1,
        comment_sync_summary = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `).bind(JSON.stringify(commentResults), id).run();

  await logUpayaCodEvent(db, {
    requestId: id,
    requestCode: req.request_code,
    eventType: 'COMMENT_PUSHED',
    description: `Pushed Upaya order comments (${commentResults.succeeded}/${commentResults.attempted} succeeded): "${commentText.slice(0, 120)}"`,
    meta: commentResults,
    actor,
  });

  return {
    requestCode: req.request_code,
    commentText,
    commentNotifications: commentResults,
  };
}

export async function syncUpayaCodStatuses(db, limit = 30, { senderBranch = '' } = {}) {
  await ensureUpayaTables(db);

  const safeLimit = Math.min(60, Math.max(1, Number(limit) || 30));
  const branchFilter = String(senderBranch || '').trim();

  // Prioritize orders with COD > 0 that are not yet marked Settled
  let sql = `
    SELECT tracking_code FROM upaya_shipment_links
    WHERE cod_amount > 0
      AND tracking_code IS NOT NULL
      AND (cod_settlement_status IS NULL OR LOWER(cod_settlement_status) != 'settled')
  `;
  const binds = [];
  if (branchFilter && branchFilter.toLowerCase() !== 'all') {
    sql += ' AND LOWER(COALESCE(sender_branch_name, \'\')) = LOWER(?)';
    binds.push(branchFilter);
  }
  sql += `
    ORDER BY
      CASE WHEN current_status = 'delivered' THEN 0 ELSE 1 END ASC,
      last_synced_at ASC
    LIMIT ?
  `;
  binds.push(safeLimit);

  const candidatesRes = await db.prepare(sql).bind(...binds).all();
  const candidates = candidatesRes?.results || [];
  const results = [];

  // Parallel chunked calls (5 at a time) for fast Worker execution without rate-limit spikes
  const CHUNK_SIZE = 5;
  for (let i = 0; i < candidates.length; i += CHUNK_SIZE) {
    const chunk = candidates.slice(i, i + CHUNK_SIZE);
    const chunkRes = await Promise.all(
      chunk.map(async (row) => {
        try {
          const tracked = await trackUpayaOrder(db, row.tracking_code);
          return {
            trackingCode: row.tracking_code,
            status: tracked.normalizedStatus,
            codSettlementStatus: tracked.codSettlementStatus || null,
            serviceCharge: Number(tracked.serviceCharge) || 0,
            success: true,
          };
        } catch (err) {
          return {
            trackingCode: row.tracking_code,
            success: false,
            error: err.message,
          };
        }
      })
    );
    results.push(...chunkRes);
  }

  const autoSettledRequests = await autoReconcileOpenCodRequests(db, 'UPAYA_LIVE_SYNC');

  return {
    totalChecked: candidates.length,
    syncedCount: results.filter((r) => r.success).length,
    autoSettledRequests,
    results,
  };
}
