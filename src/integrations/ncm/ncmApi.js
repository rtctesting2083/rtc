// =========================================================================
// src/integrations/ncm/ncmApi.js
// Frontend client API for NCM (Nepal Can Move) 3PL Module
// Parity architecture with Upaya Client API v1
// R.T.C. Courier Pvt. Ltd.
// =========================================================================

const BASE_URL = '/api/admin/ncm';

function extractErrorMessage(val) {
  if (!val) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (Array.isArray(val)) return val.map(extractErrorMessage).filter(Boolean).join('; ');
  if (typeof val === 'object') {
    return Object.entries(val)
      .map(([k, v]) => {
        const msg = extractErrorMessage(v);
        return msg ? `${k}: ${msg}` : '';
      })
      .filter(Boolean)
      .join('; ');
  }
  return '';
}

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
    const errorMsg =
      extractErrorMessage(data?.errors?.[0]?.error) ||
      extractErrorMessage(data?.error) ||
      extractErrorMessage(data?.Error) ||
      extractErrorMessage(data?.detail) ||
      extractErrorMessage(data?.message) ||
      `HTTP ${res.status}`;
    const err = new Error(errorMsg);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const ncmApi = {
  // 1. Settings & Webhook Controls
  getSettings: () => fetchJson('/settings'),
  updateSettings: (settings) =>
    fetchJson('/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),
  regenerateWebhookToken: () =>
    fetchJson('/regenerate-token', {
      method: 'POST',
    }),
  registerWebhookRemote: (payload) =>
    fetchJson('/register-webhook', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),

  // 2. Reference Data (Branches Directory)
  syncReferences: () =>
    fetchJson('/sync-references', {
      method: 'POST',
    }),
  getBranches: (query = '', province = '') => {
    const params = new URLSearchParams();
    if (query) params.set('q', query);
    if (province && province !== 'all') params.set('province', province);
    const qs = params.toString();
    return fetchJson(`/branches${qs ? `?${qs}` : ''}`);
  },

  // 3. Shipping Rate Estimation
  estimateRate: (params) =>
    fetchJson('/estimate-rate', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  // 4. Duplicate-Safe Order Dispatch
  dispatchOrders: (orders) =>
    fetchJson('/dispatch-orders', {
      method: 'POST',
      body: JSON.stringify({ orders: Array.isArray(orders) ? orders : [orders] }),
    }),

  // 5. Order Live Tracking, Comments & Return (RTO)
  trackOrder: (ncmOrderId) =>
    fetchJson(`/orders/${encodeURIComponent(ncmOrderId)}/track`),
  addComment: (ncmOrderId, comment) =>
    fetchJson(`/orders/${encodeURIComponent(ncmOrderId)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ comment }),
    }),
  initiateReturn: (ncmOrderId, reason = '') =>
    fetchJson(`/orders/${encodeURIComponent(ncmOrderId)}/return`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  // 6. Reconciliation & Shipment Links
  reconcileStaleOrders: (limit = 50) =>
    fetchJson('/reconcile-stale', {
      method: 'POST',
      body: JSON.stringify({ limit }),
    }),
  getShipmentLinks: (ncmOrderId = '') =>
    fetchJson(`/links${ncmOrderId ? `?ncm_order_id=${encodeURIComponent(ncmOrderId)}` : ''}`),
  unlinkShipmentForRedispatch: (ncmOrderId) =>
    fetchJson(`/links/${encodeURIComponent(ncmOrderId)}`, {
      method: 'DELETE',
    }),

  // 7. Multi-Branch NCM Sender Accounts (Per-Branch Tokens)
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

  // 8. Unified API & Webhook Logs + Synced NCM Comments
  getApiLogs: ({ type = '', status = '', ncm_order_id = '', limit = 50, offset = 0 } = {}) => {
    const params = new URLSearchParams();
    if (type) params.set('type', type);
    if (status) params.set('status', status);
    if (ncm_order_id) params.set('ncm_order_id', ncm_order_id);
    if (limit) params.set('limit', limit);
    if (offset) params.set('offset', offset);
    return fetchJson(`/api-logs?${params.toString()}`);
  },
  getSyncedComments: ({ order_id = '', type = '', limit = 50 } = {}) => {
    const params = new URLSearchParams();
    if (order_id) params.set('order_id', order_id);
    if (type) params.set('type', type);
    if (limit) params.set('limit', limit);
    return fetchJson(`/comments?${params.toString()}`);
  },
  updateCommentFollowup: (id, followup_status) =>
    fetchJson('/comments/status', {
      method: 'PATCH',
      body: JSON.stringify({ id, followup_status }),
    }),

  // 9. COD Settlement Requests, Financial Reports & Reconciliation Suite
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
