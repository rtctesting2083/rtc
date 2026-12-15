// =========================================================================
// src/integrations/upaya/upayaApi.js
// Frontend client API for Upaya 3PL Module
// R.T.C. Courier Pvt. Ltd.
// =========================================================================

const BASE_URL = '/api/admin/upaya';

async function fetchJson(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = data?.error || data?.errors?.[0]?.detail || data?.message || `HTTP ${res.status}`;
    const err = new Error(errorMsg);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const upayaApi = {
  // 1. Settings
  getSettings: () => fetchJson('/settings'),
  updateSettings: (settings) =>
    fetchJson('/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),
  regenerateWebhookSlug: () =>
    fetchJson('/regenerate-slug', {
      method: 'POST',
    }),
  registerWebhookRemote: (webhookUrl) =>
    fetchJson('/register-webhook', {
      method: 'POST',
      body: JSON.stringify({ webhook_url: webhookUrl }),
    }),

  // 2. Reference Data
  syncReferences: () =>
    fetchJson('/sync-references', {
      method: 'POST',
    }),
  getHubs: (query = '') => {
    const params = new URLSearchParams();
    if (query) params.set('q', query);
    const qs = params.toString();
    return fetchJson(`/hubs${qs ? `?${qs}` : ''}`);
  },
  getLocations: (query = '', hub = '') => {
    const params = new URLSearchParams();
    if (query) params.set('q', query);
    if (hub && hub !== 'all') params.set('hub', hub);
    const qs = params.toString();
    return fetchJson(`/locations${qs ? `?${qs}` : ''}`);
  },
  getCategories: () => fetchJson('/categories'),

  // 3. Rates & Estimation
  estimateRate: (params) =>
    fetchJson('/estimate-rate', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  // 4. Order Dispatch
  dispatchOrders: (orders) =>
    fetchJson('/dispatch-orders', {
      method: 'POST',
      body: JSON.stringify({ orders: Array.isArray(orders) ? orders : [orders] }),
    }),

  // 5. Order Management
  updateCod: (trackingCode, codAmount) =>
    fetchJson(`/orders/${encodeURIComponent(trackingCode)}/cod`, {
      method: 'PUT',
      body: JSON.stringify({ cod_amount: codAmount }),
    }),
  addComment: (trackingCode, comment) =>
    fetchJson(`/orders/${encodeURIComponent(trackingCode)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ comment }),
    }),
  trackOrder: (trackingCode) =>
    fetchJson(`/orders/${encodeURIComponent(trackingCode)}/track`),

  // 6. Reconciliation & Links
  reconcileStaleOrders: (limit = 50) =>
    fetchJson('/reconcile-stale', {
      method: 'POST',
      body: JSON.stringify({ limit }),
    }),
  getShipmentLinks: (trackingCode = '') =>
    fetchJson(`/links${trackingCode ? `?tracking_code=${encodeURIComponent(trackingCode)}` : ''}`),
  unlinkShipmentForRedispatch: (trackingCode) =>
    fetchJson(`/links/${encodeURIComponent(trackingCode)}`, {
      method: 'DELETE',
    }),

  // 6b. Multi-Branch Upaya Sender Accounts (Per-Branch API Keys)
  getSenderAccounts: (environment = '') =>
    fetchJson(`/sender-accounts${environment ? `?environment=${encodeURIComponent(environment)}` : ''}`),
  saveSenderAccount: (payload) =>
    fetchJson('/sender-accounts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteSenderAccount: (id) =>
    fetchJson(`/sender-accounts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  detectDefaultOrigin: () =>
    fetchJson('/detect-default-origin', {
      method: 'POST',
    }),

  // 7. Audit Logs
  getLogs: ({ type = '', status = '', tracking_code = '', limit = 50, offset = 0 } = {}) => {
    const params = new URLSearchParams();
    if (type) params.set('type', type);
    if (status) params.set('status', status);
    if (tracking_code) params.set('tracking_code', tracking_code);
    if (limit) params.set('limit', limit);
    if (offset) params.set('offset', offset);
    return fetchJson(`/logs?${params.toString()}`);
  },

  // 8. COD Settlement Requests & Reconciliation (Upaya Client API v1)
  getCodRequests: () => fetchJson('/cod-requests'),
  createCodRequest: (payload) =>
    fetchJson('/cod-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCodRequest: (id, payload) =>
    fetchJson(`/cod-requests/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  syncCodStatuses: (limit = 30, senderBranch = '') =>
    fetchJson('/cod-requests/sync-status', {
      method: 'POST',
      body: JSON.stringify({ limit, sender_branch: senderBranch || undefined }),
    }),
  syncCodRequestBatch: (id, actor = 'Super Administrator') =>
    fetchJson(`/cod-requests/${encodeURIComponent(id)}/sync-status`, {
      method: 'POST',
      body: JSON.stringify({ actor }),
    }),
  pushCodRequestComments: (id, message = '', actor = 'Super Administrator') =>
    fetchJson(`/cod-requests/${encodeURIComponent(id)}/notify-comments`, {
      method: 'POST',
      body: JSON.stringify({ message, actor }),
    }),
  getCodBankProfiles: () => fetchJson('/cod-bank-profiles'),
  saveCodBankProfile: (payload) =>
    fetchJson('/cod-bank-profiles', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteCodBankProfile: (id) =>
    fetchJson(`/cod-bank-profiles/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
