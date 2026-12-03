import React, { useState, useEffect, useCallback } from 'react';
import {
  Wallet,
  Banknote,
  ArrowRightLeft,
  Download,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Search,
  X,
  Loader2,
  Building2,
  PlusCircle,
  Lock,
} from 'lucide-react';
import { d1Api } from '../../utils/d1Api';
import '../../pages/branch/BranchWalletPage.css';

const fmtNpr = (val) =>
  `NPR ${(Number(val) || 0).toLocaleString('en-NP', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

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

const BALANCE_TYPE_META = {
  WALLET_BALANCE: { label: 'Wallet Balance', cls: 'op' },
  COD_BALANCE: { label: 'COD Balance', cls: 'earn' },
};

const REASON_LABELS = {
  WALLET_TOPUP: 'Wallet Top-up',
  SHIPMENT_DELIVERY_CHARGE_DEBIT: 'Shipment Delivery Charge',
  SHIPMENT_DELIVERY_CHARGE_REFUND: 'Cancelled Shipment Refund',
  COD_COLLECTED: 'COD Collected (Delivered)',
  COD_TO_WALLET_TRANSFER: 'COD → Wallet Transfer',
  COD_PAYOUT_LOCK: 'Locked for COD Payout',
  COD_PAYOUT_SETTLED: 'COD Payout Paid',
  COD_PAYOUT_RELEASED: 'Rejected Payout Released',
  ADMIN_ADJUSTMENT: 'Admin Adjustment',
};

export function VendorDualBalanceView({ vendorId, companyId = 1, vendorFallback = null, onOpenLoadBalance = null }) {
  const [isLoading, setIsLoading] = useState(true);
  const [vendorInfo, setVendorInfo] = useState({});
  const [balances, setBalances] = useState({});
  const [summary, setSummary] = useState({});
  const [codRequests, setCodRequests] = useState([]);
  const [entries, setEntries] = useState([]);

  // Section & Filter State
  const [activeSection, setActiveSection] = useState('ledger'); // 'ledger' | 'cod_requests'
  const [balanceFilter, setBalanceFilter] = useState('ALL'); // 'ALL' | 'WALLET_BALANCE' | 'COD_BALANCE'
  const [reasonFilter, setReasonFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [feedback, setFeedback] = useState(null);

  // Transfer COD -> Wallet Modal
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferAmount, setTransferAmount] = useState('');
  const [transferRemarks, setTransferRemarks] = useState('');
  const [isTransferring, setIsTransferring] = useState(false);

  // Request COD Payout Modal
  const [codModalOpen, setCodModalOpen] = useState(false);
  const [codAmount, setCodAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState('BANK_TRANSFER');
  const [codNotes, setCodNotes] = useState('');
  const [isSubmittingCod, setIsSubmittingCod] = useState(false);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5500);
  };

  const loadData = useCallback(async () => {
    if (!vendorId) return;
    setIsLoading(true);
    try {
      const [balRes, ledgerRes] = await Promise.all([
        d1Api.getVendorDualBalances(vendorId, companyId),
        d1Api.getVendorDualBalanceLedger(vendorId, {
          balance_type: balanceFilter,
          reason_code: reasonFilter,
          date_from: dateFrom,
          date_to: dateTo,
          search: searchTerm,
          limit: 200,
        }),
      ]);

      if (balRes?.success) {
        setVendorInfo(balRes.vendor || vendorFallback || {});
        setBalances(balRes.balances || {});
        setSummary(balRes.summary || {});
        setCodRequests(balRes.cod_requests || []);
      }
      if (ledgerRes?.success) {
        setEntries(ledgerRes.entries || []);
      }
    } catch (e) {
      console.error('Failed to load vendor dual balances:', e);
    } finally {
      setIsLoading(false);
    }
  }, [vendorId, companyId, balanceFilter, reasonFilter, dateFrom, dateTo, searchTerm, vendorFallback]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const availCod = Number(balances.cod_available_balance || 0);
  const lockedCod = Number(balances.cod_locked_balance || 0);
  const settledCod = Number(balances.cod_settled_total || 0);
  const walletBal = Number(balances.wallet_balance || 0);

  const handleTransferSubmit = async (e) => {
    e.preventDefault();
    const amt = Number(transferAmount);
    if (!amt || amt <= 0) {
      showFeedback('error', 'Enter a valid amount greater than 0.');
      return;
    }
    setIsTransferring(true);
    try {
      const res = await d1Api.transferVendorCodToWallet({
        vendor_id: vendorId,
        company_id: companyId,
        amount: amt,
        remarks: transferRemarks.trim(),
        created_by: vendorInfo.name || vendorFallback?.name || `Vendor #${vendorId}`,
      });
      if (!res?.success) throw new Error(res?.error || 'Transfer failed');
      showFeedback('success', res.message || 'Transferred COD Balance to Wallet Balance!');
      setTransferOpen(false);
      setTransferAmount('');
      setTransferRemarks('');
      loadData();
    } catch (err) {
      showFeedback('error', err.message || 'Transfer failed');
    } finally {
      setIsTransferring(false);
    }
  };

  const handleCodRequestSubmit = async (e) => {
    e.preventDefault();
    const amt = Number(codAmount);
    if (!amt || amt <= 0) {
      showFeedback('error', 'Enter a valid COD payout amount.');
      return;
    }
    setIsSubmittingCod(true);
    try {
      const res = await d1Api.requestVendorCodSettlement({
        vendor_id: vendorId,
        company_id: companyId,
        requested_cod_amount: amt,
        payout_method: payoutMethod,
        vendor_notes: codNotes.trim(),
        created_by: vendorInfo.name || vendorFallback?.name || `Vendor #${vendorId}`,
      });
      if (!res?.success) throw new Error(res?.error || 'Failed to submit COD payout request');
      showFeedback('success', res.message || 'COD payout request submitted!');
      setCodModalOpen(false);
      setCodAmount('');
      setCodNotes('');
      setActiveSection('cod_requests');
      loadData();
    } catch (err) {
      showFeedback('error', err.message || 'COD payout request failed');
    } finally {
      setIsSubmittingCod(false);
    }
  };

  const handleExportCSV = () => {
    if (!entries.length) return;
    const headers = [
      'Entry Code',
      'Date',
      'Balance Type',
      'Direction',
      'Reason',
      'Amount (NPR)',
      'Balance Before',
      'Balance After',
      'Shipment / Ref',
      'Remarks',
    ];
    const rows = entries.map((e) => [
      e.entry_code,
      e.created_at,
      e.balance_type,
      e.direction,
      e.reason_code,
      e.amount,
      e.balance_before,
      e.balance_after,
      e.reference_id || e.shipment_id || '',
      `"${String(e.remarks || '').replace(/"/g, '""')}"`,
    ]);
    const csv = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const a = document.createElement('a');
    a.href = encodeURI(csv);
    a.download = `Vendor_Dual_Balance_Ledger_${vendorInfo.vendor_code || vendorId}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="bw-page" style={{ paddingTop: '8px' }}>
      {/* ── Header Banner ── */}
      <div className="bw-hero">
        <div className="bw-hero-left">
          <div className="bw-hero-icon">
            <Wallet size={26} color="#ffffff" />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '21px', fontWeight: 800, letterSpacing: '-0.02em', color: '#ffffff' }}>
              Wallet &amp; COD Balance
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#94a3b8' }}>
              {vendorInfo.name || vendorFallback?.name || `Vendor #${vendorId}`} — Dual-Balance Segregated FinTech Ledger
            </p>
          </div>
        </div>

        <div className="bw-hero-actions">
          <button type="button" className="bw-btn-ghost" onClick={handleExportCSV} disabled={!entries.length}>
            <Download size={14} />
            <span>Export CSV</span>
          </button>
          <button type="button" className="bw-btn-ghost" onClick={loadData}>
            <RefreshCw size={14} className={isLoading ? 'spin' : ''} />
            <span>Sync D1</span>
          </button>
        </div>
      </div>

      {/* ── Feedback Banner ── */}
      {feedback && (
        <div
          style={{
            marginBottom: '16px',
            padding: '12px 16px',
            borderRadius: '10px',
            background: feedback.type === 'error' ? '#fef2f2' : '#f0fdf4',
            border: `1px solid ${feedback.type === 'error' ? '#fca5a5' : '#86efac'}`,
            color: feedback.type === 'error' ? '#b91c1c' : '#15803d',
            fontSize: '13px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          {feedback.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* ── 2 STRICTLY SEGREGATED BALANCE CARDS ── */}
      <div
        className="bw-buckets-grid"
        style={{
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 310px), 1fr))',
        }}
      >
        {/* 1. Wallet Balance (Prepaid Delivery Charge Balance) */}
        <div className="bw-bucket-card operational">
          <div>
            <div className="bw-bucket-head">
              <div>
                <div className="bw-bucket-title">1. Wallet Balance</div>
                <div className="bw-bucket-subtitle">
                  Prepaid balance used to pay shipment delivery charges when sending orders
                </div>
              </div>
              <div className="bw-bucket-icon" style={{ background: '#dbeafe', color: '#1d4ed8' }}>
                <Wallet size={20} />
              </div>
            </div>
            <div className="bw-bucket-amount" style={{ color: '#1d4ed8', marginTop: '14px' }}>
              {fmtNpr(walletBal)}
            </div>
          </div>

          <div className="bw-meta-strip">
            <span>Top-ups: <b style={{ color: '#15803d' }}>{fmtNpr(summary.total_wallet_topups)}</b></span>
            <span>Delivery Debits: <b style={{ color: '#dc2626' }}>{fmtNpr(summary.total_delivery_debits)}</b></span>
            {Number(balances.credit_limit || 0) > 0 && (
              <span>Credit Limit: <b>{fmtNpr(balances.credit_limit)}</b></span>
            )}
          </div>

          <div className="bw-card-actions">
            {typeof onOpenLoadBalance === 'function' && (
              <button type="button" className="bw-action-btn primary-blue" onClick={onOpenLoadBalance}>
                <PlusCircle size={14} />
                <span>Load Balance</span>
              </button>
            )}
            <button
              type="button"
              className={`bw-action-btn ${typeof onOpenLoadBalance === 'function' ? 'outline' : 'primary-blue'}`}
              disabled={availCod <= 0}
              onClick={() => {
                setTransferAmount(availCod > 0 ? String(availCod) : '');
                setTransferRemarks('');
                setTransferOpen(true);
              }}
            >
              <ArrowRightLeft size={14} />
              <span>Transfer COD to Wallet</span>
            </button>
          </div>
        </div>

        {/* 2. COD Balance (Collected COD from Delivered Shipments) */}
        <div className="bw-bucket-card earning">
          <div>
            <div className="bw-bucket-head">
              <div>
                <div className="bw-bucket-title">2. COD Balance</div>
                <div className="bw-bucket-subtitle">
                  Collected Cash-on-Delivery balance from delivered shipments
                </div>
              </div>
              <div className="bw-bucket-icon" style={{ background: '#dcfce7', color: '#15803d' }}>
                <Banknote size={20} />
              </div>
            </div>
            <div className="bw-bucket-amount" style={{ color: '#15803d', marginTop: '14px' }}>
              {fmtNpr(availCod)}
            </div>
          </div>

          {/* Available / Locked / Settled 3-Part Breakdown */}
          <div className="bw-commission-mini-grid">
            <div className="bw-commission-mini-item">
              <span className="bw-commission-mini-label">Available COD</span>
              <span className="bw-commission-mini-val" style={{ color: '#15803d' }}>
                Rs. {availCod.toLocaleString()}
              </span>
            </div>
            <div className="bw-commission-mini-item">
              <span className="bw-commission-mini-label">Locked in Req.</span>
              <span className="bw-commission-mini-val" style={{ color: '#b45309' }}>
                Rs. {lockedCod.toLocaleString()}
              </span>
            </div>
            <div className="bw-commission-mini-item">
              <span className="bw-commission-mini-label">Settled COD</span>
              <span className="bw-commission-mini-val" style={{ color: '#0f172a' }}>
                Rs. {settledCod.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="bw-card-actions">
            <button
              type="button"
              className="bw-action-btn primary-green"
              disabled={availCod <= 0}
              onClick={() => {
                setCodAmount(availCod > 0 ? String(availCod) : '');
                setPayoutMethod('BANK_TRANSFER');
                setCodNotes('');
                setCodModalOpen(true);
              }}
            >
              <Banknote size={14} />
              <span>Request COD Payout</span>
            </button>
            <button
              type="button"
              className="bw-action-btn outline"
              disabled={availCod <= 0}
              onClick={() => {
                setTransferAmount(availCod > 0 ? String(availCod) : '');
                setTransferRemarks('');
                setTransferOpen(true);
              }}
            >
              <ArrowRightLeft size={14} />
              <span>Transfer to Wallet</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Section Switcher ── */}
      <div className="bw-pills-row" style={{ marginBottom: '12px' }}>
        <button
          type="button"
          className={`bw-pill ${activeSection === 'ledger' ? 'active' : ''}`}
          onClick={() => setActiveSection('ledger')}
        >
          <span>Immutable Balance Ledger ({entries.length})</span>
        </button>
        <button
          type="button"
          className={`bw-pill ${activeSection === 'cod_requests' ? 'active' : ''}`}
          onClick={() => setActiveSection('cod_requests')}
        >
          <span>COD Payout Requests ({codRequests.length})</span>
        </button>
      </div>

      {/* ── SECTION 1: TABBED & FILTERABLE TRANSACTION LEDGER ── */}
      {activeSection === 'ledger' && (
        <div className="bw-panel">
          <div className="bw-panel-head">
            <div className="bw-pills-row">
              {[
                { key: 'ALL', label: 'All Balances' },
                { key: 'WALLET_BALANCE', label: 'Wallet Balance (Delivery Charges)' },
                { key: 'COD_BALANCE', label: 'COD Balance (Collected COD)' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={`bw-pill ${balanceFilter === t.key ? 'active' : ''}`}
                  onClick={() => setBalanceFilter(t.key)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="bw-filters-grid">
              <div style={{ position: 'relative' }}>
                <Search
                  size={14}
                  style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
                />
                <input
                  type="text"
                  className="bw-input"
                  style={{ paddingLeft: '32px' }}
                  placeholder="Search Entry Code, Shipment #, Ref..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              <select
                className="bw-select"
                value={reasonFilter}
                onChange={(e) => setReasonFilter(e.target.value)}
              >
                <option value="ALL">All Transaction Reasons</option>
                <option value="WALLET_TOPUP">Wallet Top-up</option>
                <option value="SHIPMENT_DELIVERY_CHARGE_DEBIT">Shipment Delivery Charge</option>
                <option value="SHIPMENT_DELIVERY_CHARGE_REFUND">Cancelled Shipment Refund</option>
                <option value="COD_COLLECTED">COD Collected (Delivered)</option>
                <option value="COD_TO_WALLET_TRANSFER">COD → Wallet Transfer</option>
                <option value="COD_PAYOUT_LOCK">Locked for COD Payout</option>
                <option value="COD_PAYOUT_SETTLED">COD Payout Paid</option>
                <option value="COD_PAYOUT_RELEASED">Rejected Payout Released</option>
                <option value="ADMIN_ADJUSTMENT">Admin Adjustment</option>
              </select>

              <input
                type="date"
                className="bw-input"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="From date"
              />
              <input
                type="date"
                className="bw-input"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                aria-label="To date"
              />
            </div>
          </div>

          {/* Desktop Ledger Table */}
          <div className="bw-desktop-table">
            <table className="bw-table">
              <thead>
                <tr>
                  <th>Entry Code</th>
                  <th>Date &amp; Time</th>
                  <th>Balance</th>
                  <th>Reason</th>
                  <th>Shipment / Ref</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th style={{ textAlign: 'right' }}>Before &rarr; After</th>
                  <th>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {entries.length > 0 ? (
                  entries.map((e) => {
                    const bm = BALANCE_TYPE_META[e.balance_type] || { label: e.balance_type, cls: 'op' };
                    const isCredit = e.direction === 'CREDIT';
                    return (
                      <tr key={e.id || e.entry_code}>
                        <td style={{ fontFamily: 'monospace', fontWeight: 700, color: '#dc2626', whiteSpace: 'nowrap' }}>
                          {e.entry_code}
                        </td>
                        <td style={{ fontSize: '12px', color: '#475569', whiteSpace: 'nowrap' }}>
                          {fmtDate(e.created_at)}
                        </td>
                        <td>
                          <span className={`bw-badge ${bm.cls}`}>{bm.label}</span>
                        </td>
                        <td style={{ fontWeight: 600, color: '#0f172a' }}>
                          {REASON_LABELS[e.reason_code] || e.reason_code}
                        </td>
                        <td style={{ fontFamily: 'monospace', fontSize: '12px', color: '#334155' }}>
                          {e.reference_id || e.shipment_id || '—'}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 800, color: isCredit ? '#15803d' : '#dc2626', whiteSpace: 'nowrap' }}>
                          {isCredit ? '+' : '-'} {fmtNpr(e.amount)}
                        </td>
                        <td style={{ textAlign: 'right', fontSize: '12px', color: '#475569', whiteSpace: 'nowrap' }}>
                          {Number(e.balance_before || 0).toFixed(2)} &rarr; <b style={{ color: '#0f172a' }}>{Number(e.balance_after || 0).toFixed(2)}</b>
                        </td>
                        <td style={{ fontSize: '12px', color: '#64748b', maxWidth: '250px' }}>
                          {e.remarks || '—'}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="8" style={{ padding: '40px 20px', textAlign: 'center', color: '#64748b' }}>
                      {isLoading ? 'Loading dual-balance ledger from D1...' : 'No ledger transactions matching your filters yet.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Ledger Cards (< 768px) */}
          <div className="bw-mobile-cards">
            {entries.length > 0 ? (
              entries.map((e) => {
                const bm = BALANCE_TYPE_META[e.balance_type] || { label: e.balance_type, cls: 'op' };
                const isCredit = e.direction === 'CREDIT';
                return (
                  <div key={`vm-${e.id || e.entry_code}`} className="bw-mcard">
                    <div className="bw-mcard-row">
                      <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#dc2626', fontSize: '13px' }}>
                        {e.entry_code}
                      </span>
                      <span className={`bw-badge ${bm.cls}`}>{bm.label}</span>
                    </div>
                    <div className="bw-mcard-row">
                      <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '13.5px' }}>
                        {REASON_LABELS[e.reason_code] || e.reason_code}
                      </span>
                      <span style={{ fontWeight: 800, fontSize: '15px', color: isCredit ? '#15803d' : '#dc2626' }}>
                        {isCredit ? '+' : '-'} {fmtNpr(e.amount)}
                      </span>
                    </div>
                    <div className="bw-meta-strip" style={{ padding: '7px 10px' }}>
                      <span>Before: <b>{Number(e.balance_before || 0).toFixed(2)}</b></span>
                      <span>After: <b style={{ color: '#0f172a' }}>{Number(e.balance_after || 0).toFixed(2)}</b></span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>
                      {(e.reference_id || e.shipment_id) ? `Ref: ${e.reference_id || e.shipment_id} • ` : ''}
                      {fmtDate(e.created_at)}
                    </div>
                    {e.remarks && <div style={{ fontSize: '12.5px', color: '#334155' }}>{e.remarks}</div>}
                  </div>
                );
              })
            ) : (
              <div style={{ padding: '32px 16px', textAlign: 'center', color: '#64748b', fontSize: '13.5px' }}>
                {isLoading ? 'Loading ledger...' : 'No transactions found for the selected filter.'}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── SECTION 2: COD PAYOUT REQUESTS HISTORY ── */}
      {activeSection === 'cod_requests' && (
        <div className="bw-panel">
          <div className="bw-desktop-table">
            <table className="bw-table">
              <thead>
                <tr>
                  <th>Request Code</th>
                  <th>Date</th>
                  <th>Method</th>
                  <th style={{ textAlign: 'right' }}>Requested COD</th>
                  <th>Status</th>
                  <th>Payment Ref</th>
                  <th>Notes / Admin Remarks</th>
                </tr>
              </thead>
              <tbody>
                {codRequests.length > 0 ? (
                  codRequests.map((r) => (
                    <tr key={r.id}>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700, color: '#15803d' }}>{r.request_code}</td>
                      <td style={{ fontSize: '12px', color: '#475569' }}>{fmtDate(r.requested_at)}</td>
                      <td style={{ fontWeight: 600 }}>{r.payout_method || 'BANK_TRANSFER'}</td>
                      <td style={{ textAlign: 'right', fontWeight: 800, color: '#0f172a' }}>{fmtNpr(r.requested_cod_amount)}</td>
                      <td>
                        <span className={`bw-badge ${r.status === 'PAID' ? 'paid' : r.status === 'REJECTED' ? 'rejected' : 'pending'}`}>
                          {r.status}
                        </span>
                      </td>
                      <td style={{ fontFamily: 'monospace', fontSize: '12px' }}>{r.payment_reference || '—'}</td>
                      <td style={{ fontSize: '12px', color: '#475569' }}>{r.admin_remarks || r.vendor_notes || '—'}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" style={{ padding: '36px 20px', textAlign: 'center', color: '#64748b' }}>
                      No COD payout requests submitted yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="bw-mobile-cards">
            {codRequests.length > 0 ? (
              codRequests.map((r) => (
                <div key={`vcr-${r.id}`} className="bw-mcard">
                  <div className="bw-mcard-row">
                    <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#15803d' }}>{r.request_code}</span>
                    <span className={`bw-badge ${r.status === 'PAID' ? 'paid' : r.status === 'REJECTED' ? 'rejected' : 'pending'}`}>
                      {r.status}
                    </span>
                  </div>
                  <div className="bw-mcard-row">
                    <span style={{ fontSize: '12px', color: '#64748b' }}>{r.payout_method} • {fmtDate(r.requested_at)}</span>
                    <strong style={{ fontSize: '15px', color: '#0f172a' }}>{fmtNpr(r.requested_cod_amount)}</strong>
                  </div>
                  {(r.payment_reference || r.admin_remarks || r.vendor_notes) && (
                    <div style={{ fontSize: '12px', color: '#475569' }}>
                      {r.payment_reference ? `Ref: ${r.payment_reference} • ` : ''}
                      {r.admin_remarks || r.vendor_notes}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div style={{ padding: '28px 16px', textAlign: 'center', color: '#64748b' }}>
                No COD payout requests yet.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── MODAL 1: Transfer Available COD -> Wallet Balance ── */}
      {transferOpen && (
        <div className="modal-backdrop" onClick={() => setTransferOpen(false)}>
          <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>Transfer COD Balance &rarr; Wallet Balance</h2>
              <button type="button" className="modal-close" onClick={() => setTransferOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleTransferSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div className="bw-meta-strip">
                  <span>Available COD Balance:</span>
                  <b style={{ color: '#15803d', fontSize: '15px' }}>{fmtNpr(availCod)}</b>
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
                    Transfer Amount (NPR) *
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="1"
                    max={availCod}
                    step="0.01"
                    className="bw-input"
                    value={transferAmount}
                    onChange={(e) => setTransferAmount(e.target.value)}
                    required
                  />
                  <div style={{ display: 'flex', gap: '8px', marginTop: '8px', flexWrap: 'wrap' }}>
                    {[0.25, 0.5, 1].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        className="bw-pill"
                        onClick={() => setTransferAmount(String(Math.floor(availCod * pct * 100) / 100))}
                      >
                        {Math.round(pct * 100)}%
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
                    Remarks (Optional)
                  </label>
                  <input
                    type="text"
                    className="bw-input"
                    placeholder="e.g. Funding Wallet Balance for upcoming delivery charges"
                    value={transferRemarks}
                    onChange={(e) => setTransferRemarks(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', paddingTop: '6px' }}>
                  <button type="button" className="bw-action-btn outline" onClick={() => setTransferOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="bw-action-btn primary-blue" disabled={isTransferring}>
                    {isTransferring ? <Loader2 size={14} className="spin" /> : <ArrowRightLeft size={14} />}
                    <span>{isTransferring ? 'Transferring...' : 'Confirm Transfer'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 2: Request COD Payout ── */}
      {codModalOpen && (
        <div className="modal-backdrop" onClick={() => setCodModalOpen(false)}>
          <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>Request COD Payout</h2>
              <button type="button" className="modal-close" onClick={() => setCodModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleCodRequestSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div className="bw-meta-strip">
                  <span>Available COD for Payout:</span>
                  <b style={{ color: '#15803d', fontSize: '15px' }}>{fmtNpr(availCod)}</b>
                </div>

                {(vendorInfo.bank_name || vendorFallback?.bank_name) && (
                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px 12px', fontSize: '12.5px' }}>
                    <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Building2 size={14} color="#dc2626" /> Registered Payout Bank Account
                    </div>
                    <div>
                      {vendorInfo.bank_name || vendorFallback?.bank_name} • A/C:{' '}
                      <code style={{ fontWeight: 700 }}>{vendorInfo.account_number || vendorFallback?.account_number || '—'}</code>{' '}
                      ({vendorInfo.account_holder_name || vendorFallback?.account_holder_name || vendorInfo.name})
                    </div>
                  </div>
                )}

                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
                    Requested COD Amount (NPR) *
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="1"
                    max={availCod}
                    step="0.01"
                    className="bw-input"
                    value={codAmount}
                    onChange={(e) => setCodAmount(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
                    Payout Method *
                  </label>
                  <select
                    className="bw-select"
                    value={payoutMethod}
                    onChange={(e) => setPayoutMethod(e.target.value)}
                  >
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CONNECT_IPS">ConnectIPS</option>
                    <option value="FONEPAY">Fonepay / QR</option>
                    <option value="ESEWA">eSewa</option>
                    <option value="KHALTI">Khalti</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
                    Notes for Head Office Finance (Optional)
                  </label>
                  <textarea
                    rows={2}
                    className="bw-input"
                    style={{ minHeight: '66px', resize: 'vertical' }}
                    placeholder="Optional payout note..."
                    value={codNotes}
                    onChange={(e) => setCodNotes(e.target.value)}
                  />
                </div>

                <div style={{ fontSize: '12px', color: '#475569', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', padding: '9px 12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Lock size={15} color="#b45309" style={{ flexShrink: 0 }} />
                  <span>
                    Submitting locks the requested amount into <b>Locked in Request</b> until Head Office pays (or releases it back if rejected).
                  </span>
                </div>

                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', paddingTop: '6px' }}>
                  <button type="button" className="bw-action-btn outline" onClick={() => setCodModalOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="bw-action-btn primary-green" disabled={isSubmittingCod}>
                    {isSubmittingCod ? <Loader2 size={14} className="spin" /> : <Banknote size={14} />}
                    <span>{isSubmittingCod ? 'Submitting...' : 'Submit COD Request'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
