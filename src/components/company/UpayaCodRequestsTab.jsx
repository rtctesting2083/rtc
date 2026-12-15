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
import { upayaApi } from '../../integrations/upaya/upayaApi';
import { getUpayaStatusMeta } from '../../integrations/upaya/types';
import { useAuth } from '../../context/AuthContext';

const BANK_STORAGE_KEY = 'rtc_upaya_cod_bank_details';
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
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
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

function printSettlementVoucher(req) {
  const orders = Array.isArray(req.order_details) ? req.order_details : [];
  const win = window.open('', '_blank', 'width=900,height=780');
  if (!win) return;

  const rowsHtml = orders.length
    ? orders
        .map(
          (o, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td style="font-family:monospace;font-weight:700;">${o.tracking_code || '—'}</td>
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
  <title>Upaya COD Settlement Voucher — ${req.request_code}</title>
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
      <p>Upaya 3PL (Client API v1) — COD Settlement Statement Voucher</p>
    </div>
    <div style="text-align:right;">
      <div style="font-family:monospace;font-size:15px;font-weight:800;">${req.request_code}</div>
      <div class="badge" style="margin-top:4px;">${String(req.status || 'requested').toUpperCase()}</div>
      <div style="font-size:11px;color:#64748b;margin-top:4px;">Created: ${(req.created_at || '').slice(0, 16).replace('T', ' ')}</div>
    </div>
  </div>
  <div class="grid">
    <div class="meta-box">
      <div><strong>Upaya Origin Account:</strong> ${req.sender_branch_name || 'Primary Account'}</div>
      <div><strong>Upaya Ticket Ref #:</strong> ${req.upaya_ticket_ref || 'Not linked'}</div>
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
        <th>Upaya Tracking Code</th>
        <th>RTC Ref ID</th>
        <th>Receiver &amp; Location</th>
        <th style="text-align:right;">Gross COD</th>
        <th style="text-align:right;">Upaya Charge</th>
        <th style="text-align:right;">Net Receivable</th>
        <th>Upaya COD Status</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="totals">
    <div class="totals-row"><span>Total Orders</span><strong>${req.order_count || orders.length}</strong></div>
    <div class="totals-row"><span>Gross COD Collected</span><strong>NPR ${Number(req.total_cod_amount || 0).toLocaleString()}</strong></div>
    <div class="totals-row"><span>Less Upaya Delivery Charges</span><strong style="color:#b91c1c;">- NPR ${Number(req.total_service_charge || 0).toLocaleString()}</strong></div>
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

export function UpayaCodRequestsTab({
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
    portalUrl: 'https://portal.upaya.com.np',
    defaultOriginName: 'Primary Account',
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
      settledOnUpayaCount: 0,
      settledOnUpayaNet: 0,
    },
    senderAccountsSummary: [],
    bankProfiles: [],
    eligibleOrders: [],
    inTransitOrders: [],
    settledOrders: [],
    allCodOrders: [],
    requests: [],
  });

  // Order Selection & Filter State
  const [senderFilter, setSenderFilter] = useState('all');
  const [orderViewMode, setOrderViewMode] = useState('eligible'); // 'eligible' | 'in_transit' | 'settled' | 'all'
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedCodes, setSelectedCodes] = useState([]);

  // Request Form State
  const [manualMode, setManualMode] = useState(false);
  const [manualCodAmount, setManualCodAmount] = useState('');
  const [manualServiceCharge, setManualServiceCharge] = useState('');
  const [bankDetails, setBankDetails] = useState(loadFallbackBankDetails);
  const [selectedBankProfileId, setSelectedBankProfileId] = useState('');
  const [saveBankProfile, setSaveBankProfile] = useState(true);
  const [upayaTicketRef, setUpayaTicketRef] = useState('');
  const [notes, setNotes] = useState('');
  const [notifyViaComments, setNotifyViaComments] = useState(false);

  // History State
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
    upaya_ticket_ref: '',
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
    try {
      localStorage.setItem(BANK_STORAGE_KEY, JSON.stringify(next));
    } catch {}
  };

  const loadDashboard = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await upayaApi.getCodRequests();
      if (res) {
        const nextDash = {
          environment: res.environment || 'PRODUCTION',
          portalUrl: res.portalUrl || 'https://portal.upaya.com.np',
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
        if (onSummaryChange && res.summary) {
          onSummaryChange(res.summary);
        }

        // Auto-load default D1 bank profile if user hasn't entered an account number yet
        if (!silent && nextDash.bankProfiles.length > 0) {
          const def = nextDash.bankProfiles.find((p) => p.is_default) || nextDash.bankProfiles[0];
          if (def && (!bankDetails.account_number || !selectedBankProfileId)) {
            applyBankProfile(def);
          }
        }

        // Keep open detail modal synced with fresh data
        if (detailModalReq) {
          const freshReq = nextDash.requests.find((r) => r.id === detailModalReq.id);
          if (freshReq) setDetailModalReq(freshReq);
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

  const updateBankField = (field, value) => {
    setSelectedBankProfileId('');
    setBankDetails((prev) => {
      const next = { ...prev, [field]: value };
      try {
        localStorage.setItem(BANK_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleDeleteBankProfile = async (profileId) => {
    if (!window.confirm('Remove this saved payout bank profile from Cloudflare D1?')) return;
    try {
      const res = await upayaApi.deleteCodBankProfile(profileId);
      setDashboard((prev) => ({ ...prev, bankProfiles: res.profiles || [] }));
      if (String(selectedBankProfileId) === String(profileId)) {
        setSelectedBankProfileId('');
      }
      onToast?.('success', 'Payout bank profile removed.');
    } catch (err) {
      onToast?.('error', 'Failed to delete bank profile: ' + err.message, 0);
    }
  };

  // Sync live codSettlementStatus from Upaya (all or selected sender branch)
  const handleSyncCodStatuses = async () => {
    setSyncingStatus(true);
    try {
      const res = await upayaApi.syncCodStatuses(40, senderFilter === 'all' ? '' : senderFilter);
      await loadDashboard(true);
      const settledInfo =
        res.autoSettledRequests && res.autoSettledRequests.length > 0
          ? ` Auto-settled batches: ${res.autoSettledRequests.join(', ')}.`
          : '';
      onToast?.(
        'success',
        `Synced ${res.syncedCount} of ${res.totalChecked} Upaya COD orders via Client API v1.${settledInfo}`
      );
    } catch (err) {
      onToast?.('error', 'Failed to sync COD status from Upaya: ' + err.message, 0);
    } finally {
      setSyncingStatus(false);
    }
  };

  // Sync a single COD Request batch live with Upaya
  const handleSyncSingleBatch = async (reqRow) => {
    setSyncingBatchId(reqRow.id);
    try {
      const res = await upayaApi.syncCodRequestBatch(reqRow.id, actorName);
      await loadDashboard(true);
      if (res.autoSettled) {
        onToast?.(
          'success',
          `${reqRow.request_code}: All ${res.settledCount}/${res.totalChecked} orders reported Settled on Upaya — batch auto-settled!`
        );
      } else {
        onToast?.(
          'success',
          `${reqRow.request_code}: Synced ${res.syncedCount}/${res.totalChecked} orders (${res.settledCount} settled on Upaya).`
        );
      }
    } catch (err) {
      onToast?.('error', `Failed to sync batch ${reqRow.request_code}: ` + err.message, 0);
    } finally {
      setSyncingBatchId(null);
    }
  };

  // Push / Retry Upaya order comments for an existing batch
  const handlePushBatchComments = async (reqRow) => {
    setPushingCommentId(reqRow.id);
    try {
      const res = await upayaApi.pushCodRequestComments(reqRow.id, '', actorName);
      await loadDashboard(true);
      const c = res.commentNotifications || {};
      onToast?.(
        c.succeeded > 0 ? 'success' : 'error',
        `Upaya Order Comments (${reqRow.request_code}): ${c.succeeded || 0}/${c.attempted || 0} posted.${c.failed ? ` (${c.failed} skipped/failed by Upaya)` : ''}`
      );
    } catch (err) {
      onToast?.('error', 'Failed to push comments to Upaya: ' + err.message, 0);
    } finally {
      setPushingCommentId(null);
    }
  };

  // Orders shown in left table
  const visibleOrders = useMemo(() => {
    let base = dashboard.allCodOrders;
    if (orderViewMode === 'eligible') base = dashboard.eligibleOrders;
    else if (orderViewMode === 'in_transit') base = dashboard.inTransitOrders;
    else if (orderViewMode === 'settled') base = dashboard.settledOrders;

    if (senderFilter !== 'all') {
      base = base.filter(
        (o) => String(o.sender_branch_name || '').toLowerCase() === senderFilter.toLowerCase()
      );
    }

    const q = orderSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (o) =>
        String(o.tracking_code || '').toLowerCase().includes(q) ||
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

  // Computed totals + mixed-account detection for currently selected orders
  const selectedOrderObjects = useMemo(() => {
    const set = new Set(selectedCodes);
    return dashboard.allCodOrders.filter((o) => set.has(o.tracking_code));
  }, [dashboard.allCodOrders, selectedCodes]);

  const selectedDistinctSenders = useMemo(() => {
    return [...new Set(selectedOrderObjects.map((o) => o.sender_branch_name).filter(Boolean))];
  }, [selectedOrderObjects]);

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

  // Export CSV Helpers
  const handleExportOrdersCsv = (ordersToExport, filenamePrefix) => {
    if (!ordersToExport || ordersToExport.length === 0) {
      onToast?.('error', 'No orders available to export.');
      return;
    }
    const headers = [
      'Upaya Tracking Code',
      'RTC Order Ref',
      'Upaya Origin Branch',
      'Receiver Name',
      'Receiver Phone',
      'Destination',
      'Delivery Status',
      'Gross COD (NPR)',
      'Upaya Service Charge (NPR)',
      'Net Receivable (NPR)',
      'Upaya COD Status',
      'Service Charge Status',
      'Open Batch Code',
    ];
    const rows = ordersToExport.map((o) => [
      o.tracking_code,
      o.order_reference_id,
      o.sender_branch_name || '',
      o.receiver_name || '',
      o.receiver_phone || '',
      o.delivery_location || '',
      o.current_status || '',
      Number(o.cod_amount || 0),
      Number(o.service_charge || 0),
      Number(o.net_receivable || 0),
      o.cod_settlement_status || 'Not Settled',
      o.service_charge_status || '',
      o.open_request_code || '',
    ]);
    const dateTag = new Date().toISOString().slice(0, 10);
    downloadCsv(`${filenamePrefix}_${dateTag}.csv`, headers, rows);
    onToast?.('success', `Exported ${ordersToExport.length} COD order rows to CSV.`);
  };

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
        upaya_ticket_ref: upayaTicketRef,
        notes,
        notify_via_comments: notifyViaComments,
        requested_by: actorName,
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
        `COD Request ${res.request?.request_code || ''} created!${commentMsg} Copy the formatted summary or export CSV for your Upaya settlement ticket.`
      );

      if (res.request) {
        setTicketModalData({
          ...res.request,
          ticket_summary_text: res.ticketSummaryText || res.request.ticket_summary_text,
        });
      }
    } catch (err) {
      onToast?.('error', 'Failed to create COD request: ' + err.message, 0);
    } finally {
      setSubmitting(false);
    }
  };

  // Update Request Status (In Review / Cancel / Reopen)
  const handleUpdateStatus = async (reqRow, nextStatus) => {
    setUpdatingId(reqRow.id);
    try {
      await upayaApi.updateCodRequest(reqRow.id, { status: nextStatus, actor: actorName });
      await loadDashboard(true);
      onToast?.('success', `COD Request ${reqRow.request_code} marked as ${getCodReqStatusMeta(nextStatus).label}.`);
    } catch (err) {
      onToast?.('error', 'Failed to update status: ' + err.message, 0);
    } finally {
      setUpdatingId(null);
    }
  };

  // Open Reconciliation Settlement Modal
  const openSettleModal = (reqRow) => {
    setSettleModalReq(reqRow);
    setSettleForm({
      bank_reference_no: reqRow.bank_reference_no || '',
      received_amount: String(reqRow.received_amount ?? reqRow.net_receivable_amount ?? 0),
      upaya_ticket_ref: reqRow.upaya_ticket_ref || '',
      settlement_remarks: reqRow.settlement_remarks || '',
    });
  };

  const handleConfirmSettlement = async (e) => {
    e.preventDefault();
    if (!settleModalReq) return;
    setUpdatingId(settleModalReq.id);
    try {
      await upayaApi.updateCodRequest(settleModalReq.id, {
        status: 'settled',
        bank_reference_no: settleForm.bank_reference_no,
        received_amount: Number(settleForm.received_amount || 0),
        upaya_ticket_ref: settleForm.upaya_ticket_ref,
        settlement_remarks: settleForm.settlement_remarks,
        settled_by: actorName,
        actor: actorName,
      });
      setSettleModalReq(null);
      await loadDashboard(true);
      onToast?.('success', `COD Request ${settleModalReq.request_code} reconciled and marked Settled!`);
    } catch (err) {
      onToast?.('error', 'Failed to confirm settlement: ' + err.message, 0);
    } finally {
      setUpdatingId(null);
    }
  };

  // Save Ticket Reference inline
  const handleSaveTicketRef = async (reqId) => {
    setUpdatingId(reqId);
    try {
      await upayaApi.updateCodRequest(reqId, { upaya_ticket_ref: editingTicketVal, actor: actorName });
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
    let list = dashboard.requests;
    if (historyFilter !== 'all') {
      list = list.filter((r) => r.status === historyFilter);
    }
    const q = historySearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        String(r.request_code || '').toLowerCase().includes(q) ||
        String(r.upaya_ticket_ref || '').toLowerCase().includes(q) ||
        String(r.bank_reference_no || '').toLowerCase().includes(q) ||
        String(r.sender_branch_name || '').toLowerCase().includes(q) ||
        String(r.bank_name || '').toLowerCase().includes(q) ||
        (Array.isArray(r.tracking_codes) && r.tracking_codes.some((c) => c.toLowerCase().includes(q)))
    );
  }, [dashboard.requests, historyFilter, historySearch]);

  const { summary } = dashboard;
  const settleVariancePreview = settleModalReq
    ? Number(((Number(settleForm.received_amount || 0)) - Number(settleModalReq.net_receivable_amount || 0)).toFixed(2))
    : 0;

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
              <strong>Prepaid Account Mode is ON:</strong> New orders send <code>cod_amount = 0</code>. Existing COD orders dispatched previously can still be settled and reconciled here.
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
            <div className="upaya-kpi-value">
              NPR {Number(summary.inTransitCod || 0).toLocaleString()}
            </div>
            <div className="upaya-kpi-sub">
              {summary.inTransitOrderCount} active COD{summary.cancelledOrReturnedCount > 0 ? ` · ${summary.cancelledOrReturnedCount} cancelled/RTV` : ''}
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
              {summary.pendingRequestCount} open batch{summary.pendingRequestCount === 1 ? '' : 'es'} · Gross NPR {Number(summary.pendingRequestedGrossCod || 0).toLocaleString()}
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
              NPR {Number(summary.totalReceivedAmount || summary.totalSettledAmount || summary.settledOnUpayaNet || 0).toLocaleString()}
            </div>
            <div className="upaya-kpi-sub">
              {summary.settledRequestCount} batch{summary.settledRequestCount === 1 ? '' : 'es'} · {summary.settledOnUpayaCount} Upaya settled
              {Number(summary.totalVarianceAmount || 0) !== 0 && (
                <span style={{ color: '#dc2626', fontWeight: 700 }}>
                  {' '}· Var {Number(summary.totalVarianceAmount) > 0 ? '+' : ''}{Number(summary.totalVarianceAmount).toLocaleString()}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── COMPLETE UPAYA COD SETTLEMENT WORKFLOW BANNER (CLIENT API v1) ── */}
      <div
        className="upaya-card"
        style={{
          padding: '18px 20px',
          background: 'linear-gradient(135deg, #ffffff 0%, #fef2f2 100%)',
          borderColor: '#fecaca',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ maxWidth: '680px' }}>
            <div style={{ fontWeight: 800, fontSize: '14.5px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={17} color="#dc2626" />
              <span>How Upaya COD Settlement Works (Client API v1)</span>
            </div>
            <div style={{ fontSize: '12.5px', color: '#475569', marginTop: '3px', lineHeight: 1.5 }}>
              Upaya Client API v1 exposes live <code>codSettlementStatus</code> &amp; <code>serviceCharge</code> via <code>GET /track-order</code> and supports order notes via <code>POST /orders/&#123;code&#125;/comments</code>. Group delivered orders per Origin Branch, raise your Upaya Settlement Ticket, and reconcile bank credits with voucher tracking.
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
            <button
              type="button"
              onClick={() => handleExportOrdersCsv(dashboard.eligibleOrders, 'upaya_cod_eligible')}
              disabled={dashboard.eligibleOrders.length === 0}
              className="upaya-btn upaya-btn-secondary upaya-btn-sm"
            >
              <Download size={14} />
              <span>Export Eligible CSV</span>
            </button>
            <a
              href={dashboard.portalUrl || 'https://portal.upaya.com.np'}
              target="_blank"
              rel="noopener noreferrer"
              className="upaya-btn upaya-btn-primary upaya-btn-sm"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={14} />
              <span>Open Upaya Portal</span>
            </a>
          </div>
        </div>

        <div className="upaya-cod-workflow-grid">
          <div className="upaya-cod-workflow-step">
            <span className="upaya-cod-workflow-num">1</span>
            <div>
              <div style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a' }}>Sync Live Upaya Status</div>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                Pull exact delivered status, <code>serviceCharge</code> &amp; <code>codSettlementStatus</code>.
              </div>
            </div>
          </div>
          <div className="upaya-cod-workflow-step">
            <span className="upaya-cod-workflow-num">2</span>
            <div>
              <div style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a' }}>Create Batch by Branch</div>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                Select delivered COD orders per Upaya Origin Account to lock exact Net Receivable.
              </div>
            </div>
          </div>
          <div className="upaya-cod-workflow-step">
            <span className="upaya-cod-workflow-num">3</span>
            <div>
              <div style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a' }}>Raise Ticket &amp; Push Note</div>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                Copy formatted ticket text or attach CSV in Upaya Portal, and attach Ticket Ref #.
              </div>
            </div>
          </div>
          <div className="upaya-cod-workflow-step">
            <span className="upaya-cod-workflow-num">4</span>
            <div>
              <div style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a' }}>Verify Bank Credit</div>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                Auto-settle via live API sync or confirm Bank/ConnectIPS Voucher # &amp; variance.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── MULTI-BRANCH UPAYA ACCOUNT FILTER BAR ── */}
      {dashboard.senderAccountsSummary.length > 0 && (
        <div className="upaya-card" style={{ padding: '14px 18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
            <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Building2 size={15} color="#dc2626" />
              <span>Filter by Upaya Origin Account / Sender Branch</span>
            </div>
            <span style={{ fontSize: '11.5px', color: '#64748b' }}>
              Upaya settles COD separately per Sender Branch API account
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
                Choose delivered unsettled COD orders to include in your settlement batch.
              </p>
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
                  className={`upaya-btn upaya-btn-sm ${
                    orderViewMode === t.id ? 'upaya-btn-dark' : 'upaya-btn-secondary'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="upaya-toolbar" style={{ marginBottom: '12px' }}>
            <div className="upaya-search-wrap" style={{ flex: 1, minWidth: '200px' }}>
              <Search size={15} className="upaya-search-icon" />
              <input
                type="text"
                className="upaya-input"
                placeholder="Filter by Upaya code, RTC ref, receiver, destination, branch..."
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
                  ? 'No delivered unsettled COD orders match your filter'
                  : 'No Upaya COD orders found'}
              </div>
              <div style={{ fontSize: '12px', marginTop: '4px', maxWidth: '380px', marginInline: 'auto' }}>
                Click <strong>Sync Live COD Status</strong> above to pull the latest delivery &amp; settlement statuses from Upaya Client API v1.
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
                    <th>Upaya Code / Ref / Receiver</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Gross COD</th>
                    <th style={{ textAlign: 'right' }}>Upaya Fee</th>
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
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onTrackOrder?.(order.tracking_code);
                              }}
                              title="Inspect live Upaya tracking & COD details"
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
                            {order.delivery_location ? ` (${order.delivery_location})` : ''}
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
                          <div>- {Number(order.service_charge || 0).toLocaleString()}</div>
                          {order.service_charge_status && (
                            <div style={{ fontSize: '10px', color: '#64748b' }}>{order.service_charge_status}</div>
                          )}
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

        {/* RIGHT: Create COD Settlement Request Form */}
        <form className="upaya-card" onSubmit={handleCreateRequest}>
          <div className="upaya-card-header" style={{ marginBottom: '14px' }}>
            <div>
              <h3 className="upaya-card-title">
                <Landmark size={17} color="#dc2626" />
                <span>Create COD Request</span>
              </h3>
              <p className="upaya-card-desc">
                Lock batch net receivable &amp; submit payout account details.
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

          {/* Mixed Sender Branch Warning */}
          {selectedDistinctSenders.length > 1 && (
            <div className="upaya-alert upaya-alert-error" style={{ padding: '10px 12px', marginBottom: '12px', fontSize: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>
                  <strong>Mixed Upaya Accounts Selected ({selectedDistinctSenders.join(', ')}):</strong>{' '}
                  Upaya processes COD settlements per Sender Branch account. Filter by one Origin Account above for cleaner Upaya tickets.
                </span>
              </div>
            </div>
          )}

          {/* Selection Summary Box */}
          <div className="upaya-cod-summary-box">
            <div className="upaya-cod-summary-row">
              <span>Selected Orders</span>
              <strong style={{ color: '#0f172a' }}>
                {manualMode && selectedCodes.length === 0
                  ? 'Manual Entry'
                  : `${selectionTotals.count} order${selectionTotals.count === 1 ? '' : 's'}`}
              </strong>
            </div>
            {selectedDistinctSenders.length > 0 && (
              <div className="upaya-cod-summary-row">
                <span>Upaya Origin Account</span>
                <strong style={{ color: '#b91c1c' }}>{selectedDistinctSenders.join(', ')}</strong>
              </div>
            )}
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

          {/* Manual Amount Fields */}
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

          {/* Saved D1 Payout Profiles */}
          {dashboard.bankProfiles.length > 0 && (
            <div className="upaya-field" style={{ marginBottom: '10px' }}>
              <label className="upaya-label">
                <span>Saved Payout Accounts (Cloudflare D1)</span>
                <span style={{ fontSize: '11px', color: '#16a34a', fontWeight: 600 }}>Shared with all admins</span>
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {dashboard.bankProfiles.map((prof) => {
                  const active = String(selectedBankProfileId) === String(prof.id);
                  return (
                    <div
                      key={prof.id}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '4px 8px',
                        borderRadius: '8px',
                        border: `1px solid ${active ? '#dc2626' : '#cbd5e1'}`,
                        background: active ? '#fef2f2' : '#f8fafc',
                        fontSize: '11.5px',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => applyBankProfile(prof)}
                        style={{
                          border: 'none',
                          background: 'none',
                          padding: 0,
                          fontWeight: 700,
                          color: active ? '#b91c1c' : '#334155',
                          cursor: 'pointer',
                        }}
                      >
                        {prof.label}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBankProfile(prof.id)}
                        title="Delete saved profile"
                        style={{
                          border: 'none',
                          background: 'none',
                          padding: '0 2px',
                          color: '#94a3b8',
                          cursor: 'pointer',
                          display: 'inline-flex',
                        }}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Payout Method & Bank Account Details */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div className="upaya-field" style={{ marginBottom: '10px' }}>
              <label className="upaya-label">Payout Method</label>
              <select
                className="upaya-select"
                value={bankDetails.payment_method}
                onChange={(e) => updateBankField('payment_method', e.target.value)}
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>{pm}</option>
                ))}
              </select>
            </div>
            <div className="upaya-field" style={{ marginBottom: '10px' }}>
              <label className="upaya-label">
                {bankDetails.payment_method === 'eSewa' || bankDetails.payment_method === 'Khalti'
                  ? 'Wallet Provider'
                  : 'Bank Name'}
              </label>
              <input
                type="text"
                className="upaya-input"
                placeholder="e.g., Nabil Bank / NIC Asia"
                value={bankDetails.bank_name}
                onChange={(e) => updateBankField('bank_name', e.target.value)}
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
              <label className="upaya-label">Account / Wallet Number</label>
              <input
                type="text"
                className="upaya-input upaya-input-mono"
                placeholder="0123456789..."
                value={bankDetails.account_number}
                onChange={(e) => updateBankField('account_number', e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div className="upaya-field" style={{ marginBottom: '10px' }}>
              <label className="upaya-label">Bank Branch</label>
              <input
                type="text"
                className="upaya-input"
                placeholder="e.g., Butwal / Kathmandu"
                value={bankDetails.bank_branch}
                onChange={(e) => updateBankField('bank_branch', e.target.value)}
              />
            </div>
            <div className="upaya-field" style={{ marginBottom: '10px' }}>
              <label className="upaya-label">Upaya Ticket Ref #</label>
              <input
                type="text"
                className="upaya-input"
                placeholder="Optional (add later)"
                value={upayaTicketRef}
                onChange={(e) => setUpayaTicketRef(e.target.value)}
              />
            </div>
          </div>

          <div className="upaya-field" style={{ marginBottom: '10px' }}>
            <label className="upaya-label">Notes / Batch Description</label>
            <input
              type="text"
              className="upaya-input"
              placeholder="e.g., Weekly Butwal hub COD settlement batch..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {bankDetails.account_number?.trim() && (
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '12px',
                color: '#334155',
                fontWeight: 600,
                marginBottom: '10px',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={saveBankProfile}
                onChange={(e) => setSaveBankProfile(e.target.checked)}
                style={{ width: '14px', height: '14px' }}
              />
              <span>Save payout bank details in Cloudflare D1 as default for all admins</span>
            </label>
          )}

          {selectedCodes.length > 0 && (
            <div className="upaya-toggle-row" style={{ padding: '10px 12px', marginBottom: '14px' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '12.5px', color: '#0f172a' }}>
                  Notify via Upaya Order Comments API
                </div>
                <div style={{ fontSize: '11px', color: '#64748b' }}>
                  Posts COD request reference to each selected order via <code>POST /orders/&#123;code&#125;/comments</code>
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
                ? 'Creating COD Settlement Batch...'
                : `Create COD Request${selectionTotals.net > 0 ? ` (NPR ${selectionTotals.net.toLocaleString()})` : ''}`}
            </span>
          </button>
        </form>
      </div>

      {/* ── COD REQUEST HISTORY & RECONCILIATION TABLE ── */}
      <div className="upaya-card">
        <div className="upaya-card-header">
          <div>
            <h3 className="upaya-card-title">
              <FileText size={17} color="#0f172a" />
              <span>COD Settlement Request History &amp; Reconciliation</span>
            </h3>
            <p className="upaya-card-desc">
              Sync individual batches with Upaya Client API v1, attach Ticket Ref #s, export CSVs, print vouchers, and reconcile bank credits.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="upaya-search-wrap" style={{ width: '210px' }}>
              <Search size={14} className="upaya-search-icon" />
              <input
                type="text"
                className="upaya-input"
                style={{ paddingTop: '6px', paddingBottom: '6px', fontSize: '12px' }}
                placeholder="Search code, ticket, voucher..."
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
              />
            </div>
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
              No COD settlement requests found
            </div>
            <div style={{ fontSize: '12px', marginTop: '4px' }}>
              Select delivered COD orders above and click <strong>Create COD Request</strong> to start settling with Upaya.
            </div>
          </div>
        ) : (
          <div className="upaya-table-wrap">
            <table className="upaya-table">
              <thead>
                <tr>
                  <th>Request / Origin</th>
                  <th>Orders &amp; Upaya Sync</th>
                  <th style={{ textAlign: 'right' }}>Expected / Received</th>
                  <th>Payout &amp; Voucher</th>
                  <th>Upaya Ticket Ref</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRequests.map((req) => {
                  const st = getCodReqStatusMeta(req.status);
                  const isBusy = updatingId === req.id;
                  const isSyncingThis = syncingBatchId === req.id;
                  const codes = Array.isArray(req.tracking_codes) ? req.tracking_codes : [];
                  const settledCount = Number(req.settled_orders_in_batch || 0);
                  const variance = Number(req.variance_amount || 0);
                  return (
                    <tr key={req.id}>
                      <td>
                        <div style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: '12.5px', color: '#0f172a' }}>
                          {req.request_code}
                        </div>
                        {req.sender_branch_name && (
                          <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#b91c1c', marginTop: '2px' }}>
                            {req.sender_branch_name}
                          </div>
                        )}
                        <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                          {(req.created_at || '').replace('T', ' ').slice(0, 16)}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, fontSize: '12.5px', color: '#0f172a' }}>
                          {req.order_count || codes.length || 0} order{(req.order_count || codes.length) === 1 ? '' : 's'}
                        </div>
                        {codes.length > 0 && (
                          <div style={{ fontSize: '11px', color: settledCount === codes.length ? '#15803d' : '#64748b', fontWeight: 600, marginTop: '2px' }}>
                            Upaya Settled: {settledCount}/{codes.length}
                          </div>
                        )}
                        {codes.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px', maxWidth: '200px' }}>
                            {codes.slice(0, 2).map((code) => (
                              <span
                                key={code}
                                style={{
                                  fontFamily: 'monospace',
                                  fontSize: '10px',
                                  background: '#f1f5f9',
                                  color: '#334155',
                                  padding: '1px 5px',
                                  borderRadius: '4px',
                                }}
                              >
                                {code}
                              </span>
                            ))}
                            {codes.length > 2 && (
                              <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 600 }}>
                                +{codes.length - 2} more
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
                        {req.status === 'settled' && req.received_amount !== null && req.received_amount !== undefined && (
                          <div style={{ fontSize: '11px', fontWeight: 700, color: variance === 0 ? '#15803d' : '#dc2626', marginTop: '2px' }}>
                            Recvd: NPR {Number(req.received_amount).toLocaleString()}
                            {variance !== 0 ? ` (${variance > 0 ? '+' : ''}${variance.toLocaleString()})` : ''}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, fontSize: '11.5px', color: '#0f172a' }}>
                          {req.payment_method || 'Bank Transfer'}
                          {req.bank_name ? ` · ${req.bank_name}` : ''}
                        </div>
                        {req.account_number && (
                          <div style={{ fontFamily: 'monospace', fontSize: '11px', color: '#475569' }}>
                            {req.account_number}
                          </div>
                        )}
                        {req.bank_reference_no && (
                          <div style={{ fontSize: '11px', color: '#15803d', fontWeight: 700, marginTop: '2px' }}>
                            Ref: {req.bank_reference_no}
                          </div>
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
                              style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', padding: '2px' }}
                            >
                              <Edit2 size={13} />
                            </button>
                          </div>
                        )}
                      </td>
                      <td>
                        <span
                          className="upaya-pill"
                          style={{ background: st.bg, color: st.color, border: `1px solid ${st.border}` }}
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
                        <div style={{ display: 'inline-flex', gap: '5px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            onClick={() => setDetailModalReq(req)}
                            className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                            title="Inspect batch orders & audit log"
                          >
                            <Eye size={13} />
                            <span>Details</span>
                          </button>

                          {codes.length > 0 && (req.status === 'requested' || req.status === 'in_review') && (
                            <button
                              type="button"
                              disabled={isSyncingThis}
                              onClick={() => handleSyncSingleBatch(req)}
                              className="upaya-btn upaya-btn-blue upaya-btn-sm"
                              title="Sync this batch live with Upaya API v1"
                            >
                              <RefreshCw size={13} className={isSyncingThis ? 'animate-spin' : ''} />
                              <span>{isSyncingThis ? 'Syncing' : 'Sync'}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setTicketModalData(req)}
                            className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                            title="Copy ticket summary & download CSV"
                          >
                            <FileText size={13} />
                            <span>Ticket</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => printSettlementVoucher(req)}
                            className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                            title="Print COD Settlement Voucher"
                          >
                            <Printer size={13} />
                          </button>

                          {req.status === 'requested' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleUpdateStatus(req, 'in_review')}
                              className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                            >
                              In Review
                            </button>
                          )}

                          {(req.status === 'requested' || req.status === 'in_review') && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => openSettleModal(req)}
                                className="upaya-btn upaya-btn-green upaya-btn-sm"
                              >
                                <CheckCircle2 size={13} />
                                <span>Settle</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleUpdateStatus(req, 'cancelled')}
                                className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                                title="Cancel COD request (releases orders)"
                              >
                                <Ban size={13} />
                              </button>
                            </>
                          )}

                          {req.status === 'cancelled' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleUpdateStatus(req, 'requested')}
                              className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                              title="Reopen cancelled COD request"
                            >
                              <RotateCcw size={13} />
                              <span>Reopen</span>
                            </button>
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

      {/* ── MODAL 1: TICKET SUMMARY, CSV EXPORT & UPAYA COMMENTS PUSH ── */}
      {ticketModalData && (
        <div className="upaya-modal-backdrop" onClick={() => setTicketModalData(null)}>
          <div className="upaya-modal-dialog" style={{ maxWidth: '680px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                  Upaya Settlement Ticket — {ticketModalData.request_code}
                </h3>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                  Copy this formatted breakdown or download CSV to attach to your Upaya Portal COD Settlement Ticket.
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

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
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
                {Array.isArray(ticketModalData.order_details) && ticketModalData.order_details.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleExportOrdersCsv(ticketModalData.order_details, ticketModalData.request_code)}
                    className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                  >
                    <Download size={14} />
                    <span>Download CSV</span>
                  </button>
                )}
                {ticketModalData.id && Array.isArray(ticketModalData.tracking_codes) && ticketModalData.tracking_codes.length > 0 && (
                  <button
                    type="button"
                    disabled={pushingCommentId === ticketModalData.id}
                    onClick={() => handlePushBatchComments(ticketModalData)}
                    className="upaya-btn upaya-btn-blue upaya-btn-sm"
                  >
                    <MessageSquare size={14} />
                    <span>{pushingCommentId === ticketModalData.id ? 'Posting...' : 'Push Upaya Comment'}</span>
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => copyText(ticketModalData.ticket_summary_text, 'ticket_modal')}
                  className="upaya-btn upaya-btn-primary upaya-btn-sm"
                >
                  {copiedKey === 'ticket_modal' ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedKey === 'ticket_modal' ? 'Copied!' : 'Copy Ticket Text'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTicketModalData(null)}
                  className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 2: BANK SETTLEMENT CONFIRMATION & RECONCILIATION ── */}
      {settleModalReq && (
        <div className="upaya-modal-backdrop" onClick={() => setSettleModalReq(null)}>
          <div className="upaya-modal-dialog" style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                  Confirm Bank Settlement — {settleModalReq.request_code}
                </h3>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                  Record Upaya payout voucher &amp; reconcile exact amount credited to R.T.C. account.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSettleModalReq(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={18} />
              </button>
            </div>

            <div className="upaya-cod-summary-box" style={{ marginBottom: '14px' }}>
              <div className="upaya-cod-summary-row">
                <span>Orders in Batch</span>
                <strong>{settleModalReq.order_count || 0} orders</strong>
              </div>
              <div className="upaya-cod-summary-row">
                <span>Expected Net Receivable</span>
                <strong>NPR {Number(settleModalReq.net_receivable_amount || 0).toLocaleString()}</strong>
              </div>
              <div className="upaya-cod-summary-row">
                <span>Variance (Received − Expected)</span>
                <strong style={{ color: settleVariancePreview === 0 ? '#15803d' : '#dc2626' }}>
                  {settleVariancePreview === 0
                    ? 'NPR 0 (Exact Match)'
                    : `${settleVariancePreview > 0 ? '+' : ''}NPR ${settleVariancePreview.toLocaleString()}`}
                </strong>
              </div>
            </div>

            <form onSubmit={handleConfirmSettlement}>
              <div className="upaya-field" style={{ marginBottom: '12px' }}>
                <label className="upaya-label">Actual Amount Credited in Bank (NPR) *</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  required
                  className="upaya-input"
                  value={settleForm.received_amount}
                  onChange={(e) => setSettleForm((f) => ({ ...f, received_amount: e.target.value }))}
                />
              </div>

              <div className="upaya-field" style={{ marginBottom: '12px' }}>
                <label className="upaya-label">Bank / ConnectIPS / Wallet Reference # *</label>
                <input
                  type="text"
                  required
                  className="upaya-input upaya-input-mono"
                  placeholder="e.g., CIPS-20261215-88321 or Deposit Voucher #"
                  value={settleForm.bank_reference_no}
                  onChange={(e) => setSettleForm((f) => ({ ...f, bank_reference_no: e.target.value }))}
                />
              </div>

              <div className="upaya-field" style={{ marginBottom: '12px' }}>
                <label className="upaya-label">Upaya Support Ticket Ref #</label>
                <input
                  type="text"
                  className="upaya-input"
                  placeholder="e.g., TKT-2026-4812"
                  value={settleForm.upaya_ticket_ref}
                  onChange={(e) => setSettleForm((f) => ({ ...f, upaya_ticket_ref: e.target.value }))}
                />
              </div>

              <div className="upaya-field" style={{ marginBottom: '16px' }}>
                <label className="upaya-label">Reconciliation Remarks</label>
                <input
                  type="text"
                  className="upaya-input"
                  placeholder="Optional notes (e.g., ConnectIPS fee deducted, verified in statement)"
                  value={settleForm.settlement_remarks}
                  onChange={(e) => setSettleForm((f) => ({ ...f, settlement_remarks: e.target.value }))}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setSettleModalReq(null)}
                  className="upaya-btn upaya-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingId === settleModalReq.id}
                  className="upaya-btn upaya-btn-green"
                >
                  <CheckCircle2 size={15} />
                  <span>{updatingId === settleModalReq.id ? 'Confirming...' : 'Confirm & Mark Settled'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL 3: BATCH DETAILS, PER-ORDER BREAKDOWN & AUDIT LOG ── */}
      {detailModalReq && (
        <div className="upaya-modal-backdrop" onClick={() => setDetailModalReq(null)}>
          <div className="upaya-modal-dialog" style={{ maxWidth: '860px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
                  COD Batch Details — {detailModalReq.request_code}
                </h3>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                  Origin Account: <strong>{detailModalReq.sender_branch_name || 'Primary Account'}</strong> · Requested by {detailModalReq.requested_by || 'Admin'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => handleExportOrdersCsv(detailModalReq.order_details || [], detailModalReq.request_code)}
                  className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                >
                  <Download size={13} />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => printSettlementVoucher(detailModalReq)}
                  className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                >
                  <Printer size={13} />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailModalReq(null)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '4px' }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Financial Summary Strip */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gap: '10px',
                marginBottom: '16px',
              }}
            >
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px' }}>
                <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 700 }}>Gross COD</div>
                <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>
                  NPR {Number(detailModalReq.total_cod_amount || 0).toLocaleString()}
                </div>
              </div>
              <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '10px', padding: '10px 12px' }}>
                <div style={{ fontSize: '11px', color: '#991b1b', fontWeight: 700 }}>Upaya Delivery Fee</div>
                <div style={{ fontSize: '15px', fontWeight: 800, color: '#dc2626', marginTop: '2px' }}>
                  - NPR {Number(detailModalReq.total_service_charge || 0).toLocaleString()}
                </div>
              </div>
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '10px', padding: '10px 12px' }}>
                <div style={{ fontSize: '11px', color: '#166534', fontWeight: 700 }}>Net Receivable</div>
                <div style={{ fontSize: '15px', fontWeight: 800, color: '#15803d', marginTop: '2px' }}>
                  NPR {Number(detailModalReq.net_receivable_amount || 0).toLocaleString()}
                </div>
              </div>
              <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '10px', padding: '10px 12px' }}>
                <div style={{ fontSize: '11px', color: '#1e40af', fontWeight: 700 }}>Bank Credited / Ref</div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#1e3a8a', marginTop: '2px' }}>
                  {detailModalReq.status === 'settled'
                    ? `NPR ${Number(detailModalReq.received_amount ?? detailModalReq.net_receivable_amount ?? 0).toLocaleString()}`
                    : 'Pending'}
                </div>
                {detailModalReq.bank_reference_no && (
                  <div style={{ fontSize: '10.5px', fontFamily: 'monospace', color: '#1e40af' }}>
                    {detailModalReq.bank_reference_no}
                  </div>
                )}
              </div>
            </div>

            {/* Itemized Orders Table */}
            <div style={{ fontWeight: 800, fontSize: '13px', color: '#0f172a', marginBottom: '8px' }}>
              Itemized Upaya Orders ({(detailModalReq.order_details || []).length})
            </div>
            <div className="upaya-table-wrap" style={{ maxHeight: '240px', overflowY: 'auto', marginBottom: '16px' }}>
              <table className="upaya-table">
                <thead>
                  <tr>
                    <th>Upaya Tracking Code</th>
                    <th>RTC Ref &amp; Receiver</th>
                    <th style={{ textAlign: 'right' }}>Gross COD</th>
                    <th style={{ textAlign: 'right' }}>Upaya Fee</th>
                    <th style={{ textAlign: 'right' }}>Net</th>
                    <th>Upaya Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(detailModalReq.order_details || []).map((o) => (
                    <tr key={o.tracking_code}>
                      <td>
                        <button
                          type="button"
                          onClick={() => onTrackOrder?.(o.tracking_code)}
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
                          {o.tracking_code}
                        </button>
                      </td>
                      <td style={{ fontSize: '12px' }}>
                        <div style={{ fontWeight: 600 }}>{o.order_reference_id || '—'}</div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          {o.receiver_name || '—'}{o.delivery_location ? ` · ${o.delivery_location}` : ''}
                        </div>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700, fontSize: '12px' }}>
                        NPR {Number(o.cod_amount || 0).toLocaleString()}
                      </td>
                      <td style={{ textAlign: 'right', color: '#dc2626', fontSize: '12px' }}>
                        - {Number(o.service_charge || 0).toLocaleString()}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 800, color: '#15803d', fontSize: '12px' }}>
                        NPR {Number(o.net_receivable || 0).toLocaleString()}
                      </td>
                      <td>
                        <span
                          className="upaya-pill"
                          style={{
                            background: String(o.cod_settlement_status || '').toLowerCase() === 'settled' ? '#dcfce7' : '#f1f5f9',
                            color: String(o.cod_settlement_status || '').toLowerCase() === 'settled' ? '#15803d' : '#475569',
                            fontSize: '10.5px',
                          }}
                        >
                          {o.cod_settlement_status || 'Not Settled'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Comment Push Summary (if used) */}
            {detailModalReq.comment_sync_summary && (
              <div
                style={{
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  borderRadius: '10px',
                  padding: '10px 14px',
                  marginBottom: '14px',
                  fontSize: '12px',
                  color: '#1e3a8a',
                }}
              >
                <strong>Upaya Order Comments API Log:</strong>{' '}
                {detailModalReq.comment_sync_summary.succeeded || 0} of {detailModalReq.comment_sync_summary.attempted || 0} orders notified via <code>POST /orders/&#123;code&#125;/comments</code>.
              </div>
            )}

            {/* Immutable Audit Timeline */}
            <div style={{ fontWeight: 800, fontSize: '13px', color: '#0f172a', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <History size={15} color="#dc2626" />
              <span>Reconciliation Audit Trail ({(detailModalReq.events || []).length})</span>
            </div>
            {(detailModalReq.events || []).length === 0 ? (
              <div style={{ fontSize: '12px', color: '#64748b', padding: '10px 0' }}>
                No audit events logged yet for this request.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '180px', overflowY: 'auto' }}>
                {detailModalReq.events.map((ev) => (
                  <div
                    key={ev.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: '12px',
                      padding: '8px 12px',
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  >
                    <div>
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 800,
                          padding: '2px 6px',
                          borderRadius: '4px',
                          background: '#fee2e2',
                          color: '#b91c1c',
                          marginRight: '8px',
                        }}
                      >
                        {ev.event_type}
                      </span>
                      <span style={{ color: '#0f172a' }}>{ev.description}</span>
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748b', whiteSpace: 'nowrap' }}>
                      {ev.actor} · {(ev.created_at || '').replace('T', ' ').slice(0, 16)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
