import React, { useState, useEffect, useCallback } from 'react';
import {
  Wallet,
  Banknote,
  Lock,
  Search,
  RefreshCw,
  PlusCircle,
  FileText,
  Download,
  CheckCircle2,
  AlertTriangle,
  X,
  Building2,
} from 'lucide-react';
import { d1Api } from '../../utils/d1Api';
import '../../pages/branch/BranchWalletPage.css';

const fmtNPR = (val) =>
  `NPR ${Number(val || 0).toLocaleString('en-NP', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtDate = (iso) => {
  if (!iso) return '—';
  try {
    const d = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z');
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
};

const BALANCE_META = {
  WALLET_BALANCE: { label: 'Wallet Balance', cls: 'op' },
  COD_BALANCE: { label: 'COD Balance', cls: 'earn' },
};

const REASON_LABELS = {
  WALLET_TOPUP: 'Wallet Top-up',
  SHIPMENT_DELIVERY_CHARGE_DEBIT: 'Delivery Charge Debit',
  SHIPMENT_DELIVERY_CHARGE_REFUND: 'Delivery Charge Refund',
  COD_COLLECTED: 'COD Collected',
  COD_TO_WALLET_TRANSFER: 'COD → Wallet Transfer',
  COD_PAYOUT_LOCK: 'Locked for COD Payout',
  COD_PAYOUT_SETTLED: 'COD Payout Paid',
  COD_PAYOUT_RELEASED: 'Rejected Payout Released',
  ADMIN_ADJUSTMENT: 'Admin Adjustment',
};

const TOPUP_OPERATIONS = [
  { value: 'WALLET_TOPUP_CREDIT', label: 'Wallet Top-up (Credit Wallet Balance)', action: 'WALLET_TOPUP', balance_type: 'WALLET_BALANCE', direction: 'CREDIT' },
  { value: 'WALLET_ADJUST_DEBIT', label: 'Wallet Debit Adjustment (Debit Wallet Balance)', action: 'ADMIN_ADJUSTMENT', balance_type: 'WALLET_BALANCE', direction: 'DEBIT' },
  { value: 'COD_CREDIT', label: 'Manual COD Credit (Credit Available COD)', action: 'COD_COLLECTED', balance_type: 'COD_BALANCE', direction: 'CREDIT' },
  { value: 'COD_ADJUST_DEBIT', label: 'COD Debit Adjustment (Debit Available COD)', action: 'ADMIN_ADJUSTMENT', balance_type: 'COD_BALANCE', direction: 'DEBIT' },
  { value: 'UPDATE_CREDIT_LIMIT', label: 'Configure Vendor Wallet Credit Limit', action: 'UPDATE_CREDIT_LIMIT', balance_type: 'WALLET_BALANCE', direction: 'CREDIT' },
];

export function AdminVendorDualBalancesTab({ companyId = 1 }) {
  const [subTab, setSubTab] = useState('VENDORS'); // VENDORS | COD_REQUESTS
  const [loading, setLoading] = useState(true);
  const [vendors, setVendors] = useState([]);
  const [summary, setSummary] = useState({});
  const [codRequests, setCodRequests] = useState([]);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState(null);

  // Top-up / Adjust Modal
  const [adjustVendor, setAdjustVendor] = useState(null);
  const [opKey, setOpKey] = useState('WALLET_TOPUP_CREDIT');
  const [amountInput, setAmountInput] = useState('');
  const [refInput, setRefInput] = useState('');
  const [remarksInput, setRemarksInput] = useState('');
  const [creditLimitInput, setCreditLimitInput] = useState('0');
  const [submittingAdjust, setSubmittingAdjust] = useState(false);

  // Ledger Modal
  const [ledgerVendor, setLedgerVendor] = useState(null);
  const [ledgerFilter, setLedgerFilter] = useState('ALL');
  const [ledgerEntries, setLedgerEntries] = useState([]);
  const [loadingLedger, setLoadingLedger] = useState(false);

  // Process COD Request Modal
  const [processReq, setProcessReq] = useState(null);
  const [processStatus, setProcessStatus] = useState('PAID');
  const [paymentRef, setPaymentRef] = useState('');
  const [adminRemarks, setAdminRemarks] = useState('');
  const [submittingProc, setSubmittingProc] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await d1Api.getAdminVendorDualBalances(companyId, { search: search.trim() });
      if (res?.success) {
        setVendors(res.vendors || []);
        setSummary(res.summary || {});
        setCodRequests(res.cod_requests || []);
      } else {
        setFeedback({ type: 'error', message: res?.error || 'Failed to load vendor balances' });
      }
    } catch (e) {
      setFeedback({ type: 'error', message: e.message || 'Failed to load vendor balances' });
    } finally {
      setLoading(false);
    }
  }, [companyId, search]);

  useEffect(() => {
    const t = setTimeout(() => loadData(), 180);
    return () => clearTimeout(t);
  }, [loadData]);

  const loadLedger = useCallback(async (vendorId, balanceType = 'ALL') => {
    setLoadingLedger(true);
    try {
      const res = await d1Api.getVendorDualBalanceLedger(vendorId, {
        balance_type: balanceType === 'ALL' ? '' : balanceType,
        limit: 150,
      });
      if (res?.success) setLedgerEntries(res.entries || []);
    } finally {
      setLoadingLedger(false);
    }
  }, []);

  const openAdjustModal = (v) => {
    setAdjustVendor(v);
    setOpKey('WALLET_TOPUP_CREDIT');
    setAmountInput('');
    setRefInput(`TOPUP-${Date.now().toString().slice(-6)}`);
    setRemarksInput('');
    setCreditLimitInput(String(v.credit_limit || 0));
  };

  const openLedgerModal = (v) => {
    setLedgerVendor(v);
    setLedgerFilter('ALL');
    setLedgerEntries([]);
    loadLedger(v.vendor_id, 'ALL');
  };

  const openProcessModal = (req, nextStatus) => {
    setProcessReq(req);
    setProcessStatus(nextStatus);
    setPaymentRef(nextStatus === 'PAID' ? `CODPAY-${Date.now().toString().slice(-6)}` : req.payment_reference || '');
    setAdminRemarks('');
  };

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!adjustVendor) return;
    const op = TOPUP_OPERATIONS.find((o) => o.value === opKey) || TOPUP_OPERATIONS[0];
    setSubmittingAdjust(true);
    setFeedback(null);
    try {
      let payload;
      if (op.action === 'UPDATE_CREDIT_LIMIT') {
        payload = {
          company_id: companyId,
          action: 'UPDATE_CREDIT_LIMIT',
          credit_limit: Math.max(0, parseFloat(creditLimitInput || '0')),
        };
      } else {
        const amt = parseFloat(amountInput);
        if (!amt || amt <= 0) throw new Error('Enter a valid positive amount.');
        payload = {
          company_id: companyId,
          action: op.action,
          balance_type: op.balance_type,
          direction: op.direction,
          amount: amt,
          payment_reference: refInput.trim() || undefined,
          remarks: remarksInput.trim() || undefined,
          actor: 'ADMIN',
        };
      }

      const res = await d1Api.adminVendorWalletTopup(adjustVendor.vendor_id, payload);
      if (!res?.success) throw new Error(res?.error || 'Failed to update vendor balance');
      setFeedback({ type: 'success', message: res.message || 'Vendor balance updated.' });
      setAdjustVendor(null);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setSubmittingAdjust(false);
    }
  };

  const handleProcessSubmit = async (e) => {
    e.preventDefault();
    if (!processReq) return;
    if (processStatus === 'PAID' && !paymentRef.trim()) {
      setFeedback({ type: 'error', message: 'Payment reference is required when marking Paid.' });
      return;
    }
    setSubmittingProc(true);
    setFeedback(null);
    try {
      const res = await d1Api.adminProcessVendorCodRequest(processReq.id, {
        status: processStatus,
        payment_reference: paymentRef.trim(),
        admin_remarks: adminRemarks.trim(),
        actor: 'ADMIN',
      });
      if (!res?.success) throw new Error(res?.error || 'Failed to process COD request');
      setFeedback({ type: 'success', message: res.message || `COD request ${processReq.request_code} updated.` });
      setProcessReq(null);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setSubmittingProc(false);
    }
  };

  const handleExportLedgerCSV = () => {
    if (!ledgerEntries.length || !ledgerVendor) return;
    const headers = ['Entry Code', 'Balance', 'Direction', 'Reason', 'Amount', 'Before', 'After', 'Ref', 'Remarks', 'Date'];
    const rows = ledgerEntries.map((e) => [
      e.entry_code,
      e.balance_type,
      e.direction,
      e.reason_code,
      e.amount,
      e.balance_before,
      e.balance_after,
      e.reference_id || e.shipment_id || '',
      `"${String(e.remarks || '').replace(/"/g, '""')}"`,
      e.created_at || '',
    ]);
    const csv = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const a = document.createElement('a');
    a.href = encodeURI(csv);
    a.download = `Vendor_Dual_Ledger_${(ledgerVendor.vendor_name || 'Vendor').replace(/\s+/g, '_')}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const openCodCount = codRequests.filter((r) => r.status === 'PENDING' || r.status === 'APPROVED').length;

  return (
    <div>
      {feedback && (
        <div
          style={{
            marginBottom: '16px',
            padding: '12px 16px',
            borderRadius: '10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            background: feedback.type === 'success' ? '#f0fdf4' : '#fef2f2',
            border: `1px solid ${feedback.type === 'success' ? '#86efac' : '#fca5a5'}`,
            color: feedback.type === 'success' ? '#166534' : '#991b1b',
            fontSize: '13.5px',
            fontWeight: 600,
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {feedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
            {feedback.message}
          </span>
          <button type="button" onClick={() => setFeedback(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }}>
            <X size={16} />
          </button>
        </div>
      )}

      {/* ── 3 Company-Wide Dual-Balance KPI Cards ── */}
      <div className="bw-buckets-grid">
        <div className="bw-bucket-card operational">
          <div className="bw-bucket-head">
            <div>
              <div className="bw-bucket-title">Vendor Wallet Pool</div>
              <div className="bw-bucket-subtitle">Prepaid delivery charge balances across {summary.total_vendors || 0} vendors</div>
            </div>
            <div className="bw-bucket-icon" style={{ background: '#dbeafe', color: '#2563eb' }}>
              <Wallet size={20} />
            </div>
          </div>
          <div className="bw-bucket-amount" style={{ color: '#1d4ed8' }}>
            {fmtNPR(summary.total_wallet_balance)}
          </div>
          <div className="bw-meta-strip">
            <span>Bucket Type</span>
            <strong style={{ color: '#0f172a' }}>WALLET_BALANCE</strong>
          </div>
        </div>

        <div className="bw-bucket-card earning">
          <div className="bw-bucket-head">
            <div>
              <div className="bw-bucket-title">Available COD Pool</div>
              <div className="bw-bucket-subtitle">Collected COD ready for vendor payout or wallet transfer</div>
            </div>
            <div className="bw-bucket-icon" style={{ background: '#dcfce7', color: '#16a34a' }}>
              <Banknote size={20} />
            </div>
          </div>
          <div className="bw-bucket-amount" style={{ color: '#15803d' }}>
            {fmtNPR(summary.total_cod_available)}
          </div>
          <div className="bw-meta-strip">
            <span>Cumulative Settled COD</span>
            <strong style={{ color: '#0f172a' }}>{fmtNPR(summary.total_cod_settled)}</strong>
          </div>
        </div>

        <div className="bw-bucket-card security">
          <div className="bw-bucket-head">
            <div>
              <div className="bw-bucket-title">Locked in COD Requests</div>
              <div className="bw-bucket-subtitle">Funds reserved in pending/approved vendor payout requests</div>
            </div>
            <div className="bw-bucket-icon" style={{ background: '#fef3c7', color: '#d97706' }}>
              <Lock size={20} />
            </div>
          </div>
          <div className="bw-bucket-amount" style={{ color: '#b45309' }}>
            {fmtNPR(summary.total_cod_locked)}
          </div>
          <div className="bw-meta-strip">
            <span>Open COD Requests</span>
            <span className={`bw-badge ${openCodCount > 0 ? 'pending' : 'paid'}`}>{openCodCount} Open</span>
          </div>
        </div>
      </div>

      {/* ── Main Panel ── */}
      <div className="bw-panel">
        <div className="bw-panel-head">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
            <div className="bw-pills-row">
              <button
                type="button"
                className={`bw-pill ${subTab === 'VENDORS' ? 'active' : ''}`}
                onClick={() => setSubTab('VENDORS')}
              >
                <Building2 size={15} />
                Vendor Dual Balances ({vendors.length})
              </button>
              <button
                type="button"
                className={`bw-pill ${subTab === 'COD_REQUESTS' ? 'active' : ''}`}
                onClick={() => setSubTab('COD_REQUESTS')}
              >
                <Banknote size={15} />
                COD Payout Requests ({codRequests.length})
                {openCodCount > 0 && (
                  <span style={{ background: '#dc2626', color: '#ffffff', fontSize: '10.5px', padding: '1px 7px', borderRadius: '999px' }}>
                    {openCodCount}
                  </span>
                )}
              </button>
            </div>

            <button type="button" onClick={loadData} className="bw-pill" disabled={loading}>
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>

          {subTab === 'VENDORS' && (
            <div style={{ position: 'relative', maxWidth: '420px' }}>
              <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="text"
                className="bw-input"
                style={{ paddingLeft: '36px' }}
                placeholder="Search vendor name, code, phone, or district..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          )}
        </div>

        {/* ── SUB-TAB 1: VENDOR DUAL BALANCES ── */}
        {subTab === 'VENDORS' && (
          <>
            {loading ? (
              <div style={{ padding: '44px 20px', textAlign: 'center', color: '#64748b' }}>Loading vendor dual balances from D1...</div>
            ) : vendors.length === 0 ? (
              <div style={{ padding: '44px 20px', textAlign: 'center', color: '#64748b' }}>No vendors found.</div>
            ) : (
              <>
                <div className="bw-desktop-table">
                  <table className="bw-table">
                    <thead>
                      <tr>
                        <th>Vendor</th>
                        <th style={{ textAlign: 'right' }}>Wallet Balance</th>
                        <th style={{ textAlign: 'right' }}>Available COD</th>
                        <th style={{ textAlign: 'right' }}>Locked COD</th>
                        <th style={{ textAlign: 'right' }}>Settled COD</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vendors.map((v) => (
                        <tr key={v.vendor_id}>
                          <td>
                            <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '13.5px' }}>{v.vendor_name}</div>
                            <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                              {v.vendor_code || `VND-${v.vendor_id}`} • {v.phone || '—'} {v.district ? `• ${v.district}` : ''}
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ fontWeight: 800, color: '#1d4ed8', fontSize: '13.5px' }}>{fmtNPR(v.wallet_balance)}</div>
                            {Number(v.credit_limit || 0) > 0 && (
                              <div style={{ fontSize: '11px', color: '#64748b' }}>Limit: {fmtNPR(v.credit_limit)}</div>
                            )}
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 800, color: '#15803d', fontSize: '13.5px' }}>
                            {fmtNPR(v.cod_available_balance)}
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: '#b45309' }}>
                            {fmtNPR(v.cod_locked_balance)}
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 600, color: '#334155' }}>
                            {fmtNPR(v.cod_settled_total)}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                              <button
                                type="button"
                                onClick={() => openAdjustModal(v)}
                                style={{
                                  padding: '6px 10px',
                                  borderRadius: '7px',
                                  border: '1px solid #bfdbfe',
                                  background: '#eff6ff',
                                  color: '#1d4ed8',
                                  fontSize: '12px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                }}
                              >
                                <PlusCircle size={13} /> Top-up / Adjust
                              </button>
                              <button
                                type="button"
                                onClick={() => openLedgerModal(v)}
                                style={{
                                  padding: '6px 10px',
                                  borderRadius: '7px',
                                  border: '1px solid #cbd5e1',
                                  background: '#ffffff',
                                  color: '#334155',
                                  fontSize: '12px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                }}
                              >
                                <FileText size={13} /> Ledger
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards (< 768px) */}
                <div className="bw-mobile-cards">
                  {vendors.map((v) => (
                    <div className="bw-mcard" key={`mv-${v.vendor_id}`}>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: '14px', color: '#0f172a' }}>{v.vendor_name}</div>
                        <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                          {v.vendor_code || `VND-${v.vendor_id}`} • {v.phone || '—'}
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '6px', background: '#f8fafc', padding: '10px', borderRadius: '10px' }}>
                        <div className="bw-mcard-row">
                          <span style={{ fontSize: '12px', color: '#64748b' }}>Wallet Balance</span>
                          <strong style={{ color: '#1d4ed8' }}>{fmtNPR(v.wallet_balance)}</strong>
                        </div>
                        <div className="bw-mcard-row">
                          <span style={{ fontSize: '12px', color: '#64748b' }}>Available COD</span>
                          <strong style={{ color: '#15803d' }}>{fmtNPR(v.cod_available_balance)}</strong>
                        </div>
                        <div className="bw-mcard-row">
                          <span style={{ fontSize: '12px', color: '#64748b' }}>Locked / Settled COD</span>
                          <strong style={{ color: '#b45309' }}>
                            {fmtNPR(v.cod_locked_balance)} / {fmtNPR(v.cod_settled_total)}
                          </strong>
                        </div>
                      </div>
                      <div className="bw-card-actions">
                        <button type="button" className="bw-action-btn primary-blue" onClick={() => openAdjustModal(v)}>
                          <PlusCircle size={14} /> Top-up / Adjust
                        </button>
                        <button type="button" className="bw-action-btn outline" onClick={() => openLedgerModal(v)}>
                          <FileText size={14} /> Ledger
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {/* ── SUB-TAB 2: VENDOR COD PAYOUT REQUESTS ── */}
        {subTab === 'COD_REQUESTS' && (
          <>
            {codRequests.length === 0 ? (
              <div style={{ padding: '44px 20px', textAlign: 'center', color: '#64748b' }}>No vendor COD payout requests yet.</div>
            ) : (
              <>
                <div className="bw-desktop-table">
                  <table className="bw-table">
                    <thead>
                      <tr>
                        <th>Request / Date</th>
                        <th>Vendor &amp; Bank Details</th>
                        <th>Method</th>
                        <th style={{ textAlign: 'right' }}>Requested COD</th>
                        <th>Status</th>
                        <th>Ref / Notes</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {codRequests.map((req) => (
                        <tr key={req.id}>
                          <td>
                            <div style={{ fontWeight: 700, fontFamily: 'monospace', color: '#15803d' }}>{req.request_code}</div>
                            <div style={{ fontSize: '11.5px', color: '#64748b' }}>{fmtDate(req.requested_at)}</div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>{req.vendor_name || `Vendor #${req.vendor_id}`}</div>
                            <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                              {req.bank_name ? `${req.bank_name} • ${req.account_number || '—'} (${req.account_holder_name || '—'})` : req.vendor_phone || 'No bank on file'}
                            </div>
                          </td>
                          <td style={{ fontWeight: 600 }}>{req.payout_method || 'BANK_TRANSFER'}</td>
                          <td style={{ textAlign: 'right', fontWeight: 800, color: '#15803d', fontSize: '14px' }}>
                            {fmtNPR(req.requested_cod_amount)}
                          </td>
                          <td>
                            <span className={`bw-badge ${req.status === 'PAID' ? 'paid' : req.status === 'REJECTED' ? 'rejected' : 'pending'}`}>
                              {req.status}
                            </span>
                          </td>
                          <td style={{ maxWidth: '230px', fontSize: '12px', color: '#475569' }}>
                            {req.payment_reference && <div style={{ fontWeight: 700, color: '#0f172a' }}>Ref: {req.payment_reference}</div>}
                            {req.vendor_notes && <div>Vendor: {req.vendor_notes}</div>}
                            {req.admin_remarks && <div style={{ color: '#0369a1' }}>Admin: {req.admin_remarks}</div>}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            {(req.status === 'PENDING' || req.status === 'APPROVED') ? (
                              <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                {req.status === 'PENDING' && (
                                  <button
                                    type="button"
                                    onClick={() => openProcessModal(req, 'APPROVED')}
                                    style={{ padding: '6px 10px', borderRadius: '7px', border: '1px solid #bfdbfe', background: '#eff6ff', color: '#1d4ed8', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                                  >
                                    Approve
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openProcessModal(req, 'PAID')}
                                  style={{ padding: '6px 10px', borderRadius: '7px', border: 'none', background: '#16a34a', color: '#ffffff', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                                >
                                  Mark Paid
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openProcessModal(req, 'REJECTED')}
                                  style={{ padding: '6px 10px', borderRadius: '7px', border: '1px solid #fecaca', background: '#fef2f2', color: '#b91c1c', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>Processed {fmtDate(req.processed_at)}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards for COD Requests */}
                <div className="bw-mobile-cards">
                  {codRequests.map((req) => (
                    <div className="bw-mcard" key={`mc-${req.id}`}>
                      <div className="bw-mcard-row">
                        <strong style={{ fontSize: '13.5px', color: '#15803d' }}>{req.request_code} • {req.vendor_name}</strong>
                        <span className={`bw-badge ${req.status === 'PAID' ? 'paid' : req.status === 'REJECTED' ? 'rejected' : 'pending'}`}>
                          {req.status}
                        </span>
                      </div>
                      <div className="bw-mcard-row">
                        <span style={{ fontSize: '12px', color: '#64748b' }}>{req.payout_method}</span>
                        <strong style={{ fontSize: '15px', color: '#0f172a' }}>{fmtNPR(req.requested_cod_amount)}</strong>
                      </div>
                      {req.bank_name && (
                        <div style={{ fontSize: '12px', color: '#475569', background: '#f8fafc', padding: '8px', borderRadius: '8px' }}>
                          {req.bank_name} • {req.account_number || '—'} ({req.account_holder_name || '—'})
                        </div>
                      )}
                      {(req.status === 'PENDING' || req.status === 'APPROVED') && (
                        <div className="bw-card-actions">
                          {req.status === 'PENDING' && (
                            <button type="button" className="bw-action-btn primary-blue" onClick={() => openProcessModal(req, 'APPROVED')}>
                              Approve
                            </button>
                          )}
                          <button type="button" className="bw-action-btn primary-green" onClick={() => openProcessModal(req, 'PAID')}>
                            Mark Paid
                          </button>
                          <button type="button" className="bw-action-btn outline" style={{ color: '#b91c1c', borderColor: '#fca5a5' }} onClick={() => openProcessModal(req, 'REJECTED')}>
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* ── MODAL 1: TOP-UP / ADJUST VENDOR BALANCE ── */}
      {adjustVendor && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: '#ffffff', borderRadius: '16px', width: '100%', maxWidth: '500px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 24px 48px rgba(0,0,0,0.2)' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>Vendor Wallet Top-up / Adjustment</h3>
                <div style={{ fontSize: '12.5px', color: '#64748b' }}>
                  {adjustVendor.vendor_name} • Wallet: {fmtNPR(adjustVendor.wallet_balance)} • COD: {fmtNPR(adjustVendor.cod_available_balance)}
                </div>
              </div>
              <button type="button" onClick={() => setAdjustVendor(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleAdjustSubmit} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px' }}>Ledger Operation</label>
                <select className="bw-select" value={opKey} onChange={(e) => setOpKey(e.target.value)}>
                  {TOPUP_OPERATIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>

              {opKey === 'UPDATE_CREDIT_LIMIT' ? (
                <div>
                  <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px' }}>Wallet Credit Limit (NPR)</label>
                  <input type="number" step="0.01" min="0" className="bw-input" value={creditLimitInput} onChange={(e) => setCreditLimitInput(e.target.value)} required />
                </div>
              ) : (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px' }}>Amount (NPR) *</label>
                    <input type="number" inputMode="decimal" step="0.01" min="1" className="bw-input" placeholder="e.g. 5000" value={amountInput} onChange={(e) => setAmountInput(e.target.value)} required />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px' }}>Payment / Audit Reference *</label>
                    <input type="text" className="bw-input" value={refInput} onChange={(e) => setRefInput(e.target.value)} required />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px' }}>Remarks</label>
                    <textarea rows={2} className="bw-input" placeholder="Bank deposit slip or adjustment reason..." value={remarksInput} onChange={(e) => setRemarksInput(e.target.value)} />
                  </div>
                </>
              )}

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button type="button" className="bw-action-btn outline" style={{ flex: '0 0 auto', padding: '8px 18px' }} onClick={() => setAdjustVendor(null)}>Cancel</button>
                <button type="submit" className="bw-action-btn primary-blue" style={{ flex: '0 0 auto', padding: '8px 20px' }} disabled={submittingAdjust}>
                  {submittingAdjust ? 'Saving...' : 'Record Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL 2: IMMUTABLE VENDOR DUAL-BALANCE LEDGER ── */}
      {ledgerVendor && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '14px' }}>
          <div style={{ background: '#ffffff', borderRadius: '16px', width: '100%', maxWidth: '940px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 24px 48px rgba(0,0,0,0.22)' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', background: '#f8fafc' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>Dual-Balance Ledger — {ledgerVendor.vendor_name}</h3>
                <div style={{ fontSize: '12px', color: '#64748b' }}>
                  Wallet: {fmtNPR(ledgerVendor.wallet_balance)} • Available COD: {fmtNPR(ledgerVendor.cod_available_balance)} • Locked: {fmtNPR(ledgerVendor.cod_locked_balance)}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button type="button" className="bw-pill" onClick={handleExportLedgerCSV} disabled={!ledgerEntries.length}>
                  <Download size={14} /> Export CSV
                </button>
                <button type="button" onClick={() => setLedgerVendor(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                  <X size={20} />
                </button>
              </div>
            </div>

            <div style={{ padding: '12px 20px', borderBottom: '1px solid #e2e8f0' }}>
              <div className="bw-pills-row">
                {[
                  { key: 'ALL', label: 'All Balances' },
                  { key: 'WALLET_BALANCE', label: 'Wallet Balance' },
                  { key: 'COD_BALANCE', label: 'COD Balance' },
                ].map((b) => (
                  <button
                    key={b.key}
                    type="button"
                    className={`bw-pill ${ledgerFilter === b.key ? 'active' : ''}`}
                    onClick={() => {
                      setLedgerFilter(b.key);
                      loadLedger(ledgerVendor.vendor_id, b.key);
                    }}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ overflowY: 'auto', flex: 1 }}>
              {loadingLedger ? (
                <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>Loading ledger...</div>
              ) : ledgerEntries.length === 0 ? (
                <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>No transactions yet.</div>
              ) : (
                <>
                  <div className="bw-desktop-table">
                    <table className="bw-table">
                      <thead>
                        <tr>
                          <th>Entry Code / Date</th>
                          <th>Balance</th>
                          <th>Reason</th>
                          <th style={{ textAlign: 'right' }}>Amount</th>
                          <th style={{ textAlign: 'right' }}>Before &rarr; After</th>
                          <th>Ref / Remarks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ledgerEntries.map((e) => {
                          const bm = BALANCE_META[e.balance_type] || { label: e.balance_type, cls: 'op' };
                          const isCredit = e.direction === 'CREDIT';
                          return (
                            <tr key={e.id}>
                              <td>
                                <div style={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '12px' }}>{e.entry_code}</div>
                                <div style={{ fontSize: '11px', color: '#64748b' }}>{fmtDate(e.created_at)}</div>
                              </td>
                              <td><span className={`bw-badge ${bm.cls}`}>{bm.label}</span></td>
                              <td style={{ fontWeight: 600 }}>{REASON_LABELS[e.reason_code] || e.reason_code}</td>
                              <td style={{ textAlign: 'right', fontWeight: 800, color: isCredit ? '#15803d' : '#dc2626', whiteSpace: 'nowrap' }}>
                                {isCredit ? '+' : '-'}{fmtNPR(e.amount)}
                              </td>
                              <td style={{ textAlign: 'right', fontSize: '11.5px', color: '#475569', whiteSpace: 'nowrap' }}>
                                {Number(e.balance_before || 0).toFixed(2)} &rarr; <strong>{Number(e.balance_after || 0).toFixed(2)}</strong>
                              </td>
                              <td style={{ maxWidth: '250px', fontSize: '12px', color: '#475569' }}>
                                {(e.reference_id || e.shipment_id) && <div style={{ fontWeight: 700 }}>{e.reference_id || e.shipment_id}</div>}
                                <div>{e.remarks || '—'}</div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div className="bw-mobile-cards">
                    {ledgerEntries.map((e) => {
                      const bm = BALANCE_META[e.balance_type] || { label: e.balance_type, cls: 'op' };
                      const isCredit = e.direction === 'CREDIT';
                      return (
                        <div className="bw-mcard" key={`mlg-${e.id}`}>
                          <div className="bw-mcard-row">
                            <span className={`bw-badge ${bm.cls}`}>{bm.label}</span>
                            <strong style={{ color: isCredit ? '#15803d' : '#dc2626' }}>{isCredit ? '+' : '-'}{fmtNPR(e.amount)}</strong>
                          </div>
                          <div style={{ fontWeight: 700, fontSize: '13px' }}>{REASON_LABELS[e.reason_code] || e.reason_code}</div>
                          <div style={{ fontSize: '11.5px', color: '#64748b' }}>{e.entry_code} • {fmtDate(e.created_at)}</div>
                          <div style={{ fontSize: '12px' }}>Bal: {Number(e.balance_before || 0).toFixed(2)} &rarr; <strong>{Number(e.balance_after || 0).toFixed(2)}</strong></div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 3: PROCESS VENDOR COD PAYOUT REQUEST ── */}
      {processReq && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: '#ffffff', borderRadius: '16px', width: '100%', maxWidth: '480px', overflow: 'hidden', boxShadow: '0 24px 48px rgba(0,0,0,0.2)' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>
                  {processStatus === 'PAID' ? 'Mark COD Payout PAID' : processStatus === 'APPROVED' ? 'Approve COD Payout' : 'Reject COD Payout'}
                </h3>
                <div style={{ fontSize: '12.5px', color: '#64748b' }}>
                  {processReq.request_code} • {processReq.vendor_name} • {fmtNPR(processReq.requested_cod_amount)}
                </div>
              </div>
              <button type="button" onClick={() => setProcessReq(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleProcessSubmit} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {processStatus === 'PAID' && (
                <div style={{ fontSize: '12.5px', color: '#166534', background: '#f0fdf4', border: '1px solid #86efac', padding: '10px 12px', borderRadius: '8px' }}>
                  Marking PAID atomically moves <strong>{fmtNPR(processReq.requested_cod_amount)}</strong> from <strong>Locked COD</strong> into <strong>Settled COD</strong> with a <code>COD_PAYOUT_SETTLED</code> ledger entry.
                </div>
              )}
              {processStatus === 'REJECTED' && (
                <div style={{ fontSize: '12.5px', color: '#991b1b', background: '#fef2f2', border: '1px solid #fca5a5', padding: '10px 12px', borderRadius: '8px' }}>
                  Rejecting releases <strong>{fmtNPR(processReq.requested_cod_amount)}</strong> from <strong>Locked COD</strong> back into the vendor&apos;s <strong>Available COD Balance</strong>.
                </div>
              )}
              {processStatus === 'PAID' && (
                <div>
                  <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px' }}>Bank / Transfer Reference *</label>
                  <input type="text" className="bw-input" value={paymentRef} onChange={(e) => setPaymentRef(e.target.value)} required />
                </div>
              )}
              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px' }}>Admin Remarks</label>
                <textarea rows={2} className="bw-input" placeholder="Optional settlement note or rejection reason..." value={adminRemarks} onChange={(e) => setAdminRemarks(e.target.value)} />
              </div>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button type="button" className="bw-action-btn outline" style={{ flex: '0 0 auto', padding: '8px 18px' }} onClick={() => setProcessReq(null)}>Cancel</button>
                <button
                  type="submit"
                  className={`bw-action-btn ${processStatus === 'PAID' ? 'primary-green' : processStatus === 'APPROVED' ? 'primary-blue' : ''}`}
                  style={{ flex: '0 0 auto', padding: '8px 20px', ...(processStatus === 'REJECTED' ? { background: '#dc2626', color: '#ffffff' } : {}) }}
                  disabled={submittingProc}
                >
                  {submittingProc ? 'Processing...' : `Confirm ${processStatus}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
