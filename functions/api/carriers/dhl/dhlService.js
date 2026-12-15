// =========================================================================
// functions/api/carriers/dhl/dhlService.js
// Isolated DHL Express (MyDHL API v3.4.1) Service Layer for Cloudflare D1
// R.T.C. Courier Pvt. Ltd.
//
// Strictly isolated under `dhl_*` tables. Never alters domestic tables,
// wallets, COD settlements, GPS tracking, NCM, Upaya, or existing intl_* schemas.
// =========================================================================

import { resolveDhlConfig, sanitizeConfigForClient } from './config.js';
import { MyDhlClient } from './client.js';
import {
  buildGetRatesQuery,
  buildPostRatesPayload,
  buildLandedCostPayload,
  buildProductsQuery,
  buildAddressValidateQuery,
  buildServicePointsQuery,
  buildCreateShipmentPayload,
  buildUploadImagePayload,
  buildUploadInvoiceDataPayload,
  buildAddPiecePayload,
  buildPickupPayload,
} from './builders.js';
import {
  validateCountryCode,
  validatePostalCode,
  validateLandedCostTariffRateType,
  validateShipmentRequest,
  validateAddPieceRequest,
} from './validators.js';
import {
  DHL_API_VERSION,
  DHL_ENVIRONMENTS,
  DHL_SANDBOX_TEST_WAYBILLS,
  DHL_COUNTRIES,
  DHL_POSTCODE_FORMATS,
  DHL_NO_POSTAL_CODE_COUNTRIES,
  DHL_INCOTERMS,
  DHL_GLOBAL_PACKAGE_TYPES,
  DHL_DANGEROUS_GOODS,
  DHL_LANDED_COST_TARIFF_RATE_TYPES,
  DHL_REGISTRATION_NUMBER_TYPES,
  DHL_BUSINESS_PARTY_TYPES,
  DHL_INVOICE_REFERENCE_TYPES,
  DHL_CUSTOMS_DOCUMENT_TYPES,
  DHL_LINE_ITEM_REFERENCE_TYPES,
  DHL_OTHER_CHARGE_TYPES,
  DHL_SHIPMENT_REFERENCE_TYPES,
  DHL_PIECE_REFERENCE_TYPES,
  DHL_PRODUCT_CODES,
  DHL_TRACKING_EVENT_CODES,
  DHL_LINE_ITEM_UOMS,
  DHL_OUTPUT_IMAGE_TEMPLATES,
  DHL_EXPORT_REASON_TYPES,
  DHL_COMMON_VALUE_ADDED_SERVICES,
} from './referenceData.js';

let schemaCheckedInIsolate = false;

export async function ensureDhlSchema(db) {
  if (schemaCheckedInIsolate) return;
  try {
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS dhl_settings (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          company_id INTEGER NOT NULL UNIQUE DEFAULT 1,
          is_enabled INTEGER NOT NULL DEFAULT 0,
          environment TEXT NOT NULL DEFAULT 'UAT',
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
          tpv_headers_json TEXT,
          credential_source TEXT NOT NULL DEFAULT 'ENV',
          override_api_key TEXT,
          override_api_secret TEXT,
          last_password_rotated_at TEXT,
          last_health_check_at TEXT,
          last_health_check_status TEXT,
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`
      )
      .run();

    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS dhl_shipments (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          company_id INTEGER NOT NULL DEFAULT 1,
          environment TEXT NOT NULL DEFAULT 'UAT',
          shipment_tracking_number TEXT NOT NULL UNIQUE,
          intl_shipment_awb TEXT,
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
          packages_json TEXT,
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
        )`
      )
      .run();

    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS dhl_shipment_documents (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          company_id INTEGER NOT NULL DEFAULT 1,
          dhl_shipment_id INTEGER,
          shipment_tracking_number TEXT NOT NULL,
          document_type TEXT NOT NULL,
          image_format TEXT NOT NULL DEFAULT 'PDF',
          file_name TEXT,
          content_base64 TEXT NOT NULL,
          size_bytes INTEGER NOT NULL DEFAULT 0,
          source_endpoint TEXT,
          created_by TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`
      )
      .run();

    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS dhl_pickups (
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
          status TEXT NOT NULL DEFAULT 'SCHEDULED',
          cancel_reason TEXT,
          response_json TEXT,
          created_by TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`
      )
      .run();

    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS dhl_api_logs (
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
        )`
      )
      .run();

    schemaCheckedInIsolate = true;
  } catch (e) {
    console.warn('ensureDhlSchema notice:', e?.message || e);
  }
}

function safeExcerpt(obj, maxLen = 1400) {
  if (obj === undefined || obj === null) return null;
  try {
    const str = JSON.stringify(obj, (k, v) => {
      if (['api_secret', 'override_api_secret', 'password', 'Authorization'].includes(k)) return '[REDACTED]';
      if (typeof v === 'string' && v.length > 320 && (k === 'content' || k === 'signatureImage' || /^[A-Za-z0-9+/=]{200,}$/.test(v))) {
        return `[BASE64_OMITTED_${v.length}_CHARS]`;
      }
      return v;
    });
    return str.length > maxLen ? `${str.slice(0, maxLen)}…` : str;
  } catch {
    return null;
  }
}

async function recordDhlApiLog(db, companyId, cfg, result, { trackingNumber = null, requestPayload = null, createdBy = 'SYSTEM' } = {}) {
  try {
    await db
      .prepare(
        `INSERT INTO dhl_api_logs (
          company_id, environment, operation, http_method, endpoint,
          message_reference, tracking_number, http_status, success,
          dhl_error_code, error_summary, warnings_json, duration_ms,
          request_excerpt, response_excerpt, created_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
      )
      .bind(
        Number(companyId || 1),
        cfg.environment,
        result.operation || 'unknown',
        result.httpMethod || 'GET',
        result.endpoint || '',
        result.messageReference || null,
        trackingNumber || null,
        result.httpStatus || null,
        result.success ? 1 : 0,
        result.success ? null : result.dhlErrorCode || null,
        result.success ? null : result.error || null,
        result.warnings?.length ? JSON.stringify(result.warnings) : null,
        result.durationMs || 0,
        safeExcerpt(requestPayload),
        safeExcerpt(result.success ? result.data : result.rawResponse || { error: result.error }),
        createdBy || 'SYSTEM'
      )
      .run();
  } catch (e) {
    console.warn('recordDhlApiLog skipped:', e?.message || e);
  }
}

export async function getDhlConfig(db, env, companyId = 1) {
  await ensureDhlSchema(db);
  const cid = Number(companyId || 1);
  const row = await db
    .prepare('SELECT * FROM dhl_settings WHERE company_id = ?')
    .bind(cid)
    .first()
    .catch(() => null);
  return resolveDhlConfig(env, row);
}

export async function getSanitizedDhlSettings(db, env, companyId = 1) {
  const cfg = await getDhlConfig(db, env, companyId);
  return {
    success: true,
    settings: sanitizeConfigForClient(cfg),
    environments: DHL_ENVIRONMENTS,
    sandboxTestWaybills: DHL_SANDBOX_TEST_WAYBILLS,
  };
}

export async function updateDhlSettings(db, env, companyId = 1, body = {}) {
  await ensureDhlSchema(db);
  const cid = Number(companyId || 1);
  const existing = await db.prepare('SELECT * FROM dhl_settings WHERE company_id = ?').bind(cid).first().catch(() => null);

  const isEnabled = body.is_enabled === undefined ? (existing ? Number(existing.is_enabled) : 0) : body.is_enabled ? 1 : 0;
  const environment = ['PRODUCTION', 'PROD'].includes(String(body.environment || existing?.environment || 'UAT').toUpperCase())
    ? 'PRODUCTION'
    : 'UAT';
  const uatBaseUrl = String(body.uat_base_url || existing?.uat_base_url || DHL_ENVIRONMENTS.UAT.baseUrl).trim();
  const prodBaseUrl = String(body.production_base_url || existing?.production_base_url || DHL_ENVIRONMENTS.PRODUCTION.baseUrl).trim();
  const apiVersion = String(body.api_version || existing?.api_version || DHL_API_VERSION).trim();
  const defaultShipperAccount = body.default_shipper_account !== undefined ? String(body.default_shipper_account || '').trim() : existing?.default_shipper_account || '';
  const defaultPayerAccount = body.default_payer_account !== undefined ? String(body.default_payer_account || '').trim() : existing?.default_payer_account || '';
  const defaultDutiesAccount = body.default_duties_account !== undefined ? String(body.default_duties_account || '').trim() : existing?.default_duties_account || '';
  const defaultOriginCountry = String(body.default_origin_country || existing?.default_origin_country || 'NP').trim().toUpperCase();
  const defaultOriginCity = String(body.default_origin_city || existing?.default_origin_city || 'Kathmandu').trim();
  const defaultOriginPostalCode = body.default_origin_postal_code !== undefined ? String(body.default_origin_postal_code || '').trim() : existing?.default_origin_postal_code || '';
  const defaultIncoterm = String(body.default_incoterm || existing?.default_incoterm || 'DAP').trim().toUpperCase();
  const defaultUom = String(body.default_unit_of_measurement || existing?.default_unit_of_measurement || 'metric').trim();
  const defaultLabelFormat = String(body.default_label_format || existing?.default_label_format || 'PDF').trim().toUpperCase();
  const defaultLabelTemplate = String(body.default_label_template || existing?.default_label_template || 'ECOM26_84_001').trim();
  const defaultInvoiceTemplate = String(body.default_invoice_template || existing?.default_invoice_template || 'COMMERCIAL_INVOICE_P_10').trim();
  const enablePlt = body.enable_plt_by_default === undefined ? (existing ? Number(existing.enable_plt_by_default) : 1) : body.enable_plt_by_default ? 1 : 0;
  const allowBranch = body.allow_branch_portal === undefined ? (existing ? Number(existing.allow_branch_portal) : 1) : body.allow_branch_portal ? 1 : 0;
  const allowVendor = body.allow_vendor_portal === undefined ? (existing ? Number(existing.allow_vendor_portal) : 1) : body.allow_vendor_portal ? 1 : 0;
  const pluginName = String(body.plugin_name || existing?.plugin_name || 'RTCCourierMyDHL').trim();
  const pluginVersion = String(body.plugin_version || existing?.plugin_version || DHL_API_VERSION).trim();
  const sysName = String(body.shipping_system_name || existing?.shipping_system_name || 'RTCCourierSaaS').trim();
  const sysVersion = String(body.shipping_system_version || existing?.shipping_system_version || '1.0.0').trim();
  const tpvHeadersJson =
    body.tpv_headers !== undefined
      ? JSON.stringify(body.tpv_headers || {})
      : existing?.tpv_headers_json || null;
  const credentialSource = ['ENV', 'ENV_WITH_DB_FALLBACK'].includes(String(body.credential_source || '').toUpperCase())
    ? String(body.credential_source).toUpperCase()
    : existing?.credential_source || 'ENV';

  // Password Rotation Support (Password Reset Instructions v2.00):
  // Only update DB fallback overrides when explicitly supplied; empty string preserves existing
  const nextOverrideKey =
    body.clear_db_override_credentials
      ? null
      : body.override_api_key && String(body.override_api_key).trim()
      ? String(body.override_api_key).trim()
      : existing?.override_api_key || null;
  const passwordRotated = Boolean(body.override_api_secret && String(body.override_api_secret).trim());
  const nextOverrideSecret =
    body.clear_db_override_credentials
      ? null
      : passwordRotated
      ? String(body.override_api_secret).trim()
      : existing?.override_api_secret || null;
  const rotatedAt = passwordRotated ? new Date().toISOString() : existing?.last_password_rotated_at || null;

  await db
    .prepare(
      `INSERT INTO dhl_settings (
        company_id, is_enabled, environment, uat_base_url, production_base_url, api_version,
        default_shipper_account, default_payer_account, default_duties_account,
        default_origin_country, default_origin_city, default_origin_postal_code,
        default_incoterm, default_unit_of_measurement, default_label_format,
        default_label_template, default_invoice_template, enable_plt_by_default,
        allow_branch_portal, allow_vendor_portal, plugin_name, plugin_version,
        shipping_system_name, shipping_system_version, tpv_headers_json,
        credential_source, override_api_key, override_api_secret, last_password_rotated_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(company_id) DO UPDATE SET
        is_enabled = excluded.is_enabled,
        environment = excluded.environment,
        uat_base_url = excluded.uat_base_url,
        production_base_url = excluded.production_base_url,
        api_version = excluded.api_version,
        default_shipper_account = excluded.default_shipper_account,
        default_payer_account = excluded.default_payer_account,
        default_duties_account = excluded.default_duties_account,
        default_origin_country = excluded.default_origin_country,
        default_origin_city = excluded.default_origin_city,
        default_origin_postal_code = excluded.default_origin_postal_code,
        default_incoterm = excluded.default_incoterm,
        default_unit_of_measurement = excluded.default_unit_of_measurement,
        default_label_format = excluded.default_label_format,
        default_label_template = excluded.default_label_template,
        default_invoice_template = excluded.default_invoice_template,
        enable_plt_by_default = excluded.enable_plt_by_default,
        allow_branch_portal = excluded.allow_branch_portal,
        allow_vendor_portal = excluded.allow_vendor_portal,
        plugin_name = excluded.plugin_name,
        plugin_version = excluded.plugin_version,
        shipping_system_name = excluded.shipping_system_name,
        shipping_system_version = excluded.shipping_system_version,
        tpv_headers_json = excluded.tpv_headers_json,
        credential_source = excluded.credential_source,
        override_api_key = excluded.override_api_key,
        override_api_secret = excluded.override_api_secret,
        last_password_rotated_at = excluded.last_password_rotated_at,
        updated_at = datetime('now')`
    )
    .bind(
      cid,
      isEnabled,
      environment,
      uatBaseUrl,
      prodBaseUrl,
      apiVersion,
      defaultShipperAccount,
      defaultPayerAccount,
      defaultDutiesAccount,
      defaultOriginCountry,
      defaultOriginCity,
      defaultOriginPostalCode,
      defaultIncoterm,
      defaultUom,
      defaultLabelFormat,
      defaultLabelTemplate,
      defaultInvoiceTemplate,
      enablePlt,
      allowBranch,
      allowVendor,
      pluginName,
      pluginVersion,
      sysName,
      sysVersion,
      tpvHeadersJson,
      credentialSource,
      nextOverrideKey,
      nextOverrideSecret,
      rotatedAt
    )
    .run();

  return await getSanitizedDhlSettings(db, env, cid);
}

/**
 * Health check & post-password-rotation credential verification (Step 5/6 of Password Reset v2.00)
 */
export async function verifyDhlCredentials(db, env, companyId = 1, createdBy = 'ADMIN') {
  const cfg = await getDhlConfig(db, env, companyId);
  const client = new MyDhlClient(cfg);
  // Lightweight read-only probe: validate Kathmandu, NP (no-postal-code) or London, GB
  const query = buildAddressValidateQuery({ type: 'delivery', countryCode: 'GB', cityName: 'London', postalCode: 'EC1A 1BB' }, cfg);
  const res = await client.validateAddress(query);
  await recordDhlApiLog(db, companyId, cfg, res, { requestPayload: query, createdBy });

  const statusLabel = res.success ? `OK (${cfg.environment})` : `ERROR_${res.httpStatus || 'NET'}`;
  await db
    .prepare(
      `INSERT INTO dhl_settings (company_id, last_health_check_at, last_health_check_status, updated_at)
       VALUES (?, datetime('now'), ?, datetime('now'))
       ON CONFLICT(company_id) DO UPDATE SET
         last_health_check_at = datetime('now'),
         last_health_check_status = excluded.last_health_check_status`
    )
    .bind(Number(companyId || 1), statusLabel)
    .run()
    .catch(() => {});

  return {
    ...res,
    environment: cfg.environment,
    credentialOrigin: cfg.active_credential_origin,
    checkedAt: new Date().toISOString(),
  };
}

function guardEnabled(cfg, { allowWhenDisabled = false } = {}) {
  if (!allowWhenDisabled && !cfg.is_enabled) {
    return {
      success: false,
      httpStatus: 403,
      category: 'FEATURE_DISABLED',
      error: 'DHL Express integration is currently disabled. Enable it under Company Settings → DHL Express (MyDHL v3.4.1).',
    };
  }
  return null;
}

/**
 * 1 & 2. Rates Quote (GET /rates single-piece OR POST /rates multi-piece)
 */
export async function quoteDhlRates(db, env, companyId = 1, input = {}, createdBy = 'USER') {
  const cfg = await getDhlConfig(db, env, companyId);
  const blocked = guardEnabled(cfg, { allowWhenDisabled: Boolean(input._adminTest) });
  if (blocked) return blocked;

  // Pre-flight postcode validation (Sections 1 & 2)
  const originCountry = input.originCountryCode || input.shipperDetails?.countryCode || cfg.default_origin_country;
  const destCountry = input.destinationCountryCode || input.receiverDetails?.countryCode;
  const originPostCheck = validatePostalCode(originCountry, input.originPostalCode ?? input.shipperDetails?.postalCode, {
    fieldName: 'originPostalCode',
  });
  const destPostCheck = validatePostalCode(destCountry, input.destinationPostalCode ?? input.receiverDetails?.postalCode, {
    fieldName: 'destinationPostalCode',
  });
  if (!originPostCheck.valid) return { success: false, httpStatus: 400, category: 'VALIDATION', error: originPostCheck.message, validationErrors: [originPostCheck] };
  if (!destPostCheck.valid) return { success: false, httpStatus: 400, category: 'VALIDATION', error: destPostCheck.message, validationErrors: [destPostCheck] };

  const client = new MyDhlClient(cfg);
  const isMultiPiece = Array.isArray(input.packages) && input.packages.length > 0 && input.mode !== 'GET';
  let res;
  let reqPayload;
  if (isMultiPiece) {
    reqPayload = buildPostRatesPayload(input, cfg);
    res = await client.postRates(reqPayload);
  } else {
    reqPayload = buildGetRatesQuery(input, cfg);
    res = await client.getRates(reqPayload);
  }

  await recordDhlApiLog(db, companyId, cfg, res, { requestPayload: reqPayload, createdBy });
  return {
    ...res,
    preflightWarnings: [originPostCheck.warning, destPostCheck.warning].filter(Boolean),
    environment: cfg.environment,
  };
}

/**
 * 3. Landed Cost Quote (POST /landed-cost)
 */
export async function quoteDhlLandedCost(db, env, companyId = 1, input = {}, createdBy = 'USER') {
  const cfg = await getDhlConfig(db, env, companyId);
  const blocked = guardEnabled(cfg, { allowWhenDisabled: Boolean(input._adminTest) });
  if (blocked) return blocked;

  const rateTypeCheck = validateLandedCostTariffRateType(input.tariffRateType);
  if (!rateTypeCheck.valid) {
    return { success: false, httpStatus: 400, category: 'VALIDATION', error: rateTypeCheck.message, validationErrors: [rateTypeCheck] };
  }

  const payload = buildLandedCostPayload(input, cfg);
  const client = new MyDhlClient(cfg);
  const res = await client.calculateLandedCost(payload);
  await recordDhlApiLog(db, companyId, cfg, res, { requestPayload: payload, createdBy });
  return { ...res, environment: cfg.environment };
}

/**
 * 4. Available Products (GET /products)
 */
export async function listDhlProducts(db, env, companyId = 1, input = {}, createdBy = 'USER') {
  const cfg = await getDhlConfig(db, env, companyId);
  const blocked = guardEnabled(cfg, { allowWhenDisabled: Boolean(input._adminTest) });
  if (blocked) return blocked;

  const query = buildProductsQuery(input, cfg);
  const client = new MyDhlClient(cfg);
  const res = await client.getProducts(query);
  await recordDhlApiLog(db, companyId, cfg, res, { requestPayload: query, createdBy });
  return { ...res, environment: cfg.environment };
}

/**
 * 5. Address Validation (GET /address-validate)
 */
export async function validateDhlAddress(db, env, companyId = 1, input = {}, createdBy = 'USER') {
  const cfg = await getDhlConfig(db, env, companyId);
  const blocked = guardEnabled(cfg, { allowWhenDisabled: Boolean(input._adminTest) });
  if (blocked) return blocked;

  const postCheck = validatePostalCode(input.countryCode, input.postalCode, { fieldName: 'postalCode' });
  if (!postCheck.valid) {
    return { success: false, httpStatus: 400, category: 'VALIDATION', error: postCheck.message, validationErrors: [postCheck] };
  }

  const query = buildAddressValidateQuery(input, cfg);
  const client = new MyDhlClient(cfg);
  const res = await client.validateAddress(query);
  await recordDhlApiLog(db, companyId, cfg, res, { requestPayload: query, createdBy });
  return {
    ...res,
    localValidation: postCheck,
    environment: cfg.environment,
  };
}

/**
 * 6. Service Points Lookup (GET /servicepoints)
 */
export async function findDhlServicePoints(db, env, companyId = 1, input = {}, createdBy = 'USER') {
  const cfg = await getDhlConfig(db, env, companyId);
  const blocked = guardEnabled(cfg, { allowWhenDisabled: Boolean(input._adminTest) });
  if (blocked) return blocked;

  const ccCheck = validateCountryCode(input.countryCode || cfg.default_origin_country, 'countryCode');
  if (!ccCheck.valid) {
    return { success: false, httpStatus: 400, category: 'VALIDATION', error: ccCheck.message };
  }

  const query = buildServicePointsQuery(input, cfg);
  const client = new MyDhlClient(cfg);
  const res = await client.findServicePoints(query);
  await recordDhlApiLog(db, companyId, cfg, res, { requestPayload: query, createdBy });
  return { ...res, environment: cfg.environment };
}

/**
 * 7. Create International DHL Shipment (POST /shipments) + Persist Shipment & Separate Documents
 */
export async function createDhlShipment(db, env, companyId = 1, input = {}, createdBy = 'USER') {
  const cfg = await getDhlConfig(db, env, companyId);
  const blocked = guardEnabled(cfg, { allowWhenDisabled: Boolean(input._adminTest) });
  if (blocked) return blocked;

  const payload = input.rawDhlPayload ? input.rawDhlPayload : buildCreateShipmentPayload(input, cfg);
  const validation = validateShipmentRequest(payload);
  if (!validation.valid) {
    return {
      success: false,
      httpStatus: 400,
      category: 'VALIDATION',
      error: validation.errors[0]?.message || 'DHL shipment validation failed.',
      validationErrors: validation.errors,
      preflightWarnings: validation.warnings,
    };
  }

  const client = new MyDhlClient(cfg);
  const res = await client.createShipment(payload, {
    strictValidation: input.strictValidation === true ? true : undefined,
    bypassPLTError: input.bypassPLTError === true ? true : undefined,
    validateDataOnly: input.validateDataOnly === true ? true : undefined,
  });

  const trackingNumber = res.data?.shipmentTrackingNumber || null;
  await recordDhlApiLog(db, companyId, cfg, res, { trackingNumber, requestPayload: payload, createdBy });

  if (!res.success || input.validateDataOnly === true || !trackingNumber) {
    return { ...res, preflightWarnings: validation.warnings, environment: cfg.environment };
  }

  // Persist lean shipment row (documents stored separately in dhl_shipment_documents)
  const data = res.data;
  const shipper = payload.customerDetails?.shipperDetails || {};
  const receiver = payload.customerDetails?.receiverDetails || {};
  const pkgs = payload.content?.packages || [];
  const totalWeight = pkgs.reduce((acc, p) => acc + (Number(p.weight) || 0), 0);
  const charge = Array.isArray(data.shipmentCharges) ? data.shipmentCharges[0] : null;
  const estDelivery = data.estimatedDeliveryDate?.estimatedDeliveryDate || null;
  const pltEnabled = (payload.valueAddedServices || []).some((s) => ['WY', 'PK'].includes(String(s?.serviceCode || '').toUpperCase()));

  const insertShip = await db
    .prepare(
      `INSERT INTO dhl_shipments (
        company_id, environment, shipment_tracking_number, intl_shipment_awb,
        source_portal, origin_branch_id, vendor_id,
        product_code, local_product_code, product_name, shipper_account_number,
        incoterm, is_customs_declarable, plt_enabled,
        shipper_name, shipper_company, shipper_country_code, shipper_city, shipper_postal_code,
        receiver_name, receiver_company, receiver_country_code, receiver_city, receiver_postal_code,
        receiver_phone, receiver_email, description,
        declared_value, declared_value_currency, total_weight, unit_of_measurement,
        pieces_count, packages_json, dispatch_confirmation_number, estimated_delivery_date,
        total_price, total_price_currency, tracking_status, warnings_json, request_summary_json,
        created_by, created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, 'BOOKED', ?, ?,
        ?, datetime('now'), datetime('now')
      )`
    )
    .bind(
      Number(companyId || 1),
      cfg.environment,
      trackingNumber,
      input.intl_shipment_awb || null,
      String(input.source_portal || 'ADMIN').toUpperCase(),
      input.origin_branch_id ? Number(input.origin_branch_id) : null,
      input.vendor_id ? Number(input.vendor_id) : null,
      payload.productCode || 'P',
      payload.localProductCode || null,
      input.productName || null,
      payload.accounts?.[0]?.number || cfg.default_shipper_account || null,
      payload.content?.incoterm || null,
      payload.content?.isCustomsDeclarable ? 1 : 0,
      pltEnabled ? 1 : 0,
      shipper.contactInformation?.fullName || 'Shipper',
      shipper.contactInformation?.companyName || null,
      shipper.postalAddress?.countryCode || 'NP',
      shipper.postalAddress?.cityName || 'Kathmandu',
      shipper.postalAddress?.postalCode || null,
      receiver.contactInformation?.fullName || 'Receiver',
      receiver.contactInformation?.companyName || null,
      receiver.postalAddress?.countryCode || '',
      receiver.postalAddress?.cityName || '',
      receiver.postalAddress?.postalCode || null,
      receiver.contactInformation?.phone || null,
      receiver.contactInformation?.email || null,
      payload.content?.description || '',
      Number(payload.content?.declaredValue || 0),
      payload.content?.declaredValueCurrency || 'USD',
      totalWeight,
      payload.content?.unitOfMeasurement || 'metric',
      pkgs.length,
      JSON.stringify(data.packages || pkgs),
      data.dispatchConfirmationNumber || null,
      estDelivery,
      charge?.price ?? null,
      charge?.currencyType || charge?.currency || null,
      res.warnings?.length ? JSON.stringify(res.warnings) : null,
      safeExcerpt({ productCode: payload.productCode, incoterm: payload.content?.incoterm, pieces: pkgs.length }),
      createdBy || 'USER'
    )
    .run();

  const shipmentId = insertShip?.meta?.last_row_id || null;

  // Store generated documents (labels, waybillDoc, commercial invoice) in isolated dhl_shipment_documents
  const savedDocuments = [];
  const rawDocs = Array.isArray(data.documents) ? data.documents : [];
  for (const doc of rawDocs) {
    if (!doc?.content) continue;
    const docType = String(doc.typeCode || 'label');
    const imgFmt = String(doc.imageFormat || payload.outputImageProperties?.encodingFormat || 'PDF').toUpperCase();
    const ext = imgFmt.toLowerCase();
    const fileName = `DHL_${trackingNumber}_${docType}.${ext}`;
    const sizeBytes = Math.floor((String(doc.content).length * 3) / 4);
    const docInsert = await db
      .prepare(
        `INSERT INTO dhl_shipment_documents (
          company_id, dhl_shipment_id, shipment_tracking_number, document_type,
          image_format, file_name, content_base64, size_bytes, source_endpoint, created_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'POST /shipments', ?, datetime('now'))`
      )
      .bind(
        Number(companyId || 1),
        shipmentId,
        trackingNumber,
        docType,
        imgFmt,
        fileName,
        doc.content,
        sizeBytes,
        createdBy || 'USER'
      )
      .run();
    savedDocuments.push({
      id: docInsert?.meta?.last_row_id || null,
      document_type: docType,
      image_format: imgFmt,
      file_name: fileName,
      size_bytes: sizeBytes,
    });
  }

  // Also record pickup if shipment created an accompanying pickup confirmation
  if (data.dispatchConfirmationNumber) {
    await db
      .prepare(
        `INSERT OR IGNORE INTO dhl_pickups (
          company_id, environment, dispatch_confirmation_number, shipment_tracking_number,
          shipper_account_number, planned_pickup_datetime, close_time, location,
          pickup_country_code, pickup_city, pickup_postal_code, pickup_address,
          contact_name, contact_phone, status, created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SCHEDULED', ?, datetime('now'), datetime('now'))`
      )
      .bind(
        Number(companyId || 1),
        cfg.environment,
        data.dispatchConfirmationNumber,
        trackingNumber,
        payload.accounts?.[0]?.number || null,
        payload.plannedShippingDateAndTime,
        payload.pickup?.closeTime || null,
        payload.pickup?.location || null,
        shipper.postalAddress?.countryCode || 'NP',
        shipper.postalAddress?.cityName || 'Kathmandu',
        shipper.postalAddress?.postalCode || null,
        shipper.postalAddress?.addressLine1 || null,
        shipper.contactInformation?.fullName || null,
        shipper.contactInformation?.phone || null,
        createdBy || 'USER'
      )
      .run()
      .catch(() => {});
  }

  return {
    success: true,
    httpStatus: res.httpStatus,
    environment: cfg.environment,
    shipment_id: shipmentId,
    shipmentTrackingNumber: trackingNumber,
    dispatchConfirmationNumber: data.dispatchConfirmationNumber || null,
    trackingUrl: data.trackingUrl || `https://www.dhl.com/global-en/home/tracking.html?tracking-id=${trackingNumber}`,
    packages: data.packages || [],
    shipmentCharges: data.shipmentCharges || [],
    estimatedDeliveryDate: estDelivery,
    documents: savedDocuments,
    warnings: res.warnings || [],
    preflightWarnings: validation.warnings,
  };
}

/**
 * 8 & 9. Live Tracking (Single AWB OR Multi-Shipment / Reference Tracking)
 */
export async function trackDhlShipment(db, env, companyId = 1, trackingNumber, query = {}, createdBy = 'USER') {
  const cfg = await getDhlConfig(db, env, companyId);
  const blocked = guardEnabled(cfg, { allowWhenDisabled: Boolean(query._adminTest) });
  if (blocked) return blocked;

  const client = new MyDhlClient(cfg);
  const cleanQuery = { ...query };
  delete cleanQuery._adminTest;
  delete cleanQuery.company_id;

  let res;
  if (trackingNumber) {
    res = await client.trackShipment(trackingNumber, {
      trackingView: cleanQuery.trackingView || 'all-checkpoints',
      levelOfDetail: cleanQuery.levelOfDetail || 'all',
      ...cleanQuery,
    });
  } else {
    res = await client.trackMultipleShipments(cleanQuery);
  }

  await recordDhlApiLog(db, companyId, cfg, res, { trackingNumber: trackingNumber || null, requestPayload: cleanQuery, createdBy });

  // Update cached last event on local dhl_shipments row if present
  if (res.success && Array.isArray(res.data?.shipments)) {
    for (const s of res.data.shipments) {
      const awb = s.shipmentTrackingNumber;
      const events = Array.isArray(s.events) ? s.events : [];
      const latest = events[events.length - 1] || events[0];
      if (awb && latest) {
        const eventMeta = DHL_TRACKING_EVENT_CODES[latest.typeCode];
        const statusStr = latest.typeCode === 'OK' ? 'DELIVERED' : latest.typeCode === 'PU' ? 'PICKED_UP' : s.status || 'IN_TRANSIT';
        await db
          .prepare(
            `UPDATE dhl_shipments
             SET tracking_status = ?, last_event_code = ?, last_event_description = ?,
                 last_event_location = ?, last_event_at = ?, updated_at = datetime('now')
             WHERE shipment_tracking_number = ? AND company_id = ?`
          )
          .bind(
            statusStr.toUpperCase(),
            latest.typeCode || null,
            latest.description || eventMeta?.description || null,
            latest.serviceArea?.[0]?.description || latest.serviceArea?.[0]?.code || null,
            `${latest.date || ''} ${latest.time || ''}`.trim() || null,
            awb,
            Number(companyId || 1)
          )
          .run()
          .catch(() => {});
      }
    }
  }

  return { ...res, environment: cfg.environment };
}

/**
 * 10. Electronic Proof of Delivery (GET /shipments/{awb}/proof-of-delivery)
 */
export async function fetchDhlProofOfDelivery(db, env, companyId = 1, trackingNumber, query = {}, createdBy = 'USER') {
  const cfg = await getDhlConfig(db, env, companyId);
  const blocked = guardEnabled(cfg, { allowWhenDisabled: Boolean(query._adminTest) });
  if (blocked) return blocked;

  const client = new MyDhlClient(cfg);
  const reqQuery = {
    shipperAccountNumber: query.shipperAccountNumber || cfg.default_shipper_account || undefined,
    content: query.content || 'epod-summary', // 'epod-summary' | 'epod-detail' | 'epod-table' | 'epod-detail-esig'
  };
  const res = await client.getProofOfDelivery(trackingNumber, reqQuery);
  await recordDhlApiLog(db, companyId, cfg, res, { trackingNumber, requestPayload: reqQuery, createdBy });

  if (res.success && Array.isArray(res.data?.documents)) {
    const shipRow = await db
      .prepare('SELECT id FROM dhl_shipments WHERE shipment_tracking_number = ? AND company_id = ?')
      .bind(trackingNumber, Number(companyId || 1))
      .first()
      .catch(() => null);

    for (const doc of res.data.documents) {
      if (!doc?.content) continue;
      const fmt = String(doc.encodingFormat || 'PDF').toUpperCase();
      await db
        .prepare(
          `INSERT INTO dhl_shipment_documents (
            company_id, dhl_shipment_id, shipment_tracking_number, document_type,
            image_format, file_name, content_base64, size_bytes, source_endpoint, created_by, created_at
          ) VALUES (?, ?, ?, 'epod', ?, ?, ?, ?, 'GET /proof-of-delivery', ?, datetime('now'))`
        )
        .bind(
          Number(companyId || 1),
          shipRow?.id || null,
          trackingNumber,
          fmt,
          `DHL_ePOD_${trackingNumber}.${fmt.toLowerCase()}`,
          doc.content,
          Math.floor((doc.content.length * 3) / 4),
          createdBy || 'USER'
        )
        .run()
        .catch(() => {});
    }
  }

  return { ...res, environment: cfg.environment };
}

/**
 * 11. Upload PLT Customs Image (PATCH /shipments/{awb}/upload-image)
 */
export async function uploadDhlDocumentImage(db, env, companyId = 1, trackingNumber, input = {}, createdBy = 'USER') {
  const cfg = await getDhlConfig(db, env, companyId);
  const blocked = guardEnabled(cfg);
  if (blocked) return blocked;

  const payload = buildUploadImagePayload({ ...input, shipmentTrackingNumber: trackingNumber }, cfg);
  const client = new MyDhlClient(cfg);
  const res = await client.uploadDocumentImage(trackingNumber, payload);
  await recordDhlApiLog(db, companyId, cfg, res, { trackingNumber, requestPayload: payload, createdBy });
  return { ...res, environment: cfg.environment };
}

/**
 * 12 & 13. Upload Commercial Invoice Data (Shipment-linked PATCH or Standalone POST)
 */
export async function uploadDhlInvoiceData(db, env, companyId = 1, trackingNumber, input = {}, createdBy = 'USER') {
  const cfg = await getDhlConfig(db, env, companyId);
  const blocked = guardEnabled(cfg);
  if (blocked) return blocked;

  const payload = buildUploadInvoiceDataPayload(input, cfg);
  const client = new MyDhlClient(cfg);
  const res = trackingNumber
    ? await client.uploadShipmentInvoiceData(trackingNumber, payload)
    : await client.uploadStandaloneInvoiceData(payload);

  await recordDhlApiLog(db, companyId, cfg, res, { trackingNumber: trackingNumber || null, requestPayload: payload, createdBy });
  return { ...res, environment: cfg.environment };
}

/**
 * 14. Get Shipment Image / Label / Customs Doc (GET /shipments/{awb}/get-image)
 */
export async function fetchDhlShipmentImage(db, env, companyId = 1, trackingNumber, query = {}, createdBy = 'USER') {
  const cfg = await getDhlConfig(db, env, companyId);
  const blocked = guardEnabled(cfg);
  if (blocked) return blocked;

  const reqQuery = {
    shipperAccountNumber: query.shipperAccountNumber || cfg.default_shipper_account || undefined,
    typeCode: query.typeCode || 'label', // 'waybill' | 'commercial-invoice' | 'customs-entry' | 'label'
    pickupYearAndMonth: query.pickupYearAndMonth || new Date().toISOString().slice(0, 7),
    encodingFormat: query.encodingFormat || 'pdf',
    allInOnePDF: query.allInOnePDF === 'true' || query.allInOnePDF === true ? true : undefined,
    compressedPackage: query.compressedPackage === 'true' || query.compressedPackage === true ? true : undefined,
  };
  const client = new MyDhlClient(cfg);
  const res = await client.getShipmentImage(trackingNumber, reqQuery);
  await recordDhlApiLog(db, companyId, cfg, res, { trackingNumber, requestPayload: reqQuery, createdBy });
  return { ...res, environment: cfg.environment };
}

/**
 * 15. Add Piece to Pre-Pickup Shipment (PATCH /shipments/{awb}/add-piece)
 */
export async function addPieceToDhlShipment(db, env, companyId = 1, trackingNumber, input = {}, createdBy = 'USER') {
  const cfg = await getDhlConfig(db, env, companyId);
  const blocked = guardEnabled(cfg);
  if (blocked) return blocked;

  const payload = buildAddPiecePayload(input, cfg);
  const v = validateAddPieceRequest(payload);
  if (!v.valid) {
    return { success: false, httpStatus: 400, category: 'VALIDATION', error: v.errors[0]?.message, validationErrors: v.errors };
  }

  const client = new MyDhlClient(cfg);
  const res = await client.addPieceToShipment(trackingNumber, payload);
  await recordDhlApiLog(db, companyId, cfg, res, { trackingNumber, requestPayload: payload, createdBy });

  if (res.success) {
    const addedCount = payload.content?.packages?.length || 1;
    await db
      .prepare(
        `UPDATE dhl_shipments
         SET pieces_count = pieces_count + ?, updated_at = datetime('now')
         WHERE shipment_tracking_number = ? AND company_id = ?`
      )
      .bind(addedCount, trackingNumber, Number(companyId || 1))
      .run()
      .catch(() => {});
  }

  return { ...res, environment: cfg.environment };
}

/**
 * 16, 17, 18. Pickups (Schedule POST, Update PATCH, Cancel DELETE)
 */
export async function scheduleDhlPickup(db, env, companyId = 1, input = {}, createdBy = 'USER') {
  const cfg = await getDhlConfig(db, env, companyId);
  const blocked = guardEnabled(cfg);
  if (blocked) return blocked;

  const payload = buildPickupPayload(input, cfg, { isUpdate: false });
  const client = new MyDhlClient(cfg);
  const res = await client.schedulePickup(payload);
  await recordDhlApiLog(db, companyId, cfg, res, { requestPayload: payload, createdBy });

  if (res.success && Array.isArray(res.data?.dispatchConfirmationNumbers) && res.data.dispatchConfirmationNumbers.length > 0) {
    const conf = res.data.dispatchConfirmationNumbers[0];
    const shipper = payload.customerDetails?.shipperDetails || {};
    await db
      .prepare(
        `INSERT OR REPLACE INTO dhl_pickups (
          company_id, environment, dispatch_confirmation_number, shipment_tracking_number,
          shipper_account_number, planned_pickup_datetime, close_time, location,
          pickup_country_code, pickup_city, pickup_postal_code, pickup_address,
          contact_name, contact_phone, status, response_json, created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SCHEDULED', ?, ?, datetime('now'), datetime('now'))`
      )
      .bind(
        Number(companyId || 1),
        cfg.environment,
        conf,
        input.shipmentTrackingNumber || null,
        payload.accounts?.[0]?.number || null,
        payload.plannedPickupDateAndTime,
        payload.closeTime || null,
        payload.location || null,
        shipper.postalAddress?.countryCode || 'NP',
        shipper.postalAddress?.cityName || 'Kathmandu',
        shipper.postalAddress?.postalCode || null,
        shipper.postalAddress?.addressLine1 || null,
        shipper.contactInformation?.fullName || null,
        shipper.contactInformation?.phone || null,
        safeExcerpt(res.data),
        createdBy || 'USER'
      )
      .run()
      .catch(() => {});
  }

  return { ...res, environment: cfg.environment };
}

export async function updateDhlPickup(db, env, companyId = 1, dispatchConfirmationNumber, input = {}, createdBy = 'USER') {
  const cfg = await getDhlConfig(db, env, companyId);
  const blocked = guardEnabled(cfg);
  if (blocked) return blocked;

  const payload = buildPickupPayload({ ...input, dispatchConfirmationNumber }, cfg, { isUpdate: true });
  const client = new MyDhlClient(cfg);
  const res = await client.updatePickup(dispatchConfirmationNumber, payload);
  await recordDhlApiLog(db, companyId, cfg, res, { requestPayload: payload, createdBy });

  if (res.success) {
    await db
      .prepare(
        `UPDATE dhl_pickups
         SET planned_pickup_datetime = ?, close_time = ?, location = ?, status = 'UPDATED', updated_at = datetime('now')
         WHERE dispatch_confirmation_number = ? AND company_id = ?`
      )
      .bind(payload.plannedPickupDateAndTime, payload.closeTime || null, payload.location || null, dispatchConfirmationNumber, Number(companyId || 1))
      .run()
      .catch(() => {});
  }

  return { ...res, environment: cfg.environment };
}

export async function cancelDhlPickup(db, env, companyId = 1, dispatchConfirmationNumber, query = {}, createdBy = 'USER') {
  const cfg = await getDhlConfig(db, env, companyId);
  const blocked = guardEnabled(cfg);
  if (blocked) return blocked;

  const reqQuery = {
    requestorName: query.requestorName || createdBy || 'RTC Courier Dispatch',
    reason: query.reason || 'Customer requested cancellation',
  };
  const client = new MyDhlClient(cfg);
  const res = await client.cancelPickup(dispatchConfirmationNumber, reqQuery);
  await recordDhlApiLog(db, companyId, cfg, res, { requestPayload: reqQuery, createdBy });

  if (res.success) {
    await db
      .prepare(
        `UPDATE dhl_pickups
         SET status = 'CANCELLED', cancel_reason = ?, updated_at = datetime('now')
         WHERE dispatch_confirmation_number = ? AND company_id = ?`
      )
      .bind(reqQuery.reason, dispatchConfirmationNumber, Number(companyId || 1))
      .run()
      .catch(() => {});
  }

  return { ...res, environment: cfg.environment };
}

/**
 * 19. Breakbulk / Piece Identifiers (GET /identifiers)
 */
export async function fetchDhlIdentifiers(db, env, companyId = 1, query = {}, createdBy = 'USER') {
  const cfg = await getDhlConfig(db, env, companyId);
  const blocked = guardEnabled(cfg);
  if (blocked) return blocked;

  const reqQuery = {
    accountNumber: query.accountNumber || cfg.default_shipper_account || undefined,
    type: query.type || 'PID', // 'SID' | 'PID' | 'ASID3' | 'ASID6' | 'ASID12' | 'ASID24' | 'HUID'
    size: Math.min(100, Math.max(1, Number(query.size || 1))),
  };
  const client = new MyDhlClient(cfg);
  const res = await client.getIdentifiers(reqQuery);
  await recordDhlApiLog(db, companyId, cfg, res, { requestPayload: reqQuery, createdBy });
  return { ...res, environment: cfg.environment };
}

/**
 * Local D1 Queries (Lean list queries — never fetch base64 documents in shipment lists!)
 */
export async function listDhlShipments(db, companyId = 1, filters = {}) {
  await ensureDhlSchema(db);
  const cid = Number(companyId || 1);
  let sql = `
    SELECT
      s.*,
      (SELECT COUNT(*) FROM dhl_shipment_documents d WHERE d.shipment_tracking_number = s.shipment_tracking_number) AS documents_count
    FROM dhl_shipments s
    WHERE s.company_id = ?
  `;
  const params = [cid];

  if (filters.environment && filters.environment !== 'ALL') {
    sql += ' AND s.environment = ?';
    params.push(String(filters.environment).toUpperCase());
  }
  if (filters.origin_branch_id) {
    sql += ' AND s.origin_branch_id = ?';
    params.push(Number(filters.origin_branch_id));
  }
  if (filters.vendor_id) {
    sql += ' AND s.vendor_id = ?';
    params.push(Number(filters.vendor_id));
  }
  if (filters.search && String(filters.search).trim()) {
    const q = `%${String(filters.search).trim().toLowerCase()}%`;
    sql += ` AND (
      LOWER(s.shipment_tracking_number) LIKE ? OR
      LOWER(s.shipper_name) LIKE ? OR
      LOWER(s.receiver_name) LIKE ? OR
      LOWER(s.receiver_city) LIKE ? OR
      LOWER(s.receiver_country_code) LIKE ?
    )`;
    params.push(q, q, q, q, q);
  }
  const limit = Math.min(200, Math.max(10, Number(filters.limit || 100)));
  sql += ` ORDER BY s.id DESC LIMIT ${limit}`;

  const { results } = await db.prepare(sql).bind(...params).all();
  return { success: true, shipments: results || [] };
}

export async function listDhlShipmentDocuments(db, companyId = 1, trackingNumber, { includeContent = false } = {}) {
  await ensureDhlSchema(db);
  const cols = includeContent
    ? 'id, dhl_shipment_id, shipment_tracking_number, document_type, image_format, file_name, content_base64, size_bytes, source_endpoint, created_at'
    : 'id, dhl_shipment_id, shipment_tracking_number, document_type, image_format, file_name, size_bytes, source_endpoint, created_at';
  const { results } = await db
    .prepare(`SELECT ${cols} FROM dhl_shipment_documents WHERE company_id = ? AND shipment_tracking_number = ? ORDER BY id DESC`)
    .bind(Number(companyId || 1), String(trackingNumber || '').trim())
    .all();
  return { success: true, documents: results || [] };
}

export async function getDhlDocumentById(db, companyId = 1, docId) {
  await ensureDhlSchema(db);
  const row = await db
    .prepare('SELECT * FROM dhl_shipment_documents WHERE company_id = ? AND id = ?')
    .bind(Number(companyId || 1), Number(docId))
    .first();
  if (!row) return { success: false, found: false, error: 'Document not found.' };
  return { success: true, found: true, document: row };
}

export async function listDhlPickups(db, companyId = 1, limit = 100) {
  await ensureDhlSchema(db);
  const { results } = await db
    .prepare(`SELECT * FROM dhl_pickups WHERE company_id = ? ORDER BY id DESC LIMIT ?`)
    .bind(Number(companyId || 1), Math.min(200, Math.max(10, Number(limit || 100))))
    .all();
  return { success: true, pickups: results || [] };
}

export async function listDhlApiLogs(db, companyId = 1, { operation = '', trackingNumber = '', limit = 60 } = {}) {
  await ensureDhlSchema(db);
  let sql = 'SELECT * FROM dhl_api_logs WHERE company_id = ?';
  const params = [Number(companyId || 1)];
  if (operation) {
    sql += ' AND operation = ?';
    params.push(operation);
  }
  if (trackingNumber) {
    sql += ' AND tracking_number = ?';
    params.push(trackingNumber);
  }
  sql += ` ORDER BY id DESC LIMIT ${Math.min(200, Math.max(10, Number(limit || 60)))}`;
  const { results } = await db.prepare(sql).bind(...params).all();
  return { success: true, logs: results || [] };
}

/**
 * Reference Data API payload for Frontend dropdowns & real-time client validation
 */
export function getDhlReferenceDataBundle() {
  return {
    success: true,
    apiVersion: DHL_API_VERSION,
    environments: DHL_ENVIRONMENTS,
    sandboxTestWaybills: DHL_SANDBOX_TEST_WAYBILLS,
    countries: Object.values(DHL_COUNTRIES).sort((a, b) => a.name.localeCompare(b.name)),
    noPostalCodeCountries: DHL_NO_POSTAL_CODE_COUNTRIES,
    postcodeFormats: DHL_POSTCODE_FORMATS,
    incoterms: DHL_INCOTERMS,
    globalPackageTypes: DHL_GLOBAL_PACKAGE_TYPES,
    dangerousGoods: DHL_DANGEROUS_GOODS,
    landedCostTariffRateTypes: DHL_LANDED_COST_TARIFF_RATE_TYPES,
    registrationNumberTypes: Object.values(DHL_REGISTRATION_NUMBER_TYPES),
    businessPartyTypes: DHL_BUSINESS_PARTY_TYPES,
    invoiceReferenceTypes: DHL_INVOICE_REFERENCE_TYPES,
    customsDocumentTypes: DHL_CUSTOMS_DOCUMENT_TYPES,
    lineItemReferenceTypes: DHL_LINE_ITEM_REFERENCE_TYPES,
    otherChargeTypes: DHL_OTHER_CHARGE_TYPES,
    shipmentReferenceTypes: DHL_SHIPMENT_REFERENCE_TYPES,
    pieceReferenceTypes: DHL_PIECE_REFERENCE_TYPES,
    productCodes: DHL_PRODUCT_CODES,
    trackingEventCodes: DHL_TRACKING_EVENT_CODES,
    lineItemUoms: DHL_LINE_ITEM_UOMS,
    outputImageTemplates: DHL_OUTPUT_IMAGE_TEMPLATES,
    exportReasonTypes: DHL_EXPORT_REASON_TYPES,
    commonValueAddedServices: DHL_COMMON_VALUE_ADDED_SERVICES,
  };
}
