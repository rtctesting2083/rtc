// =========================================================================
// src/integrations/cod/vendorCodApi.js
// Frontend API Client for Enterprise Vendor COD Payment Settlement Engine
// =========================================================================

const BASE = '/api/admin/vendor-cod';

function qs(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  });
  const str = sp.toString();
  return str ? `?${str}` : '';
}

function buildActorHeaders(actor = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (actor.name) headers['X-RTC-Actor'] = String(actor.name);
  if (actor.role) headers['X-RTC-Role'] = String(actor.role);
  if (actor.userId) headers['X-RTC-User-Id'] = String(actor.userId);
  if (actor.sessionType) headers['X-RTC-Session-Type'] = String(actor.sessionType);
  return headers;
}

async function callApi(endpoint, options = {}, actor = {}) {
  const res = await fetch(`${BASE}${endpoint}`, {
    ...options,
    headers: {
      ...buildActorHeaders(actor),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok && data.success === undefined) {
    return {
      success: false,
      status: res.status,
      error: data?.error || data?.message || `HTTP ${res.status}`,
      ...data,
    };
  }
  return data;
}

export function generateIdempotencyKey(vendorId) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `vcs-${vendorId}-${crypto.randomUUID()}`;
  }
  return `vcs-${vendorId}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const vendorCodApi = {
  getDashboard: (params = {}) => callApi(`/dashboard${qs(params)}`),

  getVendorEligible: (vendorId, params = {}) =>
    callApi(`/vendors/${encodeURIComponent(vendorId)}/eligible${qs(params)}`),

  previewSettlement: (payload, actor = {}) =>
    callApi('/preview', { method: 'POST', body: JSON.stringify(payload) }, actor),

  finalizeBatch: (payload, actor = {}) =>
    callApi('/batches', { method: 'POST', body: JSON.stringify(payload) }, actor),

  listBatches: (params = {}) => callApi(`/batches${qs(params)}`),

  getBatchDetail: (batchIdOrCode, companyId = 1) =>
    callApi(`/batches/${encodeURIComponent(batchIdOrCode)}${qs({ company_id: companyId })}`),

  reverseBatch: (batchIdOrCode, payload, actor = {}) =>
    callApi(
      `/batches/${encodeURIComponent(batchIdOrCode)}/reverse`,
      { method: 'POST', body: JSON.stringify(payload) },
      actor
    ),

  setShipmentHold: (payload, actor = {}) =>
    callApi('/holds', { method: 'POST', body: JSON.stringify(payload) }, actor),

  listAuditLogs: (params = {}) => callApi(`/audit-logs${qs(params)}`),
};
