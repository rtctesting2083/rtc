import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Wallet,
  Coins,
  Search,
  RefreshCw,
  PlusCircle,
  AlertTriangle,
  FileText,
  Download,
  CheckCircle2,
  XCircle,
  X,
  ArrowUpRight,
  ArrowDownLeft,
  Building2,
  Sliders,
  Banknote,
  Clock,
  Eye,
} from 'lucide-react';
import { d1Api } from '../../utils/d1Api';
import '../../pages/branch/BranchWalletPage.css';

const fmtNPR = (val) =>
  `NPR ${Number(val || 0).toLocaleString('en-NP', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtDate = (iso) => {
  if (!iso) return '—';
  try {
    const d = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z');
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
};

const BUCKET_META = {
  SECURITY_DEPOSIT: { label: 'Security Deposit', cls: 'sec' },
  OPERATIONAL_WALLET: { label: 'Wallet Balance', cls: 'op' },
  EARNING_BALANCE: { label: 'Earning Balance', cls: 'earn' },
};

const CATEGORY_LABELS = {
  SECURITY_DEPOSIT_TOPUP: 'Security Deposit Top-up',
  SECURITY_CLAIM_DEDUCTION: 'Security Claim Deduction',
  SECURITY_RELEASE_REFUND: 'Security Deposit Refund',
  WALLET_TOPUP: 'Wallet Top-up',
  SHIPMENT_DELIVERY_CHARGE_DEBIT: 'Delivery Charge Debit',
  SHIPMENT_DELIVERY_CHARGE_REFUND: 'Delivery Charge Refund',
  PICKUP_COMMISSION: 'Pickup Commission',
  BOOKING_COMMISSION: 'Booking Commission',
  DELIVERY_COMMISSION: 'Delivery Commission',
  EARNING_TO_WALLET_TRANSFER: 'Earning -> Wallet Transfer',
  EARNING_PAYOUT_PAID: 'Earning Payout Paid',
};

const ADJUST_ACTIONS = [
  { value: 'WALLET_TOPUP', label: 'Operational Wallet Top-up (Credit Wallet Balance)' },
  { value: 'SECURITY_DEPOSIT_TOPUP', label: 'Add Security Deposit (Credit Collateral)' },
  { value: 'SECURITY_RELEASE_REFUND', label: 'Release / Refund Security Deposit (Debit Collateral)' },
  { value: 'PICKUP_COMMISSION', label: 'Manual Pickup Commission Credit (Earning Balance)' },
  { value: 'BOOKING_COMMISSION', label: 'Manual Booking Commission Credit (Earning Balance)' },
  { value: 'DELIVERY_COMMISSION', label: 'Manual Delivery Commission Credit (Earning Balance)' },
  { value: 'UPDATE_THRESHOLDS', label: 'Configure Min Security Deposit & Credit Limit' },
];

export function AdminBranchWalletsTab({ companyId = 1 }) {
  const [subTab, setSubTab] = useState('WALLETS'); // WALLETS | LOADS | PAYOUTS
  const [loading, setLoading] = useState(true);
  const [wallets, setWallets] = useState([]);
  const [summary, setSummary] = useState({});
  const [payoutRequests, setPayoutRequests] = useState([]);
  const [loadRequests, setLoadRequests] = useState([]);
  const [search, setSearch] = useState('');
  const [lowSecurityOnly, setLowSecurityOnly] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Top-up / Adjust Modal State
  const [adjustBranch, setAdjustBranch] = useState(null);
  const [adjustAction, setAdjustAction] = useState('WALLET_TOPUP');
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustRef, setAdjustRef] = useState('');
  const [adjustRemarks, setAdjustRemarks] = useState('');
  const [secMinInput, setSecMinInput] = useState('0');
  const [creditLimitInput, setCreditLimitInput] = useState('0');
  const [submittingAdjust, setSubmittingAdjust] = useState(false);

  // Security Claim Deduction Modal State
  const [claimBranch, setClaimBranch] = useState(null);
  const [claimAmount, setClaimAmount] = useState('');
  const [claimRef, setClaimRef] = useState('');
  const [claimRemarks, setClaimRemarks] = useState('');
  const [allowEarningOffset, setAllowEarningOffset] = useState(false);
  const [submittingClaim, setSubmittingClaim] = useState(false);

  // Ledger Modal State
  const [ledgerBranch, setLedgerBranch] = useState(null);
  const [ledgerBucket, setLedgerBucket] = useState('ALL');
  const [ledgerTx, setLedgerTx] = useState([]);
  const [loadingLedger, setLoadingLedger] = useState(false);

  // Process Payout Modal State
  const [processReq, setProcessReq] = useState(null);
  const [processStatus, setProcessStatus] = useState('PAID');
  const [paymentRef, setPaymentRef] = useState('');
  const [adminRemarks, setAdminRemarks] = useState('');
  const [submittingPayout, setSubmittingPayout] = useState(false);

  // Process Load Balance Modal State
  const [processLoadReq, setProcessLoadReq] = useState(null);
  const [processLoadStatus, setProcessLoadStatus] = useState('APPROVED');
  const [loadAdminRemarks, setLoadAdminRemarks] = useState('');
  const [submittingLoadProc, setSubmittingLoadProc] = useState(false);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await d1Api.getAdminBranchWallets(companyId, {
        search: search.trim(),
        lowSecurityOnly,
      });
      if (res?.success) {
        setWallets(res.wallets || []);
        setSummary(res.summary || {});
        setPayoutRequests(res.payout_requests || []);
        setLoadRequests(res.load_requests || []);
      } else {
        setFeedback({ type: 'error', message: res?.error || 'Failed to load branch wallets' });
      }
    } catch (e) {
      setFeedback({ type: 'error', message: e.message || 'Failed to load branch wallets' });
    } finally {
      setLoading(false);
    }
  }, [companyId, search, lowSecurityOnly]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadData();
    }, 180);
    return () => clearTimeout(t);
  }, [loadData]);

  const loadLedger = useCallback(async (branchId, bucket = 'ALL') => {
    setLoadingLedger(true);
    try {
      const res = await d1Api.getBranchWalletTransactions(branchId, {
        bucket: bucket === 'ALL' ? '' : bucket,
        limit: 120,
      });
      if (res?.success) {
        setLedgerTx(res.transactions || []);
      }
    } finally {
      setLoadingLedger(false);
    }
  }, []);

  const openAdjustModal = (row, defaultAction = 'WALLET_TOPUP') => {
    setAdjustBranch(row);
    setAdjustAction(defaultAction);
    setAdjustAmount('');
    setAdjustRef(`ADM-${Date.now().toString().slice(-6)}`);
    setAdjustRemarks('');
    setSecMinInput(String(row.security_min_required || 0));
    setCreditLimitInput(String(row.credit_limit || 0));
  };

  const openClaimModal = (row) => {
    setClaimBranch(row);
    setClaimAmount('');
    setClaimRef(`CLM-${Date.now().toString().slice(-6)}`);
    setClaimRemarks('');
    setAllowEarningOffset(false);
  };

  const openLedgerModal = (row) => {
    setLedgerBranch(row);
    setLedgerBucket('ALL');
    setLedgerTx([]);
    loadLedger(row.branch_id, 'ALL');
  };

  const openProcessPayoutModal = (req, targetStatus) => {
    setProcessReq(req);
    setProcessStatus(targetStatus);
    setPaymentRef(targetStatus === 'PAID' ? `PAY-${Date.now().toString().slice(-6)}` : req.payment_reference || '');
    setAdminRemarks('');
  };

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!adjustBranch) return;
    setSubmittingAdjust(true);
    setFeedback(null);
    try {
      let payload;
      if (adjustAction === 'UPDATE_THRESHOLDS') {
        payload = {
          company_id: companyId,
          action: 'UPDATE_THRESHOLDS',
          security_min_required: Math.max(0, parseFloat(secMinInput || '0')),
          credit_limit: Math.max(0, parseFloat(creditLimitInput || '0')),
        };
      } else {
        const amt = parseFloat(adjustAmount);
        if (!amt || amt <= 0) {
          throw new Error('Please enter a valid positive amount.');
        }
        payload = {
          company_id: companyId,
          action: adjustAction,
          amount: amt,
          reference_id: adjustRef.trim() || undefined,
          remarks: adjustRemarks.trim() || undefined,
          created_by: 'ADMIN',
        };
      }

      const res = await d1Api.adjustAdminBranchWallet(adjustBranch.branch_id, payload);
      if (!res?.success) throw new Error(res?.error || 'Adjustment failed');

      setFeedback({ type: 'success', message: res.message || 'Branch wallet updated successfully.' });
      setAdjustBranch(null);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setSubmittingAdjust(false);
    }
  };

  const handleClaimSubmit = async (e) => {
    e.preventDefault();
    if (!claimBranch) return;
    const amt = parseFloat(claimAmount);
    if (!amt || amt <= 0) {
      setFeedback({ type: 'error', message: 'Enter a valid claim deduction amount.' });
      return;
    }
    if (!claimRemarks.trim() || claimRemarks.trim().length < 5) {
      setFeedback({ type: 'error', message: 'Mandatory claim reason (at least 5 characters) is required for audit compliance.' });
      return;
    }

    setSubmittingClaim(true);
    setFeedback(null);
    try {
      const res = await d1Api.adjustAdminBranchWallet(claimBranch.branch_id, {
        company_id: companyId,
        action: 'SECURITY_CLAIM_DEDUCTION',
        amount: amt,
        allow_earning_offset: allowEarningOffset,
        reference_id: claimRef.trim() || undefined,
        remarks: claimRemarks.trim(),
        created_by: 'ADMIN',
      });
      if (!res?.success) throw new Error(res?.error || 'Security claim deduction failed');

      setFeedback({ type: 'success', message: res.message || 'Security claim deduction recorded.' });
      setClaimBranch(null);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setSubmittingClaim(false);
    }
  };

  const handlePayoutSubmit = async (e) => {
    e.preventDefault();
    if (!processReq) return;
    if (processStatus === 'PAID' && !paymentRef.trim()) {
      setFeedback({ type: 'error', message: 'Payment reference (Bank/Transfer Ref) is required when marking Paid.' });
      return;
    }
    setSubmittingPayout(true);
    setFeedback(null);
    try {
      const res = await d1Api.processBranchPayoutRequest(processReq.id, {
        status: processStatus,
        payment_reference: paymentRef.trim(),
        admin_remarks: adminRemarks.trim(),
        actor: 'ADMIN',
      });
      if (!res?.success) throw new Error(res?.error || 'Failed to update payout request');

      setFeedback({
        type: 'success',
        message: res.message || `Payout request #${processReq.id} marked as ${processStatus}.`,
      });
      setProcessReq(null);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setSubmittingPayout(false);
    }
  };

  const handleExportLedgerCSV = () => {
    if (!ledgerTx.length || !ledgerBranch) return;
    const headers = [
      'Tx Code',
      'Bucket',
      'Type',
      'Category',
      'Amount (NPR)',
      'Balance Before',
      'Balance After',
      'Reference',
      'Remarks',
      'Actor',
      'Created At',
    ];
    const rows = ledgerTx.map((t) => [
      t.transaction_code,
      t.wallet_bucket,
      t.entry_type,
      t.category,
      t.amount,
      t.balance_before,
      t.balance_after,
      t.reference_id || '',
      `"${(t.remarks || '').replace(/"/g, '""')}"`,
      t.created_by || '',
      t.created_at || '',
    ]);
    const csv = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const a = document.createElement('a');
    a.setAttribute('href', encodeURI(csv));
    a.setAttribute('download', `Branch_Ledger_${(ledgerBranch.branch_name || 'Branch').replace(/\s+/g, '_')}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const pendingPayoutCount = payoutRequests.filter((r) => r.status === 'PENDING' || r.status === 'APPROVED').length;
  const pendingLoadCount = loadRequests.filter((r) => r.status === 'PENDING').length;

  const openProcessLoadModal = (req, targetStatus) => {
    setProcessLoadReq(req);
    setProcessLoadStatus(targetStatus);
    setLoadAdminRemarks('');
  };

  const handleLoadProcessSubmit = async (e) => {
    e.preventDefault();
    if (!processLoadReq) return;
    setSubmittingLoadProc(true);
    setFeedback(null);
    try {
      const res = await d1Api.processBranchWalletLoadRequest(processLoadReq.id, {
        status: processLoadStatus,
        admin_remarks: loadAdminRemarks.trim(),
        actor: 'ADMIN',
      });
      if (!res?.success) throw new Error(res?.error || 'Failed to process Load Balance request');
      setFeedback({
        type: 'success',
        message: res.message || `Load Balance request #${processLoadReq.id} ${processLoadStatus}.`,
      });
      setProcessLoadReq(null);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setSubmittingLoadProc(false);
    }
  };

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
          <button
            type="button"
            onClick={() => setFeedback(null)}
            style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: '4px' }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* ── 3 Company-Wide Bucket Totals ── */}
      <div className="bw-buckets-grid">
        <div className="bw-bucket-card security">
          <div className="bw-bucket-head">
            <div>
              <div className="bw-bucket-title">Security Deposits Held</div>
              <div className="bw-bucket-subtitle">Collateral reserve across {summary.total_branches || 0} branches</div>
            </div>
            <div className="bw-bucket-icon" style={{ background: '#fef3c7', color: '#d97706' }}>
              <ShieldCheck size={20} />
            </div>
          </div>
          <div className="bw-bucket-amount" style={{ color: '#92400e' }}>
            {fmtNPR(summary.total_security_deposit)}
          </div>
          <div className="bw-meta-strip">
            <span>Low Security Alerts</span>
            <span
              className={`bw-badge ${Number(summary.low_security_count || 0) > 0 ? 'rejected' : 'paid'}`}
            >
              {summary.low_security_count || 0} Branches
            </span>
          </div>
        </div>

        <div className="bw-bucket-card operational">
          <div className="bw-bucket-head">
            <div>
              <div className="bw-bucket-title">Operational Wallet Pool</div>
              <div className="bw-bucket-subtitle">Prepaid delivery charge balances across branches</div>
            </div>
            <div className="bw-bucket-icon" style={{ background: '#dbeafe', color: '#2563eb' }}>
              <Wallet size={20} />
            </div>
          </div>
          <div className="bw-bucket-amount" style={{ color: '#1d4ed8' }}>
            {fmtNPR(summary.total_operational_wallet)}
          </div>
          <div className="bw-meta-strip">
            <span>Pending Load Requests</span>
            <span className={`bw-badge ${pendingLoadCount > 0 ? 'pending' : 'paid'}`}>
              {pendingLoadCount} Pending
            </span>
          </div>
        </div>

        <div className="bw-bucket-card earning">
          <div className="bw-bucket-head">
            <div>
              <div className="bw-bucket-title">Total Earning Balances</div>
              <div className="bw-bucket-subtitle">Pickup, Booking &amp; Delivery commissions owed</div>
            </div>
            <div className="bw-bucket-icon" style={{ background: '#dcfce7', color: '#16a34a' }}>
              <Coins size={20} />
            </div>
          </div>
          <div className="bw-bucket-amount" style={{ color: '#15803d' }}>
            {fmtNPR(summary.total_earning_balance)}
          </div>
          <div className="bw-meta-strip">
            <span>Open Payout Requests</span>
            <span className={`bw-badge ${pendingPayoutCount > 0 ? 'pending' : 'paid'}`}>
              {pendingPayoutCount} Pending
            </span>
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
                className={`bw-pill ${subTab === 'WALLETS' ? 'active' : ''}`}
                onClick={() => setSubTab('WALLETS')}
              >
                <Building2 size={15} />
                Branch Wallets ({wallets.length})
              </button>
              <button
                type="button"
                className={`bw-pill ${subTab === 'LOADS' ? 'active' : ''}`}
                onClick={() => setSubTab('LOADS')}
              >
                <PlusCircle size={15} />
                Load Balance Requests ({loadRequests.length})
                {pendingLoadCount > 0 && (
                  <span
                    style={{
                      background: '#dc2626',
                      color: '#ffffff',
                      fontSize: '10.5px',
                      padding: '1px 7px',
                      borderRadius: '999px',
                    }}
                  >
                    {pendingLoadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                className={`bw-pill ${subTab === 'PAYOUTS' ? 'active' : ''}`}
                onClick={() => setSubTab('PAYOUTS')}
              >
                <Banknote size={15} />
                Earning Payout Requests ({payoutRequests.length})
                {pendingPayoutCount > 0 && (
                  <span
                    style={{
                      background: '#dc2626',
                      color: '#ffffff',
                      fontSize: '10.5px',
                      padding: '1px 7px',
                      borderRadius: '999px',
                    }}
                  >
                    {pendingPayoutCount}
                  </span>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={loadData}
              className="bw-pill"
              disabled={loading}
              style={{ minHeight: '38px' }}
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>

          {subTab === 'WALLETS' && (
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ position: 'relative', flex: '1 1 260px' }}>
                <Search
                  size={16}
                  style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
                />
                <input
                  type="text"
                  className="bw-input"
                  style={{ paddingLeft: '36px' }}
                  placeholder="Search branch name, code, phone, or address..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  minHeight: '40px',
                  padding: '0 14px',
                  borderRadius: '8px',
                  border: `1px solid ${lowSecurityOnly ? '#dc2626' : '#cbd5e1'}`,
                  background: lowSecurityOnly ? '#fef2f2' : '#ffffff',
                  color: lowSecurityOnly ? '#b91c1c' : '#334155',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={lowSecurityOnly}
                  onChange={(e) => setLowSecurityOnly(e.target.checked)}
                />
                Low Security Deposit Only
              </label>
            </div>
          )}
        </div>

        {/* ── SUB-TAB 1: BRANCH 3-BUCKET WALLETS ── */}
        {subTab === 'WALLETS' && (
          <>
            {loading ? (
              <div style={{ padding: '44px 20px', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
                Loading branch wallets from D1...
              </div>
            ) : wallets.length === 0 ? (
              <div style={{ padding: '44px 20px', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
                No branch wallets matched your filter.
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="bw-desktop-table">
                  <table className="bw-table">
                    <thead>
                      <tr>
                        <th>Branch</th>
                        <th style={{ textAlign: 'right' }}>Security Deposit</th>
                        <th style={{ textAlign: 'right' }}>Wallet Balance (Op.)</th>
                        <th style={{ textAlign: 'right' }}>Earning Balance</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {wallets.map((w) => {
                        const secBal = Number(w.security_deposit_balance || 0);
                        const secMin = Number(w.security_min_required || 0);
                        const isLowSec = secMin > 0 && secBal < secMin;
                        return (
                          <tr key={w.branch_id}>
                            <td>
                              <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '13.5px' }}>
                                {w.branch_name}
                              </div>
                              <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                                {w.branch_code || `BR-${w.branch_id}`} • {w.tier || 'BRANCH'} • {w.phone || '—'}
                              </div>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <div style={{ fontWeight: 800, color: isLowSec ? '#dc2626' : '#92400e', fontSize: '13.5px' }}>
                                {fmtNPR(secBal)}
                              </div>
                              <div style={{ fontSize: '11px', color: isLowSec ? '#dc2626' : '#64748b' }}>
                                {isLowSec ? `Below min (${fmtNPR(secMin)})` : `Min: ${fmtNPR(secMin)}`}
                              </div>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <div style={{ fontWeight: 800, color: '#1d4ed8', fontSize: '13.5px' }}>
                                {fmtNPR(w.operational_wallet_balance)}
                              </div>
                              <div style={{ fontSize: '11px', color: '#64748b' }}>
                                Credit Limit: {fmtNPR(w.credit_limit)}
                              </div>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <div style={{ fontWeight: 800, color: '#15803d', fontSize: '13.5px' }}>
                                {fmtNPR(w.earning_balance)}
                              </div>
                              <div style={{ fontSize: '11px', color: '#64748b' }}>
                                Updated {fmtDate(w.updated_at)}
                              </div>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                <button
                                  type="button"
                                  onClick={() => openAdjustModal(w, 'WALLET_TOPUP')}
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
                                  onClick={() => openClaimModal(w)}
                                  style={{
                                    padding: '6px 10px',
                                    borderRadius: '7px',
                                    border: '1px solid #fecaca',
                                    background: '#fef2f2',
                                    color: '#b91c1c',
                                    fontSize: '12px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                  }}
                                >
                                  <ShieldAlert size={13} /> COD / Fraud Claim
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openLedgerModal(w)}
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
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards (< 768px) */}
                <div className="bw-mobile-cards">
                  {wallets.map((w) => {
                    const secBal = Number(w.security_deposit_balance || 0);
                    const secMin = Number(w.security_min_required || 0);
                    const isLowSec = secMin > 0 && secBal < secMin;
                    return (
                      <div className="bw-mcard" key={w.branch_id}>
                        <div className="bw-mcard-row">
                          <div>
                            <div style={{ fontWeight: 800, fontSize: '14px', color: '#0f172a' }}>{w.branch_name}</div>
                            <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                              {w.branch_code || `BR-${w.branch_id}`} • {w.phone || '—'}
                            </div>
                          </div>
                          {isLowSec && <span className="bw-badge rejected">Low Security</span>}
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '6px', background: '#f8fafc', padding: '10px', borderRadius: '10px' }}>
                          <div className="bw-mcard-row">
                            <span style={{ fontSize: '12px', color: '#64748b' }}>Security Deposit</span>
                            <strong style={{ color: isLowSec ? '#dc2626' : '#92400e', fontSize: '13.5px' }}>{fmtNPR(secBal)}</strong>
                          </div>
                          <div className="bw-mcard-row">
                            <span style={{ fontSize: '12px', color: '#64748b' }}>Wallet Balance (Op.)</span>
                            <strong style={{ color: '#1d4ed8', fontSize: '13.5px' }}>{fmtNPR(w.operational_wallet_balance)}</strong>
                          </div>
                          <div className="bw-mcard-row">
                            <span style={{ fontSize: '12px', color: '#64748b' }}>Earning Balance</span>
                            <strong style={{ color: '#15803d', fontSize: '13.5px' }}>{fmtNPR(w.earning_balance)}</strong>
                          </div>
                        </div>

                        <div className="bw-card-actions">
                          <button
                            type="button"
                            className="bw-action-btn primary-blue"
                            onClick={() => openAdjustModal(w, 'WALLET_TOPUP')}
                          >
                            <PlusCircle size={14} /> Adjust
                          </button>
                          <button
                            type="button"
                            className="bw-action-btn outline"
                            style={{ color: '#b91c1c', borderColor: '#fca5a5', background: '#fef2f2' }}
                            onClick={() => openClaimModal(w)}
                          >
                            <ShieldAlert size={14} /> Claim
                          </button>
                          <button
                            type="button"
                            className="bw-action-btn outline"
                            onClick={() => openLedgerModal(w)}
                          >
                            <FileText size={14} /> Ledger
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}

        {/* ── SUB-TAB 1B: BRANCH LOAD BALANCE REQUESTS ── */}
        {subTab === 'LOADS' && (
          <>
            {loadRequests.length === 0 ? (
              <div style={{ padding: '44px 20px', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
                No branch wallet Load Balance requests yet.
              </div>
            ) : (
              <>
                <div className="bw-desktop-table">
                  <table className="bw-table">
                    <thead>
                      <tr>
                        <th>Req # / Date</th>
                        <th>Branch</th>
                        <th>Payment Method &amp; Ref</th>
                        <th style={{ textAlign: 'right' }}>Amount</th>
                        <th>Receipt</th>
                        <th>Status</th>
                        <th>Notes / Tx Code</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loadRequests.map((req) => (
                        <tr key={req.id}>
                          <td>
                            <div style={{ fontWeight: 700, fontFamily: 'monospace', color: '#1d4ed8' }}>BLR-{req.id}</div>
                            <div style={{ fontSize: '11.5px', color: '#64748b' }}>{fmtDate(req.requested_at)}</div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>{req.branch_name || `Branch #${req.branch_id}`}</div>
                            <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                              {req.branch_code || `BR-${req.branch_id}`} • {req.branch_phone || '—'}
                            </div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>{req.payment_method || 'Bank Transfer'}</div>
                            <div style={{ fontSize: '11.5px', fontFamily: 'monospace', color: '#475569' }}>{req.reference_no || '—'}</div>
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 800, color: '#1d4ed8', fontSize: '14px' }}>
                            {fmtNPR(req.amount)}
                          </td>
                          <td>
                            {req.receipt_url ? (
                              <button
                                type="button"
                                className="bw-pill"
                                style={{ minHeight: '32px', padding: '4px 10px', fontSize: '11.5px' }}
                                onClick={() => setReceiptPreviewUrl(req.receipt_url)}
                              >
                                <Eye size={13} /> View
                              </button>
                            ) : (
                              <span style={{ color: '#94a3b8', fontSize: '12px' }}>None</span>
                            )}
                          </td>
                          <td>
                            <span
                              className={`bw-badge ${
                                req.status === 'APPROVED' ? 'paid' : req.status === 'REJECTED' ? 'rejected' : 'pending'
                              }`}
                            >
                              {req.status}
                            </span>
                          </td>
                          <td style={{ maxWidth: '220px', fontSize: '12px', color: '#475569' }}>
                            {req.transaction_code && (
                              <div style={{ fontFamily: 'monospace', fontWeight: 700, color: '#15803d' }}>{req.transaction_code}</div>
                            )}
                            {req.branch_notes && <div>Branch: {req.branch_notes}</div>}
                            {req.admin_remarks && <div style={{ color: '#0369a1' }}>Admin: {req.admin_remarks}</div>}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            {req.status === 'PENDING' ? (
                              <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                <button
                                  type="button"
                                  onClick={() => openProcessLoadModal(req, 'APPROVED')}
                                  style={{
                                    padding: '6px 10px',
                                    borderRadius: '7px',
                                    border: 'none',
                                    background: '#16a34a',
                                    color: '#ffffff',
                                    fontSize: '12px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Approve &amp; Credit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openProcessLoadModal(req, 'REJECTED')}
                                  style={{
                                    padding: '6px 10px',
                                    borderRadius: '7px',
                                    border: '1px solid #fecaca',
                                    background: '#fef2f2',
                                    color: '#b91c1c',
                                    fontSize: '12px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                                Processed {fmtDate(req.processed_at)}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards for Load Balance Requests */}
                <div className="bw-mobile-cards">
                  {loadRequests.map((req) => (
                    <div className="bw-mcard" key={req.id}>
                      <div className="bw-mcard-row">
                        <strong style={{ fontSize: '14px' }}>BLR-{req.id} • {req.branch_name || `Branch #${req.branch_id}`}</strong>
                        <span
                          className={`bw-badge ${
                            req.status === 'APPROVED' ? 'paid' : req.status === 'REJECTED' ? 'rejected' : 'pending'
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>
                      <div className="bw-mcard-row">
                        <span style={{ fontSize: '12px', color: '#64748b' }}>{req.payment_method} ({req.reference_no || '—'})</span>
                        <strong style={{ color: '#1d4ed8', fontSize: '15px' }}>{fmtNPR(req.amount)}</strong>
                      </div>
                      {req.receipt_url && (
                        <button
                          type="button"
                          className="bw-action-btn outline"
                          onClick={() => setReceiptPreviewUrl(req.receipt_url)}
                        >
                          <Eye size={14} /> View Payment Receipt
                        </button>
                      )}
                      {req.branch_notes && <div style={{ fontSize: '12px', color: '#475569' }}>Note: {req.branch_notes}</div>}
                      {req.status === 'PENDING' && (
                        <div className="bw-card-actions">
                          <button
                            type="button"
                            className="bw-action-btn primary-green"
                            onClick={() => openProcessLoadModal(req, 'APPROVED')}
                          >
                            Approve &amp; Credit
                          </button>
                          <button
                            type="button"
                            className="bw-action-btn outline"
                            style={{ color: '#b91c1c', borderColor: '#fca5a5' }}
                            onClick={() => openProcessLoadModal(req, 'REJECTED')}
                          >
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

        {/* ── SUB-TAB 2: BRANCH EARNING PAYOUT REQUESTS ── */}
        {subTab === 'PAYOUTS' && (
          <>
            {payoutRequests.length === 0 ? (
              <div style={{ padding: '44px 20px', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
                No branch earning payout requests yet.
              </div>
            ) : (
              <>
                <div className="bw-desktop-table">
                  <table className="bw-table">
                    <thead>
                      <tr>
                        <th>Req # / Date</th>
                        <th>Branch &amp; Bank Details</th>
                        <th style={{ textAlign: 'right' }}>Requested Amount</th>
                        <th>Status</th>
                        <th>Reference / Notes</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payoutRequests.map((req) => (
                        <tr key={req.id}>
                          <td>
                            <div style={{ fontWeight: 700 }}>#{req.id}</div>
                            <div style={{ fontSize: '11.5px', color: '#64748b' }}>{fmtDate(req.requested_at)}</div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>{req.branch_name || `Branch #${req.branch_id}`}</div>
                            <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                              {req.bank_name ? `${req.bank_name} • ${req.account_number || '—'} (${req.account_holder_name || '—'})` : 'No bank details on file'}
                            </div>
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 800, color: '#15803d', fontSize: '14px' }}>
                            {fmtNPR(req.requested_amount)}
                          </td>
                          <td>
                            <span
                              className={`bw-badge ${
                                req.status === 'PAID'
                                  ? 'paid'
                                  : req.status === 'REJECTED'
                                    ? 'rejected'
                                    : 'pending'
                              }`}
                            >
                              {req.status}
                            </span>
                          </td>
                          <td style={{ maxWidth: '240px', fontSize: '12px', color: '#475569' }}>
                            {req.payment_reference && (
                              <div style={{ fontWeight: 700, color: '#0f172a' }}>Ref: {req.payment_reference}</div>
                            )}
                            {req.branch_notes && <div>Branch: {req.branch_notes}</div>}
                            {req.admin_remarks && <div style={{ color: '#0369a1' }}>Admin: {req.admin_remarks}</div>}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            {(req.status === 'PENDING' || req.status === 'APPROVED') ? (
                              <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                {req.status === 'PENDING' && (
                                  <button
                                    type="button"
                                    onClick={() => openProcessPayoutModal(req, 'APPROVED')}
                                    style={{
                                      padding: '6px 10px',
                                      borderRadius: '7px',
                                      border: '1px solid #bfdbfe',
                                      background: '#eff6ff',
                                      color: '#1d4ed8',
                                      fontSize: '12px',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                    }}
                                  >
                                    Approve
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openProcessPayoutModal(req, 'PAID')}
                                  style={{
                                    padding: '6px 10px',
                                    borderRadius: '7px',
                                    border: 'none',
                                    background: '#16a34a',
                                    color: '#ffffff',
                                    fontSize: '12px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Mark Paid
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openProcessPayoutModal(req, 'REJECTED')}
                                  style={{
                                    padding: '6px 10px',
                                    borderRadius: '7px',
                                    border: '1px solid #fecaca',
                                    background: '#fef2f2',
                                    color: '#b91c1c',
                                    fontSize: '12px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                                Processed {fmtDate(req.processed_at)}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards for Payout Requests */}
                <div className="bw-mobile-cards">
                  {payoutRequests.map((req) => (
                    <div className="bw-mcard" key={req.id}>
                      <div className="bw-mcard-row">
                        <strong style={{ fontSize: '14px' }}>#{req.id} • {req.branch_name || `Branch #${req.branch_id}`}</strong>
                        <span
                          className={`bw-badge ${
                            req.status === 'PAID' ? 'paid' : req.status === 'REJECTED' ? 'rejected' : 'pending'
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>
                      <div className="bw-mcard-row">
                        <span style={{ fontSize: '12px', color: '#64748b' }}>Requested Amount</span>
                        <strong style={{ color: '#15803d', fontSize: '15px' }}>{fmtNPR(req.requested_amount)}</strong>
                      </div>
                      {req.bank_name && (
                        <div style={{ fontSize: '12px', color: '#475569', background: '#f8fafc', padding: '8px', borderRadius: '8px' }}>
                          Bank: {req.bank_name} • {req.account_number || '—'} ({req.account_holder_name || '—'})
                        </div>
                      )}
                      {req.branch_notes && <div style={{ fontSize: '12px', color: '#475569' }}>Note: {req.branch_notes}</div>}
                      {(req.status === 'PENDING' || req.status === 'APPROVED') && (
                        <div className="bw-card-actions">
                          {req.status === 'PENDING' && (
                            <button
                              type="button"
                              className="bw-action-btn primary-blue"
                              onClick={() => openProcessPayoutModal(req, 'APPROVED')}
                            >
                              Approve
                            </button>
                          )}
                          <button
                            type="button"
                            className="bw-action-btn primary-green"
                            onClick={() => openProcessPayoutModal(req, 'PAID')}
                          >
                            Mark Paid
                          </button>
                          <button
                            type="button"
                            className="bw-action-btn outline"
                            style={{ color: '#b91c1c', borderColor: '#fca5a5' }}
                            onClick={() => openProcessPayoutModal(req, 'REJECTED')}
                          >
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

      {/* ════════════════ MODAL 1: TOP-UP / ADJUST / THRESHOLDS ════════════════ */}
      {adjustBranch && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(3px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '520px',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 24px 48px rgba(0,0,0,0.2)',
            }}
          >
            <div
              style={{
                padding: '18px 20px',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: '#f8fafc',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                  Top-up / Adjust Branch Wallet
                </h3>
                <div style={{ fontSize: '12.5px', color: '#64748b', marginTop: '2px' }}>
                  {adjustBranch.branch_name} ({adjustBranch.branch_code || `BR-${adjustBranch.branch_id}`})
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAdjustBranch(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '6px' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '8px',
                  background: '#f8fafc',
                  padding: '10px',
                  borderRadius: '10px',
                  border: '1px solid #e2e8f0',
                  fontSize: '11.5px',
                }}
              >
                <div>
                  <div style={{ color: '#64748b' }}>Security</div>
                  <strong style={{ color: '#92400e' }}>{fmtNPR(adjustBranch.security_deposit_balance)}</strong>
                </div>
                <div>
                  <div style={{ color: '#64748b' }}>Wallet (Op.)</div>
                  <strong style={{ color: '#1d4ed8' }}>{fmtNPR(adjustBranch.operational_wallet_balance)}</strong>
                </div>
                <div>
                  <div style={{ color: '#64748b' }}>Earning</div>
                  <strong style={{ color: '#15803d' }}>{fmtNPR(adjustBranch.earning_balance)}</strong>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px', color: '#334155' }}>
                  Ledger Operation
                </label>
                <select
                  className="bw-select"
                  value={adjustAction}
                  onChange={(e) => setAdjustAction(e.target.value)}
                >
                  {ADJUST_ACTIONS.map((a) => (
                    <option key={a.value} value={a.value}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>

              {adjustAction === 'UPDATE_THRESHOLDS' ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px', color: '#334155' }}>
                      Min Required Security Deposit (NPR)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="bw-input"
                      value={secMinInput}
                      onChange={(e) => setSecMinInput(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px', color: '#334155' }}>
                      Operational Credit Limit (NPR)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="bw-input"
                      value={creditLimitInput}
                      onChange={(e) => setCreditLimitInput(e.target.value)}
                      required
                    />
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px', color: '#334155' }}>
                      Amount (NPR) *
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="1"
                      className="bw-input"
                      placeholder="e.g. 5000"
                      value={adjustAmount}
                      onChange={(e) => setAdjustAmount(e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px', color: '#334155' }}>
                      Audit / Bank Reference ID
                    </label>
                    <input
                      type="text"
                      className="bw-input"
                      placeholder="Voucher / Bank Slip / Tracking No."
                      value={adjustRef}
                      onChange={(e) => setAdjustRef(e.target.value)}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px', color: '#334155' }}>
                      Remarks
                    </label>
                    <textarea
                      rows={2}
                      className="bw-input"
                      placeholder="Reason or bank deposit reference..."
                      value={adjustRemarks}
                      onChange={(e) => setAdjustRemarks(e.target.value)}
                    />
                  </div>
                </>
              )}

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '4px' }}>
                <button
                  type="button"
                  className="bw-action-btn outline"
                  style={{ flex: '0 0 auto', padding: '8px 18px' }}
                  onClick={() => setAdjustBranch(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bw-action-btn primary-blue"
                  style={{ flex: '0 0 auto', padding: '8px 20px' }}
                  disabled={submittingAdjust}
                >
                  {submittingAdjust ? 'Saving...' : 'Record Ledger Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ════════════════ MODAL 2: SECURITY CLAIM DEDUCTION (COD / FRAUD) ════════════════ */}
      {claimBranch && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(3px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '520px',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 24px 48px rgba(0,0,0,0.2)',
            }}
          >
            <div
              style={{
                padding: '18px 20px',
                borderBottom: '1px solid #fecaca',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: '#fef2f2',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#991b1b', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ShieldAlert size={18} /> Record Security Claim Deduction
                </h3>
                <div style={{ fontSize: '12.5px', color: '#7f1d1d', marginTop: '2px' }}>
                  {claimBranch.branch_name} • Security Held: {fmtNPR(claimBranch.security_deposit_balance)} • Earnings: {fmtNPR(claimBranch.earning_balance)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setClaimBranch(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#991b1b', padding: '6px' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleClaimSubmit} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ fontSize: '12.5px', color: '#475569', background: '#fffbeb', border: '1px solid #fde68a', padding: '10px 12px', borderRadius: '8px' }}>
                Use this for verified COD shortages, unremitted cash disputes, or parcel fraud/damage claims. Every deduction creates an immutable audit trail entry.
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px', color: '#334155' }}>
                  Claim Deduction Amount (NPR) *
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="1"
                  className="bw-input"
                  placeholder="Enter verified claim amount"
                  value={claimAmount}
                  onChange={(e) => setClaimAmount(e.target.value)}
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px', color: '#334155' }}>
                  Claim / Shipment / COD Dispute Ref
                </label>
                <input
                  type="text"
                  className="bw-input"
                  placeholder="e.g. RTC-20261201-12 or COD-CASE-09"
                  value={claimRef}
                  onChange={(e) => setClaimRef(e.target.value)}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px', color: '#334155' }}>
                  Mandatory Audit Reason *
                </label>
                <textarea
                  rows={3}
                  className="bw-input"
                  placeholder="Describe verified COD shortage, unremitted cash, or damage/fraud finding..."
                  value={claimRemarks}
                  onChange={(e) => setClaimRemarks(e.target.value)}
                  required
                />
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  background: '#f8fafc',
                  border: '1px solid #cbd5e1',
                  fontSize: '12.5px',
                  color: '#1e293b',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  style={{ marginTop: '2px' }}
                  checked={allowEarningOffset}
                  onChange={(e) => setAllowEarningOffset(e.target.checked)}
                />
                <span>
                  <strong>Authorize Earning Balance Offset:</strong> If Security Deposit is insufficient, automatically offset the remaining shortfall from the branch&apos;s Earning Balance in the same atomic transaction.
                </span>
              </label>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="bw-action-btn outline"
                  style={{ flex: '0 0 auto', padding: '8px 18px' }}
                  onClick={() => setClaimBranch(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bw-action-btn"
                  style={{ flex: '0 0 auto', padding: '8px 20px', background: '#dc2626', color: '#ffffff' }}
                  disabled={submittingClaim}
                >
                  {submittingClaim ? 'Recording...' : 'Confirm Claim Deduction'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ════════════════ MODAL 3: IMMUTABLE 3-BUCKET LEDGER MODAL ════════════════ */}
      {ledgerBranch && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(3px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '14px',
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '960px',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 24px 48px rgba(0,0,0,0.22)',
            }}
          >
            <div
              style={{
                padding: '16px 20px',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                flexWrap: 'wrap',
                background: '#f8fafc',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                  Immutable 3-Bucket Ledger — {ledgerBranch.branch_name}
                </h3>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                  Security: {fmtNPR(ledgerBranch.security_deposit_balance)} • Wallet: {fmtNPR(ledgerBranch.operational_wallet_balance)} • Earnings: {fmtNPR(ledgerBranch.earning_balance)}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={handleExportLedgerCSV}
                  disabled={!ledgerTx.length}
                  className="bw-pill"
                >
                  <Download size={14} /> Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => setLedgerBranch(null)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '6px' }}
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div style={{ padding: '12px 20px', borderBottom: '1px solid #e2e8f0' }}>
              <div className="bw-pills-row">
                {[
                  { key: 'ALL', label: 'All Buckets' },
                  { key: 'SECURITY_DEPOSIT', label: 'Security Deposit' },
                  { key: 'OPERATIONAL_WALLET', label: 'Wallet Balance' },
                  { key: 'EARNING_BALANCE', label: 'Earning Balance' },
                ].map((b) => (
                  <button
                    key={b.key}
                    type="button"
                    className={`bw-pill ${ledgerBucket === b.key ? 'active' : ''}`}
                    onClick={() => {
                      setLedgerBucket(b.key);
                      loadLedger(ledgerBranch.branch_id, b.key);
                    }}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ overflowY: 'auto', flex: 1 }}>
              {loadingLedger ? (
                <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>Loading immutable ledger...</div>
              ) : ledgerTx.length === 0 ? (
                <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>No transactions found for this filter.</div>
              ) : (
                <>
                  <div className="bw-desktop-table">
                    <table className="bw-table">
                      <thead>
                        <tr>
                          <th>Tx Code / Date</th>
                          <th>Bucket</th>
                          <th>Category</th>
                          <th style={{ textAlign: 'right' }}>Amount</th>
                          <th style={{ textAlign: 'right' }}>Before &rarr; After</th>
                          <th>Reference &amp; Remarks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ledgerTx.map((t) => {
                          const bm = BUCKET_META[t.wallet_bucket] || { label: t.wallet_bucket, cls: 'op' };
                          const isCredit = t.entry_type === 'CREDIT';
                          return (
                            <tr key={t.id}>
                              <td>
                                <div style={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '12px' }}>
                                  {t.transaction_code}
                                </div>
                                <div style={{ fontSize: '11px', color: '#64748b' }}>{fmtDate(t.created_at)}</div>
                              </td>
                              <td>
                                <span className={`bw-badge ${bm.cls}`}>{bm.label}</span>
                              </td>
                              <td style={{ fontWeight: 600 }}>
                                {CATEGORY_LABELS[t.category] || t.category}
                              </td>
                              <td style={{ textAlign: 'right', fontWeight: 800, color: isCredit ? '#15803d' : '#dc2626', whiteSpace: 'nowrap' }}>
                                {isCredit ? '+' : '-'}{fmtNPR(t.amount)}
                              </td>
                              <td style={{ textAlign: 'right', fontSize: '11.5px', color: '#475569', whiteSpace: 'nowrap' }}>
                                {Number(t.balance_before || 0).toFixed(2)} &rarr; <strong>{Number(t.balance_after || 0).toFixed(2)}</strong>
                              </td>
                              <td style={{ maxWidth: '250px', fontSize: '12px', color: '#475569' }}>
                                {t.reference_id && <div style={{ fontWeight: 700, color: '#0f172a' }}>{t.reference_id}</div>}
                                <div>{t.remarks || '—'}</div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="bw-mobile-cards">
                    {ledgerTx.map((t) => {
                      const bm = BUCKET_META[t.wallet_bucket] || { label: t.wallet_bucket, cls: 'op' };
                      const isCredit = t.entry_type === 'CREDIT';
                      return (
                        <div className="bw-mcard" key={t.id}>
                          <div className="bw-mcard-row">
                            <span className={`bw-badge ${bm.cls}`}>{bm.label}</span>
                            <strong style={{ color: isCredit ? '#15803d' : '#dc2626' }}>
                              {isCredit ? '+' : '-'}{fmtNPR(t.amount)}
                            </strong>
                          </div>
                          <div style={{ fontWeight: 700, fontSize: '13px' }}>
                            {CATEGORY_LABELS[t.category] || t.category}
                          </div>
                          <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                            {t.transaction_code} • {fmtDate(t.created_at)}
                          </div>
                          <div style={{ fontSize: '12px', color: '#475569' }}>
                            Bal: {Number(t.balance_before || 0).toFixed(2)} &rarr; <strong>{Number(t.balance_after || 0).toFixed(2)}</strong>
                          </div>
                          {t.remarks && <div style={{ fontSize: '12px', color: '#475569' }}>{t.remarks}</div>}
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

      {/* ════════════════ MODAL 4: PROCESS PAYOUT REQUEST ════════════════ */}
      {processReq && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(3px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '480px',
              overflow: 'hidden',
              boxShadow: '0 24px 48px rgba(0,0,0,0.2)',
            }}
          >
            <div
              style={{
                padding: '16px 20px',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: '#f8fafc',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                  {processStatus === 'PAID'
                    ? 'Mark Branch Payout as PAID'
                    : processStatus === 'APPROVED'
                      ? 'Approve Branch Payout Request'
                      : 'Reject Branch Payout Request'}
                </h3>
                <div style={{ fontSize: '12.5px', color: '#64748b', marginTop: '2px' }}>
                  Request #{processReq.id} • {processReq.branch_name} • {fmtNPR(processReq.requested_amount)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProcessReq(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '6px' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handlePayoutSubmit} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {processStatus === 'PAID' && (
                <div style={{ fontSize: '12.5px', color: '#166534', background: '#f0fdf4', border: '1px solid #86efac', padding: '10px 12px', borderRadius: '8px' }}>
                  Marking PAID will atomically debit <strong>{fmtNPR(processReq.requested_amount)}</strong> from the branch&apos;s <strong>Earning Balance</strong> and write an immutable <code>EARNING_PAYOUT_PAID</code> ledger entry.
                </div>
              )}

              {processStatus === 'PAID' && (
                <div>
                  <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px', color: '#334155' }}>
                    Bank / Transfer Reference Number *
                  </label>
                  <input
                    type="text"
                    className="bw-input"
                    placeholder="e.g. IPS-9981203 or Bank Voucher #"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    required
                  />
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px', color: '#334155' }}>
                  Admin Remarks
                </label>
                <textarea
                  rows={2}
                  className="bw-input"
                  placeholder="Optional settlement note or rejection reason..."
                  value={adminRemarks}
                  onChange={(e) => setAdminRemarks(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="bw-action-btn outline"
                  style={{ flex: '0 0 auto', padding: '8px 18px' }}
                  onClick={() => setProcessReq(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`bw-action-btn ${processStatus === 'PAID' ? 'primary-green' : processStatus === 'APPROVED' ? 'primary-blue' : ''}`}
                  style={{
                    flex: '0 0 auto',
                    padding: '8px 20px',
                    ...(processStatus === 'REJECTED' ? { background: '#dc2626', color: '#ffffff' } : {}),
                  }}
                  disabled={submittingPayout}
                >
                  {submittingPayout ? 'Processing...' : `Confirm ${processStatus}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ════════════════ MODAL 5: PROCESS LOAD BALANCE REQUEST ════════════════ */}
      {processLoadReq && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(3px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '480px',
              overflow: 'hidden',
              boxShadow: '0 24px 48px rgba(0,0,0,0.2)',
            }}
          >
            <div
              style={{
                padding: '16px 20px',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: '#f8fafc',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                  {processLoadStatus === 'APPROVED' ? 'Approve & Credit Wallet Balance' : 'Reject Load Balance Request'}
                </h3>
                <div style={{ fontSize: '12.5px', color: '#64748b', marginTop: '2px' }}>
                  BLR-{processLoadReq.id} • {processLoadReq.branch_name} • {fmtNPR(processLoadReq.amount)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProcessLoadReq(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '6px' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleLoadProcessSubmit} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ fontSize: '12.5px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px 12px' }}>
                <div><strong>Method:</strong> {processLoadReq.payment_method}</div>
                <div><strong>Reference:</strong> <code>{processLoadReq.reference_no || '—'}</code></div>
                {processLoadReq.branch_notes && <div><strong>Branch Note:</strong> {processLoadReq.branch_notes}</div>}
              </div>

              {processLoadStatus === 'APPROVED' && (
                <div style={{ fontSize: '12.5px', color: '#166534', background: '#f0fdf4', border: '1px solid #86efac', padding: '10px 12px', borderRadius: '8px' }}>
                  Approving will atomically credit <strong>{fmtNPR(processLoadReq.amount)}</strong> into the branch&apos;s <strong>Operational Wallet Balance</strong> and write an immutable <code>WALLET_TOPUP</code> ledger entry.
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px', color: '#334155' }}>
                  Admin Remarks
                </label>
                <textarea
                  rows={2}
                  className="bw-input"
                  placeholder={processLoadStatus === 'APPROVED' ? 'Optional verification note...' : 'Reason for rejecting this load request...'}
                  value={loadAdminRemarks}
                  onChange={(e) => setLoadAdminRemarks(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="bw-action-btn outline"
                  style={{ flex: '0 0 auto', padding: '8px 18px' }}
                  onClick={() => setProcessLoadReq(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`bw-action-btn ${processLoadStatus === 'APPROVED' ? 'primary-green' : ''}`}
                  style={{
                    flex: '0 0 auto',
                    padding: '8px 20px',
                    ...(processLoadStatus === 'REJECTED' ? { background: '#dc2626', color: '#ffffff' } : {}),
                  }}
                  disabled={submittingLoadProc}
                >
                  {submittingLoadProc
                    ? 'Processing...'
                    : processLoadStatus === 'APPROVED'
                      ? 'Confirm & Credit Wallet'
                      : 'Confirm Reject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ════════════════ MODAL 6: RECEIPT PREVIEW LIGHTBOX ════════════════ */}
      {receiptPreviewUrl && (
        <div
          onClick={() => setReceiptPreviewUrl('')}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.72)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#ffffff',
              borderRadius: '14px',
              maxWidth: '640px',
              width: '100%',
              overflow: 'hidden',
              boxShadow: '0 24px 48px rgba(0,0,0,0.35)',
            }}
          >
            <div style={{ padding: '14px 18px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '15px' }}>Branch Payment Receipt</strong>
              <button type="button" onClick={() => setReceiptPreviewUrl('')} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>
            <div style={{ padding: '16px', textAlign: 'center' }}>
              <img
                src={receiptPreviewUrl}
                alt="Branch payment receipt"
                style={{ maxWidth: '100%', maxHeight: '72vh', borderRadius: '10px', objectFit: 'contain' }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
