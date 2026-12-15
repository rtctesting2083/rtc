// =========================================================================
// functions/api/carriers/dhl/config.js
// Environment-First Configuration & Zero-Downtime Credential Resolution
// MyDHL API v3.4.1 — R.T.C. Courier Pvt. Ltd.
//
// Security Design:
//   - Primary credentials come from Cloudflare Pages / Workers secrets:
//       DHL_API_KEY (or DHL_UAT_API_KEY / DHL_PROD_API_KEY)
//       DHL_API_SECRET (or DHL_UAT_API_SECRET / DHL_PROD_API_SECRET)
//       DHL_ACCOUNT_NUMBER (or DHL_UAT_ACCOUNT_NUMBER / DHL_PROD_ACCOUNT_NUMBER)
//       DHL_ENVIRONMENT ('UAT' | 'PRODUCTION')
//       DHL_ENABLED ('true' | 'false')
//       DHL_API_VERSION (default '3.4.1')
//       DHL_3PV_APPLICATION_NAME / DHL_3PV_PLATFORM_NAME / etc. (optional 3PV*)
//   - Rotating the API password in DHL Developer Portal (Password Reset v2.00)
//     takes effect immediately upon updating Cloudflare secret / env var
//     (zero code deploy or downtime), OR via Admin rotation override when
//     credential_source='ENV_WITH_DB_FALLBACK' without touching existing code.
//   - Raw secrets are NEVER returned to the frontend or logged in dhl_api_logs.
// =========================================================================

import { DHL_API_VERSION, DHL_ENVIRONMENTS } from './referenceData.js';

export const DEFAULT_DHL_CONFIG = {
  is_enabled: false,
  environment: 'UAT',
  uat_base_url: DHL_ENVIRONMENTS.UAT.baseUrl,
  production_base_url: DHL_ENVIRONMENTS.PRODUCTION.baseUrl,
  api_version: DHL_API_VERSION,
  default_shipper_account: '',
  default_payer_account: '',
  default_duties_account: '',
  default_origin_country: 'NP',
  default_origin_city: 'Kathmandu',
  default_origin_postal_code: '',
  default_incoterm: 'DAP',
  default_unit_of_measurement: 'metric',
  default_label_format: 'PDF',
  default_label_template: 'ECOM26_84_001',
  default_invoice_template: 'COMMERCIAL_INVOICE_P_10',
  enable_plt_by_default: true,
  allow_branch_portal: true,
  allow_vendor_portal: true,
  plugin_name: 'RTCCourierMyDHL',
  plugin_version: DHL_API_VERSION,
  shipping_system_name: 'RTCCourierSaaS',
  shipping_system_version: '1.0.0',
  tpv_headers: {},
  credential_source: 'ENV',
};

function parseBoolEnv(val) {
  if (val === undefined || val === null || val === '') return undefined;
  const s = String(val).trim().toLowerCase();
  if (['1', 'true', 'yes', 'on', 'enabled'].includes(s)) return true;
  if (['0', 'false', 'no', 'off', 'disabled'].includes(s)) return false;
  return undefined;
}

export function maskSecret(value) {
  if (!value) return '';
  const s = String(value);
  if (s.length <= 4) return '••••';
  return `${s.slice(0, 2)}${'•'.repeat(Math.min(10, Math.max(4, s.length - 4)))}${s.slice(-2)}`;
}

/**
 * Resolves runtime DHL configuration by combining:
 *   1. Cloudflare Workers `env` bindings / secrets (authoritative for secrets)
 *   2. `dhl_settings` D1 row (non-secret operational defaults, feature flag, env toggle)
 */
export function resolveDhlConfig(env = {}, dbRow = null) {
  const envModeRaw = (env?.DHL_ENVIRONMENT || dbRow?.environment || 'UAT').toString().trim().toUpperCase();
  const environment = envModeRaw === 'PRODUCTION' || envModeRaw === 'PROD' ? 'PRODUCTION' : 'UAT';

  const envEnabled = parseBoolEnv(env?.DHL_ENABLED);
  const dbEnabled = dbRow ? Number(dbRow.is_enabled) === 1 : undefined;
  const isEnabled = envEnabled !== undefined ? envEnabled : dbEnabled !== undefined ? dbEnabled : false;

  const uatBaseUrl = String(env?.DHL_UAT_BASE_URL || dbRow?.uat_base_url || DHL_ENVIRONMENTS.UAT.baseUrl).replace(/\/+$/, '');
  const productionBaseUrl = String(
    env?.DHL_PRODUCTION_BASE_URL || dbRow?.production_base_url || DHL_ENVIRONMENTS.PRODUCTION.baseUrl
  ).replace(/\/+$/, '');
  const baseUrl = environment === 'PRODUCTION' ? productionBaseUrl : uatBaseUrl;

  // Environment-specific secret lookup first, then shared DHL_API_KEY / DHL_API_SECRET
  const envKey =
    environment === 'PRODUCTION'
      ? env?.DHL_PROD_API_KEY || env?.DHL_API_KEY || ''
      : env?.DHL_UAT_API_KEY || env?.DHL_API_KEY || '';
  const envSecret =
    environment === 'PRODUCTION'
      ? env?.DHL_PROD_API_SECRET || env?.DHL_API_SECRET || ''
      : env?.DHL_UAT_API_SECRET || env?.DHL_API_SECRET || '';
  const envAccount =
    environment === 'PRODUCTION'
      ? env?.DHL_PROD_ACCOUNT_NUMBER || env?.DHL_ACCOUNT_NUMBER || ''
      : env?.DHL_UAT_ACCOUNT_NUMBER || env?.DHL_ACCOUNT_NUMBER || '';

  const credentialSource = String(dbRow?.credential_source || 'ENV').toUpperCase();
  const allowDbFallback = credentialSource === 'ENV_WITH_DB_FALLBACK';

  // ENV secrets always take precedence unless DB override is explicitly selected during emergency rotation
  const apiKey = String(envKey || (allowDbFallback ? dbRow?.override_api_key || '' : '')).trim();
  const apiSecret = String(envSecret || (allowDbFallback ? dbRow?.override_api_secret || '' : '')).trim();
  const activeCredentialOrigin = envKey && envSecret ? 'ENV' : apiKey && apiSecret ? 'DB_FALLBACK' : 'MISSING';

  let tpvHeaders = {};
  if (dbRow?.tpv_headers_json) {
    try {
      const parsed = JSON.parse(dbRow.tpv_headers_json);
      if (parsed && typeof parsed === 'object') tpvHeaders = parsed;
    } catch {}
  }
  // Optional 3PV* headers from environment variables (override DB values if present)
  if (env?.DHL_3PV_APPLICATION_NAME) tpvHeaders['3PV-Application-Name'] = String(env.DHL_3PV_APPLICATION_NAME);
  if (env?.DHL_3PV_APPLICATION_VERSION) tpvHeaders['3PV-Application-Version'] = String(env.DHL_3PV_APPLICATION_VERSION);
  if (env?.DHL_3PV_PLATFORM_NAME) tpvHeaders['3PV-Platform-Name'] = String(env.DHL_3PV_PLATFORM_NAME);
  if (env?.DHL_3PV_PLATFORM_VERSION) tpvHeaders['3PV-Platform-Version'] = String(env.DHL_3PV_PLATFORM_VERSION);

  const defaultShipperAccount = String(
    envAccount || dbRow?.default_shipper_account || ''
  ).trim();

  return {
    is_enabled: isEnabled,
    environment,
    base_url: baseUrl,
    uat_base_url: uatBaseUrl,
    production_base_url: productionBaseUrl,
    api_version: String(env?.DHL_API_VERSION || dbRow?.api_version || DHL_API_VERSION).trim(),
    timeout_ms: Math.max(5000, Math.min(60000, Number(env?.DHL_TIMEOUT_MS || 25000))),

    // Credentials (internal only — strip via sanitizeConfigForClient before returning!)
    api_key: apiKey,
    api_secret: apiSecret,
    has_credentials: Boolean(apiKey && apiSecret),
    has_env_credentials: Boolean(envKey && envSecret),
    has_db_override_credentials: Boolean(dbRow?.override_api_key && dbRow?.override_api_secret),
    active_credential_origin: activeCredentialOrigin,
    credential_source: credentialSource,

    // Operational defaults
    default_shipper_account: defaultShipperAccount,
    default_payer_account: String(env?.DHL_PAYER_ACCOUNT || dbRow?.default_payer_account || defaultShipperAccount).trim(),
    default_duties_account: String(env?.DHL_DUTIES_ACCOUNT || dbRow?.default_duties_account || '').trim(),
    default_origin_country: String(dbRow?.default_origin_country || 'NP').toUpperCase(),
    default_origin_city: String(dbRow?.default_origin_city || 'Kathmandu'),
    default_origin_postal_code: String(dbRow?.default_origin_postal_code || ''),
    default_incoterm: String(dbRow?.default_incoterm || 'DAP').toUpperCase(),
    default_unit_of_measurement: String(dbRow?.default_unit_of_measurement || 'metric'),
    default_label_format: String(dbRow?.default_label_format || 'PDF').toUpperCase(),
    default_label_template: String(dbRow?.default_label_template || 'ECOM26_84_001'),
    default_invoice_template: String(dbRow?.default_invoice_template || 'COMMERCIAL_INVOICE_P_10'),
    enable_plt_by_default: dbRow ? Number(dbRow.enable_plt_by_default) === 1 : true,
    allow_branch_portal: dbRow ? Number(dbRow.allow_branch_portal) === 1 : true,
    allow_vendor_portal: dbRow ? Number(dbRow.allow_vendor_portal) === 1 : true,

    // Platform & Plugin Headers
    plugin_name: String(env?.DHL_PLUGIN_NAME || dbRow?.plugin_name || 'RTCCourierMyDHL'),
    plugin_version: String(env?.DHL_PLUGIN_VERSION || dbRow?.plugin_version || DHL_API_VERSION),
    shipping_system_name: String(env?.DHL_SHIPPING_SYSTEM_NAME || dbRow?.shipping_system_name || 'RTCCourierSaaS'),
    shipping_system_version: String(env?.DHL_SHIPPING_SYSTEM_VERSION || dbRow?.shipping_system_version || '1.0.0'),
    tpv_headers: tpvHeaders,

    // Audit timestamps
    last_password_rotated_at: dbRow?.last_password_rotated_at || null,
    last_health_check_at: dbRow?.last_health_check_at || null,
    last_health_check_status: dbRow?.last_health_check_status || null,
    updated_at: dbRow?.updated_at || null,
  };
}

/**
 * Strips raw secrets before returning configuration to Admin UI or client endpoints.
 */
export function sanitizeConfigForClient(cfg) {
  if (!cfg) return null;
  const { api_key, api_secret, ...safe } = cfg;
  return {
    ...safe,
    api_key_masked: maskSecret(api_key),
    api_secret_masked: api_secret ? '••••••••••••' : '',
    env_var_names: {
      api_key: cfg.environment === 'PRODUCTION' ? 'DHL_PROD_API_KEY / DHL_API_KEY' : 'DHL_UAT_API_KEY / DHL_API_KEY',
      api_secret: cfg.environment === 'PRODUCTION' ? 'DHL_PROD_API_SECRET / DHL_API_SECRET' : 'DHL_UAT_API_SECRET / DHL_API_SECRET',
      account: cfg.environment === 'PRODUCTION' ? 'DHL_PROD_ACCOUNT_NUMBER / DHL_ACCOUNT_NUMBER' : 'DHL_UAT_ACCOUNT_NUMBER / DHL_ACCOUNT_NUMBER',
    },
  };
}
