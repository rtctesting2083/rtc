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

/**
 * Ensure all Upaya tables are initialized in D1 safely
 */
export async function ensureUpayaTables(db) {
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
        last_synced_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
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

  return {
    ...row,
    staging_api_key: maskKey(row.staging_api_key),
    production_api_key: maskKey(row.production_api_key),
    has_staging_key: Boolean(row.staging_api_key && row.staging_api_key.trim().length >= 24),
    has_production_key: Boolean(row.production_api_key && row.production_api_key.trim().length >= 24),
    cached_locations_count: locCount?.cnt || 0,
    cached_categories_count: catCount?.cnt || 0,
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
  };
}

/**
 * Low-level HTTP executor against Upaya Client API
 */
export async function callUpayaApi(db, { endpoint, method = 'GET', body = null, timeoutMs = 30000, trackingCode = null }) {
  const config = await getActiveUpayaConfig(db);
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
      const areaId = primaryArea ? primaryArea.id : locId;
      const areaName = primaryArea ? primaryArea.name : branchName;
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

    // Always include Central Valley Hubs (Kathmandu Central, Lalitpur, Bhaktapur) to ensure all 906 are covered
    const valleyAdditions = [
      { id: 600, branch: 'Kathmandu Central', hub: 'Kathmandu Central Hub', areaId: 9118, areaName: 'Kathmandu' },
      { id: 599, branch: 'Lalitpur', hub: 'Lalitpur Hub', areaId: 9119, areaName: 'Lalitpur' },
      { id: 597, branch: 'Bhaktapur', hub: 'Bhaktapur Hub', areaId: 9120, areaName: 'Bhaktapur' },
    ];
    for (const v of valleyAdditions) {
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
        `).bind(v.id, v.branch, v.hub, v.areaId, v.areaName, `${v.branch}, ${v.hub}`, now)
      );
    }

    // Execute in fast D1 batch
    if (branchStatements.length > 0) {
      await executeBatchStatements(db, branchStatements, 80);
    }
    if (areaStatements.length > 0) {
      await executeBatchStatements(db, areaStatements, 80);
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
export async function estimateUpayaRate(db, { initial_weight, location_id, service_type_id, order_type = 'delivery_order', length = null, breadth = null, height = null }) {
  if (!location_id) throw new Error('location_id is required for estimating Upaya rates.');
  if (!initial_weight || initial_weight <= 0) throw new Error('initial_weight must be greater than 0.');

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
  });

  return res?.data || res;
}

/**
 * Helper to check Upaya /order-lists for duplicate prevention on timeout or 500
 */
async function findExistingUpayaOrder(db, referenceId) {
  try {
    const res = await callUpayaApi(db, {
      endpoint: `/order-lists?keyword=${encodeURIComponent(referenceId)}`,
      method: 'GET',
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
  const config = await getActiveUpayaConfig(db);
  const isPrepaid = config.isPrepaid;

  const ordersArray = Array.isArray(rawOrders) ? rawOrders : [rawOrders];
  if (ordersArray.length === 0) throw new Error('No orders provided for dispatch.');
  if (ordersArray.length > 100) throw new Error('Upaya accepts at most 100 orders per request.');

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

    if (!o.area_id) {
      throw new Error(`Order #${i + 1}: area_id is required.`);
    }

    const rawRef = String(o.order_reference_id || o.tracking_number || `RTC_${Date.now()}_${i}`)
      .replace(/[^a-zA-Z0-9_ ]/g, '_')
      .substring(0, 250);

    const orderType = o.order_type || 'delivery_order';

    let codAmount = Number(o.cod_amount || 0);
    if (isPrepaid || orderType === 'return_order') {
      codAmount = 0;
    }

    const payloadItem = {
      receiver_name: String(o.receiver_name).trim().substring(0, 100),
      receiver_contact: cleanPhone,
      receiver_alternate_number: o.receiver_alternate_number ? String(o.receiver_alternate_number).trim() : undefined,
      receiver_address: String(o.receiver_address).trim().substring(0, 100),
      receiver_landmark: o.receiver_landmark ? String(o.receiver_landmark).trim().substring(0, 250) : undefined,
      area_id: Number(o.area_id),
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
      client_note: o.client_note ? String(o.client_note).substring(0, 250) : undefined,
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
    });
  } catch (err) {
    console.warn('POST /add-order failed or timed out. Initiating Duplicate Guard Check...', err.message);

    const firstRef = sanitizedOrders[0].order_reference_id;
    const existingRemote = await findExistingUpayaOrder(db, firstRef);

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
          current_status, is_final_status, last_synced_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'unassigned-pickup', 0, datetime('now'))
        ON CONFLICT(order_reference_id) DO UPDATE SET
          tracking_code = excluded.tracking_code,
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
        p.cod_amount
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
  if (s.includes('transit') || s.includes('dispatch') || s.includes('manifest') || s.includes('linehaul') || s.includes('forwarded')) {
    return 'in_transit';
  }
  if (s === 'picked-up' || s.includes('picked') || s.includes('collected') || s.includes('received-at-hub') || s.includes('hub-received') || s.includes('origin-hub')) {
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
 * Helper: Build chronological (oldest -> newest) vendor-safe tracking events from Upaya trackingHistory
 */
export function buildSanitizedUpayaEvents(rawDetails, fallbackStatus = '', fallbackUpdatedAt = '', baseEvents = []) {
  const history = Array.isArray(rawDetails?.trackingHistory) ? rawDetails.trackingHistory : [];

  // Keep only non-carrier initial events (e.g. "Order created via Vendor portal.")
  const preservedBase = (Array.isArray(baseEvents) ? baseEvents : []).filter((ev) => {
    if (!ev) return false;
    if (ev.source === 'carrier_tracking' || ev.partner) return false;
    const notes = String(ev.notes || '');
    if (/3pl|third[- ]?party|upaya|external courier|external waybill/i.test(notes)) return false;
    return true;
  });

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
        at: item.createdAt || fallbackUpdatedAt || new Date().toISOString(),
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
      at: rawDetails?.latestUpdateDate || fallbackUpdatedAt || new Date().toISOString(),
    });
  }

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
  const latestUpdate = trackingData.latestUpdateDate || new Date().toISOString();

  // Resolve internal shipment / tracking number
  const link = await db
    .prepare('SELECT internal_shipment_id, order_reference_id, last_synced_at FROM upaya_shipment_links WHERE tracking_code = ?')
    .bind(trackingCode)
    .first()
    .catch(() => null);

  let shipmentRow = await db
    .prepare('SELECT id, tracking_number, tracking_events_json FROM shipments WHERE third_party_order_id = ?')
    .bind(trackingCode)
    .first()
    .catch(() => null);

  if (!shipmentRow && link?.internal_shipment_id) {
    shipmentRow = await db
      .prepare('SELECT id, tracking_number, tracking_events_json FROM shipments WHERE id = ? OR tracking_number = ?')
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
    try {
      if (internalStatus === 'delivered') {
        await db.prepare(`
          UPDATE shipments SET
            status = ?,
            tracking_events_json = ?,
            delivered_at = COALESCE(delivered_at, datetime('now')),
            updated_at = datetime('now')
          WHERE id = ?
        `).bind(internalStatus, JSON.stringify(mergedShipEvents), shipmentRow.id).run();
      } else {
        await db.prepare(`
          UPDATE shipments SET
            status = ?,
            tracking_events_json = ?,
            updated_at = datetime('now')
          WHERE id = ?
        `).bind(internalStatus, JSON.stringify(mergedShipEvents), shipmentRow.id).run();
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
export async function enrichOrdersWithUpayaTracking(db, rows = [], { isSingleLookup = false, stripThirdParty = false } = {}) {
  if (!Array.isArray(rows) || rows.length === 0) return rows;
  try {
    await ensureUpayaTables(db);
    const { results: links } = await db
      .prepare('SELECT * FROM upaya_shipment_links ORDER BY id DESC LIMIT 500')
      .all()
      .catch(() => ({ results: [] }));

    if (!links || links.length === 0) return rows;

    // Build fast lookup maps
    const byRef = new Map();
    const byShipId = new Map();
    const byTrkCode = new Map();
    for (const l of links) {
      if (l.order_reference_id) {
        const ref = String(l.order_reference_id).trim();
        byRef.set(ref, l);
        byRef.set(ref.replace(/_/g, '-'), l);
        byRef.set(ref.replace(/[^a-zA-Z0-9_ ]/g, '_'), l);
      }
      if (l.internal_shipment_id) {
        byShipId.set(String(l.internal_shipment_id).trim(), l);
      }
      if (l.tracking_code) {
        byTrkCode.set(String(l.tracking_code).trim(), l);
      }
    }

    // Match rows to links and identify stale non-final links to refresh live
    const matchedPairs = rows.map((row) => {
      const trk = String(row.tracking_number || '').trim();
      const trkUnderscore = trk.replace(/[^a-zA-Z0-9_ ]/g, '_');
      const link =
        (row.third_party_order_id && byTrkCode.get(String(row.third_party_order_id).trim())) ||
        (trk && (byRef.get(trk) || byRef.get(trkUnderscore) || byShipId.get(trk))) ||
        (row.id && byShipId.get(String(row.id))) ||
        null;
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
      const lastSyncMs = link.last_synced_at ? Date.parse(String(link.last_synced_at).replace(' ', 'T') + 'Z') : 0;
      const isStale = !lastSyncMs || Number.isNaN(lastSyncMs) || nowMs - lastSyncMs > 2 * 60 * 1000;

      if (isSingleLookup && (!link.is_final_status || !hasHistory)) {
        seenCodes.add(link.tracking_code);
        toRefresh.push(link);
      } else if (!isSingleLookup && !link.is_final_status && (isStale || !hasHistory) && toRefresh.length < 5) {
        seenCodes.add(link.tracking_code);
        toRefresh.push(link);
      }
    }

    if (toRefresh.length > 0) {
      await Promise.all(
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
    }

    return matchedPairs.map(({ row, link }) => {
      if (!link) return row;

      let rawDetails = null;
      if (link.raw_details_json) {
        try { rawDetails = JSON.parse(link.raw_details_json); } catch {}
      }

      const normalizedStatus = String(rawDetails?.normalizedStatus || rawDetails?.status || link.current_status || '')
        .toLowerCase()
        .replace(/\s+/g, '-');
      const liveStatusLabel = formatUpayaStatusLabel(rawDetails?.status || link.current_status || 'Pending');
      const internalStatus = mapUpayaStatusToInternal(normalizedStatus);
      const latestUpdateDate = rawDetails?.latestUpdateDate || link.last_synced_at || row.status_updated_at || null;
      const latestHistoryItem = Array.isArray(rawDetails?.trackingHistory) && rawDetails.trackingHistory.length > 0
        ? rawDetails.trackingHistory[0]
        : null;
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
    return rows;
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
  const serviceCharge = typeof data.serviceCharge === 'number' ? data.serviceCharge : 0;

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
 * 7. Set Webhook URL on Upaya: PUT /update-webhook
 */
export async function registerUpayaWebhookOnRemote(db, webhookUrl) {
  if (!webhookUrl || !webhookUrl.startsWith('https://')) {
    throw new Error('Valid HTTPS Webhook URL is required.');
  }

  const res = await callUpayaApi(db, {
    endpoint: '/update-webhook',
    method: 'PUT',
    body: { webhook_url: webhookUrl },
  });

  return res;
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

      if (normalizedStatus === 'delivered' || normalizedStatus === 'returned-to-vendor') {
        try {
          await trackUpayaOrder(db, trackingCode);
        } catch (verifyErr) {
          console.warn(`Could not verify milestone ${normalizedStatus} via track-order:`, verifyErr.message);
        }
      } else {
        await db.prepare(`
          UPDATE upaya_shipment_links SET
            current_status = ?,
            is_final_status = ?,
            last_synced_at = datetime('now')
          WHERE tracking_code = ?
        `).bind(normalizedStatus, isFinal, trackingCode).run();

        try {
          await syncUpayaTrackingToCoreTables(db, trackingCode, {
            status: rawStatus || normalizedStatus,
            normalizedStatus,
            latestUpdateDate: payload.updated_at || new Date().toISOString(),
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
