// =========================================================================
// functions/api/carriers/dhl/client.js
// MyDHL API v3.4.1 HTTP Client (Cloudflare Workers / Node 18+ Fetch)
//
// Features:
//   - HTTP Basic Authentication (DHL_API_KEY : DHL_API_SECRET)
//   - Standard MyDHL v3.4.1 headers: Message-Reference (28-36 char UUID),
//     Message-Reference-Date (RFC 7231), x-version, Plugin-Name/Version,
//     Shipping-System-Platform-Name/Version, and optional 3PV* headers
//   - AbortController timeout protection
//   - Zero-crash normalized responses & warning extraction
//   - Supports ALL 19 core MyDHL API v3.4.1 endpoints
// =========================================================================

import { normalizeDhlError, normalizeDhlWarnings } from './errorMapper.js';

function encodeBasicAuth(username, password) {
  const raw = `${username}:${password}`;
  if (typeof btoa === 'function') {
    const bytes = new TextEncoder().encode(raw);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return `Basic ${btoa(bin)}`;
  }
  return `Basic ${Buffer.from(raw, 'utf8').toString('base64')}`;
}

export function generateMessageReference() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const hex = () => Math.floor((1 + Math.random()) * 0x10000).toString(16).slice(1);
  return `${hex()}${hex()}-${hex()}-4${hex().slice(1)}-a${hex().slice(1)}-${hex()}${hex()}${hex()}`;
}

export function buildMyDhlHeaders(cfg, extraHeaders = {}) {
  const messageReference = extraHeaders['Message-Reference'] || generateMessageReference();
  const messageReferenceDate = extraHeaders['Message-Reference-Date'] || new Date().toUTCString();

  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Authorization: encodeBasicAuth(cfg.api_key, cfg.api_secret),
    'Message-Reference': messageReference,
    'Message-Reference-Date': messageReferenceDate,
    'Plugin-Name': cfg.plugin_name || 'RTCCourierMyDHL',
    'Plugin-Version': cfg.plugin_version || '3.4.1',
    'Shipping-System-Platform-Name': cfg.shipping_system_name || 'RTCCourierSaaS',
    'Shipping-System-Platform-Version': cfg.shipping_system_version || '1.0.0',
  };

  if (cfg.api_version) {
    headers['x-version'] = cfg.api_version;
  }

  // Optional 3PV* partner headers (MyDHL API v3.4.1)
  if (cfg.tpv_headers && typeof cfg.tpv_headers === 'object') {
    for (const [k, v] of Object.entries(cfg.tpv_headers)) {
      if (v && /^3PV-/i.test(k)) {
        headers[k] = String(v);
      }
    }
  }

  for (const [k, v] of Object.entries(extraHeaders)) {
    if (v !== undefined && v !== null && k !== 'Authorization') {
      headers[k] = String(v);
    }
  }

  return { headers, messageReference, messageReferenceDate };
}

function appendQueryParams(baseUrl, path, query = {}) {
  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  const cleanPath = String(path || '').startsWith('/') ? path : `/${path}`;
  const url = new URL(`${cleanBase}${cleanPath}`);

  for (const [k, v] of Object.entries(query || {})) {
    if (v === undefined || v === null || v === '') continue;
    if (Array.isArray(v)) {
      v.forEach((item) => {
        if (item !== undefined && item !== null && item !== '') {
          url.searchParams.append(k, String(item));
        }
      });
    } else {
      url.searchParams.set(k, String(v));
    }
  }
  return url.toString();
}

export class MyDhlClient {
  constructor(config, { fetchImpl = globalThis.fetch } = {}) {
    this.config = config;
    this.fetchImpl = fetchImpl;
  }

  async request({
    operation,
    method = 'GET',
    path,
    query = null,
    body = null,
    extraHeaders = {},
    timeoutMs = null,
  }) {
    const startMs = Date.now();
    if (!this.config?.has_credentials || !this.config?.api_key || !this.config?.api_secret) {
      return {
        ...normalizeDhlError({
          httpStatus: 401,
          responseBody: {
            title: 'DHL Credentials Not Configured',
            detail:
              'Missing DHL_API_KEY and/or DHL_API_SECRET. Set them in Cloudflare Pages environment secrets or DHL Settings.',
          },
          operation,
        }),
        durationMs: 0,
        endpoint: path,
        httpMethod: method,
      };
    }

    const url = appendQueryParams(this.config.base_url, path, query);
    const { headers, messageReference } = buildMyDhlHeaders(this.config, extraHeaders);

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const effectiveTimeout = timeoutMs || this.config.timeout_ms || 25000;
    const timer = controller ? setTimeout(() => controller.abort(), effectiveTimeout) : null;

    try {
      const fetchOpts = {
        method,
        headers,
        signal: controller ? controller.signal : undefined,
      };
      if (body !== null && body !== undefined && method !== 'GET' && method !== 'HEAD') {
        fetchOpts.body = JSON.stringify(body);
      } else {
        delete fetchOpts.headers['Content-Type'];
      }

      const res = await this.fetchImpl(url, fetchOpts);
      if (timer) clearTimeout(timer);

      const durationMs = Date.now() - startMs;
      const contentType = res.headers?.get?.('content-type') || '';
      let parsedBody = null;
      const rawText = await res.text();
      if (rawText) {
        if (contentType.includes('json') || rawText.trim().startsWith('{') || rawText.trim().startsWith('[')) {
          try {
            parsedBody = JSON.parse(rawText);
          } catch {
            parsedBody = { rawText };
          }
        } else {
          parsedBody = { rawText };
        }
      }

      if (!res.ok) {
        return {
          ...normalizeDhlError({
            httpStatus: res.status,
            responseBody: parsedBody,
            operation,
            messageReference,
          }),
          durationMs,
          endpoint: path,
          httpMethod: method,
          rawResponse: parsedBody,
        };
      }

      const warnings = normalizeDhlWarnings(parsedBody);
      return {
        success: true,
        operation,
        httpStatus: res.status,
        messageReference,
        durationMs,
        endpoint: path,
        httpMethod: method,
        data: parsedBody,
        warnings,
      };
    } catch (err) {
      if (timer) clearTimeout(timer);
      return {
        ...normalizeDhlError({
          networkError: err,
          operation,
          messageReference,
        }),
        durationMs: Date.now() - startMs,
        endpoint: path,
        httpMethod: method,
      };
    }
  }

  // ── 1. GET /rates (Single-piece rate quote) ────────────────────────────
  getRates(query, extraHeaders) {
    return this.request({ operation: 'get_rates', method: 'GET', path: '/rates', query, extraHeaders });
  }

  // ── 2. POST /rates (Multi-piece rate quote) ────────────────────────────
  postRates(body, extraHeaders) {
    return this.request({ operation: 'post_rates', method: 'POST', path: '/rates', body, extraHeaders });
  }

  // ── 3. POST /landed-cost (Duty, tax & shipping estimate) ───────────────
  calculateLandedCost(body, extraHeaders) {
    return this.request({ operation: 'landed_cost', method: 'POST', path: '/landed-cost', body, extraHeaders });
  }

  // ── 4. GET /products (Available DHL Express products) ──────────────────
  getProducts(query, extraHeaders) {
    return this.request({ operation: 'get_products', method: 'GET', path: '/products', query, extraHeaders });
  }

  // ── 5. GET /address-validate (Pickup/delivery capability validation) ───
  validateAddress(query, extraHeaders) {
    return this.request({ operation: 'address_validate', method: 'GET', path: '/address-validate', query, extraHeaders });
  }

  // ── 6. GET /servicepoints (Drop-off / service point locator) ───────────
  findServicePoints(query, extraHeaders) {
    return this.request({ operation: 'servicepoints', method: 'GET', path: '/servicepoints', query, extraHeaders });
  }

  // ── 7. POST /shipments (Create international shipment + labels/docs) ───
  createShipment(body, query = {}, extraHeaders) {
    return this.request({ operation: 'create_shipment', method: 'POST', path: '/shipments', query, body, extraHeaders });
  }

  // ── 8. GET /shipments/{shipmentTrackingNumber}/tracking ────────────────
  trackShipment(shipmentTrackingNumber, query = {}, extraHeaders) {
    const awb = encodeURIComponent(String(shipmentTrackingNumber || '').trim());
    return this.request({
      operation: 'track_shipment',
      method: 'GET',
      path: `/shipments/${awb}/tracking`,
      query,
      extraHeaders,
    });
  }

  // ── 9. GET /tracking (Multi-shipment / reference tracking) ─────────────
  trackMultipleShipments(query = {}, extraHeaders) {
    return this.request({ operation: 'track_multiple', method: 'GET', path: '/tracking', query, extraHeaders });
  }

  // ── 10. GET /shipments/{shipmentTrackingNumber}/proof-of-delivery ──────
  getProofOfDelivery(shipmentTrackingNumber, query = {}, extraHeaders) {
    const awb = encodeURIComponent(String(shipmentTrackingNumber || '').trim());
    return this.request({
      operation: 'proof_of_delivery',
      method: 'GET',
      path: `/shipments/${awb}/proof-of-delivery`,
      query,
      extraHeaders,
    });
  }

  // ── 11. PATCH /shipments/{shipmentTrackingNumber}/upload-image ─────────
  uploadDocumentImage(shipmentTrackingNumber, body, extraHeaders) {
    const awb = encodeURIComponent(String(shipmentTrackingNumber || '').trim());
    return this.request({
      operation: 'upload_image',
      method: 'PATCH',
      path: `/shipments/${awb}/upload-image`,
      body,
      extraHeaders,
    });
  }

  // ── 12. PATCH /shipments/{shipmentTrackingNumber}/upload-invoice-data ──
  uploadShipmentInvoiceData(shipmentTrackingNumber, body, extraHeaders) {
    const awb = encodeURIComponent(String(shipmentTrackingNumber || '').trim());
    return this.request({
      operation: 'upload_shipment_invoice_data',
      method: 'PATCH',
      path: `/shipments/${awb}/upload-invoice-data`,
      body,
      extraHeaders,
    });
  }

  // ── 13. POST /invoices/upload-invoice-data ─────────────────────────────
  uploadStandaloneInvoiceData(body, extraHeaders) {
    return this.request({
      operation: 'upload_standalone_invoice_data',
      method: 'POST',
      path: '/invoices/upload-invoice-data',
      body,
      extraHeaders,
    });
  }

  // ── 14. GET /shipments/{shipmentTrackingNumber}/get-image ──────────────
  getShipmentImage(shipmentTrackingNumber, query = {}, extraHeaders) {
    const awb = encodeURIComponent(String(shipmentTrackingNumber || '').trim());
    return this.request({
      operation: 'get_image',
      method: 'GET',
      path: `/shipments/${awb}/get-image`,
      query,
      extraHeaders,
    });
  }

  // ── 15. PATCH /shipments/{shipmentTrackingNumber}/add-piece ────────────
  addPieceToShipment(shipmentTrackingNumber, body, extraHeaders) {
    const awb = encodeURIComponent(String(shipmentTrackingNumber || '').trim());
    return this.request({
      operation: 'add_piece',
      method: 'PATCH',
      path: `/shipments/${awb}/add-piece`,
      body,
      extraHeaders,
    });
  }

  // ── 16. POST /pickups ──────────────────────────────────────────────────
  schedulePickup(body, extraHeaders) {
    return this.request({ operation: 'create_pickup', method: 'POST', path: '/pickups', body, extraHeaders });
  }

  // ── 17. PATCH /pickups/{dispatchConfirmationNumber} ────────────────────
  updatePickup(dispatchConfirmationNumber, body, extraHeaders) {
    const conf = encodeURIComponent(String(dispatchConfirmationNumber || '').trim());
    return this.request({ operation: 'update_pickup', method: 'PATCH', path: `/pickups/${conf}`, body, extraHeaders });
  }

  // ── 18. DELETE /pickups/{dispatchConfirmationNumber} ───────────────────
  cancelPickup(dispatchConfirmationNumber, query = {}, extraHeaders) {
    const conf = encodeURIComponent(String(dispatchConfirmationNumber || '').trim());
    return this.request({ operation: 'cancel_pickup', method: 'DELETE', path: `/pickups/${conf}`, query, extraHeaders });
  }

  // ── 19. GET /identifiers (Breakbulk / piece / waybill identifiers) ─────
  getIdentifiers(query = {}, extraHeaders) {
    return this.request({ operation: 'get_identifiers', method: 'GET', path: '/identifiers', query, extraHeaders });
  }
}
