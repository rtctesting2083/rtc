// Client API bridge to Cloudflare Pages Functions and D1 database

// In-flight GET request deduplication so concurrent mounts never fire duplicate fetches
const _inFlightGets = new Map();
function dedupGet(key, fetcher) {
  if (_inFlightGets.has(key)) return _inFlightGets.get(key);
  const promise = Promise.resolve()
    .then(fetcher)
    .finally(() => {
      _inFlightGets.delete(key);
    });
  _inFlightGets.set(key, promise);
  return promise;
}

export const d1Api = {
  // Consolidated bootstrap payload (theme + all reference/settings datasets in 1 round-trip)
  getBootstrap: async (companyId = 1) => {
    const url = `/api/bootstrap?company_id=${companyId}`;
    return dedupGet(url, async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        return await res.json();
      } catch (e) {
        return null;
      }
    });
  },

  // Check health and D1 connection
  checkHealth: async () => {
    try {
      const res = await fetch('/api/health');
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Fetch companies from D1
  getCompanies: async () => {
    try {
      const res = await fetch('/api/platform/companies');
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Fetch full company data from D1
  getCompanyData: async (companyId) => {
    try {
      const res = await fetch(`/api/company/${companyId}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Read system theme from dedicated Cloudflare D1 table 'system_theme'
  getSystemTheme: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/system-theme?company_id=${companyId}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Read display mode (night / day mode) from Cloudflare D1
  getDisplayMode: async (userKey = 'global', companyId = 1) => {
    try {
      const res = await fetch(`/api/display-mode?user_key=${encodeURIComponent(userKey)}&company_id=${companyId}`);
      if (!res.ok) return null;
      const data = await res.json();
      return data?.mode || null;
    } catch (e) {
      return null;
    }
  },

  // Save display mode (night / day mode) to Cloudflare D1
  saveDisplayMode: async (mode, userKey = 'global', companyId = 1) => {
    try {
      const res = await fetch('/api/display-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, user_key: userKey, company_id: companyId }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Save whole system theme to dedicated Cloudflare D1 table 'system_theme'
  saveSystemTheme: async (companyId = 1, themePayload = {}) => {
    try {
      const res = await fetch(`/api/system-theme?company_id=${companyId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: Number(companyId), ...themePayload }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // ─── Notices API (Cloudflare D1 Table: notices) ─────────────────────────────
  getNotices: async (companyId = 1, audience = null, status = null) => {
    try {
      const params = new URLSearchParams();
      params.set('company_id', companyId);
      if (audience) params.set('audience', audience);
      if (status) params.set('status', status);
      const res = await fetch(`/api/notices?${params.toString()}`);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    } catch (e) {
      console.warn('Failed to fetch notices from D1:', e);
      return [];
    }
  },

  createNotice: async (payload) => {
    try {
      const res = await fetch('/api/notices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to create notice');
      }
      return await res.json();
    } catch (e) {
      console.error('Error creating notice in D1:', e);
      throw e;
    }
  },

  updateNotice: async (id, payload) => {
    try {
      const res = await fetch(`/api/notices/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to update notice');
      }
      return await res.json();
    } catch (e) {
      console.error('Error updating notice in D1:', e);
      throw e;
    }
  },

  deleteNotice: async (id) => {
    try {
      const res = await fetch(`/api/notices/${id}`, { method: 'DELETE' });
      if (!res.ok) return false;
      return true;
    } catch (e) {
      console.error('Error deleting notice in D1:', e);
      return false;
    }
  },

  // ─── Tickets API (Cloudflare D1 Table: tickets) ─────────────────────────────
  getTickets: async (companyId = 1, customerId = null, status = null, ticketType = null, search = '') => {
    try {
      const params = new URLSearchParams();
      params.set('company_id', companyId);
      if (customerId) params.set('customer_id', customerId);
      if (status && status !== 'all') params.set('status', status);
      if (ticketType && ticketType !== 'all') params.set('type', ticketType);
      if (search) params.set('search', search);

      const res = await fetch(`/api/tickets?${params.toString()}`);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    } catch (e) {
      console.warn('Failed to fetch tickets from D1:', e);
      return [];
    }
  },

  createTicket: async (payload) => {
    try {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to create ticket');
      }
      return await res.json();
    } catch (e) {
      console.error('Error creating ticket in D1:', e);
      throw e;
    }
  },

  getTicketById: async (id) => {
    try {
      const res = await fetch(`/api/tickets/${id}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      console.error('Error fetching ticket from D1:', e);
      return null;
    }
  },

  updateTicket: async (id, payload) => {
    try {
      const res = await fetch(`/api/tickets/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to update ticket');
      }
      return await res.json();
    } catch (e) {
      console.error('Error updating ticket in D1:', e);
      throw e;
    }
  },

  addTicketReply: async (id, payload) => {
    try {
      const res = await fetch(`/api/tickets/${id}/replies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to add reply');
      }
      return await res.json();
    } catch (e) {
      console.error('Error adding ticket reply in D1:', e);
      throw e;
    }
  },

  deleteTicket: async (id) => {
    try {
      const res = await fetch(`/api/tickets/${id}`, { method: 'DELETE' });
      return res.ok;
    } catch (e) {
      console.error('Error deleting ticket in D1:', e);
      return false;
    }
  },

  // Update company theme and logo in D1
  updateCompanyTheme: async (companyId = 1, { theme_color, logo_url }) => {
    try {
      const res = await fetch(`/api/company/${companyId}/theme`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme_color, logo_url }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // ─── Order Comments (D1 Database Table: order_comments) ───────────────────
  getOrderComments: async (trackingNumber, shipmentId = null, companyId = 1) => {
    try {
      const params = new URLSearchParams();
      if (trackingNumber) params.set('tracking_number', trackingNumber);
      if (shipmentId) params.set('shipment_id', shipmentId);
      params.set('company_id', companyId);
      const res = await fetch(`/api/comments?${params.toString()}`);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data?.comments) ? data.comments : [];
    } catch (e) {
      console.warn('Failed to fetch order comments from D1:', e);
      return [];
    }
  },

  addOrderComment: async (payload) => {
    try {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to post comment');
      }
      return await res.json();
    } catch (e) {
      console.error('Failed to save order comment to D1:', e);
      throw e;
    }
  },

  // Update existing order comment in D1 table 'order_comments'
  updateOrderComment: async (commentId, commentText) => {
    try {
      const res = await fetch(`/api/comments/${commentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(commentId), comment: commentText }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to update comment');
      }
      return await res.json();
    } catch (e) {
      console.error('Failed to update order comment in D1:', e);
      throw e;
    }
  },

  // Delete order comment from D1 table 'order_comments'
  deleteOrderComment: async (commentId) => {
    try {
      const res = await fetch(`/api/comments/${commentId}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to delete comment');
      }
      return await res.json();
    } catch (e) {
      console.error('Failed to delete order comment in D1:', e);
      throw e;
    }
  },

  // Update company in platform endpoint
  updateCompany: async (companyId, payload) => {
    try {
      const res = await fetch(`/api/platform/companies/${companyId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Admin Profile: Fetch admin profile from Cloudflare D1
  getAdminProfile: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/admin/profile?company_id=${companyId}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Admin Profile: Update admin profile in Cloudflare D1
  updateAdminProfile: async (companyId = 1, profileData = {}) => {
    try {
      const res = await fetch(`/api/admin/profile?company_id=${companyId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profileData),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Admin Profile: Change admin password in Cloudflare D1
  changeAdminPassword: async (companyIdOrData = 1, maybeData = {}) => {
    try {
      let companyId = 1;
      let data = {};
      if (typeof companyIdOrData === 'object' && companyIdOrData !== null) {
        data = companyIdOrData;
        companyId = data.company_id || data.companyId || 1;
      } else {
        companyId = companyIdOrData || 1;
        data = maybeData || {};
      }
      const current_password = data.current_password || data.currentPassword || '';
      const new_password = data.new_password || data.newPassword || '';

      const res = await fetch(`/api/admin/change-password?company_id=${companyId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company_id: companyId,
          current_password,
          new_password,
          currentPassword: current_password,
          newPassword: new_password,
        }),
      });
      return await res.json();
    } catch (e) {
      return { error: e.message || 'Network error' };
    }
  },

  // Branch Profile: Change branch password in Cloudflare D1
  changeBranchPassword: async (branchId, { current_password, new_password, currentPassword, newPassword } = {}) => {
    try {
      const cur = current_password || currentPassword || '';
      const nxt = new_password || newPassword || '';
      const res = await fetch('/api/branch/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branch_id: branchId,
          current_password: cur,
          new_password: nxt,
          currentPassword: cur,
          newPassword: nxt,
        }),
      });
      return await res.json();
    } catch (e) {
      return { error: e.message || 'Network error' };
    }
  },

  // Company Roles: Read all roles from D1 table 'company_roles'
  getCompanyRoles: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/company/roles?company_id=${companyId}`);
      if (!res.ok) return [];
      return await res.json();
    } catch (e) {
      return [];
    }
  },

  // Company Roles: Add role to D1 table 'company_roles'
  addCompanyRole: async (arg1 = 1, arg2 = {}) => {
    try {
      const companyId = typeof arg1 === 'object' ? (arg1.company_id || 1) : arg1;
      const roleData = typeof arg1 === 'object' ? arg1 : arg2;
      const res = await fetch(`/api/company/roles?company_id=${companyId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(roleData),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Company Roles: Update role in D1 table 'company_roles'
  updateCompanyRole: async (roleId, roleData = {}) => {
    try {
      const res = await fetch(`/api/company/roles/${roleId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(roleData),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Company Roles: Delete role from D1 table 'company_roles'
  deleteCompanyRole: async (roleId) => {
    try {
      const res = await fetch(`/api/company/roles/${roleId}`, {
        method: 'DELETE',
      });
      if (!res.ok) return false;
      const data = await res.json();
      return Boolean(data.success);
    } catch (e) {
      return false;
    }
  },

  // Company Staff Users: Read all staff from D1 table 'company_users'
  getCompanyUsers: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/company/users?company_id=${companyId}`);
      if (!res.ok) return [];
      return await res.json();
    } catch (e) {
      return [];
    }
  },

  // Company Staff Users: Add staff to D1 table 'company_users'
  addCompanyUser: async (arg1 = 1, arg2 = {}) => {
    try {
      const companyId = typeof arg1 === 'object' ? (arg1.company_id || 1) : arg1;
      const userData = typeof arg1 === 'object' ? arg1 : arg2;
      const res = await fetch(`/api/company/users?company_id=${companyId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Company Staff Users: Update staff in D1 table 'company_users'
  updateCompanyUser: async (userId, userData = {}) => {
    try {
      const res = await fetch(`/api/company/users/${userId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Company Staff Users: Change user password in D1
  changeUserPassword: async (userId, newPassword) => {
    try {
      const res = await fetch(`/api/company/users/${userId}/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ new_password: newPassword }),
      });
      return await res.json();
    } catch (e) {
      return { error: e.message || 'Network error' };
    }
  },

  // Company Staff Users: Delete staff from D1 table 'company_users'
  deleteCompanyUser: async (userId) => {
    try {
      const res = await fetch(`/api/company/users/${userId}`, {
        method: 'DELETE',
      });
      if (!res.ok) return false;
      const data = await res.json();
      return Boolean(data.success);
    } catch (e) {
      return false;
    }
  },

  // COD Settlements: Read settlements from D1 table 'cod_settlements'
  getSettlements: async (companyId = 1, params = {}) => {
    try {
      const sp = new URLSearchParams({ company_id: String(companyId), ...params });
      const res = await fetch(`/api/settlements?${sp.toString()}`);
      if (!res.ok) return [];
      return await res.json();
    } catch (e) {
      return [];
    }
  },

  // COD Settlements: Create settlement and deduct delivery charges in D1
  createSettlement: async (payload = {}) => {
    try {
      const res = await fetch('/api/settlements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // COD Settlement Requests: Vendor Payout Requests & Admin Settlement
  getCodRequests: async (companyId = 1, params = {}) => {
    try {
      const sp = new URLSearchParams({ company_id: String(companyId), ...params });
      const res = await fetch(`/api/cod-requests?${sp.toString()}`);
      if (!res.ok) return [];
      return await res.json();
    } catch (e) {
      return [];
    }
  },

  // FinTech Zero-Leakage Vendor COD Summary & Calculation
  getVendorCodSummary: async (vendorId, companyId = 1) => {
    try {
      const res = await fetch(`/api/vendor/cod/summary?vendor_id=${vendorId}&company_id=${companyId}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to fetch COD summary');
      }
      return await res.json();
    } catch (e) {
      console.warn('getVendorCodSummary error:', e);
      return null;
    }
  },

  // Submit formal COD payout request
  requestVendorCodPayout: async (payload = {}) => {
    try {
      const res = await fetch('/api/vendor/cod/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to submit COD payout request');
      }
      return await res.json();
    } catch (e) {
      throw e;
    }
  },

  // Fetch vendor payout history
  getVendorCodPayoutRequests: async (vendorId, companyId = 1) => {
    try {
      const res = await fetch(`/api/vendor/cod/requests?vendor_id=${vendorId}&company_id=${companyId}`);
      if (!res.ok) return [];
      return await res.json();
    } catch (e) {
      return [];
    }
  },

  // Process payout request by Admin (Approve/Paid or Reject)
  processAdminCodPayoutRequest: async (requestId, payload = {}) => {
    try {
      const res = await fetch(`/api/admin/cod-requests/${requestId}/process`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to process COD payout request');
      }
      return await res.json();
    } catch (e) {
      throw e;
    }
  },

  createCodRequest: async (payload = {}) => {
    try {
      const res = await fetch('/api/cod-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to submit COD request');
      }
      return await res.json();
    } catch (e) {
      throw e;
    }
  },

  settleCodRequest: async (requestId, payload = {}) => {
    try {
      const res = await fetch(`/api/cod-requests/${requestId}/settle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to settle COD request');
      }
      return await res.json();
    } catch (e) {
      throw e;
    }
  },

  rejectCodRequest: async (requestId, payload = {}) => {
    try {
      const res = await fetch(`/api/cod-requests/${requestId}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(typeof payload === 'string' ? { reason: payload } : payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to decline COD request');
      }
      return await res.json();
    } catch (e) {
      throw e;
    }
  },

  // ════════ IRD E-BILLING (TAX INVOICES & ANNEX 8 / 10) ════════
  getInvoices: async (companyId = 1, params = {}) => {
    try {
      const sp = new URLSearchParams({ company_id: String(companyId), ...params });
      const res = await fetch(`/api/invoices?${sp.toString()}`);
      if (!res.ok) return [];
      return await res.json();
    } catch (e) {
      return [];
    }
  },

  createInvoice: async (payload = {}) => {
    try {
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to generate IRD Tax Invoice');
      }
      return await res.json();
    } catch (e) {
      throw e;
    }
  },

  payInvoice: async (invoiceId, payload = {}) => {
    try {
      const res = await fetch(`/api/invoices/${invoiceId}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  cancelInvoice: async (invoiceId, reason = 'Returned / Cancelled') => {
    try {
      const res = await fetch(`/api/invoices/${invoiceId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to issue Credit Note');
      }
      return await res.json();
    } catch (e) {
      throw e;
    }
  },

  getCreditNotes: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/credit-notes?company_id=${companyId}`);
      if (!res.ok) return [];
      return await res.json();
    } catch (e) {
      return [];
    }
  },

  getSalesRegister: async (companyId = 1, fiscalYear = '') => {
    try {
      const sp = new URLSearchParams({ company_id: String(companyId) });
      if (fiscalYear) sp.append('fiscal_year', fiscalYear);
      const res = await fetch(`/api/ebilling/sales-register?${sp.toString()}`);
      if (!res.ok) return [];
      return await res.json();
    } catch (e) {
      return [];
    }
  },

  // Read company settings from D1 table 'setting'
  getSettings: async (companyId) => {
    try {
      const res = await fetch(`/api/setting?company_id=${companyId}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Write company settings to D1 table 'setting'
  saveSettings: async (companyId, settingsPayload) => {
    try {
      const res = await fetch(`/api/setting?company_id=${companyId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: Number(companyId), ...settingsPayload }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Read delivery charges & shipping zones from dedicated D1 tables 'delivery_charge_settings' & 'shipping_zones'
  getDeliveryCharges: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/delivery-charges?company_id=${companyId}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Save delivery charges & shipping zones to dedicated D1 tables 'delivery_charge_settings' & 'shipping_zones'
  saveDeliveryCharges: async (companyId = 1, payload = {}) => {
    try {
      const res = await fetch(`/api/delivery-charges?company_id=${companyId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: Number(companyId), ...payload }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Read shipping zones list from dedicated D1 table 'shipping_zones'
  getShippingZones: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/shipping-zones?company_id=${companyId}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Add shipping zone to D1 table 'shipping_zones'
  addShippingZone: async (payload, companyId = 1) => {
    try {
      const res = await fetch(`/api/shipping-zones?company_id=${companyId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: Number(companyId), ...payload }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Delete shipping zone from D1 table 'shipping_zones'
  deleteShippingZone: async (id, companyId = 1) => {
    try {
      const res = await fetch(`/api/shipping-zones/${id}?company_id=${companyId}`, {
        method: 'DELETE',
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Read shipment status settings from dedicated D1 table 'shipment_status_settings'
  getShipmentStatuses: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/shipment-statuses?company_id=${companyId}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Save shipment status settings to dedicated D1 table 'shipment_status_settings'
  saveShipmentStatuses: async (companyId = 1, statuses = {}) => {
    try {
      const res = await fetch(`/api/shipment-statuses?company_id=${companyId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: Number(companyId), statuses }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Add custom status tag to dedicated D1 table 'shipment_status_settings'
  addCustomShipmentStatus: async (companyId = 1, payload = {}) => {
    try {
      const res = await fetch(`/api/shipment-statuses?company_id=${companyId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: Number(companyId), ...payload }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Update a single status in D1 table 'shipment_status_settings'
  updateShipmentStatusSetting: async (companyId = 1, payload = {}) => {
    try {
      const res = await fetch(`/api/shipment-statuses?company_id=${companyId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: Number(companyId), ...payload }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Delete custom status from dedicated D1 table 'shipment_status_settings'
  deleteCustomShipmentStatus: async (companyId = 1, keyOrId) => {
    try {
      const param = typeof keyOrId === 'number' ? `id=${keyOrId}` : `key=${encodeURIComponent(keyOrId)}`;
      const res = await fetch(`/api/shipment-statuses?company_id=${companyId}&${param}`, {
        method: 'DELETE',
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Reset core shipment status settings to defaults in D1 table 'shipment_status_settings'
  resetShipmentStatuses: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/shipment-statuses/reset?company_id=${companyId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: Number(companyId) }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Fetch joined branches and landmarks for Address Book coverage directory
  getAddressBook: async (companyId = 1, params = {}) => {
    try {
      const qs = new URLSearchParams({ company_id: companyId, ...params }).toString();
      const res = await fetch(`/api/address-book?${qs}`);
      if (!res.ok) return null;
      const data = await res.json();
      return Array.isArray(data?.data) ? data.data : (Array.isArray(data) ? data : []);
    } catch (e) {
      return null;
    }
  },

  // Read landmarks / address landmarks from dedicated Cloudflare D1 table 'landmarks'
  getLandmarks: async (companyId = 1, branchId = null) => {
    try {
      const branchParam = branchId ? `&branch_id=${branchId}` : '';
      const res = await fetch(`/api/landmarks?company_id=${companyId}${branchParam}`);
      if (!res.ok) return null;
      const data = await res.json();
      return Array.isArray(data?.landmarks) ? data.landmarks : [];
    } catch (e) {
      return null;
    }
  },

  // Add landmark to dedicated Cloudflare D1 table 'landmarks'
  addLandmark: async (companyId = 1, { branch_id, name }) => {
    try {
      const res = await fetch(`/api/landmarks?company_id=${companyId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: Number(companyId), branch_id: Number(branch_id), name: (name || '').trim() }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Delete landmark from dedicated Cloudflare D1 table 'landmarks'
  deleteLandmark: async (id, companyId = 1) => {
    try {
      const res = await fetch(`/api/landmarks/${id}?company_id=${companyId}`, {
        method: 'DELETE',
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Get coverage areas for a specific branch from D1 table 'landmarks'
  getCoverageAreas: async (branchId, companyId = 1) => {
    try {
      if (!branchId) return [];
      const res = await fetch(`/api/coverage-areas?branch_id=${branchId}&company_id=${companyId}`);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data?.coverage_areas) ? data.coverage_areas : [];
    } catch (e) {
      return [];
    }
  },

  // Read order types from dedicated D1 table 'order_types'
  getOrderTypes: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/order-types?company_id=${companyId}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Insert order type into D1 table 'order_types'
  addOrderType: async (payload) => {
    try {
      const res = await fetch('/api/order-types', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(typeof payload === 'string' ? { name: payload, company_id: 1 } : payload),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Update order type in D1 table 'order_types'
  updateOrderType: async (id, payload, companyId = 1) => {
    try {
      const res = await fetch(`/api/order-types/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(id), company_id: Number(companyId), ...payload }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Delete order type from D1 table 'order_types'
  deleteOrderType: async (id, companyId = 1) => {
    try {
      const res = await fetch(`/api/order-types/${id}?company_id=${companyId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(id), company_id: Number(companyId) }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Read delivery service types from dedicated D1 table 'delivery_service_types'
  getDeliveryServiceTypes: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/delivery-service-types?company_id=${companyId}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Insert delivery service type into D1 table 'delivery_service_types'
  addDeliveryServiceType: async (payload) => {
    try {
      const res = await fetch('/api/delivery-service-types', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(typeof payload === 'string' ? { name: payload, company_id: 1 } : payload),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Update delivery service type in D1 table 'delivery_service_types'
  updateDeliveryServiceType: async (id, payload, companyId = 1) => {
    try {
      const res = await fetch(`/api/delivery-service-types/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(id), company_id: Number(companyId), ...payload }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Delete delivery service type from D1 table 'delivery_service_types'
  deleteDeliveryServiceType: async (id, companyId = 1) => {
    try {
      const res = await fetch(`/api/delivery-service-types/${id}?company_id=${companyId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(id), company_id: Number(companyId) }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Read product categories from dedicated D1 table 'product_categories'
  getProductCategories: async (companyId = 1, activeOnly = false) => {
    try {
      const res = await fetch(`/api/admin/product-categories?company_id=${companyId}${activeOnly ? '&active_only=1' : ''}`);
      if (!res.ok) {
        // Fallback to /api/product-categories
        const fallbackRes = await fetch(`/api/product-categories?company_id=${companyId}${activeOnly ? '&active_only=1' : ''}`);
        if (!fallbackRes.ok) return null;
        return await fallbackRes.json();
      }
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Insert product category into D1 table 'product_categories'
  addProductCategory: async (payload) => {
    try {
      const res = await fetch('/api/admin/product-categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(typeof payload === 'string' ? { name_en: payload, name: payload, company_id: 1 } : payload),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Update product category in D1 table 'product_categories'
  updateProductCategory: async (id, payload, companyId = 1) => {
    try {
      const res = await fetch(`/api/admin/product-categories/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(id), company_id: Number(companyId), ...payload }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Toggle product category active status
  toggleProductCategoryStatus: async (id, isActive) => {
    try {
      const res = await fetch(`/api/admin/product-categories/${id}/toggle`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: isActive }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Delete product category from D1 table 'product_categories'
  deleteProductCategory: async (id, companyId = 1) => {
    try {
      const res = await fetch(`/api/admin/product-categories/${id}?company_id=${companyId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(id), company_id: Number(companyId) }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Dynamic Category-Wise Delivery Rate Calculator Engine
  calculateShipmentRate: async (params) => {
    try {
      const res = await fetch('/api/shipments/calculate-rate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      console.warn('Error calculating shipment rate:', e);
      return null;
    }
  },

  // Read exchange reasons from D1 table 'exchange_reasons'
  getExchangeReasons: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/exchange-reasons?company_id=${companyId}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Insert exchange reason into D1 table 'exchange_reasons'
  addExchangeReason: async (payload) => {
    try {
      const res = await fetch('/api/exchange-reasons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(typeof payload === 'string' ? { name: payload, company_id: 1 } : payload),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Update exchange reason in D1 table 'exchange_reasons'
  updateExchangeReason: async (id, payload, companyId = 1) => {
    try {
      const res = await fetch(`/api/exchange-reasons/${id}?company_id=${companyId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(id), company_id: Number(companyId), ...payload }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Delete exchange reason from D1 table 'exchange_reasons'
  deleteExchangeReason: async (id, companyId = 1) => {
    try {
      const res = await fetch(`/api/exchange-reasons/${id}?company_id=${companyId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(id), company_id: Number(companyId) }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Read return reasons from D1 table 'return_reasons'
  getReturnReasons: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/return-reasons?company_id=${companyId}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Insert return reason into D1 table 'return_reasons'
  addReturnReason: async (payload) => {
    try {
      const res = await fetch('/api/return-reasons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(typeof payload === 'string' ? { name: payload, company_id: 1 } : payload),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Update return reason in D1 table 'return_reasons'
  updateReturnReason: async (id, payload, companyId = 1) => {
    try {
      const res = await fetch(`/api/return-reasons/${id}?company_id=${companyId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(id), company_id: Number(companyId), ...payload }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Delete return reason from D1 table 'return_reasons'
  deleteReturnReason: async (id, companyId = 1) => {
    try {
      const res = await fetch(`/api/return-reasons/${id}?company_id=${companyId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(id), company_id: Number(companyId) }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Read portal menu settings from D1 table 'portal_menu_settings'
  getPortalMenus: async (companyId = 1, portal = 'all') => {
    try {
      const query = portal && portal !== 'all' ? `?company_id=${companyId}&portal=${portal}` : `?company_id=${companyId}`;
      const res = await fetch(`/api/portal-menus${query}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Toggle single portal menu enable/disable in D1
  togglePortalMenu: async (params, companyId = 1) => {
    try {
      const res = await fetch('/api/portal-menus/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: companyId, ...params }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Batch update portal menu settings in D1
  batchUpdatePortalMenus: async (items, companyId = 1) => {
    try {
      const res = await fetch('/api/portal-menus/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: companyId, items }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Reset portal menu settings in D1 (re-enable all)
  resetPortalMenus: async (portal = 'all', companyId = 1) => {
    try {
      const res = await fetch('/api/portal-menus/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: companyId, portal }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Update specific portal menu item in D1
  updatePortalMenu: async (id, payload, companyId = 1) => {
    try {
      const res = await fetch(`/api/portal-menus/${id}?company_id=${companyId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(id), company_id: Number(companyId), ...payload }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Read vendor types from D1 table 'vendor_types'
  getVendorTypes: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/vendor-types?company_id=${companyId}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Insert vendor type into D1 table 'vendor_types'
  addVendorType: async (payload) => {
    try {
      const res = await fetch('/api/vendor-types', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(typeof payload === 'string' ? { name: payload, company_id: 1 } : payload),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Update vendor type in D1 table 'vendor_types'
  updateVendorType: async (id, payload, companyId = 1) => {
    try {
      const res = await fetch(`/api/vendor-types/${id}?company_id=${companyId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(id), company_id: Number(companyId), ...payload }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Delete vendor type from D1 table 'vendor_types'
  deleteVendorType: async (id, companyId = 1) => {
    try {
      const res = await fetch(`/api/vendor-types/${id}?company_id=${companyId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(id), company_id: Number(companyId) }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Read vendor categories from D1 table 'vendor_categories'
  getVendorCategories: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/vendor-categories?company_id=${companyId}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Insert vendor category into D1 table 'vendor_categories'
  addVendorCategory: async (payload) => {
    try {
      const res = await fetch('/api/vendor-categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(typeof payload === 'string' ? { name: payload, company_id: 1 } : payload),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Update vendor category in D1 table 'vendor_categories'
  updateVendorCategory: async (id, payload, companyId = 1) => {
    try {
      const res = await fetch(`/api/vendor-categories/${id}?company_id=${companyId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(id), company_id: Number(companyId), ...payload }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Delete vendor category from D1 table 'vendor_categories'
  deleteVendorCategory: async (id, companyId = 1) => {
    try {
      const res = await fetch(`/api/vendor-categories/${id}?company_id=${companyId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(id), company_id: Number(companyId) }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Read branches from D1 table 'branches'
  getBranches: async (companyId = 1) => {
    const url = `/api/branches?company_id=${companyId}`;
    return dedupGet(url, async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        return await res.json();
      } catch (e) {
        return null;
      }
    });
  },

  // Write new branch to D1 table 'branches'
  addBranch: async (branchPayload) => {
    try {
      const res = await fetch('/api/branches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(branchPayload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create branch');
      }
      return data;
    } catch (e) {
      console.warn('d1Api.addBranch error:', e.message);
      throw e;
    }
  },

  // Update existing branch in D1 table 'branches'
  updateBranch: async (branchId, branchPayload) => {
    try {
      const res = await fetch(`/api/branches/${branchId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(branchId), ...branchPayload }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update branch');
      }
      return data;
    } catch (e) {
      console.warn('d1Api.updateBranch error:', e.message);
      throw e;
    }
  },

  // Bulk update branch status in D1 table 'branches'
  bulkUpdateBranchStatus: async (branchIds, status, companyId = 1) => {
    try {
      const res = await fetch('/api/branches/bulk-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branch_ids: branchIds,
          status,
          company_id: Number(companyId || 1),
        }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      console.warn('Failed to bulk update branches in D1:', e);
      return null;
    }
  },

  // ── Hierarchy & Nepal 4-Tier Administrative Structure Methods ───────────────
  getBranchTree: async (branchId) => {
    try {
      const res = await fetch(`/api/hierarchy/branches/${branchId}/tree`);
      if (!res.ok) return null;
      const data = await res.json();
      return data.success ? data.tree : null;
    } catch (e) {
      return null;
    }
  },

  getBranchDescendants: async (branchId) => {
    try {
      const res = await fetch(`/api/hierarchy/branches/${branchId}/descendants`);
      if (!res.ok) return [];
      const data = await res.json();
      return data.success ? data.descendants : [];
    } catch (e) {
      return [];
    }
  },

  getBranchAncestors: async (branchId) => {
    try {
      const res = await fetch(`/api/hierarchy/branches/${branchId}/ancestors`);
      if (!res.ok) return [];
      const data = await res.json();
      return data.success ? data.ancestors : [];
    } catch (e) {
      return [];
    }
  },

  getBranchRidersHierarchy: async (branchId) => {
    try {
      const res = await fetch(`/api/hierarchy/branches/${branchId}/riders`);
      if (!res.ok) return [];
      const data = await res.json();
      return data.success ? data.riders : [];
    } catch (e) {
      return [];
    }
  },

  getBranchVendorsHierarchy: async (branchId) => {
    try {
      const res = await fetch(`/api/hierarchy/branches/${branchId}/vendors`);
      if (!res.ok) return [];
      const data = await res.json();
      return data.success ? data.vendors : [];
    } catch (e) {
      return [];
    }
  },

  getGeoProvinces: async () => {
    try {
      const res = await fetch('/api/hierarchy/geo/provinces');
      if (!res.ok) return [];
      const data = await res.json();
      return data.success ? data.provinces : [];
    } catch (e) {
      return [];
    }
  },

  getGeoDistricts: async (provinceId = null) => {
    try {
      const url = '/api/hierarchy/geo/districts' + (provinceId ? `?province_id=${provinceId}` : '');
      const res = await fetch(url);
      if (!res.ok) return [];
      const data = await res.json();
      return data.success ? data.districts : [];
    } catch (e) {
      return [];
    }
  },

  getGeoLocalLevels: async (districtId = null) => {
    try {
      const url = '/api/hierarchy/geo/local-levels' + (districtId ? `?district_id=${districtId}` : '');
      const res = await fetch(url);
      if (!res.ok) return [];
      const data = await res.json();
      return data.success ? data.local_levels : [];
    } catch (e) {
      return [];
    }
  },

  // Read riders from D1 table 'riders'
  getRiders: async (companyId = 1, branchId = null) => {
    try {
      const url = `/api/riders?company_id=${companyId}` + (branchId ? `&branch_id=${branchId}` : '');
      const res = await fetch(url);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Write new rider to D1 table 'riders'
  addRider: async (riderPayload) => {
    try {
      const res = await fetch('/api/riders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(riderPayload),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Update existing rider in D1 table 'riders'
  updateRider: async (riderId, riderPayload) => {
    try {
      const res = await fetch(`/api/riders/${riderId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(riderId), ...riderPayload }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Read vendors from D1 table 'vendors'
  getVendors: async (companyId = 1, branchId = null) => {
    try {
      const url = `/api/vendors?company_id=${companyId}` + (branchId ? `&branch_id=${branchId}` : '');
      const res = await fetch(url);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Write new vendor to D1 table 'vendors'
  addVendor: async (vendorPayload) => {
    try {
      const res = await fetch('/api/vendors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(vendorPayload),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Update existing vendor in D1 table 'vendors'
  updateVendor: async (vendorId, vendorPayload) => {
    try {
      const res = await fetch(`/api/vendors/${vendorId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(vendorId), ...vendorPayload }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        return { success: false, locked: Boolean(data?.locked), error: data?.error || `Server error (${res.status})` };
      }
      return data || { success: true };
    } catch (e) {
      return { success: false, error: e?.message || 'Network error' };
    }
  },

  // Vendor Edit Requests (Branch -> Admin approval workflow for verified vendors)
  getVendorEditRequests: async ({ companyId = 1, branchId = null, vendorId = null, status = '' } = {}) => {
    try {
      const sp = new URLSearchParams();
      sp.set('company_id', String(companyId || 1));
      if (branchId) sp.set('branch_id', String(branchId));
      if (vendorId) sp.set('vendor_id', String(vendorId));
      if (status) sp.set('status', status);
      const res = await fetch(`/api/vendor-edit-requests?${sp.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { success: false, requests: [], pending_count: 0, error: data?.error || `HTTP ${res.status}` };
      return data;
    } catch (e) {
      return { success: false, requests: [], pending_count: 0, error: e?.message || 'Network error' };
    }
  },

  createVendorEditRequest: async (payload) => {
    try {
      const res = await fetch('/api/vendor-edit-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { success: false, error: data?.error || `Server error (${res.status})` };
      return data;
    } catch (e) {
      return { success: false, error: e?.message || 'Network error' };
    }
  },

  reviewVendorEditRequest: async (requestId, payload) => {
    try {
      const res = await fetch(`/api/vendor-edit-requests/${encodeURIComponent(requestId)}/review`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { success: false, error: data?.error || `Server error (${res.status})` };
      return data;
    } catch (e) {
      return { success: false, error: e?.message || 'Network error' };
    }
  },

  // Generic verify / approve entity in D1
  verifyEntity: async (type, id, verified = true, status = verified ? 'verified' : 'rejected') => {
    try {
      const endpoint = type === 'branch' ? 'branches' : type === 'rider' ? 'riders' : 'vendors';
      const body = {
        id: Number(id),
        verified: !!verified,
        verification_status: status,
      };
      if (type === 'rider') {
        body.active = !!verified;
        body.status = verified ? 'available' : 'rejected';
      } else {
        body.status = verified ? 'active' : 'rejected';
      }
      const res = await fetch(`/api/${endpoint}/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Read shipments from D1 table 'shipments'
  getNextTrackingNumber: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/next-tracking-number?company_id=${companyId}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  checkOrderSequence: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/check-order-sequence?company_id=${companyId}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  resequenceOrderIds: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/resequence-order-ids`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: companyId }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  getVendorWiseReport: async (companyId = 1, filters = {}) => {
    try {
      const params = new URLSearchParams({ company_id: String(companyId) });
      if (filters.branch_id) params.set('branch_id', String(filters.branch_id));
      if (filters.vendor_id) params.set('vendor_id', String(filters.vendor_id));
      if (filters.status) params.set('status', String(filters.status));
      if (filters.start_date) params.set('start_date', String(filters.start_date));
      if (filters.end_date) params.set('end_date', String(filters.end_date));
      const res = await fetch(`/api/vendor-wise-report?${params.toString()}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Public Order Tracking via D1
  trackOrder: async (query, companyId = 1) => {
    try {
      const clean = encodeURIComponent((query || '').trim());
      const res = await fetch(`/api/track?query=${clean}&company_id=${companyId}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return { found: false, error: err.message || err.error || 'Parcel not found' };
      }
      return await res.json();
    } catch (e) {
      return { found: false, error: e.message };
    }
  },

  getShipments: async (companyId = 1, filters = {}) => {
    let url = `/api/shipments?company_id=${companyId}`;
    if (filters.branch_id) url += `&branch_id=${filters.branch_id}`;
    if (filters.customer_id) url += `&customer_id=${filters.customer_id}`;
    if (filters.courier_id) url += `&courier_id=${filters.courier_id}`;
    if (filters.tracking_number) url += `&tracking_number=${filters.tracking_number}`;
    if (filters.client_type) url += `&client_type=${encodeURIComponent(filters.client_type)}`;
    if (filters.refresh_live) url += `&refresh_live=1`;

    return dedupGet(url, async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) return null;
        const data = await res.json();
        return Array.isArray(data) ? data : null;
      } catch (e) {
        return null;
      }
    });
  },

  // Write new shipment to D1 table 'shipments'
  addShipment: async (shipmentPayload) => {
    try {
      const payload = {
        ...shipmentPayload,
        client_type: shipmentPayload.client_type || (shipmentPayload.customer_id ? 'vendor' : 'walk_in'),
      };
      const res = await fetch('/api/shipments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        return {
          success: false,
          status: res.status,
          ...(json || {}),
          error: json?.error || `Failed to create shipment (HTTP ${res.status})`,
        };
      }
      return json;
    } catch (e) {
      return { success: false, error: e?.message || 'Network error creating shipment' };
    }
  },

  // Quick-update Third-Party Courier Order ID / Handover link in D1
  updateThirdPartyLink: async (shipmentId, payload = {}) => {
    try {
      const res = await fetch(`/api/admin/orders/${shipmentId}/third-party-link`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      console.error('Failed to update third-party link:', e);
      return { success: false, error: e.message };
    }
  },

  // Update existing shipment in D1 table 'shipments'
  updateShipment: async (shipmentId, updates) => {
    try {
      const res = await fetch(`/api/shipments/${shipmentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(shipmentId), ...updates }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Update shipment status with event log in D1
  updateShipmentStatus: async (shipmentId, status, notes = '', location = '') => {
    try {
      const res = await fetch(`/api/shipments/${shipmentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: Number(shipmentId),
          status,
          notes,
          location,
        }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Assign rider in D1
  assignRider: async (shipmentId, courierId, riderName = '') => {
    try {
      const res = await fetch(`/api/shipments/${shipmentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: Number(shipmentId),
          courier_id: courierId ? Number(courierId) : null,
          status: 'assigned',
          notes: `Assigned to rider ${riderName || ('ID ' + courierId)}.`,
        }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Forward shipment to next branch (transit hub or final destination) in D1
  // IMPORTANT: Never overwrite the shipment's final destination_branch_id when routing via a transit hub!
  forwardShipment: async (shipmentId, nextBranchId, branchName = '', options = {}) => {
    try {
      const nextId = Number(nextBranchId);
      const finalDestId = options?.finalDestId ? Number(options.finalDestId) : null;
      const finalDestName = options?.finalDestName || '';
      const isTransitHop = Boolean(finalDestId && finalDestId !== nextId);
      const forwardNote = isTransitHop
        ? `Forwarded via transit hub ${branchName || nextId} toward destination ${finalDestName || `Branch #${finalDestId}`} — in transit.`
        : `Forwarded to destination branch ${branchName || nextId} — in transit.`;

      const payload = {
        id: Number(shipmentId),
        current_branch_id: nextId,
        received_by_destination: false,
        courier_id: null,
        status: 'in_transit',
        location: branchName || null,
        notes: forwardNote,
        event: {
          status: 'in_transit',
          location: branchName || null,
          notes: forwardNote,
        },
      };

      // Only set destination_branch_id if the shipment did not already have a final destination
      if (!finalDestId) {
        payload.destination_branch_id = nextId;
      }

      const res = await fetch(`/api/shipments/${shipmentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // Delete shipment from D1
  deleteShipment: async (shipmentId) => {
    try {
      const res = await fetch(`/api/shipments/${shipmentId}`, {
        method: 'DELETE',
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  // 9. Branch Reports API
  getBranchReports: async (companyId, filters = {}) => {
    try {
      const params = new URLSearchParams({ company_id: String(companyId || 1) });
      if (filters.branch_id) params.append('branch_id', String(filters.branch_id));
      if (filters.date) params.append('date', String(filters.date));
      if (filters.period) params.append('period', String(filters.period));
      const res = await fetch(`/api/branch-reports?${params.toString()}`);
      if (!res.ok) return [];
      return await res.json();
    } catch (e) {
      console.warn('Failed to fetch branch reports from D1:', e);
      return [];
    }
  },

  saveBranchReports: async (companyId, reports) => {
    try {
      const res = await fetch(`/api/branch-reports?company_id=${companyId || 1}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company_id: Number(companyId || 1),
          reports: Array.isArray(reports) ? reports : [reports],
        }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      console.warn('Failed to save branch reports to D1:', e);
      return null;
    }
  },

  updateBranchReport: async (reportId, updates) => {
    try {
      const res = await fetch(`/api/branch-reports/${reportId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      console.warn('Failed to update branch report in D1:', e);
      return null;
    }
  },

  deleteBranchReport: async (reportId) => {
    try {
      const res = await fetch(`/api/branch-reports/${reportId}`, {
        method: 'DELETE',
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      console.warn('Failed to delete branch report from D1:', e);
      return null;
    }
  },

  // 10. Vendor Customers API (D1 table: vendor_customers)
  getVendorCustomers: async (vendorId, companyId = 1, search = '') => {
    try {
      const params = new URLSearchParams({
        company_id: String(companyId || 1),
      });
      if (vendorId && vendorId !== 'all' && vendorId !== 'null' && vendorId !== 'undefined') {
        params.append('vendor_id', String(vendorId));
      }
      if (search && search.trim()) params.append('search', search.trim());
      const res = await fetch(`/api/vendor-customers?${params.toString()}`);
      if (!res.ok) return [];
      return await res.json();
    } catch (e) {
      console.warn('Failed to fetch vendor customers from D1:', e);
      return [];
    }
  },

  getCustomerTrustStats: async (phone, companyId = 1) => {
    try {
      if (!phone || !phone.trim()) return null;
      const params = new URLSearchParams({
        company_id: String(companyId || 1),
        phone: phone.trim(),
      });
      const res = await fetch(`/api/vendor-customers?${params.toString()}`);
      if (!res.ok) return null;
      const list = await res.json();
      if (Array.isArray(list) && list.length > 0) {
        return list[0];
      }
      return null;
    } catch (e) {
      console.warn('Failed to fetch customer trust stats from D1:', e);
      return null;
    }
  },

  addVendorCustomer: async (payload) => {
    try {
      const res = await fetch('/api/vendor-customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      console.warn('Failed to save vendor customer to D1:', e);
      return null;
    }
  },

  updateVendorCustomer: async (id, payload) => {
    try {
      const res = await fetch(`/api/vendor-customers/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      console.warn('Failed to update vendor customer on D1:', e);
      return null;
    }
  },

  deleteVendorCustomer: async (id) => {
    try {
      const res = await fetch(`/api/vendor-customers/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      console.warn('Failed to delete vendor customer from D1:', e);
      return null;
    }
  },

  // 11. Vendor Orders API (D1 table: vendor_order)
  getVendorOrders: async (vendorId = null, companyId = 1, filters = {}) => {
    try {
      const params = new URLSearchParams({
        company_id: String(companyId || 1),
      });
      if (vendorId) params.append('vendor_id', String(vendorId));
      if (filters.status && filters.status !== 'all') params.append('status', filters.status);
      if (filters.tracking_number) params.append('tracking_number', filters.tracking_number);
      if (filters.refresh_live) params.append('refresh_live', '1');
      const res = await fetch(`/api/vendor-orders?${params.toString()}`);
      if (!res.ok) return [];
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    } catch (e) {
      console.warn('Failed to fetch vendor orders from D1:', e);
      return [];
    }
  },

  getAllVendorOrders: async (companyId = 1, filters = {}) => {
    return d1Api.getVendorOrders(null, companyId, filters);
  },

  addVendorOrder: async (payload) => {
    try {
      const res = await fetch('/api/vendor-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      console.warn('Failed to save vendor order to D1:', e);
      return null;
    }
  },

  updateVendorOrder: async (id, payload) => {
    try {
      const res = await fetch(`/api/vendor-orders/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      console.warn('Failed to update vendor order on D1:', e);
      return null;
    }
  },

  deleteVendorOrder: async (id) => {
    try {
      const res = await fetch(`/api/vendor-orders/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      console.warn('Failed to delete vendor order from D1:', e);
      return null;
    }
  },

  // 12. Pickup Requests API (D1 table: pickup_requests) - 5-Step Lifecycle
  getPickupRequests: async (companyId = 1, filters = {}) => {
    try {
      const params = new URLSearchParams({
        company_id: String(companyId || 1),
      });
      if (filters.vendor_id) params.append('vendor_id', String(filters.vendor_id));
      if (filters.branch_id) params.append('branch_id', String(filters.branch_id));
      if (filters.courier_id) params.append('courier_id', String(filters.courier_id));
      if (filters.status && filters.status !== 'all') params.append('status', filters.status);

      const res = await fetch(`/api/pickup-requests?${params.toString()}`);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    } catch (e) {
      console.warn('Failed to fetch pickup requests from D1:', e);
      return [];
    }
  },

  createPickupRequest: async (payload) => {
    try {
      const res = await fetch('/api/pickup-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to create pickup request');
      }
      return await res.json();
    } catch (e) {
      console.warn('Failed to create pickup request on D1:', e);
      throw e;
    }
  },

  acceptPickupRequest: async (requestId, acceptedBy = 'Branch Admin') => {
    try {
      const res = await fetch(`/api/pickup-requests/${requestId}/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accepted_by: acceptedBy }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      console.warn('Failed to accept pickup request on D1:', e);
      return null;
    }
  },

  assignPickupRider: async (requestId, courierId, riderName = '', riderPhone = '', branchName = '') => {
    try {
      const res = await fetch(`/api/pickup-requests/${requestId}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courier_id: Number(courierId),
          courier_name: riderName,
          courier_phone: riderPhone,
          branch_name: branchName,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `HTTP ${res.status}: Failed to assign pickup rider`);
      }
      return data;
    } catch (e) {
      console.warn('Failed to assign pickup rider on D1:', e);
      throw e;
    }
  },

  confirmRiderPickup: async (requestId, notes = '', riderName = '') => {
    try {
      const res = await fetch(`/api/pickup-requests/${requestId}/pickup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          notes,
          rider_name: riderName,
        }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      console.warn('Failed to mark pickup on D1:', e);
      return null;
    }
  },

  receivePickupAtBranch: async (requestId, branchId, branchName = '') => {
    try {
      const res = await fetch(`/api/pickup-requests/${requestId}/receive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branch_id: branchId ? Number(branchId) : null,
          branch_name: branchName,
        }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      console.warn('Failed to receive pickup at branch on D1:', e);
      return null;
    }
  },

  // 13. Notifications API (D1 table: notifications)
  getNotifications: async (companyId = 1, targetType = 'admin', targetId = null) => {
    try {
      const params = new URLSearchParams({ company_id: String(companyId || 1), target_type: targetType });
      if (targetId) params.append('target_id', String(targetId));
      const res = await fetch(`/api/notifications?${params.toString()}`);
      if (!res.ok) return { notifications: [], unread_count: 0 };
      return await res.json();
    } catch (e) {
      return { notifications: [], unread_count: 0 };
    }
  },

  markNotificationRead: async (companyId = 1, notificationId = null, targetType = null, targetId = null) => {
    try {
      await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: companyId, id: notificationId, target_type: targetType, target_id: targetId }),
      });
    } catch (e) {}
  },

  // 14. Security & Force Logout API (D1 tables: system_security_settings & force_logout_events)
  getSecuritySettings: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/security-settings?company_id=${companyId}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  updateSecuritySettings: async (settings = {}) => {
    try {
      const res = await fetch('/api/security-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  triggerForceLogout: async ({ company_id = 1, target = 'all', reason = '', triggered_by = 'Super Administrator' } = {}) => {
    try {
      const res = await fetch('/api/security/force-logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id, target, reason, triggered_by }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP ${res.status}`);
      }
      return await res.json();
    } catch (e) {
      return { error: e.message || 'Failed to trigger force logout' };
    }
  },

  getForceLogoutHistory: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/security/force-logout-history?company_id=${companyId}`);
      if (!res.ok) return { events: [] };
      return await res.json();
    } catch (e) {
      return { events: [] };
    }
  },

  // Bulk Import Batches from D1
  getBulkImportBatches: async (vendorId, companyId = 1) => {
    try {
      let url = `/api/bulk-import-batches?company_id=${companyId}`;
      if (vendorId) url += `&vendor_id=${vendorId}`;
      const res = await fetch(url);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    } catch (e) {
      console.warn('Failed to fetch bulk import batches:', e);
      return [];
    }
  },

  createBulkImportBatch: async (batchData = {}) => {
    try {
      const res = await fetch('/api/bulk-import-batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(batchData),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `HTTP ${res.status}`);
      }
      return await res.json();
    } catch (e) {
      console.error('Failed to create bulk import batch:', e);
      throw e;
    }
  },

  // ════════ VENDOR WALLET & BALANCE LOAD (D1) ════════
  getVendorWallet: async (companyId = 1, vendorId) => {
    try {
      const sp = new URLSearchParams({ company_id: String(companyId) });
      if (vendorId) sp.append('vendor_id', String(vendorId));
      const res = await fetch(`/api/wallet?${sp.toString()}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      console.warn('Failed to fetch vendor wallet:', e);
      return null;
    }
  },

  getAllWallets: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/wallet?company_id=${companyId}`);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    } catch (e) {
      console.warn('Failed to fetch all wallets:', e);
      return [];
    }
  },

  getWalletTransactions: async (companyId = 1, filters = {}) => {
    try {
      const sp = new URLSearchParams({ company_id: String(companyId) });
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '' && v !== 'all') {
          sp.append(k, String(v));
        }
      });
      const res = await fetch(`/api/wallet/transactions?${sp.toString()}`);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    } catch (e) {
      console.warn('Failed to fetch wallet transactions:', e);
      return [];
    }
  },

  getWalletLoadRequests: async (companyId = 1, filters = {}) => {
    try {
      const sp = new URLSearchParams({ company_id: String(companyId) });
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '' && v !== 'all') {
          sp.append(k, String(v));
        }
      });
      const res = await fetch(`/api/wallet/load-requests?${sp.toString()}`);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    } catch (e) {
      console.warn('Failed to fetch wallet load requests:', e);
      return [];
    }
  },

  submitWalletLoadRequest: async (payload = {}) => {
    try {
      const res = await fetch('/api/wallet/load-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to submit load request');
      return data;
    } catch (e) {
      console.error('Error submitting wallet load request:', e);
      throw e;
    }
  },

  approveWalletLoadRequest: async (payload = {}) => {
    try {
      const res = await fetch('/api/wallet/load-request/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to approve load request');
      return data;
    } catch (e) {
      console.error('Error approving wallet load request:', e);
      throw e;
    }
  },

  rejectWalletLoadRequest: async (payload = {}) => {
    try {
      const res = await fetch('/api/wallet/load-request/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to reject load request');
      return data;
    } catch (e) {
      console.error('Error rejecting wallet load request:', e);
      throw e;
    }
  },

  directLoadWalletBalance: async (payload = {}) => {
    try {
      const res = await fetch('/api/wallet/direct-load', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to load balance');
      return data;
    } catch (e) {
      console.error('Error in direct load wallet balance:', e);
      throw e;
    }
  },

  deductWalletDeliveryFee: async (payload = {}) => {
    try {
      const res = await fetch('/api/wallet/deduct-fee', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to deduct fee');
      return data;
    } catch (e) {
      console.error('Error deducting delivery fee:', e);
      throw e;
    }
  },

  syncDeliveredCodWallet: async (companyId = 1, vendorId = null) => {
    try {
      const res = await fetch('/api/wallet/sync-cod', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: Number(companyId), vendor_id: vendorId ? Number(vendorId) : null }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      console.warn('Error syncing delivered COD to wallet:', e);
      return null;
    }
  },

  getWalletPaymentSettings: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/wallet/payment-settings?company_id=${companyId}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      console.warn('Failed to fetch wallet payment settings:', e);
      return { success: false, settings: null };
    }
  },

  saveWalletPaymentSettings: async (payload = {}) => {
    try {
      const res = await fetch('/api/wallet/payment-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      return data;
    } catch (e) {
      console.error('Error saving wallet payment settings:', e);
      throw e;
    }
  },

  // ===================== SMS GATEWAY (SMSsarara) =====================
  getSmsSettings: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/sms/settings?company_id=${companyId}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      console.warn('Failed to fetch SMS settings:', e);
      return { success: false, settings: null };
    }
  },

  getSmsCreditBalance: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/sms/credit?company_id=${companyId}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      console.warn('Failed to fetch SMS credit balance:', e);
      return { success: false, credits: null };
    }
  },

  saveSmsSettings: async (payload = {}) => {
    try {
      const res = await fetch('/api/sms/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      return data;
    } catch (e) {
      console.error('Error saving SMS settings:', e);
      throw e;
    }
  },

  sendSms: async (payload = {}) => {
    try {
      const res = await fetch('/api/sms/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      return data;
    } catch (e) {
      console.error('Error sending SMS:', e);
      return { success: false, error: e.message };
    }
  },

  sendTestSms: async (payload = {}) => {
    try {
      const res = await fetch('/api/sms/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      return data;
    } catch (e) {
      console.error('Error sending test SMS:', e);
      return { success: false, error: e.message };
    }
  },

  getSmsLogs: async (params = {}) => {
    try {
      const query = new URLSearchParams(params).toString();
      const res = await fetch(`/api/sms/logs?${query}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      console.warn('Failed to fetch SMS logs:', e);
      return { success: false, logs: [] };
    }
  },

  requestSmsOtp: async (mobile, companyId = 1) => {
    try {
      const res = await fetch('/api/sms/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile, company_id: companyId }),
      });
      return await res.json();
    } catch (e) {
      console.error('Error requesting OTP:', e);
      return { success: false, error: e.message };
    }
  },

  verifySmsOtp: async (mobile, code, companyId = 1) => {
    try {
      const res = await fetch('/api/sms/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile, code, company_id: companyId }),
      });
      return await res.json();
    } catch (e) {
      console.error('Error verifying OTP:', e);
      return { success: false, error: e.message };
    }
  },

  // ════════ VENDOR SMS SERVICE (WITH WALLET BALANCE) ════════
  getVendorSmsHistory: async (vendorId, companyId = 1, search = '') => {
    try {
      const sp = new URLSearchParams({
        company_id: String(companyId || 1),
        vendor_id: String(vendorId || 0),
      });
      if (search && search.trim()) sp.append('search', search.trim());
      const res = await fetch(`/api/vendor/sms/history?${sp.toString()}`);
      if (!res.ok) return { success: false, logs: [], stats: { total_sent: 0, total_spent_rs: 0, wallet_balance: 0, rate_per_sms: 1.6 } };
      return await res.json();
    } catch (e) {
      console.warn('Failed to fetch vendor SMS history:', e);
      return { success: false, logs: [], stats: { total_sent: 0, total_spent_rs: 0, wallet_balance: 0, rate_per_sms: 1.6 } };
    }
  },

  sendVendorSms: async (payload = {}) => {
    try {
      const res = await fetch('/api/vendor/sms/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `HTTP ${res.status}: Failed to send SMS`);
      }
      return data;
    } catch (e) {
      console.error('Error sending vendor SMS:', e);
      throw e;
    }
  },

  // ==========================================
  // GPS TRACKING SYSTEM METHODS
  // ==========================================

  sendRiderGpsPing: async (pingData) => {
    try {
      const res = await fetch('/api/rider/gps/ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pingData),
      });
      return await res.json();
    } catch (e) {
      console.error('Error sending GPS ping:', e);
      return { success: false, error: e.message };
    }
  },

  getLiveGpsFleet: async (params = {}) => {
    try {
      const cleanParams = new URLSearchParams();
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '' && val !== 'all' && val !== 'undefined') {
          cleanParams.append(key, val);
        }
      });
      const query = cleanParams.toString();
      const res = await fetch(`/api/admin/gps/live${query ? `?${query}` : ''}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching live fleet GPS:', e);
      return { success: false, live_riders: [], error: e.message };
    }
  },

  getShipmentGpsRoute: async (shipmentId) => {
    try {
      const res = await fetch(`/api/admin/gps/shipment-route?shipment_id=${encodeURIComponent(shipmentId)}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching shipment GPS route:', e);
      return { success: false, waypoints: [], error: e.message };
    }
  },

  getRiderGpsHistory: async (params = {}) => {
    try {
      const cleanParams = new URLSearchParams();
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '' && val !== 'all' && val !== 'undefined') {
          cleanParams.append(key, val);
        }
      });
      const query = cleanParams.toString();
      const res = await fetch(`/api/admin/gps/rider-history${query ? `?${query}` : ''}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching rider GPS history:', e);
      return { success: false, breadcrumbs: [], error: e.message };
    }
  },

  getGpsSettings: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/admin/gps/settings?company_id=${companyId}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching GPS settings:', e);
      return { success: false, error: e.message };
    }
  },

  saveGpsSettings: async (settings) => {
    try {
      const res = await fetch('/api/admin/gps/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      return await res.json();
    } catch (e) {
      console.error('Error saving GPS settings:', e);
      return { success: false, error: e.message };
    }
  },

  runGpsCleanup: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/admin/gps/cleanup?company_id=${companyId}`, {
        method: 'POST',
      });
      return await res.json();
    } catch (e) {
      console.error('Error running GPS cleanup:', e);
      return { success: false, error: e.message };
    }
  },

  // ─── NCM (Nepal Can Move) 3PL Webhook Integration ────────────────────────
  getNcmSettings: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/admin/settings/ncm?company_id=${companyId}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching NCM settings:', e);
      return { success: false, error: e.message };
    }
  },

  saveNcmSettings: async (settings) => {
    try {
      const res = await fetch('/api/admin/settings/ncm', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      return await res.json();
    } catch (e) {
      console.error('Error saving NCM settings:', e);
      return { success: false, error: e.message };
    }
  },

  regenerateNcmToken: async (companyId = 1) => {
    try {
      const res = await fetch('/api/admin/settings/ncm/regenerate-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: companyId }),
      });
      return await res.json();
    } catch (e) {
      console.error('Error regenerating NCM token:', e);
      return { success: false, error: e.message };
    }
  },

  getNcmLogs: async (params = {}) => {
    try {
      const query = new URLSearchParams(params).toString();
      const res = await fetch(`/api/admin/ncm/logs${query ? `?${query}` : ''}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching NCM logs:', e);
      return { success: false, logs: [], error: e.message };
    }
  },

  getNcmComments: async (params = {}) => {
    try {
      const query = new URLSearchParams(params).toString();
      const res = await fetch(`/api/admin/ncm/comments${query ? `?${query}` : ''}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching NCM comments:', e);
      return { success: false, comments: [], error: e.message };
    }
  },

  updateNcmCommentStatus: async (id, followupStatus) => {
    try {
      const res = await fetch('/api/admin/ncm/comments/status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, followup_status: followupStatus }),
      });
      return await res.json();
    } catch (e) {
      console.error('Error updating NCM comment status:', e);
      return { success: false, error: e.message };
    }
  },

  registerNcmWebhookRemote: async (companyId = 1) => {
    try {
      const res = await fetch('/api/admin/ncm/register-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: companyId }),
      });
      return await res.json();
    } catch (e) {
      console.error('Error registering NCM remote webhook:', e);
      return { success: false, error: e.message };
    }
  },

  // ════════ COMMISSION DISTRIBUTION & MULTI-TIER WALLETS (D1) ════════
  getCommissionSettings: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/admin/settings/commission-distribution?company_id=${companyId}`);
      if (!res.ok) {
        // Fallback to alias if needed
        const fallbackRes = await fetch(`/api/admin/commission/settings?company_id=${companyId}`);
        return await fallbackRes.json();
      }
      return await res.json();
    } catch (e) {
      console.error('Error fetching commission settings:', e);
      return { success: false, error: e.message };
    }
  },

  saveCommissionSettings: async (payload = {}) => {
    try {
      const res = await fetch('/api/admin/settings/commission-distribution', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      console.error('Error saving commission settings:', e);
      return { success: false, error: e.message };
    }
  },

  getShipmentCommissionLedger: async (shipmentId) => {
    try {
      const res = await fetch(`/api/admin/shipments/${shipmentId}/commission-ledger`);
      if (!res.ok) return { success: false, ledger: null };
      return await res.json();
    } catch (e) {
      console.error('Error fetching shipment commission ledger:', e);
      return { success: false, ledger: null, error: e.message };
    }
  },

  recalculateShipmentCommission: async (shipmentId, companyId = 1) => {
    try {
      const res = await fetch(`/api/admin/shipments/${shipmentId}/calculate-commission?company_id=${companyId}`, {
        method: 'POST',
      });
      return await res.json();
    } catch (e) {
      console.error('Error recalculating commission:', e);
      return { success: false, error: e.message };
    }
  },

  getCommissionWallets: async (params = {}) => {
    try {
      const cleanParams = new URLSearchParams();
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '' && val !== 'all' && val !== 'ALL') {
          cleanParams.append(key, val);
        }
      });
      const query = cleanParams.toString();
      const res = await fetch(`/api/admin/commission/wallets${query ? `?${query}` : ''}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching commission wallets:', e);
      return { success: false, wallets: [], summary: {}, error: e.message };
    }
  },

  getCommissionWalletTransactions: async (walletId, params = {}) => {
    try {
      const query = new URLSearchParams(params).toString();
      const res = await fetch(`/api/admin/commission/wallet/${walletId}/transactions${query ? `?${query}` : ''}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching wallet transactions:', e);
      return { success: false, transactions: [], error: e.message };
    }
  },

  recordCommissionPayout: async (payload = {}) => {
    try {
      const res = await fetch('/api/admin/commission/wallet/payout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      console.error('Error recording commission payout:', e);
      return { success: false, error: e.message };
    }
  },

  syncDeliveredCommissions: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/admin/commission/sync-delivered?company_id=${companyId}`, {
        method: 'POST',
      });
      return await res.json();
    } catch (e) {
      console.error('Error syncing delivered commissions:', e);
      return { success: false, error: e.message };
    }
  },

  getBranchCommissionWallet: async (branchId, companyId = 1) => {
    try {
      const res = await fetch(`/api/branch/commission/wallet?branch_id=${branchId}&company_id=${companyId}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching branch commission wallet:', e);
      return { success: false, error: e.message };
    }
  },

  // ════════ THREE-BUCKET BRANCH WALLET & LEDGER APIs (D1) ════════
  getBranchThreeBucketWallet: async (branchId, companyId = 1) => {
    try {
      const res = await fetch(`/api/branch/wallet?branch_id=${branchId}&company_id=${companyId}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching three-bucket branch wallet:', e);
      return { success: false, error: e.message };
    }
  },

  getBranchWalletTransactions: async (branchId, filters = {}) => {
    try {
      const sp = new URLSearchParams({ branch_id: String(branchId) });
      Object.entries(filters || {}).forEach(([k, v]) => {
        if (v !== undefined && v !== null && String(v).trim() !== '' && v !== 'ALL') {
          sp.append(k, String(v));
        }
      });
      const res = await fetch(`/api/branch/wallet/transactions?${sp.toString()}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching branch wallet transactions:', e);
      return { success: false, transactions: [], error: e.message };
    }
  },

  syncBranchWalletDelivered: async (branchId, companyId = 1, actor = 'BRANCH_WALLET_SYNC') => {
    try {
      const res = await fetch('/api/branch/wallet/sync-delivered', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ branch_id: branchId, company_id: companyId, actor }),
      });
      return await res.json();
    } catch (e) {
      console.error('Error syncing branch wallet delivered commissions:', e);
      return { success: false, error: e.message };
    }
  },

  getBranchEarningsReport: async (branchId, companyId = 1, filters = {}) => {
    try {
      const sp = new URLSearchParams({
        branch_id: String(branchId),
        company_id: String(companyId),
      });
      Object.entries(filters || {}).forEach(([k, v]) => {
        if (v !== undefined && v !== null && String(v).trim() !== '' && v !== 'ALL') {
          sp.append(k, String(v));
        }
      });
      const res = await fetch(`/api/branch/wallet/earnings-report?${sp.toString()}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching branch earnings report:', e);
      return { success: false, rows: [], summary: {}, error: e.message };
    }
  },

  transferBranchEarningToWallet: async (payload = {}) => {
    try {
      const res = await fetch('/api/branch/wallet/transfer-to-wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      console.error('Error transferring branch earnings to operational wallet:', e);
      return { success: false, error: e.message };
    }
  },

  requestBranchEarningPayout: async (payload = {}) => {
    try {
      const res = await fetch('/api/branch/wallet/payout-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      console.error('Error requesting branch earning payout:', e);
      return { success: false, error: e.message };
    }
  },

  getAdminBranchWallets: async (companyId = 1, { search = '', lowSecurityOnly = false } = {}) => {
    try {
      const sp = new URLSearchParams({ company_id: String(companyId) });
      if (search && search.trim()) sp.append('search', search.trim());
      if (lowSecurityOnly) sp.append('low_security_only', '1');
      const res = await fetch(`/api/admin/branches/wallets?${sp.toString()}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching admin branch wallets:', e);
      return { success: false, wallets: [], summary: {}, payout_requests: [], error: e.message };
    }
  },

  adjustAdminBranchWallet: async (branchId, payload = {}) => {
    try {
      const res = await fetch(`/api/admin/branches/${branchId}/wallet/adjust`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      console.error('Error adjusting branch wallet:', e);
      return { success: false, error: e.message };
    }
  },

  processBranchPayoutRequest: async (requestId, payload = {}) => {
    try {
      const res = await fetch(`/api/admin/branches/payout-requests/${requestId}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      console.error('Error processing branch payout request:', e);
      return { success: false, error: e.message };
    }
  },

  requestBranchWalletLoad: async (payload = {}) => {
    try {
      const res = await fetch('/api/branch/wallet/load-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      console.error('Error submitting branch load balance request:', e);
      return { success: false, error: e.message };
    }
  },

  processBranchWalletLoadRequest: async (requestId, payload = {}) => {
    try {
      const res = await fetch(`/api/admin/branches/load-requests/${requestId}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      console.error('Error processing branch load balance request:', e);
      return { success: false, error: e.message };
    }
  },

  // ════════ DUAL-BALANCE VENDOR SYSTEM APIs (Wallet Balance + COD Balance, D1) ════════
  getVendorDualBalances: async (vendorId, companyId = 1) => {
    try {
      const res = await fetch(`/api/vendor/balances?vendor_id=${vendorId}&company_id=${companyId}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching vendor dual balances:', e);
      return { success: false, error: e.message };
    }
  },

  getVendorDualBalanceLedger: async (vendorId, filters = {}) => {
    try {
      const sp = new URLSearchParams({ vendor_id: String(vendorId) });
      Object.entries(filters || {}).forEach(([k, v]) => {
        if (v !== undefined && v !== null && String(v).trim() !== '' && v !== 'ALL') {
          sp.append(k, String(v));
        }
      });
      const res = await fetch(`/api/vendor/balances/ledger?${sp.toString()}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching vendor balance ledger:', e);
      return { success: false, entries: [], error: e.message };
    }
  },

  transferVendorCodToWallet: async (payload = {}) => {
    try {
      const res = await fetch('/api/vendor/balances/transfer-cod-to-wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      console.error('Error transferring vendor COD to wallet:', e);
      return { success: false, error: e.message };
    }
  },

  requestVendorCodSettlement: async (payload = {}) => {
    try {
      const res = await fetch('/api/vendor/cod/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      console.error('Error requesting vendor COD settlement:', e);
      return { success: false, error: e.message };
    }
  },

  getAdminVendorDualBalances: async (companyId = 1, { search = '' } = {}) => {
    try {
      const sp = new URLSearchParams({ company_id: String(companyId) });
      if (search && search.trim()) sp.append('search', search.trim());
      const res = await fetch(`/api/admin/vendors/balances?${sp.toString()}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching admin vendor dual balances:', e);
      return { success: false, vendors: [], summary: {}, cod_requests: [], error: e.message };
    }
  },

  adminVendorWalletTopup: async (vendorId, payload = {}) => {
    try {
      const res = await fetch(`/api/admin/vendors/${vendorId}/wallet-topup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      console.error('Error topping up vendor wallet:', e);
      return { success: false, error: e.message };
    }
  },

  adminProcessVendorCodRequest: async (requestId, payload = {}) => {
    try {
      const res = await fetch(`/api/admin/cod-requests/${requestId}/process`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      console.error('Error processing vendor COD request:', e);
      return { success: false, error: e.message };
    }
  },

  // ════════ ADMIN & BRANCH REAL-TIME CHAT APIs (Cloudflare D1) ════════
  getChatConfig: async (companyId = 1, { branchId = null, role = '' } = {}) => {
    try {
      const sp = new URLSearchParams({ company_id: String(companyId) });
      if (branchId) sp.append('branch_id', String(branchId));
      if (role) sp.append('role', String(role));
      const res = await fetch(`/api/chat/config?${sp.toString()}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching chat config:', e);
      return {
        success: false,
        is_chat_enabled: true,
        allow_order_tagging: true,
        allow_branch_attachments: false,
        polling_interval_seconds: 5,
        unread_count: 0,
        branch_unread_count: 0,
        admin_unread_count: 0,
      };
    }
  },

  updateAdminChatConfig: async (payload = {}, companyId = 1) => {
    try {
      const res = await fetch(`/api/admin/settings/chat?company_id=${companyId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: Number(companyId), ...payload }),
      });
      return await res.json();
    } catch (e) {
      console.error('Error updating chat settings:', e);
      return { success: false, error: e.message };
    }
  },

  getAdminChatConversations: async (companyId = 1, { search = '' } = {}) => {
    try {
      const sp = new URLSearchParams({ company_id: String(companyId) });
      if (search && search.trim()) sp.append('search', search.trim());
      const res = await fetch(`/api/admin/chat/conversations?${sp.toString()}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching admin chat conversations:', e);
      return { success: false, conversations: [], total_admin_unread: 0, error: e.message };
    }
  },

  getChatMessages: async (branchId, { companyId = 1, afterId = 0, viewerRole = '', markRead = false, limit = 100 } = {}) => {
    try {
      const sp = new URLSearchParams({
        company_id: String(companyId),
        after_id: String(afterId || 0),
        limit: String(limit || 100),
      });
      if (viewerRole) sp.append('viewer_role', viewerRole);
      if (markRead) sp.append('mark_read', '1');
      const res = await fetch(`/api/chat/conversations/${branchId}/messages?${sp.toString()}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching chat messages:', e);
      return { success: false, messages: [], error: e.message };
    }
  },

  sendChatMessage: async (branchId, payload = {}) => {
    try {
      const res = await fetch(`/api/chat/conversations/${branchId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        return {
          success: false,
          status: res.status,
          ...(json || {}),
          error: json?.error || `Failed to send message (HTTP ${res.status})`,
        };
      }
      return json;
    } catch (e) {
      console.error('Error sending chat message:', e);
      return { success: false, error: e.message };
    }
  },

  markChatConversationRead: async (branchId, { companyId = 1, viewerRole = 'ADMIN' } = {}) => {
    try {
      const res = await fetch(`/api/chat/conversations/${branchId}/mark-read`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: Number(companyId), viewer_role: viewerRole }),
      });
      return await res.json();
    } catch (e) {
      console.error('Error marking chat read:', e);
      return { success: false, error: e.message };
    }
  },

  // Lightweight Branch Online Presence heartbeat & explicit offline signal
  pingBranchPresence: async ({ branchId, companyId = 1, activeUserName = null, force = false } = {}) => {
    if (!branchId) return { success: false };
    try {
      const res = await fetch('/api/branch/presence/ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branch_id: Number(branchId),
          company_id: Number(companyId || 1),
          active_user_name: activeUserName || null,
          force: Boolean(force),
        }),
      });
      return await res.json().catch(() => ({ success: res.ok }));
    } catch {
      return { success: false };
    }
  },

  markBranchOffline: async ({ branchId, companyId = 1, useBeacon = false } = {}) => {
    if (!branchId) return { success: false };
    const payload = JSON.stringify({
      branch_id: Number(branchId),
      company_id: Number(companyId || 1),
    });
    if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      try {
        const blob = new Blob([payload], { type: 'application/json' });
        navigator.sendBeacon('/api/branch/presence/offline', blob);
        return { success: true };
      } catch {}
    }
    try {
      const res = await fetch('/api/branch/presence/offline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: payload,
      });
      return await res.json().catch(() => ({ success: res.ok }));
    } catch {
      return { success: false };
    }
  },

  // ════════ PUBLIC WEBSITE & FRONTEND SETTINGS APIs (Cloudflare D1) ════════
  getPublicSiteConfig: async () => {
    try {
      const res = await fetch('/api/public/site-config');
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  getPublicBranches: async ({ companyId = 1, q = '', province = '', limit = 48 } = {}) => {
    try {
      const sp = new URLSearchParams({ company_id: String(companyId), limit: String(limit) });
      if (q && q.trim()) sp.append('q', q.trim());
      if (province && province !== 'all') sp.append('province', province);
      const res = await fetch(`/api/public/branches?${sp.toString()}`);
      if (!res.ok) return { success: false, branches: [] };
      return await res.json();
    } catch {
      return { success: false, branches: [] };
    }
  },

  getPublicRates: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/public/rates?company_id=${companyId}`);
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  trackPublicOrder: async (orderId) => {
    try {
      const res = await fetch(`/api/public/track?order_id=${encodeURIComponent(String(orderId || '').trim())}`);
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.found) {
        return {
          found: false,
          status: res.status,
          error: json?.error || 'Order not found. Please check your Order ID / AWB number.',
        };
      }
      return json;
    } catch (e) {
      return { found: false, error: e.message || 'Network error while tracking order.' };
    }
  },

  getAdminFrontendSettings: async () => {
    try {
      const res = await fetch('/api/admin/settings/frontend');
      return await res.json();
    } catch (e) {
      return { success: false, error: e.message };
    }
  },

  updateAdminFrontendSettings: async (payload = {}) => {
    try {
      const res = await fetch('/api/admin/settings/frontend', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      return { success: false, error: e.message };
    }
  },

  getRiderCommissionWallet: async (riderId, companyId = 1) => {
    try {
      const res = await fetch(`/api/rider/commission/wallet?rider_id=${riderId}&company_id=${companyId}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching rider commission wallet:', e);
      return { success: false, error: e.message };
    }
  },

  // =========================================================================
  // Trash, Soft-Delete, Restore & Permanent Purge APIs (Cloudflare D1)
  // =========================================================================
  softDeleteRecord: async (entity, id, { reason = '', adminId = '1', force = false, companyId = 1 } = {}) => {
    try {
      const res = await fetch(`/api/admin/${entity}/${id}/soft-delete?company_id=${companyId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, admin_id: adminId, force }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          success: false,
          blocked: Boolean(data.blocked),
          error: data.error || `Failed to move ${entity} to trash (Status: ${res.status})`,
          dependencies: data.dependencies,
        };
      }
      return data;
    } catch (e) {
      console.error(`Error soft-deleting ${entity}:`, e);
      return { success: false, error: e.message };
    }
  },

  getTrashRecords: async (entity, { search = '', page = 1, limit = 50, companyId = 1 } = {}) => {
    try {
      const params = new URLSearchParams({
        company_id: String(companyId),
        page: String(page),
        limit: String(limit),
      });
      if (search && search.trim()) {
        params.append('search', search.trim());
      }
      const res = await fetch(`/api/admin/trash/${entity}?${params.toString()}`);
      if (!res.ok) {
        return { success: false, total: 0, records: [] };
      }
      return await res.json();
    } catch (e) {
      console.error(`Error fetching trash for ${entity}:`, e);
      return { success: false, total: 0, records: [], error: e.message };
    }
  },

  getTrashStats: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/admin/trash/stats?company_id=${companyId}`);
      if (!res.ok) return { success: false, counts: { branches: 0, riders: 0, vendors: 0, shipments: 0, orders: 0, total: 0 } };
      return await res.json();
    } catch (e) {
      console.error('Error fetching trash stats:', e);
      return { success: false, counts: { branches: 0, riders: 0, vendors: 0, shipments: 0, orders: 0, total: 0 } };
    }
  },

  restoreTrashRecord: async (entity, backupId, companyId = 1) => {
    try {
      const res = await fetch(`/api/admin/trash/${entity}/${backupId}/restore?company_id=${companyId}`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { success: false, error: data.error || 'Failed to restore record from trash' };
      }
      return data;
    } catch (e) {
      console.error(`Error restoring ${entity} #${backupId}:`, e);
      return { success: false, error: e.message };
    }
  },

  permanentDeleteTrashRecord: async (entity, backupId, companyId = 1) => {
    try {
      const res = await fetch(`/api/admin/trash/${entity}/${backupId}/permanent?company_id=${companyId}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { success: false, error: data.error || 'Failed to permanently delete record' };
      }
      return data;
    } catch (e) {
      console.error(`Error permanently deleting ${entity} #${backupId}:`, e);
      return { success: false, error: e.message };
    }
  },

  bulkTrashAction: async (entity, action, backupIds, companyId = 1) => {
    try {
      const res = await fetch(`/api/admin/trash/${entity}/bulk-action?company_id=${companyId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, backup_ids: backupIds }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { success: false, error: data.error || 'Failed to execute bulk trash action' };
      }
      return data;
    } catch (e) {
      console.error(`Error executing bulk trash action on ${entity}:`, e);
      return { success: false, error: e.message };
    }
  },

  // ════════ ISOLATED INTERNATIONAL COURIER APIs (Cloudflare D1 `intl_*`) ════════
  getIntlCountries: async (companyId = 1, includeInactive = false) => {
    try {
      const sp = new URLSearchParams({ company_id: String(companyId) });
      if (includeInactive) sp.append('include_inactive', '1');
      const res = await fetch(`/api/intl/countries?${sp.toString()}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching international countries:', e);
      return { success: false, countries: [], error: e.message };
    }
  },

  calculateIntlRate: async (payload = {}) => {
    try {
      const res = await fetch('/api/intl/calculate-rate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      console.error('Error calculating international rate:', e);
      return { success: false, error: e.message };
    }
  },

  createIntlShipment: async (payload = {}) => {
    try {
      const res = await fetch('/api/intl/shipments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      console.error('Error creating international shipment:', e);
      return { success: false, error: e.message };
    }
  },

  getIntlShipments: async (companyId = 1, filters = {}) => {
    try {
      const sp = new URLSearchParams({ company_id: String(companyId) });
      if (filters.source_portal && filters.source_portal !== 'ALL') sp.append('source_portal', filters.source_portal);
      if (filters.origin_branch_id) sp.append('origin_branch_id', String(filters.origin_branch_id));
      if (filters.vendor_id) sp.append('vendor_id', String(filters.vendor_id));
      if (filters.status && filters.status !== 'ALL') sp.append('status', filters.status);
      if (filters.country_code && filters.country_code !== 'ALL') sp.append('country_code', filters.country_code);
      if (filters.search) sp.append('search', filters.search);
      if (filters.limit) sp.append('limit', String(filters.limit));
      const res = await fetch(`/api/intl/shipments?${sp.toString()}`);
      return await res.json();
    } catch (e) {
      console.error('Error listing international shipments:', e);
      return { success: false, shipments: [], summary: {}, error: e.message };
    }
  },

  getIntlShipmentDetail: async (awb, companyId = 1) => {
    try {
      const res = await fetch(`/api/intl/shipments/${encodeURIComponent(awb)}?company_id=${companyId}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching international shipment detail:', e);
      return { success: false, found: false, error: e.message };
    }
  },

  updateIntlShipmentStatus: async (awb, payload = {}) => {
    try {
      const res = await fetch(`/api/intl/shipments/${encodeURIComponent(awb)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      console.error('Error updating international shipment status:', e);
      return { success: false, error: e.message };
    }
  },

  getAdminIntlCountries: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/admin/intl/countries?company_id=${companyId}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching admin intl countries:', e);
      return { success: false, countries: [], error: e.message };
    }
  },

  saveAdminIntlCountry: async (payload = {}) => {
    try {
      const res = await fetch('/api/admin/intl/countries', {
        method: payload.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      console.error('Error saving admin intl country:', e);
      return { success: false, error: e.message };
    }
  },

  getAdminIntlRates: async (companyId = 1) => {
    try {
      const res = await fetch(`/api/admin/intl/rates?company_id=${companyId}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching admin intl rates:', e);
      return { success: false, rates: [], error: e.message };
    }
  },

  saveAdminIntlRate: async (payload = {}) => {
    try {
      const res = await fetch('/api/admin/intl/rates', {
        method: payload.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      console.error('Error saving admin intl rate:', e);
      return { success: false, error: e.message };
    }
  },

  // ════════ ADMIN ALL-SHIPMENTS COMMENTS, DETAILS & TRACKING VIEW (D1) ════════
  getAdminShipmentComments: async (filters = {}) => {
    try {
      const sp = new URLSearchParams();
      Object.entries(filters || {}).forEach(([k, v]) => {
        if (v !== undefined && v !== null && String(v).trim() !== '' && v !== 'ALL') {
          sp.append(k, String(v));
        }
      });
      const res = await fetch(`/api/admin/shipments/comments?${sp.toString()}`);
      return await res.json();
    } catch (e) {
      console.error('Error fetching admin shipment comments:', e);
      return { success: false, comments: [], summary: {}, error: e.message };
    }
  },

  postShipmentComment: async (shipmentIdOrCode, payload = {}) => {
    try {
      const res = await fetch(`/api/shipments/${encodeURIComponent(String(shipmentIdOrCode))}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      console.error('Error posting shipment comment:', e);
      return { success: false, error: e.message };
    }
  },

  updateAdminShipmentComment: async (commentId, payload = {}) => {
    try {
      const res = await fetch(`/api/admin/shipments/comments/${commentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e) {
      console.error('Error updating admin shipment comment:', e);
      return { success: false, error: e.message };
    }
  },

  deleteAdminShipmentComment: async (commentId, actor = 'Admin') => {
    try {
      const res = await fetch(
        `/api/admin/shipments/comments/${commentId}?actor=${encodeURIComponent(actor)}`,
        { method: 'DELETE' }
      );
      return await res.json();
    } catch (e) {
      console.error('Error deleting admin shipment comment:', e);
      return { success: false, error: e.message };
    }
  },

  getAdminShipmentDetails: async (shipmentIdOrCode, companyId = 1) => {
    try {
      const res = await fetch(
        `/api/admin/shipments/${encodeURIComponent(String(shipmentIdOrCode))}/details?company_id=${companyId}`
      );
      return await res.json();
    } catch (e) {
      console.error('Error fetching admin shipment details:', e);
      return { success: false, error: e.message };
    }
  },

  getAdminShipmentTracking: async (shipmentIdOrCode, companyId = 1, refresh = true) => {
    try {
      const res = await fetch(
        `/api/admin/shipments/${encodeURIComponent(String(shipmentIdOrCode))}/tracking?company_id=${companyId}&refresh=${refresh ? '1' : '0'}`
      );
      return await res.json();
    } catch (e) {
      console.error('Error fetching admin shipment tracking:', e);
      return { success: false, error: e.message };
    }
  },

  appendAdminShipmentTrackingEvent: async (shipmentIdOrCode, payload = {}) => {
    try {
      const res = await fetch(
        `/api/admin/shipments/${encodeURIComponent(String(shipmentIdOrCode))}/tracking`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      return await res.json();
    } catch (e) {
      console.error('Error appending shipment tracking event:', e);
      return { success: false, error: e.message };
    }
  },
};

export default d1Api;

