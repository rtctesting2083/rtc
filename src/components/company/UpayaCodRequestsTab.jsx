import React, { useState, useEffect, useMemo } from 'react';
import {
  Wallet,
  RefreshCw,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  ExternalLink,
  FileText,
  Send,
  Search,
  Building2,
  X,
  AlertTriangle,
  Edit2,
  Ban,
  Eye,
} from 'lucide-react';
import { upayaApi } from '../../integrations/upaya/upayaApi';
import { getUpayaStatusMeta } from '../../integrations/upaya/types';

const BANK_STORAGE_KEY = 'rtc_upaya_cod_bank_details';

function loadSavedBankDetails() {
  try {
    const raw = localStorage.getItem(BANK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        bank_name: parsed.bank_name || '',
        bank_branch: parsed.bank_branch || '',
        account_holder_name: parsed.account_holder_name || 'R.T.C. Courier Pvt. Ltd.',
        account_number: parsed.account_number || '',
      };
    }
  } catch {}
  return {
    bank_name: '',
    bank_branch: '',
    account_holder_name: 'R.T.C. Courier Pvt. Ltd.',
    account_number: '',
  };
}

function getCodReqStatusMeta(status) {
  switch (String(status || '').toLowerCase()) {
    case 'settled':
      return { label: 'Settled', bg: '#dcfce7', color: '#15803d', border: '#86efac' };
    case 'in_review':
      return { label: 'In Review', bg: '#e0f2fe', color: '#0369a1', border: '#7dd3fc' };
    case 'cancelled':
      return { label: 'Cancelled', bg: '#f1f5f9', color: '#64748b', border: '#cbd5e1' };
    default:
      return { label: 'Requested', bg: '#fef3c7', color: '#b45309', border: '#fde68a' };
  }
}

export function UpayaCodRequestsTab({
  onToast,
  onTrackOrder,
  onSummaryChange,
  isPrepaidAccount = false,
}) {
  const [loading, setLoading] = useState(true);
  const [syncingStatus, setSyncingStatus] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const [dashboard, setDashboard] = useState({
    environment: 'PRODUCTION',
    portalUrl: 'https://portal.upaya.com.np',
    summary: {
      eligibleOrderCount: 0,
      totalUnsettledDeliveredCount: 0,
      eligibleGrossCod: 0,
      eligibleServiceCharge: 0,
      eligibleNetReceivable: 0,
      inTransitOrderCount: 0,
      inTransitCod: 0,
      pendingRequestCount: 0,
      pendingRequestedGrossCod: 0,
      pendingRequestedAmount: 0,
      settledRequestCount: 0,
      totalSettledAmount: 0,
      settledOnUpayaCount: 0,
      settledOnUpayaNet: 0,
    },
    eligibleOrders: [],
    allCodOrders: [],
    requests: [],
  });

  // Order Selection State
  const [orderViewMode, setOrderViewMode] = useState('eligible'); // 'eligible' | 'all'
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedCodes, setSelectedCodes] = useState([]);

  // Request Form State
  const [manualMode, setManualMode] = useState(false);
  const [manualCodAmount, setManualCodAmount] = useState('');
  const [manualServiceCharge, setManualServiceCharge] = useState('');
  const [bankDetails, setBankDetails] = useState(loadSavedBankDetails);
  const [upayaTicketRef, setUpayaTicketRef] = useState('');
  const [notes, setNotes] = useState('');
  const [notifyViaComments, setNotifyViaComments] = useState(false);

  // History State
  const [historyFilter, setHistoryFilter] = useState('all');
  const [editingTicketId, setEditingTicketId] = useState(null);
  const [editingTicketVal, setEditingTicketVal] = useState('');

  // Ticket Summary Preview Modal
  const [ticketModalData, setTicketModalData] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);

  const copyText = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2200);
  };

  const loadDashboard = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await upayaApi.getCodRequests();
      if (res) {
        setDashboard({
          environment: res.environment || 'PRODUCTION',
          portalUrl: res.portalUrl || 'https://portal.upaya.com.np',
          summary: res.summary || dashboard.summary,
          eligibleOrders: res.eligibleOrders || [],
          allCodOrders: res.allCodOrders || [],
          requests: res.requests || [],
        });
        if (onSummaryChange && res.summary) {
          onSummaryChange(res.summary);
        }
        // Auto-clean selected codes that are no longer selectable
        const selectableSet = new Set(
          (res.allCodOrders || [])
            .filter((o) => !o.is_settled && !o.open_request_code)
            .map((o) => o.tracking_code)
        );
        setSelectedCodes((prev) => prev.filter((c) => selectableSet.has(c)));
      }
    } catch (err) {
      onToast?.('error', 'Failed to load Upaya COD requests: ' + err.message, 0);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  // Persist bank details locally for convenience
  const updateBankField = (field, value) => {
    setBankDetails((prev) => {
      const next = { ...prev, [field]: value };
      try {
        localStorage.setItem(BANK_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Sync live codSettlementStatus from Upaya
  const handleSyncCodStatuses = async () => {
    setSyncingStatus(true);
    try {
      const res = await upayaApi.syncCodStatuses(30);
      await loadDashboard(true);
      const settledInfo =
        res.autoSettledRequests && res.autoSettledRequests.length > 0
          ? ` Auto-marked Settled: ${res.autoSettledRequests.join(', ')}.`
          : '';
      onToast?.(
        'success',
        `Synced ${res.syncedCount} of ${res.totalChecked} Upaya COD orders.${settledInfo}`
      );
    } catch (err) {
      onToast?.('error', 'Failed to sync COD status from Upaya: ' + err.message, 0);
    } finally {
      setSyncingStatus(false);
    }
  };

  // Orders shown in left table
  const visibleOrders = useMemo(() => {
    const base = orderViewMode === 'eligible' ? dashboard.eligibleOrders : dashboard.allCodOrders;
    const q = orderSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (o) =>
        String(o.tracking_code || '').toLowerCase().includes(q) ||
        String(o.order_reference_id || '').toLowerCase().includes(q) ||
        String(o.receiver_name || '').toLowerCase().includes(q) ||
        String(o.current_status || '').toLowerCase().includes(q)
    );
  }, [dashboard, orderViewMode, orderSearch]);

  const selectableVisibleOrders = useMemo(
    () => visibleOrders.filter((o) => !o.is_settled && !o.open_request_code),
    [visibleOrders]
  );

  const allVisibleSelected =
    selectableVisibleOrders.length > 0 &&
    selectableVisibleOrders.every((o) => selectedCodes.includes(o.tracking_code));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      const visibleSet = new Set(selectableVisibleOrders.map((o) => o.tracking_code));
      setSelectedCodes((prev) => prev.filter((c) => !visibleSet.has(c)));
    } else {
      const next = new Set(selectedCodes);
      selectableVisibleOrders.forEach((o) => next.add(o.tracking_code));
      setSelectedCodes(Array.from(next));
      setManualMode(false);
    }
  };

  const toggleOrderSelection = (trackingCode) => {
    setManualMode(false);
    setSelectedCodes((prev) =>
      prev.includes(trackingCode)
        ? prev.filter((c) => c !== trackingCode)
        : [...prev, trackingCode]
    );
  };

  // Computed totals for currently selected orders
  const selectedOrderObjects = useMemo(() => {
    const set = new Set(selectedCodes);
    return dashboard.allCodOrders.filter((o) => set.has(o.tracking_code));
  }, [dashboard.allCodOrders, selectedCodes]);

  const selectionTotals = useMemo(() => {
    if (manualMode && selectedOrderObjects.length === 0) {
      const gross = Math.max(0, Number(manualCodAmount) || 0);
      const charge = Math.max(0, Number(manualServiceCharge) || 0);
      return {
        count: 0,
        gross,
        charge,
        net: Math.max(0, gross - charge),
      };
    }
    const gross = selectedOrderObjects.reduce((s, o) => s + (Number(o.cod_amount) || 0), 0);
    const charge = selectedOrderObjects.reduce((s, o) => s + (Number(o.service_charge) || 0), 0);
    const net = selectedOrderObjects.reduce((s, o) => s + (Number(o.net_receivable) || 0), 0);
    return {
      count: selectedOrderObjects.length,
      gross,
      charge,
      net,
    };
  }, [selectedOrderObjects, manualMode, manualCodAmount, manualServiceCharge]);

  // Submit COD Request
  const handleCreateRequest = async (e) => {
    e.preventDefault();
    if (!manualMode && selectedCodes.length === 0) {
      onToast?.('error', 'Select at least one delivered COD order (or switch to Manual Amount).');
      return;
    }
    if (manualMode && selectedCodes.length === 0 && (!Number(manualCodAmount) || Number(manualCodAmount) <= 0)) {
      onToast?.('error', 'Please enter a valid Gross COD Amount.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        tracking_codes: manualMode && selectedCodes.length === 0 ? [] : selectedCodes,
        manual_cod_amount: manualMode && selectedCodes.length === 0 ? Number(manualCodAmount) : undefined,
        manual_service_charge: manualMode && selectedCodes.length === 0 ? Number(manualServiceCharge || 0) : undefined,
        bank_name: bankDetails.bank_name,
        bank_branch: bankDetails.bank_branch,
        account_holder_name: bankDetails.account_holder_name,
        account_number: bankDetails.account_number,
        upaya_ticket_ref: upayaTicketRef,
        notes,
        notify_via_comments: notifyViaComments,
      };

      const res = await upayaApi.createCodRequest(payload);
      setSelectedCodes([]);
      setUpayaTicketRef('');
      setNotes('');
      setManualCodAmount('');
      setManualServiceCharge('');
      setManualMode(false);
      await loadDashboard(true);

      const commentMsg =
        res.commentNotifications && res.commentNotifications.attempted > 0
          ? ` Sent Upaya order comment on ${res.commentNotifications.succeeded}/${res.commentNotifications.attempted} orders.`
          : '';
      onToast?.(
        'success',
        `COD Request ${res.request?.request_code || ''} created!${commentMsg} Copy the formatted summary to raise your Upaya settlement ticket.`
      );

      if (res.request) {
        setTicketModalData({
          request_code: res.request.request_code,
          ticket_summary_text: res.ticketSummaryText || res.request.ticket_summary_text,
          net_receivable_amount: res.request.net_receivable_amount,
          order_count: res.request.order_count,
        });
      }
    } catch (err) {
      onToast?.('error', 'Failed to create COD request: ' + err.message, 0);
    } finally {
      setSubmitting(false);
    }
  };

  // Update Request Status
  const handleUpdateStatus = async (reqRow, nextStatus) => {
    setUpdatingId(reqRow.id);
    try {
      await upayaApi.updateCodRequest(reqRow.id, { status: nextStatus });
      await loadDashboard(true);
      onToast?.('success', `COD Request ${reqRow.request_code} marked as ${getCodReqStatusMeta(nextStatus).label}.`);
    } catch (err) {
      onToast?.('error', 'Failed to update status: ' + err.message, 0);
    } finally {
      setUpdatingId(null);
    }
  };

  // Save Ticket Reference inline
  const handleSaveTicketRef = async (reqId) => {
    setUpdatingId(reqId);
    try {
      await upayaApi.updateCodRequest(reqId, { upaya_ticket_ref: editingTicketVal });
      setEditingTicketId(null);
      await loadDashboard(true);
      onToast?.('success', 'Upaya Ticket reference saved.');
    } catch (err) {
      onToast?.('error', 'Failed to save ticket ref: ' + err.message, 0);
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredRequests = useMemo(() => {
    if (historyFilter === 'all') return dashboard.requests;
    return dashboard.requests.filter((r) => r.status === historyFilter);
  }, [dashboard.requests, historyFilter]);

  const { summary } = dashboard;

  if (loading) {
    return (
      <div className="upaya-card" style={{ textAlign: 'center', padding: '48px 20px', color: '#64748b' }}>
        <RefreshCw className="animate-spin" size={24} style={{ margin: '0 auto 10px', color: '#dc2626' }} />
        <div style={{ fontWeight: 600, fontSize: '13.5px' }}>Loading Upaya COD Settlement Ledger...</div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Prepaid Notice */}
      {isPrepaidAccount && (
        <div className="upaya-alert upaya-alert-info" style={{ marginBottom: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <AlertTriangle size={17} />
            <span>
              <strong>Prepaid Account Mode is ON:</strong> New orders send <code>cod_amount = 0</code>. Existing COD orders dispatched previously can still be settled and tracked here.
            </span>
          </div>
        </div>
      )}

      {/* ── COD SUMMARY KPI STRIP ── */}
      <div className="upaya-kpi-grid" style={{ marginBottom: 0 }}>
        <div className="upaya-kpi-card" style={{ cursor: 'default' }}>
          <div className="upaya-kpi-icon" style={{ background: '#f0fdf4', color: '#16a34a' }}>
            <Wallet size={21} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="upaya-kpi-label">Ready to Request (Net)</div>
            <div className="upaya-kpi-value" style={{ color: '#15803d' }}>
              NPR {Number(summary.eligibleNetReceivable || 0).toLocaleString()}
            </div>
            <div className="upaya-kpi-sub">
              {summary.eligibleOrderCount} delivered · Gross NPR {Number(summary.eligibleGrossCod || 0).toLocaleString()}
            </div>
          </div>
        </div>

        <div className="upaya-kpi-card" style={{ cursor: 'default' }}>
          <div className="upaya-kpi-icon" style={{ background: '#eff6ff', color: '#0284c7' }}>
            <Clock size={21} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="upaya-kpi-label">In-Transit COD</div>
            <div className="upaya-kpi-value">
              NPR {Number(summary.inTransitCod || 0).toLocaleString()}
            </div>
            <div className="upaya-kpi-sub">
              {summary.inTransitOrderCount} active COD orders
            </div>
          </div>
        </div>

        <div className="upaya-kpi-card" style={{ cursor: 'default' }}>
          <div className="upaya-kpi-icon" style={{ background: '#fffbeb', color: '#d97706' }}>
            <FileText size={21} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="upaya-kpi-label">Pending Requests</div>
            <div className="upaya-kpi-value" style={{ color: '#b45309' }}>
              NPR {Number(summary.pendingRequestedAmount || 0).toLocaleString()}
            </div>
            <div className="upaya-kpi-sub">
              {summary.pendingRequestCount} open settlement batch{summary.pendingRequestCount === 1 ? '' : 'es'}
            </div>
          </div>
        </div>

        <div className="upaya-kpi-card" style={{ cursor: 'default' }}>
          <div className="upaya-kpi-icon" style={{ background: '#f0fdf4', color: '#15803d' }}>
            <CheckCircle2 size={21} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="upaya-kpi-label">Total Settled</div>
            <div className="upaya-kpi-value">
              NPR {Number(summary.totalSettledAmount || summary.settledOnUpayaNet || 0).toLocaleString()}
            </div>
            <div className="upaya-kpi-sub">
              {summary.settledRequestCount} batch{summary.settledRequestCount === 1 ? '' : 'es'} · {summary.settledOnUpayaCount} Upaya settled
            </div>
          </div>
        </div>
      </div>

      {/* ── ACTION BANNER & UPAYA PORTAL SHORTCUT ── */}
      <div
        className="upaya-card"
        style={{
          padding: '16px 20px',
          background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px',
        }}
      >
        <div style={{ maxWidth: '680px' }}>
          <div style={{ fontWeight: 800, fontSize: '14px', color: '#0f172a', marginBottom: '3px' }}>
            How Upaya COD Settlement Works (Client API v1)
          </div>
          <div style={{ fontSize: '12.5px', color: '#475569', lineHeight: 1.5 }}>
            Upaya settles collected COD minus delivery charges via Support Tickets and exposes live settlement status via{' '}
            <code>codSettlementStatus</code>. Select delivered orders below to generate a batch COD Request, copy the ticket text for Upaya Portal, and sync live settlement status anytime.
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleSyncCodStatuses}
            disabled={syncingStatus}
            className="upaya-btn upaya-btn-blue upaya-btn-sm"
          >
            <RefreshCw className={syncingStatus ? 'animate-spin' : ''} size={14} />
            <span>{syncingStatus ? 'Syncing with Upaya...' : 'Sync Live COD Status'}</span>
          </button>
          <a
            href={dashboard.portalUrl || 'https://portal.upaya.com.np'}
            target="_blank"
            rel="noopener noreferrer"
            className="upaya-btn upaya-btn-secondary upaya-btn-sm"
            style={{ textDecoration: 'none' }}
          >
            <ExternalLink size={14} />
            <span>Open Upaya Portal</span>
          </a>
        </div>
      </div>

      {/* ── 2-COLUMN COD REQUEST BUILDER ── */}
      <div className="upaya-cod-builder-grid">
        {/* LEFT: Selectable Upaya COD Orders Table */}
        <div className="upaya-card">
          <div className="upaya-card-header" style={{ marginBottom: '14px' }}>
            <div>
              <h3 className="upaya-card-title">
                <Wallet size={17} color="#16a34a" />
                <span>Select Upaya COD Orders</span>
              </h3>
              <p className="upaya-card-desc">
                Choose delivered unsettled COD orders to include in your settlement request.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                onClick={() => setOrderViewMode('eligible')}
                className={`upaya-btn upaya-btn-sm ${
                  orderViewMode === 'eligible' ? 'upaya-btn-dark' : 'upaya-btn-secondary'
                }`}
              >
                Eligible ({dashboard.eligibleOrders.length})
              </button>
              <button
                type="button"
                onClick={() => setOrderViewMode('all')}
                className={`upaya-btn upaya-btn-sm ${
                  orderViewMode === 'all' ? 'upaya-btn-dark' : 'upaya-btn-secondary'
                }`}
              >
                All COD ({dashboard.allCodOrders.length})
              </button>
            </div>
          </div>

          <div className="upaya-toolbar" style={{ marginBottom: '12px' }}>
            <div className="upaya-search-wrap" style={{ flex: 1, minWidth: '200px' }}>
              <Search size={15} className="upaya-search-icon" />
              <input
                type="text"
                className="upaya-input"
                placeholder="Filter by tracking code, ref ID, receiver..."
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
              />
            </div>
            {selectableVisibleOrders.length > 0 && (
              <button
                type="button"
                onClick={toggleSelectAllVisible}
                className="upaya-btn upaya-btn-secondary upaya-btn-sm"
              >
                {allVisibleSelected ? 'Unselect All' : `Select All (${selectableVisibleOrders.length})`}
              </button>
            )}
          </div>

          {visibleOrders.length === 0 ? (
            <div className="upaya-empty">
              <Wallet size={28} color="#94a3b8" style={{ margin: '0 auto 8px' }} />
              <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#334155' }}>
                {orderViewMode === 'eligible'
                  ? 'No delivered unsettled COD orders right now'
                  : 'No Upaya COD orders found'}
              </div>
              <div style={{ fontSize: '12px', marginTop: '4px', maxWidth: '380px', marginInline: 'auto' }}>
                {orderViewMode === 'eligible'
                  ? 'Click "Sync Live COD Status" above to refresh delivery statuses from Upaya, or switch to "All COD" to view in-transit orders.'
                  : 'Dispatch COD orders to Upaya first, or use Manual Amount mode on the right.'}
              </div>
            </div>
          ) : (
            <div className="upaya-table-wrap" style={{ maxHeight: '460px', overflowY: 'auto' }}>
              <table className="upaya-table">
                <thead>
                  <tr>
                    <th style={{ width: '36px', textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        disabled={selectableVisibleOrders.length === 0}
                        onChange={toggleSelectAllVisible}
                        style={{ cursor: 'pointer', width: '15px', height: '15px' }}
                      />
                    </th>
                    <th>Upaya Code / Ref</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Gross COD</th>
                    <th style={{ textAlign: 'right' }}>Charge</th>
                    <th style={{ textAlign: 'right' }}>Net</th>
                    <th>Settlement</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleOrders.map((order) => {
                    const isSelectable = !order.is_settled && !order.open_request_code;
                    const isChecked = selectedCodes.includes(order.tracking_code);
                    const statusMeta = getUpayaStatusMeta(order.current_status);
                    return (
                      <tr
                        key={order.tracking_code}
                        onClick={() => isSelectable && toggleOrderSelection(order.tracking_code)}
                        style={{
                          cursor: isSelectable ? 'pointer' : 'default',
                          background: isChecked ? '#f0fdf4' : undefined,
                          opacity: isSelectable ? 1 : 0.72,
                        }}
                      >
                        <td style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            disabled={!isSelectable}
                            onChange={() => isSelectable && toggleOrderSelection(order.tracking_code)}
                            style={{ cursor: isSelectable ? 'pointer' : 'not-allowed', width: '15px', height: '15px' }}
                          />
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onTrackOrder?.(order.tracking_code);
                              }}
                              title="Inspect live tracking & COD details"
                              style={{
                                background: 'none',
                                border: 'none',
                                padding: 0,
                                fontFamily: 'monospace',
                                fontWeight: 700,
                                fontSize: '12px',
                                color: '#0369a1',
                                cursor: 'pointer',
                                textDecoration: 'underline',
                              }}
                            >
                              {order.tracking_code}
                            </button>
                          </div>
                          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                            {order.order_reference_id}
                            {order.receiver_name ? ` · ${order.receiver_name}` : ''}
                          </div>
                        </td>
                        <td>
                          <span
                            className="upaya-pill"
                            style={{
                              background: statusMeta.bg || '#f1f5f9',
                              color: statusMeta.color || '#334155',
                              fontSize: '10.5px',
                            }}
                          >
                            {statusMeta.label || order.current_status}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 700, fontSize: '12.5px' }}>
                          NPR {Number(order.cod_amount || 0).toLocaleString()}
                        </td>
                        <td style={{ textAlign: 'right', fontSize: '12px', color: '#dc2626' }}>
                          - {Number(order.service_charge || 0).toLocaleString()}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 800, fontSize: '12.5px', color: '#15803d' }}>
                          NPR {Number(order.net_receivable || 0).toLocaleString()}
                        </td>
                        <td>
                          {order.is_settled ? (
                            <span
                              className="upaya-pill"
                              style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #86efac' }}
                            >
                              Settled
                            </span>
                          ) : order.open_request_code ? (
                            <span
                              className="upaya-pill"
                              style={{ background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a' }}
                            >
                              {order.open_request_code}
                            </span>
                          ) : (
                            <span
                              className="upaya-pill"
                              style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #e2e8f0' }}
                            >
                              Not Settled
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* RIGHT: COD Request Form */}
        <form className="upaya-card" onSubmit={handleCreateRequest}>
          <div className="upaya-card-header" style={{ marginBottom: '14px' }}>
            <div>
              <h3 className="upaya-card-title">
                <Building2 size={17} color="#dc2626" />
                <span>Create COD Request</span>
              </h3>
              <p className="upaya-card-desc">
                Submit bank details &amp; generate an Upaya settlement batch.
              </p>
            </div>
            {selectedCodes.length === 0 && (
              <button
                type="button"
                onClick={() => setManualMode((v) => !v)}
                className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                style={{ fontSize: '11.5px' }}
              >
                {manualMode ? 'Select Orders Mode' : 'Manual Amount'}
              </button>
            )}
          </div>

          {/* Selection Summary Box */}
          <div className="upaya-cod-summary-box">
            <div className="upaya-cod-summary-row">
              <span>Selected Orders</span>
              <strong style={{ color: '#0f172a' }}>
                {manualMode && selectedCodes.length === 0 ? 'Manual Entry' : `${selectionTotals.count} order${selectionTotals.count === 1 ? '' : 's'}`}
              </strong>
            </div>
            <div className="upaya-cod-summary-row">
              <span>Gross COD Collected</span>
              <strong style={{ color: '#0f172a' }}>NPR {selectionTotals.gross.toLocaleString()}</strong>
            </div>
            <div className="upaya-cod-summary-row">
              <span>Less Upaya Delivery Charges</span>
              <strong style={{ color: '#dc2626' }}>- NPR {selectionTotals.charge.toLocaleString()}</strong>
            </div>
            <div className="upaya-cod-summary-total">
              <span>Net COD Receivable</span>
              <span>NPR {selectionTotals.net.toLocaleString()}</span>
            </div>
          </div>

          {/* Manual Amount Fields (when toggled with 0 orders selected) */}
          {manualMode && selectedCodes.length === 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
              <div className="upaya-field" style={{ marginBottom: 0 }}>
                <label className="upaya-label">Gross COD (NPR) *</label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  className="upaya-input"
                  placeholder="e.g., 15000"
                  value={manualCodAmount}
                  onChange={(e) => setManualCodAmount(e.target.value)}
                  required
                />
              </div>
              <div className="upaya-field" style={{ marginBottom: 0 }}>
                <label className="upaya-label">Delivery Charges (NPR)</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  className="upaya-input"
                  placeholder="e.g., 1200"
                  value={manualServiceCharge}
                  onChange={(e) => setManualServiceCharge(e.target.value)}
                />
              </div>
            </div>
          )}

          {/* Bank Account Details */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div className="upaya-field" style={{ marginBottom: '10px' }}>
              <label className="upaya-label">Bank Name</label>
              <input
                type="text"
                className="upaya-input"
                placeholder="e.g., Nabil Bank"
                value={bankDetails.bank_name}
                onChange={(e) => updateBankField('bank_name', e.target.value)}
              />
            </div>
            <div className="upaya-field" style={{ marginBottom: '10px' }}>
              <label className="upaya-label">Branch</label>
              <input
                type="text"
                className="upaya-input"
                placeholder="e.g., Butwal / Kathmandu"
                value={bankDetails.bank_branch}
                onChange={(e) => updateBankField('bank_branch', e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div className="upaya-field" style={{ marginBottom: '10px' }}>
              <label className="upaya-label">Account Holder Name</label>
              <input
                type="text"
                className="upaya-input"
                placeholder="R.T.C. Courier Pvt. Ltd."
                value={bankDetails.account_holder_name}
                onChange={(e) => updateBankField('account_holder_name', e.target.value)}
              />
            </div>
            <div className="upaya-field" style={{ marginBottom: '10px' }}>
              <label className="upaya-label">Account Number</label>
              <input
                type="text"
                className="upaya-input upaya-input-mono"
                placeholder="0123456789..."
                value={bankDetails.account_number}
                onChange={(e) => updateBankField('account_number', e.target.value)}
              />
            </div>
          </div>

          <div className="upaya-field" style={{ marginBottom: '10px' }}>
            <label className="upaya-label">
              <span>Upaya Ticket Ref #</span>
              <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 500 }}>Optional (can add later)</span>
            </label>
            <input
              type="text"
              className="upaya-input"
              placeholder="e.g., TKT-2026-4812"
              value={upayaTicketRef}
              onChange={(e) => setUpayaTicketRef(e.target.value)}
            />
          </div>

          <div className="upaya-field" style={{ marginBottom: '12px' }}>
            <label className="upaya-label">Notes</label>
            <input
              type="text"
              className="upaya-input"
              placeholder="e.g., Weekly COD settlement batch..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {selectedCodes.length > 0 && (
            <div className="upaya-toggle-row" style={{ padding: '10px 12px', marginBottom: '14px' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '12.5px', color: '#0f172a' }}>
                  Notify via Upaya Order Comments
                </div>
                <div style={{ fontSize: '11px', color: '#64748b' }}>
                  Posts COD request reference to each selected order via Upaya API
                </div>
              </div>
              <label className="upaya-switch">
                <input
                  type="checkbox"
                  checked={notifyViaComments}
                  onChange={(e) => setNotifyViaComments(e.target.checked)}
                />
                <span className="upaya-switch-slider" />
              </label>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || (!manualMode && selectedCodes.length === 0)}
            className="upaya-btn upaya-btn-primary"
            style={{ width: '100%' }}
          >
            {submitting ? <RefreshCw className="animate-spin" size={16} /> : <Send size={15} />}
            <span>
              {submitting
                ? 'Creating COD Request...'
                : `Create COD Request${selectionTotals.net > 0 ? ` (NPR ${selectionTotals.net.toLocaleString()})` : ''}`}
            </span>
          </button>
        </form>
      </div>

      {/* ── COD REQUEST HISTORY TABLE ── */}
      <div className="upaya-card">
        <div className="upaya-card-header">
          <div>
            <h3 className="upaya-card-title">
              <FileText size={17} color="#0f172a" />
              <span>COD Settlement Request History</span>
            </h3>
            <p className="upaya-card-desc">
              Track submitted Upaya COD requests, attach Ticket Ref #s, copy ticket summaries, and reconcile payouts.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {[
              { id: 'all', label: `All (${dashboard.requests.length})` },
              { id: 'requested', label: 'Requested' },
              { id: 'in_review', label: 'In Review' },
              { id: 'settled', label: 'Settled' },
              { id: 'cancelled', label: 'Cancelled' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setHistoryFilter(f.id)}
                className={`upaya-btn upaya-btn-sm ${
                  historyFilter === f.id ? 'upaya-btn-dark' : 'upaya-btn-secondary'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredRequests.length === 0 ? (
          <div className="upaya-empty">
            <FileText size={28} color="#94a3b8" style={{ margin: '0 auto 8px' }} />
            <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#334155' }}>
              No COD settlement requests yet
            </div>
            <div style={{ fontSize: '12px', marginTop: '4px' }}>
              Select delivered COD orders above and click <strong>Create COD Request</strong> to start tracking settlements with Upaya.
            </div>
          </div>
        ) : (
          <div className="upaya-table-wrap">
            <table className="upaya-table">
              <thead>
                <tr>
                  <th>Request Code</th>
                  <th>Orders</th>
                  <th style={{ textAlign: 'right' }}>Gross / Charge / Net</th>
                  <th>Bank Account</th>
                  <th>Upaya Ticket Ref</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRequests.map((req) => {
                  const st = getCodReqStatusMeta(req.status);
                  const isBusy = updatingId === req.id;
                  const codes = Array.isArray(req.tracking_codes) ? req.tracking_codes : [];
                  return (
                    <tr key={req.id}>
                      <td>
                        <div style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: '12.5px', color: '#0f172a' }}>
                          {req.request_code}
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                          {(req.created_at || '').replace('T', ' ').slice(0, 16)}
                        </div>
                        {req.notes && (
                          <div style={{ fontSize: '11px', color: '#475569', marginTop: '3px', maxWidth: '180px' }}>
                            {req.notes}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, fontSize: '12.5px', color: '#0f172a' }}>
                          {req.order_count || codes.length || 0} order{(req.order_count || codes.length) === 1 ? '' : 's'}
                        </div>
                        {codes.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px', maxWidth: '200px' }}>
                            {codes.slice(0, 3).map((code) => (
                              <span
                                key={code}
                                style={{
                                  fontFamily: 'monospace',
                                  fontSize: '10.5px',
                                  background: '#f1f5f9',
                                  color: '#334155',
                                  padding: '1px 6px',
                                  borderRadius: '4px',
                                }}
                              >
                                {code}
                              </span>
                            ))}
                            {codes.length > 3 && (
                              <span style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 600 }}>
                                +{codes.length - 3} more
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ fontWeight: 800, fontSize: '13px', color: '#15803d' }}>
                          NPR {Number(req.net_receivable_amount || 0).toLocaleString()}
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                          COD {Number(req.total_cod_amount || 0).toLocaleString()} · Fee -{Number(req.total_service_charge || 0).toLocaleString()}
                        </div>
                      </td>
                      <td>
                        {req.bank_name || req.account_number ? (
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '12px', color: '#0f172a' }}>
                              {req.bank_name || 'Bank'}
                              {req.bank_branch ? ` (${req.bank_branch})` : ''}
                            </div>
                            <div style={{ fontFamily: 'monospace', fontSize: '11.5px', color: '#475569' }}>
                              {req.account_number || '—'}
                            </div>
                          </div>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '12px' }}>—</span>
                        )}
                      </td>
                      <td>
                        {editingTicketId === req.id ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <input
                              type="text"
                              className="upaya-input"
                              style={{ padding: '4px 8px', fontSize: '12px', width: '110px' }}
                              value={editingTicketVal}
                              onChange={(e) => setEditingTicketVal(e.target.value)}
                              placeholder="Ticket #"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveTicketRef(req.id)}
                              disabled={isBusy}
                              className="upaya-btn upaya-btn-green upaya-btn-sm"
                              style={{ padding: '4px 8px' }}
                            >
                              <Check size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingTicketId(null)}
                              className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                              style={{ padding: '4px 6px' }}
                            >
                              <X size={13} />
                            </button>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontFamily: 'monospace', fontSize: '12px', fontWeight: 600, color: req.upaya_ticket_ref ? '#0369a1' : '#94a3b8' }}>
                              {req.upaya_ticket_ref || 'Not linked'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTicketId(req.id);
                                setEditingTicketVal(req.upaya_ticket_ref || '');
                              }}
                              title="Add or edit Upaya Ticket Ref #"
                              style={{
                                background: 'none',
                                border: 'none',
                                color: '#64748b',
                                cursor: 'pointer',
                                padding: '2px',
                              }}
                            >
                              <Edit2 size={13} />
                            </button>
                          </div>
                        )}
                      </td>
                      <td>
                        <span
                          className="upaya-pill"
                          style={{
                            background: st.bg,
                            color: st.color,
                            border: `1px solid ${st.border}`,
                          }}
                        >
                          {st.label}
                        </span>
                        {req.settled_at && req.status === 'settled' && (
                          <div style={{ fontSize: '10.5px', color: '#15803d', marginTop: '3px' }}>
                            {String(req.settled_at).slice(0, 10)}
                          </div>
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            onClick={() =>
                              setTicketModalData({
                                request_code: req.request_code,
                                ticket_summary_text: req.ticket_summary_text,
                                net_receivable_amount: req.net_receivable_amount,
                                order_count: req.order_count,
                              })
                            }
                            className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                            title="View & copy Upaya Ticket summary"
                          >
                            <Eye size={13} />
                            <span>Ticket Text</span>
                          </button>

                          {req.status === 'requested' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleUpdateStatus(req, 'in_review')}
                              className="upaya-btn upaya-btn-blue upaya-btn-sm"
                            >
                              In Review
                            </button>
                          )}

                          {(req.status === 'requested' || req.status === 'in_review') && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleUpdateStatus(req, 'settled')}
                                className="upaya-btn upaya-btn-green upaya-btn-sm"
                              >
                                <CheckCircle2 size={13} />
                                <span>Mark Settled</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleUpdateStatus(req, 'cancelled')}
                                className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                                title="Cancel COD request"
                              >
                                <Ban size={13} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── TICKET SUMMARY PREVIEW MODAL ── */}
      {ticketModalData && (
        <div
          className="upaya-modal-backdrop"
          onClick={() => setTicketModalData(null)}
        >
          <div
            className="upaya-modal-dialog"
            style={{ maxWidth: '640px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                  Upaya Settlement Ticket Summary — {ticketModalData.request_code}
                </h3>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                  Copy this formatted message and paste it into a new COD Settlement Ticket in Upaya Portal.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTicketModalData(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '4px' }}
              >
                <X size={18} />
              </button>
            </div>

            <pre
              style={{
                background: '#0f172a',
                color: '#e2e8f0',
                padding: '16px',
                borderRadius: '12px',
                fontSize: '12.5px',
                lineHeight: 1.55,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                maxHeight: '340px',
                overflowY: 'auto',
                margin: '0 0 16px',
              }}
            >
              {ticketModalData.ticket_summary_text}
            </pre>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <a
                href={dashboard.portalUrl || 'https://portal.upaya.com.np'}
                target="_blank"
                rel="noopener noreferrer"
                className="upaya-btn upaya-btn-secondary"
                style={{ textDecoration: 'none' }}
              >
                <ExternalLink size={15} />
                <span>Open Upaya Portal</span>
              </a>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => copyText(ticketModalData.ticket_summary_text, 'ticket_modal')}
                  className="upaya-btn upaya-btn-primary"
                >
                  {copiedKey === 'ticket_modal' ? <Check size={15} /> : <Copy size={15} />}
                  <span>{copiedKey === 'ticket_modal' ? 'Copied to Clipboard!' : 'Copy Ticket Summary'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTicketModalData(null)}
                  className="upaya-btn upaya-btn-secondary"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
