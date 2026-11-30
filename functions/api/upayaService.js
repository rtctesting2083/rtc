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
    return key.substring(0, 4) + '•'.repeat(key.length - 8) + key.substring(key.length - 4);
  };

  return {
    ...row,
    staging_api_key: maskKey(row.staging_api_key),
    production_api_key: maskKey(row.production_api_key),
    has_staging_key: Boolean(row.staging_api_key && row.staging_api_key.trim().length >= 24),
    has_production_key: Boolean(row.production_api_key && row.production_api_key.trim().length >= 24),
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
    throw new Error(`Upaya ${settings.environment} API Key is not set. Please set the 32-character key in Settings.`);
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
      responseData = { raw: responseText };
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
      } else {
        errorDetail = `Upaya HTTP ${httpStatus}: ${responseText.slice(0, 200)}`;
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
 * 1. Reference Sync: GET /locations and GET /productCategories
 */
export async function syncUpayaReferences(db) {
  await ensureUpayaTables(db);
  const now = new Date().toISOString();

  // 1. Fetch Locations (without pagination returns all locations + areas)
  const locRes = await callUpayaApi(db, { endpoint: '/locations' });
  const locations = locRes?.data || [];

  let locationCount = 0;
  let areaCount = 0;

  if (Array.isArray(locations) && locations.length > 0) {
    // Upsert locations & areas
    for (const loc of locations) {
      locationCount++;
      const locId = loc.id;
      const locName = loc.name || '';
      const hubName = loc.hubName || loc.hub || '';
      const areas = Array.isArray(loc.areas) ? loc.areas : [];

      for (const area of areas) {
        areaCount++;
        await db.prepare(`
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
          area.searchTitle || `${area.name}, ${locName}`,
          locId,
          locName,
          hubName,
          now
        ).run();
      }
    }
  }

  // 2. Fetch Product Categories (doc page 9: Returns an object keyed by category ID)
  const catRes = await callUpayaApi(db, { endpoint: '/productCategories' });
  const categoriesObj = catRes?.data?.productCategories || {};
  let categoryCount = 0;

  for (const [catIdStr, catName] of Object.entries(categoriesObj)) {
    const catId = parseInt(catIdStr, 10);
    if (!isNaN(catId)) {
      categoryCount++;
      await db.prepare(`
        INSERT INTO upaya_cached_categories (category_id, category_name, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(category_id) DO UPDATE SET
          category_name = excluded.category_name,
          updated_at = excluded.updated_at
      `).bind(catId, String(catName), now).run();
    }
  }

  // Update last_reference_sync_at
  await db.prepare(`
    UPDATE integration_upaya_settings SET last_reference_sync_at = datetime('now'), updated_at = datetime('now') WHERE id = 1
  `).run();

  return {
    success: true,
    locationsSynced: locationCount,
    areasSynced: areaCount,
    categoriesSynced: categoryCount,
    syncedAt: now,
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

  // Pre-process and validate every order strictly per Upaya API specifications
  const sanitizedOrders = [];
  const internalIdsMap = new Map();

  for (let i = 0; i < ordersArray.length; i++) {
    const o = ordersArray[i];

    // Phone format: strict 10-digit Nepal mobile, digits only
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

    // Reference ID formatting: letters, numbers, underscore, space only, max 250
    const rawRef = String(o.order_reference_id || o.tracking_number || `RTC_${Date.now()}_${i}`)
      .replace(/[^a-zA-Z0-9_ ]/g, '_')
      .substring(0, 250);

    const orderType = o.order_type || 'delivery_order';

    // COD enforcement: must be 0 if prepaid account or return_order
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

    // Specific rules for exchange_order
    if (orderType === 'exchange_order') {
      payloadItem.return_product_name = String(o.return_product_name || o.product_description || 'Exchanged Item');
      payloadItem.return_product_weight = Math.max(0.1, Number(o.return_product_weight || o.weight || 1));
      payloadItem.return_product_category_id = Number(o.return_product_category_id || o.product_category_id || 1);
      payloadItem.return_item_value = Math.max(1, Number(o.return_item_value || o.product_price || 100));
      payloadItem.return_product_description = o.return_product_description ? String(o.return_product_description).substring(0, 250) : undefined;
      // ALWAYS include these three keys as null if unknown to prevent Upaya PHP "Undefined array key" error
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

  // Check if any order reference already exists in our DB to prevent client-side double submit
  for (const item of sanitizedOrders) {
    const existingLink = await db.prepare('SELECT id, tracking_code FROM upaya_shipment_links WHERE order_reference_id = ?').bind(item.order_reference_id).first();
    if (existingLink && existingLink.tracking_code) {
      throw new Error(`Order with reference "${item.order_reference_id}" has already been dispatched to Upaya (Tracking Code: ${existingLink.tracking_code}).`);
    }
  }

  // Call POST /add-order with Timeout & Duplicate Guard
  let responseData;
  try {
    responseData = await callUpayaApi(db, {
      endpoint: '/add-order',
      method: 'POST',
      body: { orders: sanitizedOrders },
      timeoutMs: 35000,
    });
  } catch (err) {
    // If request failed with 500, timeout (408), or network error:
    // DO NOT BLINDLY RESEND. Query /order-lists?keyword=first_ref to verify if Upaya accepted it.
    console.warn('POST /add-order failed or timed out. Initiating Duplicate Guard Check...', err.message);

    const firstRef = sanitizedOrders[0].order_reference_id;
    const existingRemote = await findExistingUpayaOrder(db, firstRef);

    if (existingRemote && existingRemote.trackingCode) {
      // Order actually succeeded remotely!
      console.log(`Duplicate Guard: Found order ${firstRef} already created with trackingCode ${existingRemote.trackingCode}.`);
      responseData = {
        data: {
          message: 'Order recovered via Duplicate Guard check.',
          data: [{ trackingCode: existingRemote.trackingCode, orderReferenceId: firstRef }],
        },
      };
    } else {
      // Order genuinely wasn't created. Backoff once and retry carefully.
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
      // Record in upaya_shipment_links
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

      // Update core shipments table if present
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
 * Only works while current_status === 'unassigned-pickup'
 */
export async function updateUpayaOrderCod(db, trackingCode, newCodAmount) {
  if (!trackingCode) throw new Error('trackingCode is required.');
  const cod = Math.max(0, Number(newCodAmount));

  // Verify link status in local DB first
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

  // Update local DB link
  await db.prepare(`
    UPDATE upaya_shipment_links SET cod_amount = ?, last_synced_at = datetime('now') WHERE tracking_code = ?
  `).bind(cod, trackingCode).run();

  return res;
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
  // Normalization rule: lowercase status and replace spaces with hyphen
  const rawStatus = data.status || '';
  const normalizedStatus = rawStatus.toLowerCase().replace(/\s+/g, '-');
  const isFinal = FINAL_UPAYA_STATUSES.includes(normalizedStatus) ? 1 : 0;
  const serviceCharge = typeof data.serviceCharge === 'number' ? data.serviceCharge : 0;

  // Update upaya_shipment_links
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

  // If order delivered or returned, update core shipment status
  if (normalizedStatus === 'delivered') {
    try {
      await db.prepare(`
        UPDATE shipments SET
          status = 'Delivered',
          delivery_date = datetime('now'),
          updated_at = datetime('now')
        WHERE third_party_order_id = ?
      `).bind(trackingCode).run();
    } catch {}
  } else if (normalizedStatus === 'returned-to-vendor') {
    try {
      await db.prepare(`
        UPDATE shipments SET
          status = 'Returned',
          updated_at = datetime('now')
        WHERE third_party_order_id = ?
      `).bind(trackingCode).run();
    } catch {}
  }

  return {
    ...data,
    normalizedStatus,
    isFinalStatus: Boolean(isFinal),
  };
}

/**
 * 6. Add Order Comment: POST /orders/{tracking_code}/comments
 */
export async function addUpayaOrderComment(db, trackingCode, comment) {
  if (!trackingCode) throw new Error('trackingCode is required.');
  if (!comment || !comment.trim()) throw new Error('comment text is required.');

  const res = await callUpayaApi(db, {
    endpoint: `/orders/${encodeURIComponent(trackingCode)}/comments`,
    method: 'POST',
    body: { comment: comment.trim() },
    trackingCode,
  });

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

  // Validate slug against settings
  if (!settings || settings.webhook_secret_slug !== slug) {
    // Log unauthorized attempt
    await db.prepare(`
      INSERT INTO upaya_api_and_webhook_logs (type, endpoint, tracking_code, http_status, payload_json, error_detail, created_at)
      VALUES ('INBOUND_WEBHOOK', ?, NULL, 403, ?, 'Invalid webhook secret slug', datetime('now'))
    `).bind(`/api/webhooks/upaya/${slug}`, JSON.stringify(payload)).run();

    return new Response(JSON.stringify({ error: 'Unauthorized: Invalid webhook slug.' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Check test event: doc page 20
  const isTestHeader = request.headers.get('x-upaya-test') === 'true';
  const isTestBody = payload?.test === true || payload?.test === 'true';

  if (isTestHeader || isTestBody) {
    // Test event: return { ok: true } immediately without touching real orders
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

      // Handle financial milestone verification: if delivered or returned, verify via track-order
      if (normalizedStatus === 'delivered' || normalizedStatus === 'returned-to-vendor') {
        try {
          await trackUpayaOrder(db, trackingCode);
        } catch (verifyErr) {
          console.warn(`Could not verify milestone ${normalizedStatus} via track-order:`, verifyErr.message);
        }
      } else {
        // Idempotent update on upaya_shipment_links
        await db.prepare(`
          UPDATE upaya_shipment_links SET
            current_status = ?,
            is_final_status = ?,
            last_synced_at = datetime('now')
          WHERE tracking_code = ?
        `).bind(normalizedStatus, isFinal, trackingCode).run();
      }
    } else if (updateType === 'comment' && trackingCode) {
      // Append comment to tracking details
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
    }
  } catch (err) {
    processingError = err.message;
    console.error('Webhook processing exception:', err);
  }

  // Log all inbound webhooks
  await db.prepare(`
    INSERT INTO upaya_api_and_webhook_logs (type, endpoint, tracking_code, http_status, payload_json, error_detail, created_at)
    VALUES ('INBOUND_WEBHOOK', ?, ?, 200, ?, ?, datetime('now'))
  `).bind(
    `/api/webhooks/upaya/${slug}`,
    trackingCode,
    JSON.stringify(payload),
    processingError
  ).run();

  // Always reply 200 OK within 10 seconds per Upaya requirements
  return new Response(JSON.stringify({ ok: true, processed: !processingError }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

/**
 * 9. 48-Hour Fallback Reconcile Tool (and Scheduled Cron Handler)
 */
export async function reconcileUpayaStaleOrders(db, limit = 50) {
  await ensureUpayaTables(db);
  // Find open orders not updated in the last 48 hours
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
