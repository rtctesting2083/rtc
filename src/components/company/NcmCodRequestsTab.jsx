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
  Download,
  Printer,
  MessageSquare,
  RotateCcw,
  Trash2,
  Landmark,
  ShieldCheck,
  History,
} from 'lucide-react';
import { ncmApi } from '../../integrations/ncm/ncmApi';
import { getNcmStatusMeta } from '../../integrations/ncm/types';
import { useAuth } from '../../context/AuthContext';

const BANK_STORAGE_KEY = 'rtc_ncm_cod_bank_details';
const PAYMENT_METHODS = ['Bank Transfer', 'ConnectIPS', 'eSewa', 'Khalti', 'Cheque'];

function loadFallbackBankDetails() {
  try {
    const raw = localStorage.getItem(BANK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        payment_method: parsed.payment_method || 'Bank Transfer',
        bank_name: parsed.bank_name || '',
        bank_branch: parsed.bank_branch || '',
        account_holder_name: parsed.account_holder_name || 'R.T.C. Courier Pvt. Ltd.',
        account_number: parsed.account_number || '',
      };
    }
  } catch {}
  return {
    payment_method: 'Bank Transfer',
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

function escapeCsvCell(val) {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

function downloadCsv(filename, headers, rows) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function printNcmSettlementVoucher(req) {
  const orders = Array.isArray(req.order_details) ? req.order_details : [];
  const win = window.open('', '_blank', 'width=900,height=780');
  if (!win) return;

  const rowsHtml = orders.length
    ? orders
        .map(
          (o, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td style="font-family:monospace;font-weight:700;">#${o.ncm_order_id || o.tracking_code || '—'}</td>
          <td>${o.order_reference_id || '—'}</td>
          <td>${o.receiver_name || '—'}${o.delivery_location ? `<br/><small style="color:#64748b">${o.delivery_location}</small>` : ''}</td>
          <td style="text-align:right;">NPR ${Number(o.cod_amount || 0).toLocaleString()}</td>
          <td style="text-align:right;color:#b91c1c;">- ${Number(o.service_charge || 0).toLocaleString()}</td>
          <td style="text-align:right;font-weight:700;color:#15803d;">NPR ${Number(o.net_receivable || 0).toLocaleString()}</td>
          <td>${o.cod_settlement_status || 'Not Settled'}</td>
        </tr>`
        )
        .join('')
    : `<tr><td colspan="8" style="text-align:center;color:#64748b;">Manual COD settlement batch (${req.order_count || 0} linked orders)</td></tr>`;

  const variance = Number(req.variance_amount || 0);
  const receivedHtml =
    req.status === 'settled'
      ? `<div class="meta-box" style="background:#f0fdf4;border-color:#86efac;">
           <div><strong>Settlement Confirmed:</strong> ${(req.settled_at || '').slice(0, 16).replace('T', ' ')}</div>
           <div><strong>Bank / Voucher Ref:</strong> ${req.bank_reference_no || '—'}</div>
           <div><strong>Actual Received:</strong> NPR ${Number(req.received_amount ?? req.net_receivable_amount ?? 0).toLocaleString()}</div>
           <div><strong>Variance:</strong> ${variance === 0 ? 'NPR 0 (Exact Match)' : `NPR ${variance.toLocaleString()}`}</div>
           <div><strong>Verified By:</strong> ${req.settled_by || 'Admin'}</div>
           ${req.settlement_remarks ? `<div><strong>Remarks:</strong> ${req.settlement_remarks}</div>` : ''}
         </div>`
      : '';

  win.document.write(`<!doctype html>
<html>
<head>
  <title>NCM COD Settlement Voucher — ${req.request_code}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0f172a; margin: 28px; }
    .hdr { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:3px solid #dc2626; padding-bottom:14px; margin-bottom:18px; }
    .hdr h1 { margin:0; font-size:20px; color:#dc2626; }
    .hdr p { margin:4px 0 0; font-size:12px; color:#475569; }
    .badge { display:inline-block; padding:4px 10px; border-radius:999px; font-size:11px; font-weight:800; text-transform:uppercase; background:#fee2e2; color:#b91c1c; }
    .grid { display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-bottom:16px; }
    .meta-box { border:1px solid #e2e8f0; border-radius:10px; padding:12px 14px; font-size:12.5px; line-height:1.6; background:#f8fafc; }
    table { width:100%; border-collapse:collapse; margin-top:10px; font-size:12px; }
    th, td { border:1px solid #e2e8f0; padding:8px 10px; text-align:left; }
    th { background:#f1f5f9; font-weight:700; text-transform:uppercase; font-size:11px; color:#334155; }
    .totals { margin-top:16px; margin-left:auto; width:340px; border:1px solid #cbd5e1; border-radius:10px; padding:12px 14px; font-size:13px; }
    .totals-row { display:flex; justify-content:space-between; padding:4px 0; }
    .totals-net { border-top:1px dashed #94a3b8; margin-top:6px; padding-top:8px; font-weight:800; font-size:15px; color:#15803d; }
    .sig { display:grid; grid-template-columns:1fr 1fr 1fr; gap:24px; margin-top:46px; font-size:12px; color:#475569; }
    .sig div { border-top:1px solid #94a3b8; padding-top:6px; text-align:center; }
    @media print { body { margin: 12px; } }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      <h1>R.T.C. Courier Pvt. Ltd.</h1>
      <p>Nepal Can Move (NCM) 3PL — COD Settlement Statement Voucher</p>
    </div>
    <div style="text-align:right;">
      <div style="font-family:monospace;font-size:15px;font-weight:800;">${req.request_code}</div>
      <div class="badge" style="margin-top:4px;">${String(req.status || 'requested').toUpperCase()}</div>
      <div style="font-size:11px;color:#64748b;margin-top:4px;">Created: ${(req.created_at || '').slice(0, 16).replace('T', ' ')}</div>
    </div>
  </div>
  <div class="grid">
    <div class="meta-box">
      <div><strong>NCM Origin Branch Account:</strong> ${req.sender_branch_name || 'Primary Account'}</div>
      <div><strong>NCM Ticket Ref #:</strong> ${req.ncm_ticket_ref || 'Not linked'}</div>
      <div><strong>Requested By:</strong> ${req.requested_by || 'Super Administrator'}</div>
      <div><strong>Notes:</strong> ${req.notes || '—'}</div>
    </div>
    <div class="meta-box">
      <div><strong>Payout Method:</strong> ${req.payment_method || 'Bank Transfer'}</div>
      <div><strong>Bank / Wallet:</strong> ${req.bank_name || '—'}${req.bank_branch ? ` (${req.bank_branch})` : ''}</div>
      <div><strong>Account Holder:</strong> ${req.account_holder_name || '—'}</div>
      <div><strong>Account / Wallet No.:</strong> <span style="font-family:monospace;font-weight:700;">${req.account_number || '—'}</span></div>
    </div>
  </div>
  ${receivedHtml}
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>NCM Order ID</th>
        <th>RTC Ref ID</th>
        <th>Receiver &amp; Destination</th>
        <th style="text-align:right;">Gross COD</th>
        <th style="text-align:right;">NCM Charge</th>
        <th style="text-align:right;">Net Receivable</th>
        <th>NCM COD Status</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="totals">
    <div class="totals-row"><span>Total Orders</span><strong>${req.order_count || orders.length}</strong></div>
    <div class="totals-row"><span>Gross COD Collected</span><strong>NPR ${Number(req.total_cod_amount || 0).toLocaleString()}</strong></div>
    <div class="totals-row"><span>Less NCM Delivery Charges</span><strong style="color:#b91c1c;">- NPR ${Number(req.total_service_charge || 0).toLocaleString()}</strong></div>
    <div class="totals-row totals-net"><span>Net COD Receivable</span><span>NPR ${Number(req.net_receivable_amount || 0).toLocaleString()}</span></div>
  </div>
  <div class="sig">
    <div>Prepared By (Operations)</div>
    <div>Verified By (Accounts / Finance)</div>
    <div>Approved By (Management)</div>
  </div>
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`);
  win.document.close();
}

export function NcmCodRequestsTab({
  onToast,
  onTrackOrder,
  onSummaryChange,
  isPrepaidAccount = false,
}) {
  const { session } = useAuth() || {};
  const actorName = session?.name || session?.username || 'Super Administrator';

  const [loading, setLoading] = useState(true);
  const [syncingStatus, setSyncingStatus] = useState(false);
  const [syncingBatchId, setSyncingBatchId] = useState(null);
  const [pushingCommentId, setPushingCommentId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const [dashboard, setDashboard] = useState({
    environment: 'PRODUCTION',
    portalUrl: 'https://portal.nepalcanmove.com',
    defaultOriginName: 'BUTWAL',
    summary: {
      eligibleOrderCount: 0,
      totalUnsettledDeliveredCount: 0,
      eligibleGrossCod: 0,
      eligibleServiceCharge: 0,
      eligibleNetReceivable: 0,
      inTransitOrderCount: 0,
      inTransitCod: 0,
      cancelledOrReturnedCount: 0,
      pendingRequestCount: 0,
      pendingRequestedGrossCod: 0,
      pendingRequestedAmount: 0,
      settledRequestCount: 0,
      totalSettledAmount: 0,
      totalReceivedAmount: 0,
      totalVarianceAmount: 0,
      settledOnNcmCount: 0,
      settledOnNcmNet: 0,
    },
    senderAccountsSummary: [],
    bankProfiles: [],
    eligibleOrders: [],
    inTransitOrders: [],
    settledOrders: [],
    allCodOrders: [],
    requests: [],
  });

  // Filters & Selection
  const [senderFilter, setSenderFilter] = useState('all');
  const [orderViewMode, setOrderViewMode] = useState('eligible');
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);

  // Batch Builder Form
  const [manualMode, setManualMode] = useState(false);
  const [manualCodAmount, setManualCodAmount] = useState('');
  const [manualServiceCharge, setManualServiceCharge] = useState('');
  const [bankDetails, setBankDetails] = useState(loadFallbackBankDetails);
  const [selectedBankProfileId, setSelectedBankProfileId] = useState('');
  const [saveBankProfile, setSaveBankProfile] = useState(true);
  const [ncmTicketRef, setNcmTicketRef] = useState('');
  const [notes, setNotes] = useState('');
  const [notifyViaComments, setNotifyViaComments] = useState(false);

  // History Filters
  const [historyFilter, setHistoryFilter] = useState('all');
  const [historySearch, setHistorySearch] = useState('');
  const [editingTicketId, setEditingTicketId] = useState(null);
  const [editingTicketVal, setEditingTicketVal] = useState('');

  // Modals
  const [ticketModalData, setTicketModalData] = useState(null);
  const [detailModalReq, setDetailModalReq] = useState(null);
  const [settleModalReq, setSettleModalReq] = useState(null);
  const [settleForm, setSettleForm] = useState({
    bank_reference_no: '',
    received_amount: '',
    ncm_ticket_ref: '',
    settlement_remarks: '',
  });
  const [copiedKey, setCopiedKey] = useState(null);

  const copyText = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2200);
  };

  const applyBankProfile = (profile) => {
    if (!profile) return;
    setSelectedBankProfileId(String(profile.id));
    const next = {
      payment_method: profile.payment_method || 'Bank Transfer',
      bank_name: profile.bank_name || '',
      bank_branch: profile.bank_branch || '',
      account_holder_name: profile.account_holder_name || 'R.T.C. Courier Pvt. Ltd.',
      account_number: profile.account_number || '',
    };
    setBankDetails(next);
    try { localStorage.setItem(BANK_STORAGE_KEY, JSON.stringify(next)); } catch {}
  };

  const loadDashboard = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await ncmApi.getCodRequests();
      if (res) {
        const nextDash = {
          environment: res.environment || 'PRODUCTION',
          portalUrl: res.portalUrl || 'https://portal.nepalcanmove.com',
          defaultOriginName: res.defaultOriginName || 'Primary Account',
          summary: res.summary || dashboard.summary,
          senderAccountsSummary: res.senderAccountsSummary || [],
          bankProfiles: res.bankProfiles || [],
          eligibleOrders: res.eligibleOrders || [],
          inTransitOrders: res.inTransitOrders || [],
          settledOrders: res.settledOrders || [],
          allCodOrders: res.allCodOrders || [],
          requests: res.requests || [],
        };
        setDashboard(nextDash);
        if (onSummaryChange && res.summary) onSummaryChange(res.summary);

        if (!silent && nextDash.bankProfiles.length > 0) {
          const def = nextDash.bankProfiles.find((p) => p.is_default) || nextDash.bankProfiles[0];
          if (def && (!bankDetails.account_number || !selectedBankProfileId)) {
            applyBankProfile(def);
          }
        }

        if (detailModalReq) {
          const freshReq = nextDash.requests.find((r) => r.id === detailModalReq.id);
          if (freshReq) setDetailModalReq(freshReq);
        }

        const selectableSet = new Set(
          (res.allCodOrders || []).filter((o) => !o.is_settled && !o.open_request_code).map((o) => o.ncm_order_id)
        );
        setSelectedIds((prev) => prev.filter((c) => selectableSet.has(c)));
      }
    } catch (err) {
      onToast?.('error', 'Failed to load NCM COD requests: ' + err.message, 0);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const updateBankField = (field, value) => {
    setSelectedBankProfileId('');
    setBankDetails((prev) => {
      const next = { ...prev, [field]: value };
      try { localStorage.setItem(BANK_STORAGE_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const handleDeleteBankProfile = async (profileId) => {
    if (!window.confirm('Remove this saved payout bank profile from Cloudflare D1?')) return;
    try {
      const res = await ncmApi.deleteCodBankProfile(profileId);
      setDashboard((prev) => ({ ...prev, bankProfiles: res.profiles || [] }));
      if (String(selectedBankProfileId) === String(profileId)) setSelectedBankProfileId('');
      onToast?.('success', 'Payout bank profile removed.');
    } catch (err) {
      onToast?.('error', 'Failed to delete bank profile: ' + err.message, 0);
    }
  };

  const handleSyncCodStatuses = async () => {
    setSyncingStatus(true);
    try {
      const res = await ncmApi.syncCodStatuses(40, senderFilter === 'all' ? '' : senderFilter);
      await loadDashboard(true);
      const settledInfo =
        res.autoSettledRequests?.length > 0
          ? ` Auto-settled batches: ${res.autoSettledRequests.join(', ')}.`
          : '';
      onToast?.('success', `Synced ${res.syncedCount} of ${res.totalChecked} NCM COD orders.${settledInfo}`);
    } catch (err) {
      onToast?.('error', 'Failed to sync COD status from NCM: ' + err.message, 0);
    } finally {
      setSyncingStatus(false);
    }
  };

  const handleSyncSingleBatch = async (reqRow) => {
    setSyncingBatchId(reqRow.id);
    try {
      const res = await ncmApi.syncCodRequestBatch(reqRow.id, actorName);
      await loadDashboard(true);
      onToast?.(
        'success',
        res.autoSettled
          ? `${reqRow.request_code}: All ${res.settledCount}/${res.totalChecked} orders reported Settled — batch auto-settled!`
          : `${reqRow.request_code}: Synced ${res.syncedCount}/${res.totalChecked} orders (${res.settledCount} settled on NCM).`
      );
    } catch (err) {
      onToast?.('error', `Failed to sync batch ${reqRow.request_code}: ` + err.message, 0);
    } finally {
      setSyncingBatchId(null);
    }
  };

  const handlePushBatchComments = async (reqRow) => {
    setPushingCommentId(reqRow.id);
    try {
      const res = await ncmApi.pushCodRequestComments(reqRow.id, '', actorName);
      await loadDashboard(true);
      const c = res.commentNotifications || {};
      onToast?.(
        c.succeeded > 0 ? 'success' : 'error',
        `NCM Order Comments (${reqRow.request_code}): ${c.succeeded || 0}/${c.attempted || 0} posted.`
      );
    } catch (err) {
      onToast?.('error', 'Failed to push comments to NCM: ' + err.message, 0);
    } finally {
      setPushingCommentId(null);
    }
  };

  const visibleOrders = useMemo(() => {
    let base = dashboard.allCodOrders;
    if (orderViewMode === 'eligible') base = dashboard.eligibleOrders;
    else if (orderViewMode === 'in_transit') base = dashboard.inTransitOrders;
    else if (orderViewMode === 'settled') base = dashboard.settledOrders;

    if (senderFilter !== 'all') {
      base = base.filter((o) => String(o.sender_branch_name || '').toLowerCase() === senderFilter.toLowerCase());
    }

    const q = orderSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (o) =>
        String(o.ncm_order_id || '').toLowerCase().includes(q) ||
        String(o.order_reference_id || '').toLowerCase().includes(q) ||
        String(o.receiver_name || '').toLowerCase().includes(q) ||
        String(o.receiver_phone || '').toLowerCase().includes(q) ||
        String(o.delivery_location || '').toLowerCase().includes(q) ||
        String(o.sender_branch_name || '').toLowerCase().includes(q) ||
        String(o.current_status || '').toLowerCase().includes(q)
    );
  }, [dashboard, orderViewMode, senderFilter, orderSearch]);

  const selectableVisibleOrders = useMemo(
    () => visibleOrders.filter((o) => !o.is_settled && !o.open_request_code),
    [visibleOrders]
  );

  const allVisibleSelected =
    selectableVisibleOrders.length > 0 &&
    selectableVisibleOrders.every((o) => selectedIds.includes(o.ncm_order_id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      const visibleSet = new Set(selectableVisibleOrders.map((o) => o.ncm_order_id));
      setSelectedIds((prev) => prev.filter((c) => !visibleSet.has(c)));
    } else {
      const next = new Set(selectedIds);
      selectableVisibleOrders.forEach((o) => next.add(o.ncm_order_id));
      setSelectedIds(Array.from(next));
      setManualMode(false);
    }
  };

  const toggleOrderSelection = (id) => {
    setManualMode(false);
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  };

  const selectedOrderObjects = useMemo(() => {
    const set = new Set(selectedIds);
    return dashboard.allCodOrders.filter((o) => set.has(o.ncm_order_id));
  }, [dashboard.allCodOrders, selectedIds]);

  const selectedDistinctSenders = useMemo(
    () => [...new Set(selectedOrderObjects.map((o) => o.sender_branch_name).filter(Boolean))],
    [selectedOrderObjects]
  );

  const selectionTotals = useMemo(() => {
    if (manualMode && selectedOrderObjects.length === 0) {
      const gross = Math.max(0, Number(manualCodAmount) || 0);
      const charge = Math.max(0, Number(manualServiceCharge) || 0);
      return { count: 0, gross, charge, net: Math.max(0, gross - charge) };
    }
    const gross = selectedOrderObjects.reduce((s, o) => s + (Number(o.cod_amount) || 0), 0);
    const charge = selectedOrderObjects.reduce((s, o) => s + (Number(o.service_charge) || 0), 0);
    const net = selectedOrderObjects.reduce((s, o) => s + (Number(o.net_receivable) || 0), 0);
    return { count: selectedOrderObjects.length, gross, charge, net };
  }, [selectedOrderObjects, manualMode, manualCodAmount, manualServiceCharge]);

  const handleExportOrdersCsv = (ordersToExport, filenamePrefix) => {
    if (!ordersToExport?.length) {
      onToast?.('error', 'No orders available to export.');
      return;
    }
    const headers = [
      'NCM Order ID',
      'RTC Order Ref',
      'From Branch',
      'To Branch',
      'Receiver Name',
      'Receiver Phone',
      'Delivery Status',
      'Gross COD (NPR)',
      'NCM Delivery Charge (NPR)',
      'Net Receivable (NPR)',
      'NCM COD Status',
      'Open Batch Code',
    ];
    const rows = ordersToExport.map((o) => [
      o.ncm_order_id,
      o.order_reference_id,
      o.sender_branch_name || '',
      o.to_branch || '',
      o.receiver_name || '',
      o.receiver_phone || '',
      o.current_status || '',
      Number(o.cod_amount || 0),
      Number(o.service_charge || 0),
      Number(o.net_receivable || 0),
      o.cod_settlement_status || 'Not Settled',
      o.open_request_code || '',
    ]);
    downloadCsv(`${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
    onToast?.('success', `Exported ${ordersToExport.length} NCM COD order rows to CSV.`);
  };

  const handleExportHistoryCsv = () => {
    if (!filteredRequests.length) {
      onToast?.('error', 'No settlement batches to export.');
      return;
    }
    const headers = [
      'Batch Code',
      'Origin Account',
      'Order Count',
      'Gross COD (NPR)',
      'NCM Charges (NPR)',
      'Net Receivable (NPR)',
      'Received (NPR)',
      'Variance (NPR)',
      'Status',
      'NCM Ticket Ref',
      'Payment Method',
      'Bank / Account',
      'Bank Ref #',
      'Created At',
      'Settled At',
    ];
    const rows = filteredRequests.map((r) => [
      r.request_code,
      r.sender_branch_name || '',
      r.order_count || 0,
      Number(r.total_cod_amount || 0),
      Number(r.total_service_charge || 0),
      Number(r.net_receivable_amount || 0),
      r.received_amount ?? '',
      r.variance_amount ?? 0,
      r.status,
      r.ncm_ticket_ref || '',
      r.payment_method || '',
      `${r.bank_name || ''} ${r.account_number || ''}`.trim(),
      r.bank_reference_no || '',
      r.created_at || '',
      r.settled_at || '',
    ]);
    downloadCsv(`ncm_cod_settlements_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
    onToast?.('success', `Exported ${filteredRequests.length} NCM settlement batches to CSV.`);
  };

  const handleCreateRequest = async (e) => {
    e.preventDefault();
    if (!manualMode && selectedIds.length === 0) {
      onToast?.('error', 'Select at least one delivered COD order (or switch to Manual Amount).');
      return;
    }
    if (manualMode && selectedIds.length === 0 && (!Number(manualCodAmount) || Number(manualCodAmount) <= 0)) {
      onToast?.('error', 'Please enter a valid Gross COD Amount.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ncm_order_ids: manualMode && selectedIds.length === 0 ? [] : selectedIds,
        manual_cod_amount: manualMode && selectedIds.length === 0 ? Number(manualCodAmount) : undefined,
        manual_service_charge: manualMode && selectedIds.length === 0 ? Number(manualServiceCharge || 0) : undefined,
        sender_branch_name:
          selectedDistinctSenders.length === 1
            ? selectedDistinctSenders[0]
            : senderFilter !== 'all'
            ? senderFilter
            : undefined,
        payment_method: bankDetails.payment_method || 'Bank Transfer',
        bank_name: bankDetails.bank_name,
        bank_branch: bankDetails.bank_branch,
        account_holder_name: bankDetails.account_holder_name,
        account_number: bankDetails.account_number,
        save_bank_profile: saveBankProfile && Boolean(bankDetails.account_number?.trim()),
        ncm_ticket_ref: ncmTicketRef,
        notes,
        notify_via_comments: notifyViaComments,
        requested_by: actorName,
      };

      const res = await ncmApi.createCodRequest(payload);
      setSelectedIds([]);
      setNcmTicketRef('');
      setNotes('');
      setManualCodAmount('');
      setManualServiceCharge('');
      setManualMode(false);
      await loadDashboard(true);

      onToast?.(
        'success',
        `NCM COD Request ${res.request?.request_code || ''} created! Copy the formatted summary or export CSV for NCM settlement.`
      );
      if (res.request) {
        setTicketModalData({
          ...res.request,
          ticket_summary_text: res.ticketSummaryText || res.request.ticket_summary_text,
        });
      }
    } catch (err) {
      onToast?.('error', 'Failed to create NCM COD request: ' + err.message, 0);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (reqRow, nextStatus) => {
    setUpdatingId(reqRow.id);
    try {
      await ncmApi.updateCodRequest(reqRow.id, { status: nextStatus, actor: actorName });
      await loadDashboard(true);
      onToast?.('success', `COD Request ${reqRow.request_code} marked as ${getCodReqStatusMeta(nextStatus).label}.`);
    } catch (err) {
      onToast?.('error', 'Failed to update status: ' + err.message, 0);
    } finally {
      setUpdatingId(null);
    }
  };

  const openSettleModal = (reqRow) => {
    setSettleModalReq(reqRow);
    setSettleForm({
      bank_reference_no: reqRow.bank_reference_no || '',
      received_amount: String(reqRow.received_amount ?? reqRow.net_receivable_amount ?? 0),
      ncm_ticket_ref: reqRow.ncm_ticket_ref || '',
      settlement_remarks: reqRow.settlement_remarks || '',
    });
  };

  const handleConfirmSettlement = async (e) => {
    e.preventDefault();
    if (!settleModalReq) return;
    setUpdatingId(settleModalReq.id);
    try {
      await ncmApi.updateCodRequest(settleModalReq.id, {
        status: 'settled',
        bank_reference_no: settleForm.bank_reference_no,
        received_amount: Number(settleForm.received_amount || 0),
        ncm_ticket_ref: settleForm.ncm_ticket_ref,
        settlement_remarks: settleForm.settlement_remarks,
        settled_by: actorName,
        actor: actorName,
      });
      setSettleModalReq(null);
      await loadDashboard(true);
      onToast?.('success', `NCM COD Request ${settleModalReq.request_code} reconciled and marked Settled!`);
    } catch (err) {
      onToast?.('error', 'Failed to confirm settlement: ' + err.message, 0);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveTicketRef = async (reqId) => {
    setUpdatingId(reqId);
    try {
      await ncmApi.updateCodRequest(reqId, { ncm_ticket_ref: editingTicketVal, actor: actorName });
      setEditingTicketId(null);
      await loadDashboard(true);
      onToast?.('success', 'NCM Ticket reference saved.');
    } catch (err) {
      onToast?.('error', 'Failed to save ticket ref: ' + err.message, 0);
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredRequests = useMemo(() => {
    let list = dashboard.requests;
    if (historyFilter !== 'all') list = list.filter((r) => r.status === historyFilter);
    const q = historySearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        String(r.request_code || '').toLowerCase().includes(q) ||
        String(r.ncm_ticket_ref || '').toLowerCase().includes(q) ||
        String(r.bank_reference_no || '').toLowerCase().includes(q) ||
        String(r.sender_branch_name || '').toLowerCase().includes(q) ||
        String(r.bank_name || '').toLowerCase().includes(q) ||
        (Array.isArray(r.ncm_order_ids) && r.ncm_order_ids.some((c) => c.toLowerCase().includes(q)))
    );
  }, [dashboard.requests, historyFilter, historySearch]);

  const { summary } = dashboard;
  const settleVariancePreview = settleModalReq
    ? Number((Number(settleForm.received_amount || 0) - Number(settleModalReq.net_receivable_amount || 0)).toFixed(2))
    : 0;

  if (loading) {
    return (
      <div className="upaya-card" style={{ textAlign: 'center', padding: '48px 20px', color: '#64748b' }}>
        <RefreshCw className="animate-spin" size={24} style={{ margin: '0 auto 10px', color: '#dc2626' }} />
        <div style={{ fontWeight: 600, fontSize: '13.5px' }}>Loading NCM COD Settlement &amp; Financial Reports...</div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {isPrepaidAccount && (
        <div className="upaya-alert upaya-alert-info" style={{ marginBottom: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <AlertTriangle size={17} />
            <span>
              <strong>Prepaid Account Mode is ON:</strong> New NCM orders send <code>cod_charge = 0</code>. Previously dispatched COD orders can still be settled and reconciled here.
            </span>
          </div>
        </div>
      )}

      {/* ── COD FINANCIAL REPORT KPI STRIP ── */}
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
              {summary.eligibleOrderCount} delivered · Gross NPR {Number(summary.eligibleGrossCod || 0).toLocaleString()} (−{Number(summary.eligibleServiceCharge || 0).toLocaleString()} fee)
            </div>
          </div>
        </div>

        <div className="upaya-kpi-card" style={{ cursor: 'default' }}>
          <div className="upaya-kpi-icon" style={{ background: '#eff6ff', color: '#0284c7' }}>
            <Clock size={21} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="upaya-kpi-label">In-Transit COD</div>
            <div className="upaya-kpi-value">NPR {Number(summary.inTransitCod || 0).toLocaleString()}</div>
            <div className="upaya-kpi-sub">
              {summary.inTransitOrderCount} active COD
              {summary.cancelledOrReturnedCount > 0 ? ` · ${summary.cancelledOrReturnedCount} cancelled/RTV` : ''}
            </div>
          </div>
        </div>

        <div className="upaya-kpi-card" style={{ cursor: 'default' }}>
          <div className="upaya-kpi-icon" style={{ background: '#fffbeb', color: '#d97706' }}>
            <FileText size={21} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="upaya-kpi-label">Open COD Requests</div>
            <div className="upaya-kpi-value" style={{ color: '#b45309' }}>
              NPR {Number(summary.pendingRequestedAmount || 0).toLocaleString()}
            </div>
            <div className="upaya-kpi-sub">
              {summary.pendingRequestCount} open batch{summary.pendingRequestCount === 1 ? '' : 'es'} · Gross NPR{' '}
              {Number(summary.pendingRequestedGrossCod || 0).toLocaleString()}
            </div>
          </div>
        </div>

        <div className="upaya-kpi-card" style={{ cursor: 'default' }}>
          <div className="upaya-kpi-icon" style={{ background: '#f0fdf4', color: '#15803d' }}>
            <CheckCircle2 size={21} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="upaya-kpi-label">Reconciled &amp; Settled</div>
            <div className="upaya-kpi-value">
              NPR {Number(summary.totalReceivedAmount || summary.totalSettledAmount || summary.settledOnNcmNet || 0).toLocaleString()}
            </div>
            <div className="upaya-kpi-sub">
              {summary.settledRequestCount} batch{summary.settledRequestCount === 1 ? '' : 'es'} · {summary.settledOnNcmCount} NCM settled
              {Number(summary.totalVarianceAmount || 0) !== 0 && (
                <span style={{ color: '#dc2626', fontWeight: 700 }}>
                  {' '}· Var {Number(summary.totalVarianceAmount) > 0 ? '+' : ''}
                  {Number(summary.totalVarianceAmount).toLocaleString()}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── WORKFLOW BANNER ── */}
      <div
        className="upaya-card"
        style={{
          padding: '18px 20px',
          background: 'linear-gradient(135deg, #ffffff 0%, #fef2f2 100%)',
          borderColor: '#fecaca',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ maxWidth: '680px' }}>
            <div style={{ fontWeight: 800, fontSize: '14.5px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={17} color="#dc2626" />
              <span>NCM COD Settlement &amp; Reconciliation Suite</span>
            </div>
            <div style={{ fontSize: '12.5px', color: '#475569', marginTop: '3px', lineHeight: 1.5 }}>
              Sync delivered COD amounts &amp; NCM delivery charges live via <code>GET /v1/order</code>, group settled batches per origin branch, export CSV reports &amp; printable vouchers, and reconcile bank credits with variance tracking.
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
              <span>{syncingStatus ? 'Syncing with NCM...' : 'Sync Live COD Status'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleExportOrdersCsv(dashboard.eligibleOrders, 'ncm_cod_eligible')}
              disabled={dashboard.eligibleOrders.length === 0}
              className="upaya-btn upaya-btn-secondary upaya-btn-sm"
            >
              <Download size={14} />
              <span>Export Eligible CSV</span>
            </button>
            <a
              href={dashboard.portalUrl || 'https://portal.nepalcanmove.com'}
              target="_blank"
              rel="noopener noreferrer"
              className="upaya-btn upaya-btn-primary upaya-btn-sm"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={14} />
              <span>Open NCM Portal</span>
            </a>
          </div>
        </div>

        <div className="upaya-cod-workflow-grid">
          <div className="upaya-cod-workflow-step">
            <span className="upaya-cod-workflow-num">1</span>
            <div>
              <div style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a' }}>Sync Live NCM Status</div>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                Pull exact delivered status, <code>cod_charge</code> &amp; <code>delivery_charge</code>.
              </div>
            </div>
          </div>
          <div className="upaya-cod-workflow-step">
            <span className="upaya-cod-workflow-num">2</span>
            <div>
              <div style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a' }}>Create Batch by Branch</div>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                Select delivered COD orders per NCM origin branch to lock Net Receivable.
              </div>
            </div>
          </div>
          <div className="upaya-cod-workflow-step">
            <span className="upaya-cod-workflow-num">3</span>
            <div>
              <div style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a' }}>Export &amp; Push Note</div>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                Copy formatted payout summary, export CSV, or post notes via NCM Comments API.
              </div>
            </div>
          </div>
          <div className="upaya-cod-workflow-step">
            <span className="upaya-cod-workflow-num">4</span>
            <div>
              <div style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a' }}>Verify Bank Credit</div>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                Confirm Bank/ConnectIPS Voucher #, track variance &amp; print audit statement.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── MULTI-BRANCH ACCOUNT FILTER BAR ── */}
      {dashboard.senderAccountsSummary.length > 0 && (
        <div className="upaya-card" style={{ padding: '14px 18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
            <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Building2 size={15} color="#dc2626" />
              <span>Filter by NCM Origin Branch Account</span>
            </div>
            <span style={{ fontSize: '11.5px', color: '#64748b' }}>
              Breakdown of COD receivables per configured NCM origin branch
            </span>
          </div>
          <div className="upaya-cod-branch-bar">
            <button
              type="button"
              onClick={() => setSenderFilter('all')}
              className={`upaya-cod-branch-chip ${senderFilter === 'all' ? 'active' : ''}`}
            >
              <span>All Accounts</span>
              <span style={{ fontSize: '11px', opacity: 0.8 }}>
                ({summary.eligibleOrderCount} ready · NPR {Number(summary.eligibleNetReceivable || 0).toLocaleString()})
              </span>
            </button>
            {dashboard.senderAccountsSummary.map((acc) => (
              <button
                key={acc.sender_branch_name}
                type="button"
                onClick={() => setSenderFilter(acc.sender_branch_name)}
                className={`upaya-cod-branch-chip ${senderFilter.toLowerCase() === acc.sender_branch_name.toLowerCase() ? 'active' : ''}`}
              >
                <span>{acc.sender_branch_name}</span>
                <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 800 }}>
                  {acc.eligible_count} ready · NPR {Number(acc.eligible_net_receivable || 0).toLocaleString()}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── 2-COLUMN COD BUILDER & ORDERS REPORT TABLE ── */}
      <div className="upaya-cod-builder-grid">
        {/* LEFT: Orders Table */}
        <div className="upaya-card">
          <div className="upaya-card-header" style={{ marginBottom: '14px' }}>
            <div>
              <h3 className="upaya-card-title">
                <Wallet size={17} color="#16a34a" />
                <span>NCM COD Orders Report</span>
              </h3>
              <p className="upaya-card-desc">Select delivered unsettled COD orders to include in your settlement batch.</p>
            </div>
            <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
              {[
                { id: 'eligible', label: `Eligible (${dashboard.eligibleOrders.length})` },
                { id: 'in_transit', label: `In Transit (${dashboard.inTransitOrders.length})` },
                { id: 'settled', label: `Settled (${dashboard.settledOrders.length})` },
                { id: 'all', label: `All (${dashboard.allCodOrders.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setOrderViewMode(t.id)}
                  className={`upaya-btn upaya-btn-sm ${orderViewMode === t.id ? 'upaya-btn-dark' : 'upaya-btn-secondary'}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="upaya-toolbar" style={{ marginBottom: '12px' }}>
            <div className="upaya-search-box" style={{ flex: 1, minWidth: '200px' }}>
              <Search
                size={15}
                color="#94a3b8"
                style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                type="text"
                placeholder="Filter by NCM Order ID, RTC ref, receiver, branch..."
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              {selectableVisibleOrders.length > 0 && (
                <button type="button" onClick={toggleSelectAllVisible} className="upaya-btn upaya-btn-secondary upaya-btn-sm">
                  {allVisibleSelected ? 'Unselect All' : `Select All (${selectableVisibleOrders.length})`}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleExportOrdersCsv(visibleOrders, `ncm_cod_${orderViewMode}`)}
                disabled={visibleOrders.length === 0}
                className="upaya-btn upaya-btn-secondary upaya-btn-sm"
              >
                <Download size={13} /> CSV
              </button>
            </div>
          </div>

          {visibleOrders.length === 0 ? (
            <div className="upaya-empty">
              <Wallet size={28} color="#94a3b8" style={{ margin: '0 auto 8px' }} />
              <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#334155' }}>
                {orderViewMode === 'eligible' ? 'No delivered unsettled NCM COD orders found' : 'No NCM COD orders match filter'}
              </div>
              <div style={{ fontSize: '12px', marginTop: '4px' }}>
                Click <strong>Sync Live COD Status</strong> above to pull the latest delivery &amp; fee data from NCM.
              </div>
            </div>
          ) : (
            <div className="upaya-table-wrap" style={{ maxHeight: '490px', overflowY: 'auto' }}>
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
                    <th>NCM Order / Ref / Receiver</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Gross COD</th>
                    <th style={{ textAlign: 'right' }}>NCM Fee</th>
                    <th style={{ textAlign: 'right' }}>Net</th>
                    <th>Settlement</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleOrders.map((order) => {
                    const isSelectable = !order.is_settled && !order.open_request_code;
                    const isChecked = selectedIds.includes(order.ncm_order_id);
                    const statusMeta = getNcmStatusMeta(order.current_status);
                    return (
                      <tr
                        key={order.ncm_order_id}
                        onClick={() => isSelectable && toggleOrderSelection(order.ncm_order_id)}
                        style={{
                          cursor: isSelectable ? 'pointer' : 'default',
                          background: isChecked ? '#f0fdf4' : undefined,
                          opacity: isSelectable ? 1 : 0.74,
                        }}
                      >
                        <td style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            disabled={!isSelectable}
                            onChange={() => isSelectable && toggleOrderSelection(order.ncm_order_id)}
                            style={{ cursor: isSelectable ? 'pointer' : 'not-allowed', width: '15px', height: '15px' }}
                          />
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onTrackOrder?.(order.ncm_order_id);
                              }}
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
                              #{order.ncm_order_id}
                            </button>
                            {order.sender_branch_name && (
                              <span
                                style={{
                                  fontSize: '10px',
                                  fontWeight: 700,
                                  padding: '1px 6px',
                                  borderRadius: '4px',
                                  background: '#fef2f2',
                                  color: '#b91c1c',
                                  border: '1px solid #fecaca',
                                }}
                              >
                                {order.sender_branch_name}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '11px', color: '#475569', marginTop: '2px' }}>
                            {order.order_reference_id}
                            {order.receiver_name ? ` · ${order.receiver_name}` : ''}
                            {order.to_branch ? ` (${order.to_branch})` : ''}
                          </div>
                        </td>
                        <td>
                          <span className="upaya-pill" style={{ background: statusMeta.bg, color: statusMeta.color, fontSize: '10.5px' }}>
                            {statusMeta.label}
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
                            <span className="upaya-pill" style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #86efac' }}>
                              Settled
                            </span>
                          ) : order.open_request_code ? (
                            <span className="upaya-pill" style={{ background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a' }}>
                              {order.open_request_code}
                            </span>
                          ) : (
                            <span className="upaya-pill" style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #e2e8f0' }}>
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

        {/* RIGHT: Create COD Settlement Batch Form */}
        <form className="upaya-card" onSubmit={handleCreateRequest}>
          <div className="upaya-card-header" style={{ marginBottom: '14px' }}>
            <div>
              <h3 className="upaya-card-title">
                <Landmark size={17} color="#dc2626" />
                <span>Create NCM COD Request</span>
              </h3>
              <p className="upaya-card-desc">Lock batch net receivable &amp; payout account details.</p>
            </div>
            {selectedIds.length === 0 && (
              <button
                type="button"
                onClick={() => setManualMode((v) => !v)}
                className="upaya-btn upaya-btn-secondary upaya-btn-sm"
              >
                {manualMode ? 'Select Orders' : 'Manual Amount'}
              </button>
            )}
          </div>

          {/* Selection Summary Box */}
          <div
            style={{
              padding: '12px 14px',
              borderRadius: '10px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              marginBottom: '14px',
              fontSize: '12.5px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
              <span style={{ color: '#64748b' }}>Selected Orders:</span>
              <strong>{manualMode && selectedIds.length === 0 ? 'Manual Batch' : `${selectionTotals.count} Order(s)`}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
              <span style={{ color: '#64748b' }}>Gross COD Collected:</span>
              <strong>NPR {selectionTotals.gross.toLocaleString()}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ color: '#64748b' }}>Less NCM Delivery Fees:</span>
              <strong style={{ color: '#dc2626' }}>- NPR {selectionTotals.charge.toLocaleString()}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px dashed #cbd5e1', paddingTop: '6px', fontSize: '14px' }}>
              <span style={{ fontWeight: 700 }}>Net Receivable:</span>
              <strong style={{ color: '#15803d' }}>NPR {selectionTotals.net.toLocaleString()}</strong>
            </div>
          </div>

          {manualMode && selectedIds.length === 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
              <div>
                <label className="upaya-label">Gross COD (NPR) *</label>
                <input
                  type="number"
                  min="1"
                  className="upaya-input"
                  value={manualCodAmount}
                  onChange={(e) => setManualCodAmount(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="upaya-label">NCM Fees (NPR)</label>
                <input
                  type="number"
                  min="0"
                  className="upaya-input"
                  value={manualServiceCharge}
                  onChange={(e) => setManualServiceCharge(e.target.value)}
                />
              </div>
            </div>
          )}

          {/* Saved D1 Bank Profiles */}
          {dashboard.bankProfiles.length > 0 && (
            <div className="upaya-field">
              <label className="upaya-label">Saved Payout Profile (D1)</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {dashboard.bankProfiles.map((p) => (
                  <div
                    key={p.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '4px 9px',
                      borderRadius: '8px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      border: `1px solid ${String(selectedBankProfileId) === String(p.id) ? '#dc2626' : '#cbd5e1'}`,
                      background: String(selectedBankProfileId) === String(p.id) ? '#fef2f2' : '#ffffff',
                      color: '#0f172a',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => applyBankProfile(p)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontWeight: 700, color: 'inherit' }}
                    >
                      {p.label} ({p.account_number})
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBankProfile(p.id)}
                      title="Delete profile"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: '#94a3b8' }}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div className="upaya-field">
              <label className="upaya-label">Payout Method</label>
              <select
                className="upaya-select"
                value={bankDetails.payment_method}
                onChange={(e) => updateBankField('payment_method', e.target.value)}
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="upaya-field">
              <label className="upaya-label">Bank / Wallet Name</label>
              <input
                type="text"
                className="upaya-input"
                placeholder="e.g., Nabil Bank / eSewa"
                value={bankDetails.bank_name}
                onChange={(e) => updateBankField('bank_name', e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div className="upaya-field">
              <label className="upaya-label">Account Holder Name</label>
              <input
                type="text"
                className="upaya-input"
                value={bankDetails.account_holder_name}
                onChange={(e) => updateBankField('account_holder_name', e.target.value)}
              />
            </div>
            <div className="upaya-field">
              <label className="upaya-label">Account / Wallet Number</label>
              <input
                type="text"
                className="upaya-input upaya-input-mono"
                placeholder="Account or mobile wallet #"
                value={bankDetails.account_number}
                onChange={(e) => updateBankField('account_number', e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div className="upaya-field">
              <label className="upaya-label">NCM Ticket Ref (Optional)</label>
              <input
                type="text"
                className="upaya-input"
                placeholder="e.g., NCM-TKT-2026"
                value={ncmTicketRef}
                onChange={(e) => setNcmTicketRef(e.target.value)}
              />
            </div>
            <div className="upaya-field">
              <label className="upaya-label">Remarks / Notes</label>
              <input
                type="text"
                className="upaya-input"
                placeholder="Optional batch note"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '14px', fontSize: '12px', color: '#334155' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', cursor: 'pointer', fontWeight: 600 }}>
              <input type="checkbox" checked={saveBankProfile} onChange={(e) => setSaveBankProfile(e.target.checked)} />
              <span>Save payout bank details to Cloudflare D1 for future batches</span>
            </label>
            {selectedIds.length > 0 && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', cursor: 'pointer', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={notifyViaComments}
                  onChange={(e) => setNotifyViaComments(e.target.checked)}
                />
                <span>Also notify NCM operations via Order Comments API (POST /v1/comment)</span>
              </label>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="upaya-btn upaya-btn-primary"
            style={{ width: '100%' }}
          >
            {submitting ? <RefreshCw size={15} className="animate-spin" /> : <Send size={15} />}
            <span>{submitting ? 'Creating Settlement Batch...' : 'Create NCM COD Settlement Request'}</span>
          </button>
        </form>
      </div>

      {/* ── SETTLEMENT BATCH HISTORY & RECONCILIATION REPORT ── */}
      <div className="upaya-card">
        <div className="upaya-card-header">
          <div>
            <h3 className="upaya-card-title">
              <History size={17} color="#0f172a" />
              <span>NCM COD Settlement Batches &amp; Reconciliation Report ({dashboard.requests.length})</span>
            </h3>
            <p className="upaya-card-desc">
              Audit trail of raised batches, NCM tickets, bank credits, variances &amp; printable vouchers.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleExportHistoryCsv}
              disabled={filteredRequests.length === 0}
              className="upaya-btn upaya-btn-secondary upaya-btn-sm"
            >
              <Download size={13} /> Export Report CSV
            </button>
          </div>
        </div>

        <div className="upaya-toolbar">
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {[
              { id: 'all', label: 'All' },
              { id: 'requested', label: 'Requested' },
              { id: 'in_review', label: 'In Review' },
              { id: 'settled', label: 'Settled' },
              { id: 'cancelled', label: 'Cancelled' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setHistoryFilter(f.id)}
                className={`upaya-btn upaya-btn-sm ${historyFilter === f.id ? 'upaya-btn-dark' : 'upaya-btn-secondary'}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="upaya-search-box" style={{ minWidth: '220px', maxWidth: '300px' }}>
            <Search
              size={14}
              color="#94a3b8"
              style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              placeholder="Search batch code, ticket, bank ref..."
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
            />
          </div>
        </div>

        <div className="upaya-table-wrap">
          <table className="upaya-table">
            <thead>
              <tr>
                <th>Batch Code &amp; Origin</th>
                <th>Orders</th>
                <th style={{ textAlign: 'right' }}>Gross COD</th>
                <th style={{ textAlign: 'right' }}>Net Receivable</th>
                <th>NCM Ticket Ref</th>
                <th>Status &amp; Reconciliation</th>
                <th style={{ textAlign: 'center' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredRequests.map((req) => {
                const stMeta = getCodReqStatusMeta(req.status);
                const variance = Number(req.variance_amount || 0);
                return (
                  <tr key={req.id}>
                    <td>
                      <div style={{ fontWeight: 800, fontFamily: 'monospace', color: '#dc2626' }}>{req.request_code}</div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>
                        {req.sender_branch_name || 'Primary'} · {(req.created_at || '').slice(0, 16).replace('T', ' ')}
                      </div>
                    </td>
                    <td>
                      <strong>{req.order_count || 0}</strong>
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }}>
                      NPR {Number(req.total_cod_amount || 0).toLocaleString()}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 800, color: '#15803d' }}>
                      NPR {Number(req.net_receivable_amount || 0).toLocaleString()}
                    </td>
                    <td>
                      {editingTicketId === req.id ? (
                        <div style={{ display: 'flex', gap: '4px' }}>
                          <input
                            type="text"
                            className="upaya-input"
                            style={{ padding: '4px 7px', fontSize: '12px', width: '110px' }}
                            value={editingTicketVal}
                            onChange={(e) => setEditingTicketVal(e.target.value)}
                          />
                          <button type="button" onClick={() => handleSaveTicketRef(req.id)} className="upaya-btn upaya-btn-blue upaya-btn-sm">
                            Save
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}>
                          <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{req.ncm_ticket_ref || '—'}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTicketId(req.id);
                              setEditingTicketVal(req.ncm_ticket_ref || '');
                            }}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '2px' }}
                          >
                            <Edit2 size={12} />
                          </button>
                        </div>
                      )}
                    </td>
                    <td>
                      <span
                        className="upaya-pill"
                        style={{ background: stMeta.bg, color: stMeta.color, border: `1px solid ${stMeta.border}` }}
                      >
                        {stMeta.label}
                      </span>
                      {req.status === 'settled' && (
                        <div style={{ fontSize: '11px', color: '#475569', marginTop: '3px' }}>
                          Rcvd: <strong>NPR {Number(req.received_amount ?? req.net_receivable_amount ?? 0).toLocaleString()}</strong>
                          {variance !== 0 && (
                            <span style={{ color: '#dc2626', fontWeight: 700 }}> ({variance > 0 ? '+' : ''}{variance})</span>
                          )}
                          {req.bank_reference_no && <div>Ref: {req.bank_reference_no}</div>}
                        </div>
                      )}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'inline-flex', gap: '5px', flexWrap: 'wrap', justifyContent: 'center' }}>
                        <button
                          type="button"
                          onClick={() => setDetailModalReq(req)}
                          className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                          title="Inspect batch details & audit log"
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => printNcmSettlementVoucher(req)}
                          className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                          title="Print Settlement Voucher"
                        >
                          <Printer size={13} />
                        </button>
                        {(req.status === 'requested' || req.status === 'in_review') && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleSyncSingleBatch(req)}
                              disabled={syncingBatchId === req.id}
                              className="upaya-btn upaya-btn-blue upaya-btn-sm"
                              title="Sync live status from NCM"
                            >
                              <RefreshCw size={12} className={syncingBatchId === req.id ? 'animate-spin' : ''} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePushBatchComments(req)}
                              disabled={pushingCommentId === req.id}
                              className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                              title="Post COD follow-up comment to NCM orders"
                            >
                              <MessageSquare size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => openSettleModal(req)}
                              className="upaya-btn upaya-btn-green upaya-btn-sm"
                            >
                              <CheckCircle2 size={12} /> Settle
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUpdateStatus(req, 'cancelled')}
                              disabled={updatingId === req.id}
                              className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                              title="Cancel batch"
                              style={{ color: '#dc2626' }}
                            >
                              <Ban size={12} />
                            </button>
                          </>
                        )}
                        {req.status === 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(req, 'requested')}
                            className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                            title="Reopen batch"
                          >
                            <RotateCcw size={12} /> Reopen
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredRequests.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ padding: '26px', textAlign: 'center', color: '#94a3b8' }}>
                    No NCM COD settlement batches match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── MODAL 1: TICKET SUMMARY AFTER CREATION ── */}
      {ticketModalData && (
        <div className="upaya-modal-backdrop" onClick={() => setTicketModalData(null)}>
          <div className="upaya-modal-dialog" style={{ maxWidth: '640px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>
                NCM COD Settlement Summary — {ticketModalData.request_code}
              </h3>
              <button type="button" onClick={() => setTicketModalData(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <pre
              style={{
                background: '#0f172a',
                color: '#e2e8f0',
                padding: '14px',
                borderRadius: '10px',
                fontSize: '12px',
                whiteSpace: 'pre-wrap',
                maxHeight: '340px',
                overflowY: 'auto',
              }}
            >
              {ticketModalData.ticket_summary_text}
            </pre>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '14px' }}>
              <button
                type="button"
                onClick={() => copyText(ticketModalData.ticket_summary_text, 'ticket_txt')}
                className="upaya-btn upaya-btn-blue upaya-btn-sm"
              >
                {copiedKey === 'ticket_txt' ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedKey === 'ticket_txt' ? 'Copied!' : 'Copy Summary'}</span>
              </button>
              <button
                type="button"
                onClick={() => printNcmSettlementVoucher(ticketModalData)}
                className="upaya-btn upaya-btn-secondary upaya-btn-sm"
              >
                <Printer size={14} /> Print Voucher
              </button>
              <button type="button" onClick={() => setTicketModalData(null)} className="upaya-btn upaya-btn-dark upaya-btn-sm">
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 2: RECONCILE & MARK SETTLED ── */}
      {settleModalReq && (
        <div className="upaya-modal-backdrop" onClick={() => setSettleModalReq(null)}>
          <div className="upaya-modal-dialog" style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>
                Confirm Bank Reconciliation — {settleModalReq.request_code}
              </h3>
              <button type="button" onClick={() => setSettleModalReq(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleConfirmSettlement} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ padding: '10px 12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12.5px' }}>
                Expected Net Receivable:{' '}
                <strong style={{ color: '#15803d', fontSize: '14px' }}>
                  NPR {Number(settleModalReq.net_receivable_amount || 0).toLocaleString()}
                </strong>
              </div>
              <div>
                <label className="upaya-label">Actual Received Amount (NPR) *</label>
                <input
                  type="number"
                  step="0.01"
                  className="upaya-input"
                  value={settleForm.received_amount}
                  onChange={(e) => setSettleForm((p) => ({ ...p, received_amount: e.target.value }))}
                  required
                />
                <div style={{ fontSize: '11.5px', marginTop: '4px', color: settleVariancePreview === 0 ? '#15803d' : '#dc2626', fontWeight: 700 }}>
                  Variance: {settleVariancePreview === 0 ? 'NPR 0 (Exact Match)' : `NPR ${settleVariancePreview.toLocaleString()}`}
                </div>
              </div>
              <div>
                <label className="upaya-label">Bank / ConnectIPS Reference # *</label>
                <input
                  type="text"
                  className="upaya-input"
                  placeholder="e.g., CIPS-9843120"
                  value={settleForm.bank_reference_no}
                  onChange={(e) => setSettleForm((p) => ({ ...p, bank_reference_no: e.target.value }))}
                  required
                />
              </div>
              <div>
                <label className="upaya-label">NCM Ticket Reference</label>
                <input
                  type="text"
                  className="upaya-input"
                  value={settleForm.ncm_ticket_ref}
                  onChange={(e) => setSettleForm((p) => ({ ...p, ncm_ticket_ref: e.target.value }))}
                />
              </div>
              <div>
                <label className="upaya-label">Reconciliation Remarks</label>
                <input
                  type="text"
                  className="upaya-input"
                  placeholder="Verified against bank statement..."
                  value={settleForm.settlement_remarks}
                  onChange={(e) => setSettleForm((p) => ({ ...p, settlement_remarks: e.target.value }))}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                <button type="button" onClick={() => setSettleModalReq(null)} className="upaya-btn upaya-btn-secondary upaya-btn-sm">
                  Cancel
                </button>
                <button type="submit" disabled={updatingId === settleModalReq.id} className="upaya-btn upaya-btn-green upaya-btn-sm">
                  <CheckCircle2 size={14} /> Confirm Settled
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL 3: BATCH DETAIL & AUDIT TRAIL ── */}
      {detailModalReq && (
        <div className="upaya-modal-backdrop" onClick={() => setDetailModalReq(null)}>
          <div className="upaya-modal-dialog" style={{ maxWidth: '760px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', paddingBottom: '10px', borderBottom: '1px solid #f1f5f9' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>
                  Batch Detail — {detailModalReq.request_code}
                </h3>
                <div style={{ fontSize: '12px', color: '#64748b' }}>
                  {detailModalReq.sender_branch_name || 'Primary'} · {detailModalReq.payment_method} · {detailModalReq.bank_name} ({detailModalReq.account_number || '—'})
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" onClick={() => printNcmSettlementVoucher(detailModalReq)} className="upaya-btn upaya-btn-secondary upaya-btn-sm">
                  <Printer size={13} /> Print Voucher
                </button>
                <button type="button" onClick={() => setDetailModalReq(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                  <X size={18} />
                </button>
              </div>
            </div>

            {Array.isArray(detailModalReq.order_details) && detailModalReq.order_details.length > 0 && (
              <div className="upaya-table-wrap" style={{ maxHeight: '240px', overflowY: 'auto', marginBottom: '14px' }}>
                <table className="upaya-table">
                  <thead>
                    <tr>
                      <th>NCM Order #</th>
                      <th>RTC Ref</th>
                      <th>Receiver</th>
                      <th style={{ textAlign: 'right' }}>Gross COD</th>
                      <th style={{ textAlign: 'right' }}>Fee</th>
                      <th style={{ textAlign: 'right' }}>Net</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailModalReq.order_details.map((o, idx) => (
                      <tr key={idx}>
                        <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>#{o.ncm_order_id || o.tracking_code}</td>
                        <td>{o.order_reference_id}</td>
                        <td>{o.receiver_name || '—'}</td>
                        <td style={{ textAlign: 'right' }}>NPR {Number(o.cod_amount || 0).toLocaleString()}</td>
                        <td style={{ textAlign: 'right', color: '#dc2626' }}>-{Number(o.service_charge || 0).toLocaleString()}</td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: '#15803d' }}>NPR {Number(o.net_receivable || 0).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <h4 style={{ margin: '0 0 8px', fontSize: '13px', fontWeight: 800 }}>Audit History</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '180px', overflowY: 'auto' }}>
              {(detailModalReq.events || []).map((ev) => (
                <div key={ev.id} style={{ padding: '8px 10px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', fontSize: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <strong>{ev.event_type}</strong>
                    <span style={{ color: '#64748b', fontSize: '11px' }}>{ev.actor} · {ev.created_at}</span>
                  </div>
                  <div style={{ color: '#334155', marginTop: '2px' }}>{ev.description}</div>
                </div>
              ))}
              {(!detailModalReq.events || detailModalReq.events.length === 0) && (
                <div style={{ fontSize: '12px', color: '#94a3b8' }}>No audit events recorded yet.</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
