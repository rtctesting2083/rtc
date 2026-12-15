// =========================================================================
// src/integrations/dhl/dhlApi.js
// Frontend API Client for Isolated DHL Express (MyDHL API v3.4.1) Module
// R.T.C. Courier Pvt. Ltd.
// =========================================================================

const BASE = '/api/dhl';

async function callDhl(endpoint, options = {}) {
  const url = `${BASE}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
  try {
    const res = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok && data.success === undefined) {
      return {
        success: false,
        httpStatus: res.status,
        error: data?.error || data?.message || `HTTP ${res.status}`,
        ...data,
      };
    }
    return data;
  } catch (err) {
    return {
      success: false,
      httpStatus: 0,
      category: 'NETWORK_ERROR',
      error: err?.message || 'Network request to DHL API service failed.',
    };
  }
}

function qs(params = {}) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  }
  const str = sp.toString();
  return str ? `?${str}` : '';
}

export function downloadBase64Document(base64Content, fileName = 'dhl-document.pdf', imageFormat = 'PDF') {
  if (!base64Content) return false;
  const clean = String(base64Content).replace(/^data:[^;]+;base64,/, '');
  const mimeMap = {
    PDF: 'application/pdf',
    PNG: 'image/png',
    JPG: 'image/jpeg',
    JPEG: 'image/jpeg',
    TIFF: 'image/tiff',
    ZPL: 'text/plain',
    EPL: 'text/plain',
    LP2: 'text/plain',
  };
  const mime = mimeMap[String(imageFormat || 'PDF').toUpperCase()] || 'application/octet-stream';
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], { type: mime });
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
  return true;
}

export const dhlApi = {
  // Reference Data & Local Validation
  getReferenceData: () => callDhl('/reference-data'),
  validatePostcodeLocal: (countryCode, postalCode, required = false) =>
    callDhl(`/validate-postcode${qs({ countryCode, postalCode, required })}`),

  // Settings, Feature Flags & Health Check
  getSettings: (companyId = 1) => callDhl(`/settings${qs({ company_id: companyId })}`),
  updateSettings: (payload) =>
    callDhl('/settings', { method: 'PUT', body: JSON.stringify(payload) }),
  healthCheck: (companyId = 1) =>
    callDhl(`/health-check${qs({ company_id: companyId })}`, { method: 'POST' }),
  getLogs: (params = {}) => callDhl(`/logs${qs(params)}`),

  // Core Rating, Landed Cost & Products
  getRatesSingle: (params = {}) => callDhl(`/rates${qs(params)}`),
  postRatesMulti: (payload) =>
    callDhl('/rates', { method: 'POST', body: JSON.stringify(payload) }),
  calculateLandedCost: (payload) =>
    callDhl('/landed-cost', { method: 'POST', body: JSON.stringify(payload) }),
  getProducts: (params = {}) => callDhl(`/products${qs(params)}`),

  // Address Validation & Service Points
  validateAddress: (params = {}) => callDhl(`/address-validate${qs(params)}`),
  findServicePoints: (params = {}) => callDhl(`/servicepoints${qs(params)}`),

  // Shipments & Documents
  listShipments: (params = {}) => callDhl(`/shipments${qs(params)}`),
  createShipment: (payload) =>
    callDhl('/shipments', { method: 'POST', body: JSON.stringify(payload) }),
  listShipmentDocuments: (awb, companyId = 1, includeContent = false) =>
    callDhl(
      `/shipments/${encodeURIComponent(awb)}/documents${qs({
        company_id: companyId,
        include_content: includeContent ? '1' : '',
      })}`
    ),
  getDocumentById: (docId, companyId = 1) =>
    callDhl(`/documents/${encodeURIComponent(docId)}${qs({ company_id: companyId })}`),
  getShipmentImageLive: (awb, params = {}) =>
    callDhl(`/shipments/${encodeURIComponent(awb)}/get-image${qs(params)}`),
  uploadDocumentImage: (awb, payload) =>
    callDhl(`/shipments/${encodeURIComponent(awb)}/upload-image`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  uploadShipmentInvoiceData: (awb, payload) =>
    callDhl(`/shipments/${encodeURIComponent(awb)}/upload-invoice-data`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  uploadStandaloneInvoiceData: (payload) =>
    callDhl('/invoices/upload-invoice-data', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  addPiece: (awb, payload) =>
    callDhl(`/shipments/${encodeURIComponent(awb)}/add-piece`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Tracking & ePOD
  trackShipment: (awb, params = {}) =>
    callDhl(`/shipments/${encodeURIComponent(awb)}/tracking${qs(params)}`),
  trackMultiple: (params = {}) => callDhl(`/tracking${qs(params)}`),
  getProofOfDelivery: (awb, params = {}) =>
    callDhl(`/shipments/${encodeURIComponent(awb)}/proof-of-delivery${qs(params)}`),

  // Pickups & Identifiers
  listPickups: (companyId = 1) => callDhl(`/pickups${qs({ company_id: companyId })}`),
  schedulePickup: (payload) =>
    callDhl('/pickups', { method: 'POST', body: JSON.stringify(payload) }),
  updatePickup: (confirmationNumber, payload) =>
    callDhl(`/pickups/${encodeURIComponent(confirmationNumber)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  cancelPickup: (confirmationNumber, params = {}) =>
    callDhl(`/pickups/${encodeURIComponent(confirmationNumber)}${qs(params)}`, {
      method: 'DELETE',
    }),
  getIdentifiers: (params = {}) => callDhl(`/identifiers${qs(params)}`),
};
