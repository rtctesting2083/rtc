import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Wallet,
  ShieldCheck,
  ShieldAlert,
  TrendingUp,
  ArrowRightLeft,
  Banknote,
  Download,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Clock,
  Search,
  Filter,
  X,
  ArrowDownLeft,
  ArrowUpRight,
  Loader2,
  Building2,
  PlusCircle,
  Upload,
  Eye,
  QrCode,
  Copy,
  Check,
  Info,
} from 'lucide-react';
import { useCompany } from '../../context/CompanyContext';
import { useAuth } from '../../context/AuthContext';
import { d1Api } from '../../utils/d1Api';
import './BranchWalletPage.css';

const BUCKET_META = {
  SECURITY_DEPOSIT: { label: 'Security Deposit', cls: 'sec' },
  OPERATIONAL_WALLET: { label: 'Wallet Balance', cls: 'op' },
  EARNING_BALANCE: { label: 'Earning Balance', cls: 'earn' },
};

const CATEGORY_LABELS = {
  SECURITY_DEPOSIT_TOPUP: 'Security Deposit Top-up',
  SECURITY_CLAIM_DEDUCTION: 'COD / Fraud Claim Deduction',
  SECURITY_RELEASE_REFUND: 'Security Deposit Release',
  WALLET_TOPUP: 'Operational Wallet Top-up',
  SHIPMENT_DELIVERY_CHARGE_DEBIT: 'Shipment Delivery Charge',
  SHIPMENT_DELIVERY_CHARGE_REFUND: 'Cancelled Shipment Refund',
  PICKUP_COMMISSION: 'Pickup Commission',
  BOOKING_COMMISSION: 'Booking Commission',
  DELIVERY_COMMISSION: 'Delivery Commission',
  COMMISSION_REVERSAL: 'Commission Reversal',
  EARNING_TO_WALLET_TRANSFER: 'Earning → Wallet Transfer',
  EARNING_PAYOUT_PAID: 'Earning Payout Paid',
};

const SYNC_STATUS_BADGE = {
  SYNCED: { label: 'Synced', bg: '#dcfce7', color: '#15803d', border: '#bbf7d0' },
  PENDING_SYNC: { label: 'Pending Sync', bg: '#fef3c7', color: '#b45309', border: '#fde68a' },
  NEEDS_REVERSAL: { label: 'Needs Reversal', bg: '#fee2e2', color: '#b91c1c', border: '#fecaca' },
  REVERSED: { label: 'Reversed', bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' },
  EARLY_CREDIT: { label: 'Pre-Delivery Credit', bg: '#e0f2fe', color: '#0369a1', border: '#bae6fd' },
  IN_PROGRESS: { label: 'In Progress', bg: '#f8fafc', color: '#64748b', border: '#e2e8f0' },
  NO_COMMISSION: { label: 'No Commission', bg: '#f1f5f9', color: '#64748b', border: '#e2e8f0' },
  ZERO_RATE: { label: '0% Tier Rate', bg: '#f1f5f9', color: '#64748b', border: '#e2e8f0' },
  NOT_DELIVERED: { label: 'Not Delivered', bg: '#f8fafc', color: '#64748b', border: '#e2e8f0' },
};

const ROLE_LABELS = {
  ORIGIN: { label: 'Origin / Booked', bg: '#eff6ff', color: '#1d4ed8' },
  DESTINATION: { label: 'Destination / Delivery', bg: '#f0fdf4', color: '#15803d' },
  ORIGIN_AND_DEST: { label: 'Origin & Destination', bg: '#f5f3ff', color: '#6d28d9' },
  TRANSIT: { label: 'Transit Hub', bg: '#fffbeb', color: '#b45309' },
};

function fmtNpr(val) {
  return `NPR ${(Number(val) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function BranchCommissionWalletPage() {
  const outletCtx = useOutletContext() || {};
  const { session } = useAuth() || {};
  const { company, branches = [], isPortalMenuEnabled } = useCompany();

  const canShowLedgerTab = !isPortalMenuEnabled || isPortalMenuEnabled('branch', 'wallet_ledger');
  const canShowLoadsTab = !isPortalMenuEnabled || isPortalMenuEnabled('branch', 'wallet_load_requests');
  const canShowPayoutsTab = !isPortalMenuEnabled || isPortalMenuEnabled('branch', 'wallet_payout_requests');

  const resolvedBranch =
    outletCtx.currentBranch ||
    (branches || []).find((b) => Number(b.id) === Number(session?.branchId)) ||
    null;

  const branchId = Number(resolvedBranch?.id || session?.branchId || 1);
  const companyId = Number(company?.id || 1);

  const [isLoading, setIsLoading] = useState(true);
  const [isSyncingDelivered, setIsSyncingDelivered] = useState(false);
  const [branchInfo, setBranchInfo] = useState({});
  const [wallet, setWallet] = useState({});
  const [commBreakdown, setCommBreakdown] = useState({});
  const [activeRates, setActiveRates] = useState(null);
  const [opSummary, setOpSummary] = useState({});
  const [payoutRequests, setPayoutRequests] = useState([]);
  const [loadRequests, setLoadRequests] = useState([]);
  const [transactions, setTransactions] = useState([]);

  // Shipment Earnings Report State
  const [earningsReport, setEarningsReport] = useState({ summary: {}, rows: [], rates: null });
  const [reportRoleFilter, setReportRoleFilter] = useState('ALL');
  const [reportStatusFilter, setReportStatusFilter] = useState('ALL');
  const [reportDateFrom, setReportDateFrom] = useState('');
  const [reportDateTo, setReportDateTo] = useState('');
  const [reportSearch, setReportSearch] = useState('');

  // Tabs & Filters
  const [activeSection, setActiveSection] = useState(() =>
    canShowLedgerTab ? 'ledger' : canShowLoadsTab ? 'loads' : 'payouts'
  ); // 'ledger' | 'loads' | 'payouts'

  useEffect(() => {
    if (activeSection === 'ledger' && !canShowLedgerTab) {
      if (canShowLoadsTab) setActiveSection('loads');
      else if (canShowPayoutsTab) setActiveSection('payouts');
    } else if (activeSection === 'loads' && !canShowLoadsTab) {
      if (canShowLedgerTab) setActiveSection('ledger');
      else if (canShowPayoutsTab) setActiveSection('payouts');
    } else if (activeSection === 'payouts' && !canShowPayoutsTab) {
      if (canShowLedgerTab) setActiveSection('ledger');
      else if (canShowLoadsTab) setActiveSection('loads');
    }
  }, [activeSection, canShowLedgerTab, canShowLoadsTab, canShowPayoutsTab]);
  const [bucketFilter, setBucketFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Feedback banner
  const [feedback, setFeedback] = useState(null);

  // Load Balance Modal (Operational Wallet top-up request)
  const [loadModalOpen, setLoadModalOpen] = useState(false);
  const [loadAmount, setLoadAmount] = useState('');
  const [loadPaymentMethod, setLoadPaymentMethod] = useState('Bank Transfer');
  const [loadReferenceNo, setLoadReferenceNo] = useState('');
  const [loadReceiptUrl, setLoadReceiptUrl] = useState('');
  const [loadNotes, setLoadNotes] = useState('');
  const [isSubmittingLoad, setIsSubmittingLoad] = useState(false);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState('');

  // Company Payment Settings (Official R.T.C. Courier QR Codes & Bank Accounts)
  const [paymentSettings, setPaymentSettings] = useState(null);
  const [activePaymentTab, setActivePaymentTab] = useState('qr');
  const [selectedEnlargedQr, setSelectedEnlargedQr] = useState(null);
  const [copiedAccountIdx, setCopiedAccountIdx] = useState(null);

  // Transfer Modal (Earning -> Operational Wallet)
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferAmount, setTransferAmount] = useState('');
  const [transferRemarks, setTransferRemarks] = useState('');
  const [isTransferring, setIsTransferring] = useState(false);

  // Payout Request Modal (Earning Balance withdrawal)
  const [payoutModalOpen, setPayoutModalOpen] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutNotes, setPayoutNotes] = useState('');
  const [isRequestingPayout, setIsRequestingPayout] = useState(false);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadDashboard = useCallback(async () => {
    if (!branchId) return;
    setIsLoading(true);
    try {
      const [dashRes, txRes, repRes] = await Promise.all([
        d1Api.getBranchThreeBucketWallet(branchId, companyId),
        d1Api.getBranchWalletTransactions(branchId, {
          bucket: bucketFilter,
          category: categoryFilter,
          date_from: dateFrom,
          date_to: dateTo,
          search: searchTerm,
          limit: 250,
        }),
        d1Api.getBranchEarningsReport(branchId, companyId, {
          role: reportRoleFilter,
          status: reportStatusFilter,
          date_from: reportDateFrom,
          date_to: reportDateTo,
          search: reportSearch,
        }),
      ]);

      if (dashRes && dashRes.success) {
        setBranchInfo(dashRes.branch || resolvedBranch || {});
        setWallet(dashRes.wallet || {});
        setCommBreakdown(dashRes.commission_breakdown || {});
        setActiveRates(dashRes.active_rates || null);
        setOpSummary(dashRes.operational_summary || {});
        setPayoutRequests(dashRes.payout_requests || []);
        setLoadRequests(dashRes.load_requests || []);
      }
      if (txRes && txRes.success) {
        setTransactions(txRes.transactions || []);
      }
      if (repRes && repRes.success) {
        setEarningsReport({
          summary: repRes.summary || {},
          rows: repRes.rows || [],
          rates: repRes.rates || null,
        });
      }
    } catch (e) {
      console.error('Failed to load three-bucket branch wallet:', e);
    } finally {
      setIsLoading(false);
    }
  }, [
    branchId,
    companyId,
    bucketFilter,
    categoryFilter,
    dateFrom,
    dateTo,
    searchTerm,
    reportRoleFilter,
    reportStatusFilter,
    reportDateFrom,
    reportDateTo,
    reportSearch,
    resolvedBranch,
  ]);

  const handleSyncD1 = async () => {
    if (!branchId || isSyncingDelivered) return;
    setIsSyncingDelivered(true);
    try {
      const res = await d1Api.syncBranchWalletDelivered(
        branchId,
        companyId,
        resolvedBranch?.name || `Branch #${branchId}`
      );
      if (res && res.success) {
        showFeedback('success', res.message || 'Branch wallet synchronized with Cloudflare D1 delivered shipments.');
      } else if (res?.error) {
        showFeedback('error', res.error);
      }
    } catch (e) {
      showFeedback('error', e.message || 'Failed to sync branch wallet with D1.');
    } finally {
      setIsSyncingDelivered(false);
      await loadDashboard();
    }
  };

  // Filtered Ledger Report Summary Totals (updates live with Bucket, Category, Date, and Search filters)
  const filteredLedgerSummary = useMemo(() => {
    let credits = 0;
    let debits = 0;
    for (const t of transactions) {
      const amt = Number(t.amount || 0);
      if (t.entry_type === 'CREDIT') credits += amt;
      else debits += amt;
    }
    return {
      count: transactions.length,
      credits: Math.round(credits * 100) / 100,
      debits: Math.round(debits * 100) / 100,
      net: Math.round((credits - debits) * 100) / 100,
    };
  }, [transactions]);

  const hasActiveLedgerFilters =
    bucketFilter !== 'ALL' || categoryFilter !== 'ALL' || Boolean(dateFrom) || Boolean(dateTo) || Boolean(searchTerm.trim());

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Fetch Official R.T.C. Courier QR Codes & Bank Accounts from D1
  useEffect(() => {
    let mounted = true;
    d1Api
      .getWalletPaymentSettings(companyId)
      .then((res) => {
        if (!mounted) return;
        const s = res?.settings || null;
        if (res?.success && s) {
          setPaymentSettings(s);
          const hasQr = Array.isArray(s.qr_codes) && s.qr_codes.some((q) => q && q.qr_image);
          const hasBank = Array.isArray(s.bank_accounts) && s.bank_accounts.length > 0;
          if (hasQr) setActivePaymentTab('qr');
          else if (hasBank) setActivePaymentTab('bank');
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [companyId]);

  const handleCopyAccount = (accountNumber, idx) => {
    if (!accountNumber) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(String(accountNumber)).catch(() => {});
    }
    setCopiedAccountIdx(idx);
    setTimeout(() => setCopiedAccountIdx(null), 2000);
  };

  const availableEarning = Number(wallet.available_earning_for_payout ?? wallet.earning_balance ?? 0);

  // Transfer Earnings -> Operational Wallet
  const handleSubmitTransfer = async (e) => {
    e.preventDefault();
    const amt = Number(transferAmount);
    if (!amt || amt <= 0) {
      showFeedback('error', 'Please enter a valid transfer amount.');
      return;
    }
    setIsTransferring(true);
    try {
      const res = await d1Api.transferBranchEarningToWallet({
        branch_id: branchId,
        company_id: companyId,
        amount: amt,
        remarks: transferRemarks.trim(),
        created_by: resolvedBranch?.name || `Branch #${branchId}`,
      });
      if (!res?.success) {
        throw new Error(res?.error || 'Transfer failed');
      }
      showFeedback('success', res.message || 'Transfer completed successfully!');
      setTransferModalOpen(false);
      setTransferAmount('');
      setTransferRemarks('');
      loadDashboard();
    } catch (err) {
      showFeedback('error', err.message || 'Failed to transfer earnings.');
    } finally {
      setIsTransferring(false);
    }
  };

  // Request Earning Payout
  const handleSubmitPayoutRequest = async (e) => {
    e.preventDefault();
    const amt = Number(payoutAmount);
    if (!amt || amt <= 0) {
      showFeedback('error', 'Please enter a valid payout amount.');
      return;
    }
    setIsRequestingPayout(true);
    try {
      const res = await d1Api.requestBranchEarningPayout({
        branch_id: branchId,
        company_id: companyId,
        requested_amount: amt,
        branch_notes: payoutNotes.trim(),
      });
      if (!res?.success) {
        throw new Error(res?.error || 'Failed to submit payout request');
      }
      showFeedback('success', res.message || 'Payout request submitted to Head Office!');
      setPayoutModalOpen(false);
      setPayoutAmount('');
      setPayoutNotes('');
      setActiveSection('payouts');
      loadDashboard();
    } catch (err) {
      showFeedback('error', err.message || 'Failed to submit payout request.');
    } finally {
      setIsRequestingPayout(false);
    }
  };

  // Compress and attach payment receipt image for Load Balance
  const handleReceiptFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showFeedback('error', 'Please upload an image file (JPG, PNG, or WebP) as your payment receipt.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 900;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        setLoadReceiptUrl(canvas.toDataURL('image/jpeg', 0.75));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  // Submit Operational Wallet Load Balance Request
  const handleSubmitLoadBalance = async (e) => {
    e.preventDefault();
    const amt = Number(loadAmount);
    if (!amt || amt <= 0) {
      showFeedback('error', 'Please enter a valid load amount greater than 0.');
      return;
    }
    if (!loadReferenceNo.trim()) {
      showFeedback('error', 'Please enter the Transaction / Voucher Reference Number.');
      return;
    }
    setIsSubmittingLoad(true);
    try {
      const res = await d1Api.requestBranchWalletLoad({
        branch_id: branchId,
        company_id: companyId,
        amount: amt,
        payment_method: loadPaymentMethod,
        reference_no: loadReferenceNo.trim(),
        receipt_url: loadReceiptUrl || '',
        branch_notes: loadNotes.trim(),
      });
      if (!res?.success) {
        throw new Error(res?.error || 'Failed to submit Load Balance request');
      }
      showFeedback('success', res.message || 'Load Balance request submitted to Head Office for approval!');
      setLoadModalOpen(false);
      setLoadAmount('');
      setLoadReferenceNo('');
      setLoadReceiptUrl('');
      setLoadNotes('');
      setActiveSection('loads');
      loadDashboard();
    } catch (err) {
      showFeedback('error', err.message || 'Failed to submit Load Balance request.');
    } finally {
      setIsSubmittingLoad(false);
    }
  };

  // Export CSV Statement (UTF-8 BOM + Blob download so special chars / '#' never break export)
  const handleExportCSV = () => {
    const code = branchInfo.branch_code || branchId;
    const today = new Date().toISOString().slice(0, 10);
    let csvLines = [];
    let filename = `Branch_Wallet_Ledger_${code}_${today}.csv`;

    if (activeSection === 'report') {
      const repRows = earningsReport.rows || [];
      if (!repRows.length) return;
      const headers = [
        'Tracking #',
        'Date',
        'Role',
        'Status',
        'Client Type',
        'Sender',
        'Receiver',
        'Delivery Fee (NPR)',
        'COD Amount (NPR)',
        'Expected Tier Commission (NPR)',
        'Ledger Credited (NPR)',
        'Ledger Reversed (NPR)',
        'Ledger Net Earned (NPR)',
        'Sync Status',
        'Ledger Tx Codes',
      ];
      const rows = repRows.map((r) => [
        `"${String(r.tracking_number || '').replace(/"/g, '""')}"`,
        `"${String(r.created_at || '').slice(0, 19)}"`,
        `"${ROLE_LABELS[r.role]?.label || r.role || ''}"`,
        `"${String(r.status || '')}"`,
        `"${String(r.client_type || '')}"`,
        `"${String(r.sender_name || '').replace(/"/g, '""')}"`,
        `"${String(r.receiver_name || '').replace(/"/g, '""')}"`,
        Number(r.delivery_fee || 0),
        Number(r.cod_amount || 0),
        Number(r.expected_commission || 0),
        Number(r.ledger_credited || 0),
        Number(r.ledger_reversed || 0),
        Number(r.ledger_net || 0),
        `"${SYNC_STATUS_BADGE[r.sync_status]?.label || r.sync_status || ''}"`,
        `"${(r.ledger_codes || []).join(' | ')}"`,
      ]);
      csvLines = [headers.join(','), ...rows.map((r) => r.join(','))];
      filename = `Branch_Shipment_Earnings_Report_${code}_${today}.csv`;
    } else {
      if (!transactions.length) return;
      const headers = [
        'Transaction Code',
        'Date',
        'Wallet Bucket',
        'Entry Type',
        'Category',
        'Amount (NPR)',
        'Balance Before',
        'Balance After',
        'Reference',
        'Remarks',
      ];
      const rows = transactions.map((t) => [
        `"${String(t.transaction_code || '').replace(/"/g, '""')}"`,
        `"${String(t.created_at || '')}"`,
        `"${String(t.wallet_bucket || '')}"`,
        `"${String(t.entry_type || '')}"`,
        `"${String(CATEGORY_LABELS[t.category] || t.category || '')}"`,
        Number(t.amount || 0),
        Number(t.balance_before || 0),
        Number(t.balance_after || 0),
        `"${String(t.reference_id || '').replace(/"/g, '""')}"`,
        `"${String(t.remarks || '').replace(/"/g, '""')}"`,
      ]);
      csvLines = [headers.join(','), ...rows.map((r) => r.join(','))];
    }

    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const secStatus = wallet.security_status || 'NO_DEPOSIT';

  return (
    <div className="bw-page">
      {/* ── Header Banner ── */}
      <div className="bw-hero">
        <div className="bw-hero-left">
          <div className="bw-hero-icon">
            <Wallet size={26} color="#ffffff" />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '21px', fontWeight: 800, letterSpacing: '-0.02em', color: '#ffffff' }}>
              Wallets &amp; Earnings
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#94a3b8' }}>
              {branchInfo.name || resolvedBranch?.name || `Branch #${branchId}`}
              {branchInfo.branch_code ? ` (${branchInfo.branch_code})` : ''} — Three-Bucket Segregated FinTech Ledger
            </p>
          </div>
        </div>

        <div className="bw-hero-actions">
          <button
            type="button"
            className="bw-btn-ghost"
            onClick={handleExportCSV}
            disabled={activeSection === 'report' ? !(earningsReport.rows || []).length : !transactions.length}
          >
            <Download size={14} />
            <span>{activeSection === 'report' ? 'Export Report CSV' : 'Export CSV'}</span>
          </button>
          <button type="button" className="bw-btn-ghost" onClick={handleSyncD1} disabled={isSyncingDelivered || isLoading}>
            <RefreshCw size={14} className={isSyncingDelivered || isLoading ? 'spin' : ''} />
            <span>{isSyncingDelivered ? 'Syncing D1...' : 'Sync D1'}</span>
          </button>
        </div>
      </div>

      {/* ── Reconciliation Alert Banner when delivered shipments or failed reversals need syncing ── */}
      {((earningsReport.summary?.unsynced_delivered_count || 0) > 0 ||
        (earningsReport.summary?.reversible_failed_count || 0) > 0) && (
        <div
          style={{
            marginBottom: '16px',
            padding: '12px 16px',
            borderRadius: '10px',
            background: '#fffbeb',
            border: '1px solid #fde68a',
            color: '#92400e',
            fontSize: '13px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertCircle size={16} color="#d97706" />
            <span>
              D1 Report Sync Available:
              {earningsReport.summary?.unsynced_delivered_count > 0
                ? ` ${earningsReport.summary.unsynced_delivered_count} delivered shipment(s) ready to credit`
                : ''}
              {earningsReport.summary?.unsynced_delivered_count > 0 && earningsReport.summary?.reversible_failed_count > 0
                ? ' & '
                : ''}
              {earningsReport.summary?.reversible_failed_count > 0
                ? ` ${earningsReport.summary.reversible_failed_count} failed/cancelled shipment commission(s) to reverse`
                : ''}
              .
            </span>
          </div>
          <button
            type="button"
            onClick={handleSyncD1}
            disabled={isSyncingDelivered}
            style={{
              background: '#d97706',
              color: '#ffffff',
              border: 'none',
              borderRadius: '7px',
              padding: '6px 13px',
              fontSize: '12px',
              fontWeight: 700,
              cursor: isSyncingDelivered ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <RefreshCw size={13} className={isSyncingDelivered ? 'spin' : ''} />
            <span>{isSyncingDelivered ? 'Reconciling...' : 'Sync & Reconcile Now'}</span>
          </button>
        </div>
      )}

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

      {/* ── 3 STRICTLY SEGREGATED WALLET CARDS ── */}
      <div className="bw-buckets-grid">
        {/* 1. Security Deposit Wallet */}
        <div className="bw-bucket-card security">
          <div>
            <div className="bw-bucket-head">
              <div>
                <div className="bw-bucket-title">1. Security Deposit Wallet</div>
                <div className="bw-bucket-subtitle">Collateral reserve for COD &amp; fraud protection</div>
              </div>
              <div className="bw-bucket-icon" style={{ background: '#fef3c7', color: '#b45309' }}>
                {secStatus === 'LOW_BALANCE' ? <ShieldAlert size={20} /> : <ShieldCheck size={20} />}
              </div>
            </div>
            <div className="bw-bucket-amount" style={{ color: '#b45309', marginTop: '12px' }}>
              {fmtNpr(wallet.security_deposit_balance)}
            </div>
          </div>

          <div className="bw-meta-strip">
            <span>
              Status:{' '}
              <b
                style={{
                  color: secStatus === 'HEALTHY' ? '#15803d' : secStatus === 'LOW_BALANCE' ? '#dc2626' : '#64748b',
                }}
              >
                {secStatus === 'HEALTHY'
                  ? 'Protected'
                  : secStatus === 'LOW_BALANCE'
                  ? 'Below Min Required'
                  : 'No Deposit Yet'}
              </b>
            </span>
            {Number(wallet.security_min_required || 0) > 0 && (
              <span>Min: <b>{fmtNpr(wallet.security_min_required)}</b></span>
            )}
          </div>

          <div style={{ fontSize: '11.5px', color: '#64748b', lineHeight: 1.4 }}>
            Managed by Head Office Finance. Claims deducted: <b>{fmtNpr(opSummary.total_security_deductions)}</b>
          </div>
        </div>

        {/* 2. Wallet Balance (Operational — Sending Shipment Delivery Charge) */}
        <div className="bw-bucket-card operational">
          <div>
            <div className="bw-bucket-head">
              <div>
                <div className="bw-bucket-title">2. Wallet Balance</div>
                <div className="bw-bucket-subtitle">Prepaid balance for sending shipment delivery charges</div>
              </div>
              <div className="bw-bucket-icon" style={{ background: '#dbeafe', color: '#1d4ed8' }}>
                <Wallet size={20} />
              </div>
            </div>
            <div className="bw-bucket-amount" style={{ color: '#1d4ed8', marginTop: '12px' }}>
              {fmtNpr(wallet.operational_wallet_balance)}
            </div>
          </div>

          <div className="bw-meta-strip">
            <span>Top-ups: <b style={{ color: '#15803d' }}>{fmtNpr(opSummary.total_topups)}</b></span>
            <span>Debits: <b style={{ color: '#dc2626' }}>{fmtNpr(opSummary.total_delivery_debits)}</b></span>
            {Number(wallet.credit_limit || 0) > 0 && (
              <span>Credit Limit: <b>{fmtNpr(wallet.credit_limit)}</b></span>
            )}
          </div>

          {Number(wallet.pending_load_amount || 0) > 0 && (
            <div style={{ fontSize: '11.5px', color: '#b45309', fontWeight: 600 }}>
              Pending Load Balance approval: {fmtNpr(wallet.pending_load_amount)}
            </div>
          )}

          <div className="bw-card-actions">
            <button
              type="button"
              className="bw-action-btn primary-blue"
              onClick={() => {
                setLoadAmount('');
                setLoadPaymentMethod('Bank Transfer');
                setLoadReferenceNo('');
                setLoadReceiptUrl('');
                setLoadNotes('');
                setLoadModalOpen(true);
              }}
            >
              <PlusCircle size={14} />
              <span>Load Balance</span>
            </button>
            <button
              type="button"
              className="bw-action-btn outline"
              disabled={availableEarning <= 0}
              onClick={() => {
                setTransferAmount(availableEarning > 0 ? String(availableEarning) : '');
                setTransferRemarks('');
                setTransferModalOpen(true);
              }}
            >
              <ArrowRightLeft size={14} />
              <span>From Earnings</span>
            </button>
          </div>
        </div>

        {/* 3. Earning Balance (Pickup, Booking & Delivery Commissions) */}
        <div className="bw-bucket-card earning">
          <div>
            <div className="bw-bucket-head">
              <div>
                <div className="bw-bucket-title">3. Earning Balance</div>
                <div className="bw-bucket-subtitle">Accumulated shipment commission earnings</div>
              </div>
              <div className="bw-bucket-icon" style={{ background: '#dcfce7', color: '#15803d' }}>
                <TrendingUp size={20} />
              </div>
            </div>
            <div className="bw-bucket-amount" style={{ color: '#15803d', marginTop: '12px' }}>
              {fmtNpr(wallet.earning_balance)}
            </div>
          </div>

          {/* Pickup / Booking / Delivery Sub-Breakdown */}
          <div className="bw-commission-mini-grid">
            <div className="bw-commission-mini-item">
              <span className="bw-commission-mini-label">Pickup</span>
              <span className="bw-commission-mini-val">
                Rs. {Number(commBreakdown.pickup_commission || 0).toLocaleString()}
              </span>
            </div>
            <div className="bw-commission-mini-item">
              <span className="bw-commission-mini-label">Booking</span>
              <span className="bw-commission-mini-val">
                Rs. {Number(commBreakdown.booking_commission || 0).toLocaleString()}
              </span>
            </div>
            <div className="bw-commission-mini-item">
              <span className="bw-commission-mini-label">Delivery</span>
              <span className="bw-commission-mini-val">
                Rs. {Number(commBreakdown.delivery_commission || 0).toLocaleString()}
              </span>
            </div>
          </div>

          {/* Active Branch Tier Commission Rates Badge */}
          {activeRates && (
            <div
              style={{
                fontSize: '11.5px',
                color: '#166534',
                background: '#f0fdf4',
                border: '1px solid #bbf7d0',
                borderRadius: '8px',
                padding: '6px 10px',
                fontWeight: 600,
              }}
            >
              Tier: <b>{String(activeRates.tier || 'MUNICIPALITY_BRANCH').replace(/_/g, ' ')}</b> · Origin:{' '}
              <b>{activeRates.mode === 'PERCENTAGE' ? `${activeRates.bookingRate}%` : `NPR ${activeRates.bookingRate}`}</b> · Delivery:{' '}
              <b>{activeRates.mode === 'PERCENTAGE' ? `${activeRates.deliveryRate}%` : `NPR ${activeRates.deliveryRate}`}</b>
              {Number(commBreakdown.commission_reversals || 0) > 0 && (
                <span style={{ color: '#b91c1c', marginLeft: '6px' }}>
                  · Reversals: -{fmtNpr(commBreakdown.commission_reversals)}
                </span>
              )}
            </div>
          )}

          {Number(wallet.pending_payout_amount || 0) > 0 && (
            <div style={{ fontSize: '11.5px', color: '#b45309', fontWeight: 600 }}>
              Reserved in pending payouts: {fmtNpr(wallet.pending_payout_amount)} • Available: {fmtNpr(availableEarning)}
            </div>
          )}

          <div className="bw-card-actions">
            <button
              type="button"
              className="bw-action-btn primary-green"
              disabled={availableEarning <= 0}
              onClick={() => {
                setPayoutAmount(availableEarning > 0 ? String(availableEarning) : '');
                setPayoutNotes('');
                setPayoutModalOpen(true);
              }}
            >
              <Banknote size={14} />
              <span>Request Payout</span>
            </button>
            <button
              type="button"
              className="bw-action-btn outline"
              disabled={availableEarning <= 0}
              onClick={() => {
                setTransferAmount(availableEarning > 0 ? String(availableEarning) : '');
                setTransferRemarks('');
                setTransferModalOpen(true);
              }}
            >
              <ArrowRightLeft size={14} />
              <span>To Wallet</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Ledger vs Shipment Earnings Report vs Load Balance Requests vs Payout Requests Switcher ── */}
      <div className="bw-pills-row" style={{ marginBottom: '12px' }}>
        {canShowLedgerTab && (
          <button
            type="button"
            className={`bw-pill ${activeSection === 'ledger' ? 'active' : ''}`}
            onClick={() => setActiveSection('ledger')}
          >
            <span>Immutable Wallet Ledger ({transactions.length})</span>
          </button>
        )}
        <button
          type="button"
          className={`bw-pill ${activeSection === 'report' ? 'active' : ''}`}
          onClick={() => setActiveSection('report')}
        >
          <span>Shipment Earnings Report ({(earningsReport.rows || []).length})</span>
        </button>
        {canShowLoadsTab && (
          <button
            type="button"
            className={`bw-pill ${activeSection === 'loads' ? 'active' : ''}`}
            onClick={() => setActiveSection('loads')}
          >
            <span>Load Balance Requests ({loadRequests.length})</span>
          </button>
        )}
        {canShowPayoutsTab && (
          <button
            type="button"
            className={`bw-pill ${activeSection === 'payouts' ? 'active' : ''}`}
            onClick={() => setActiveSection('payouts')}
          >
            <span>Earning Payout Requests ({payoutRequests.length})</span>
          </button>
        )}
      </div>

      {/* ── SECTION 1: UNIFIED & FILTERABLE LEDGER ── */}
      {canShowLedgerTab && activeSection === 'ledger' && (
        <div className="bw-panel">
          <div className="bw-panel-head">
            {/* Bucket Filter Pills */}
            <div className="bw-pills-row">
              {[
                { key: 'ALL', label: 'All Buckets' },
                { key: 'SECURITY_DEPOSIT', label: 'Security Deposit' },
                { key: 'OPERATIONAL_WALLET', label: 'Wallet Balance' },
                { key: 'EARNING_BALANCE', label: 'Earning Balance' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  className={`bw-pill ${bucketFilter === tab.key ? 'active' : ''}`}
                  onClick={() => setBucketFilter(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Category, Search & Date Filters */}
            <div className="bw-filters-grid">
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input
                  type="text"
                  className="bw-input"
                  style={{ paddingLeft: '32px' }}
                  placeholder="Search Tx Code, Shipment #, Remarks..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              <select
                className="bw-select"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="ALL">All Categories / Commissions</option>
                <option value="PICKUP_COMMISSION">Pickup Commission</option>
                <option value="BOOKING_COMMISSION">Booking Commission</option>
                <option value="DELIVERY_COMMISSION">Delivery Commission</option>
                <option value="COMMISSION_REVERSAL">Commission Reversal</option>
                <option value="WALLET_TOPUP">Wallet Top-up</option>
                <option value="SHIPMENT_DELIVERY_CHARGE_DEBIT">Delivery Charge Debit</option>
                <option value="SHIPMENT_DELIVERY_CHARGE_REFUND">Cancelled Shipment Refund</option>
                <option value="EARNING_TO_WALLET_TRANSFER">Earning → Wallet Transfer</option>
                <option value="EARNING_PAYOUT_PAID">Earning Payout Paid</option>
                <option value="SECURITY_DEPOSIT_TOPUP">Security Deposit Top-up</option>
                <option value="SECURITY_CLAIM_DEDUCTION">Security Claim Deduction</option>
                <option value="SECURITY_RELEASE_REFUND">Security Release Refund</option>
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

            {/* Filtered Report Summary Strip */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px',
                padding: '10px 14px',
                background: '#f8fafc',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                fontSize: '12.5px',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center' }}>
                <span>
                  Entries: <b>{filteredLedgerSummary.count}</b>
                </span>
                <span>
                  Credits: <b style={{ color: '#15803d' }}>+ {fmtNpr(filteredLedgerSummary.credits)}</b>
                </span>
                <span>
                  Debits: <b style={{ color: '#dc2626' }}>- {fmtNpr(filteredLedgerSummary.debits)}</b>
                </span>
                <span>
                  Net:{' '}
                  <b style={{ color: filteredLedgerSummary.net >= 0 ? '#15803d' : '#dc2626' }}>
                    {filteredLedgerSummary.net >= 0 ? '+' : ''}
                    {fmtNpr(filteredLedgerSummary.net)}
                  </b>
                </span>
              </div>
              {hasActiveLedgerFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setBucketFilter('ALL');
                    setCategoryFilter('ALL');
                    setDateFrom('');
                    setDateTo('');
                    setSearchTerm('');
                  }}
                  style={{
                    background: '#ffffff',
                    border: '1px solid #cbd5e1',
                    color: '#334155',
                    borderRadius: '6px',
                    padding: '4px 10px',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>

          {/* Desktop Ledger Table */}
          <div className="bw-desktop-table">
            <table className="bw-table">
              <thead>
                <tr>
                  <th>Tx Code</th>
                  <th>Date &amp; Time</th>
                  <th>Bucket</th>
                  <th>Category</th>
                  <th>Reference</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th style={{ textAlign: 'right' }}>Before → After</th>
                  <th>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {transactions.length > 0 ? (
                  transactions.map((t) => {
                    const bm = BUCKET_META[t.wallet_bucket] || { label: t.wallet_bucket, cls: 'op' };
                    const isCredit = t.entry_type === 'CREDIT';
                    return (
                      <tr key={t.id || t.transaction_code}>
                        <td style={{ fontFamily: 'monospace', fontWeight: 700, color: '#dc2626', whiteSpace: 'nowrap' }}>
                          {t.transaction_code}
                        </td>
                        <td style={{ fontSize: '12px', color: '#475569', whiteSpace: 'nowrap' }}>
                          {t.created_at}
                        </td>
                        <td>
                          <span className={`bw-badge ${bm.cls}`}>{bm.label}</span>
                        </td>
                        <td style={{ fontWeight: 600, color: '#0f172a' }}>
                          {CATEGORY_LABELS[t.category] || t.category}
                          {!isCredit && ['BOOKING_COMMISSION', 'PICKUP_COMMISSION', 'DELIVERY_COMMISSION'].includes(t.category) ? ' (Reversal)' : ''}
                        </td>
                        <td style={{ fontFamily: 'monospace', fontSize: '12px', color: '#334155' }}>
                          {t.reference_id || '—'}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 800, color: isCredit ? '#15803d' : '#dc2626', whiteSpace: 'nowrap' }}>
                          {isCredit ? '+' : '-'} {fmtNpr(t.amount)}
                        </td>
                        <td style={{ textAlign: 'right', fontSize: '12px', color: '#475569', whiteSpace: 'nowrap' }}>
                          {Number(t.balance_before || 0).toFixed(2)} → <b style={{ color: '#0f172a' }}>{Number(t.balance_after || 0).toFixed(2)}</b>
                        </td>
                        <td style={{ fontSize: '12px', color: '#64748b', maxWidth: '260px' }}>
                          {t.remarks || '—'}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="8" style={{ padding: '42px 20px', textAlign: 'center', color: '#64748b' }}>
                      {isLoading ? 'Loading immutable branch wallet ledger...' : 'No wallet transactions matching your filters yet.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Ledger Cards (< 768px) */}
          <div className="bw-mobile-cards">
            {transactions.length > 0 ? (
              transactions.map((t) => {
                const bm = BUCKET_META[t.wallet_bucket] || { label: t.wallet_bucket, cls: 'op' };
                const isCredit = t.entry_type === 'CREDIT';
                return (
                  <div key={`m-${t.id || t.transaction_code}`} className="bw-mcard">
                    <div className="bw-mcard-row">
                      <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#dc2626', fontSize: '13px' }}>
                        {t.transaction_code}
                      </span>
                      <span className={`bw-badge ${bm.cls}`}>{bm.label}</span>
                    </div>
                    <div className="bw-mcard-row">
                      <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '14px' }}>
                        {CATEGORY_LABELS[t.category] || t.category}
                        {!isCredit && ['BOOKING_COMMISSION', 'PICKUP_COMMISSION', 'DELIVERY_COMMISSION'].includes(t.category) ? ' (Reversal)' : ''}
                      </span>
                      <span style={{ fontWeight: 800, fontSize: '15px', color: isCredit ? '#15803d' : '#dc2626' }}>
                        {isCredit ? '+' : '-'} {fmtNpr(t.amount)}
                      </span>
                    </div>
                    <div className="bw-meta-strip" style={{ padding: '7px 10px' }}>
                      <span>Before: <b>{Number(t.balance_before || 0).toFixed(2)}</b></span>
                      <span>After: <b style={{ color: '#0f172a' }}>{Number(t.balance_after || 0).toFixed(2)}</b></span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>
                      {t.reference_id ? `Ref: ${t.reference_id} • ` : ''}{t.created_at}
                    </div>
                    {t.remarks && <div style={{ fontSize: '12.5px', color: '#334155' }}>{t.remarks}</div>}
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

      {/* ── SECTION 1A: SHIPMENT EARNINGS & WALLET RECONCILIATION REPORT ── */}
      {activeSection === 'report' && (
        <div className="bw-panel">
          <div className="bw-panel-head">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                  Branch Shipment Earnings &amp; Wallet Reconciliation Report
                </div>
                <div style={{ fontSize: '12px', color: '#64748b' }}>
                  Live Cloudflare D1 comparison of every branch shipment against your active tier commission rate and immutable wallet ledger.
                </div>
              </div>
              <button
                type="button"
                className="bw-action-btn primary-green"
                style={{ flex: 'none', padding: '8px 14px' }}
                onClick={handleSyncD1}
                disabled={isSyncingDelivered}
              >
                <RefreshCw size={14} className={isSyncingDelivered ? 'spin' : ''} />
                <span>{isSyncingDelivered ? 'Syncing...' : 'Sync Delivered Commissions'}</span>
              </button>
            </div>

            {/* Report KPI Summary Strip */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))',
                gap: '10px',
              }}
            >
              {[
                {
                  label: 'Filtered Shipments',
                  val: Number(earningsReport.summary?.total_shipments || 0),
                  sub: `${Number(earningsReport.summary?.delivered_shipments || 0)} Delivered`,
                  color: '#0f172a',
                },
                {
                  label: 'Delivered Fees',
                  val: fmtNpr(earningsReport.summary?.delivered_delivery_fee),
                  sub: `Total Fees: ${fmtNpr(earningsReport.summary?.total_delivery_fee)}`,
                  color: '#1d4ed8',
                },
                {
                  label: 'Expected Tier Comm.',
                  val: fmtNpr(earningsReport.summary?.expected_total_commission),
                  sub: `Origin ${fmtNpr(earningsReport.summary?.expected_booking_commission)} · Dest ${fmtNpr(earningsReport.summary?.expected_delivery_commission)}`,
                  color: '#0d9488',
                },
                {
                  label: 'Ledger Credited (Net)',
                  val: fmtNpr(earningsReport.summary?.ledger_net_earned),
                  sub: `Credited ${fmtNpr(earningsReport.summary?.ledger_credited_total)} · Rev ${fmtNpr(earningsReport.summary?.ledger_reversed_total)}`,
                  color: '#15803d',
                },
                {
                  label: 'Delivered COD',
                  val: fmtNpr(earningsReport.summary?.delivered_cod),
                  sub: `${Number(earningsReport.summary?.unsynced_delivered_count || 0)} Pending Sync`,
                  color: '#b45309',
                },
              ].map((card) => (
                <div
                  key={card.label}
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '9px',
                    padding: '10px 12px',
                  }}
                >
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                    {card.label}
                  </div>
                  <div style={{ fontSize: '16px', fontWeight: 800, color: card.color, marginTop: '3px' }}>
                    {card.val}
                  </div>
                  <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>{card.sub}</div>
                </div>
              ))}
            </div>

            {/* Report Filters */}
            <div className="bw-filters-grid">
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input
                  type="text"
                  className="bw-input"
                  style={{ paddingLeft: '32px' }}
                  placeholder="Search Tracking #, Sender, Receiver..."
                  value={reportSearch}
                  onChange={(e) => setReportSearch(e.target.value)}
                />
              </div>

              <select
                className="bw-select"
                value={reportRoleFilter}
                onChange={(e) => setReportRoleFilter(e.target.value)}
              >
                <option value="ALL">All Branch Roles</option>
                <option value="ORIGIN">Origin / Booked</option>
                <option value="DESTINATION">Destination / Delivery</option>
                <option value="TRANSIT">Transit Only</option>
              </select>

              <select
                className="bw-select"
                value={reportStatusFilter}
                onChange={(e) => setReportStatusFilter(e.target.value)}
              >
                <option value="ALL">All Shipment Statuses</option>
                <option value="delivered">Delivered</option>
                <option value="in_transit">In Transit</option>
                <option value="out_for_delivery">Out for Delivery</option>
                <option value="picked_up">Picked Up</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
                <option value="returned">Returned</option>
                <option value="cancelled">Cancelled</option>
              </select>

              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="date"
                  className="bw-input"
                  value={reportDateFrom}
                  onChange={(e) => setReportDateFrom(e.target.value)}
                  aria-label="Report from date"
                />
                <input
                  type="date"
                  className="bw-input"
                  value={reportDateTo}
                  onChange={(e) => setReportDateTo(e.target.value)}
                  aria-label="Report to date"
                />
              </div>
            </div>
          </div>

          <div className="bw-desktop-table">
            <table className="bw-table">
              <thead>
                <tr>
                  <th>Tracking #</th>
                  <th>Date</th>
                  <th>Branch Role</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Delivery Fee</th>
                  <th style={{ textAlign: 'right' }}>Expected Comm.</th>
                  <th style={{ textAlign: 'right' }}>Ledger Net</th>
                  <th>Sync Status</th>
                  <th>Ledger Tx</th>
                </tr>
              </thead>
              <tbody>
                {(earningsReport.rows || []).length > 0 ? (
                  earningsReport.rows.map((r) => {
                    const roleMeta = ROLE_LABELS[r.role] || { label: r.role, bg: '#f1f5f9', color: '#475569' };
                    const syncMeta = SYNC_STATUS_BADGE[r.sync_status] || SYNC_STATUS_BADGE.NOT_DELIVERED;
                    return (
                      <tr key={r.id}>
                        <td style={{ fontFamily: 'monospace', fontWeight: 700, color: '#dc2626', whiteSpace: 'nowrap' }}>
                          {r.tracking_number}
                        </td>
                        <td style={{ fontSize: '12px', color: '#475569', whiteSpace: 'nowrap' }}>
                          {String(r.created_at || '').slice(0, 10)}
                        </td>
                        <td>
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '2px 8px',
                              borderRadius: '999px',
                              fontSize: '11px',
                              fontWeight: 700,
                              background: roleMeta.bg,
                              color: roleMeta.color,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {roleMeta.label}
                          </span>
                        </td>
                        <td style={{ fontSize: '12px', fontWeight: 700, textTransform: 'capitalize', color: '#0f172a' }}>
                          {String(r.status || '').replace(/_/g, ' ')}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600, color: '#334155', whiteSpace: 'nowrap' }}>
                          {fmtNpr(r.delivery_fee)}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: '#0d9488', whiteSpace: 'nowrap' }}>
                          {fmtNpr(r.expected_commission)}
                        </td>
                        <td
                          style={{
                            textAlign: 'right',
                            fontWeight: 800,
                            color: Number(r.ledger_net || 0) > 0 ? '#15803d' : '#64748b',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {fmtNpr(r.ledger_net)}
                        </td>
                        <td>
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '2px 8px',
                              borderRadius: '999px',
                              fontSize: '11px',
                              fontWeight: 700,
                              background: syncMeta.bg,
                              color: syncMeta.color,
                              border: `1px solid ${syncMeta.border}`,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {syncMeta.label}
                          </span>
                        </td>
                        <td style={{ fontFamily: 'monospace', fontSize: '11.5px', color: '#475569' }}>
                          {(r.ledger_codes || []).length > 0 ? r.ledger_codes.join(', ') : '—'}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="9" style={{ padding: '42px 20px', textAlign: 'center', color: '#64748b' }}>
                      {isLoading ? 'Loading branch shipment earnings report...' : 'No branch shipments matching the selected report filters.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards for Shipment Earnings Report */}
          <div className="bw-mobile-cards">
            {(earningsReport.rows || []).length > 0 ? (
              earningsReport.rows.map((r) => {
                const roleMeta = ROLE_LABELS[r.role] || { label: r.role, bg: '#f1f5f9', color: '#475569' };
                const syncMeta = SYNC_STATUS_BADGE[r.sync_status] || SYNC_STATUS_BADGE.NOT_DELIVERED;
                return (
                  <div key={`mr-${r.id}`} className="bw-mcard">
                    <div className="bw-mcard-row">
                      <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#dc2626', fontSize: '13px' }}>
                        {r.tracking_number}
                      </span>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: '999px',
                          fontSize: '11px',
                          fontWeight: 700,
                          background: syncMeta.bg,
                          color: syncMeta.color,
                        }}
                      >
                        {syncMeta.label}
                      </span>
                    </div>
                    <div className="bw-mcard-row">
                      <span style={{ fontSize: '12px', fontWeight: 700, color: roleMeta.color }}>{roleMeta.label}</span>
                      <span style={{ fontSize: '12px', fontWeight: 700, textTransform: 'capitalize' }}>
                        {String(r.status || '').replace(/_/g, ' ')}
                      </span>
                    </div>
                    <div className="bw-meta-strip" style={{ padding: '7px 10px' }}>
                      <span>Fee: <b>{fmtNpr(r.delivery_fee)}</b></span>
                      <span>Expected: <b style={{ color: '#0d9488' }}>{fmtNpr(r.expected_commission)}</b></span>
                      <span>Ledger: <b style={{ color: '#15803d' }}>{fmtNpr(r.ledger_net)}</b></span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div style={{ padding: '28px 16px', textAlign: 'center', color: '#64748b' }}>
                No shipments matching the selected filters.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── SECTION 1B: LOAD BALANCE REQUESTS HISTORY ── */}
      {canShowLoadsTab && activeSection === 'loads' && (
        <div className="bw-panel">
          <div className="bw-desktop-table">
            <table className="bw-table">
              <thead>
                <tr>
                  <th>Request #</th>
                  <th>Date &amp; Time</th>
                  <th>Method &amp; Ref</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th>Receipt</th>
                  <th>Status</th>
                  <th>Tx Code / Remarks</th>
                </tr>
              </thead>
              <tbody>
                {loadRequests.length > 0 ? (
                  loadRequests.map((r) => (
                    <tr key={r.id}>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700, color: '#1d4ed8' }}>BLR-{r.id}</td>
                      <td style={{ fontSize: '12px', color: '#475569' }}>{r.requested_at}</td>
                      <td>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{r.payment_method || 'Bank Transfer'}</div>
                        <div style={{ fontSize: '11.5px', fontFamily: 'monospace', color: '#64748b' }}>{r.reference_no || '—'}</div>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 800, color: '#1d4ed8' }}>{fmtNpr(r.amount)}</td>
                      <td>
                        {r.receipt_url ? (
                          <button
                            type="button"
                            className="bw-pill"
                            style={{ minHeight: '32px', padding: '4px 10px', fontSize: '11.5px' }}
                            onClick={() => setReceiptPreviewUrl(r.receipt_url)}
                          >
                            <Eye size={13} /> View
                          </button>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '12px' }}>—</span>
                        )}
                      </td>
                      <td>
                        <span className={`bw-badge ${r.status === 'APPROVED' ? 'paid' : r.status === 'REJECTED' ? 'rejected' : 'pending'}`}>
                          {r.status}
                        </span>
                      </td>
                      <td style={{ fontSize: '12px', color: '#475569' }}>
                        {r.transaction_code && (
                          <div style={{ fontFamily: 'monospace', fontWeight: 700, color: '#15803d' }}>{r.transaction_code}</div>
                        )}
                        <div>{r.admin_remarks || r.branch_notes || '—'}</div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" style={{ padding: '36px 20px', textAlign: 'center', color: '#64748b' }}>
                      No Load Balance requests submitted yet. Click <b>Load Balance</b> in Wallet Balance to top up.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="bw-mobile-cards">
            {loadRequests.length > 0 ? (
              loadRequests.map((r) => (
                <div key={`ml-${r.id}`} className="bw-mcard">
                  <div className="bw-mcard-row">
                    <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#1d4ed8' }}>BLR-{r.id}</span>
                    <span className={`bw-badge ${r.status === 'APPROVED' ? 'paid' : r.status === 'REJECTED' ? 'rejected' : 'pending'}`}>
                      {r.status}
                    </span>
                  </div>
                  <div className="bw-mcard-row">
                    <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>{r.payment_method}</span>
                    <span style={{ fontWeight: 800, fontSize: '15px', color: '#1d4ed8' }}>{fmtNpr(r.amount)}</span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b' }}>
                    Ref: <code style={{ fontWeight: 700 }}>{r.reference_no || '—'}</code> • {r.requested_at}
                  </div>
                  {r.receipt_url && (
                    <button
                      type="button"
                      className="bw-action-btn outline"
                      onClick={() => setReceiptPreviewUrl(r.receipt_url)}
                    >
                      <Eye size={14} /> View Payment Receipt
                    </button>
                  )}
                  {(r.transaction_code || r.admin_remarks || r.branch_notes) && (
                    <div style={{ fontSize: '12px', color: '#475569' }}>
                      {r.transaction_code ? `Tx: ${r.transaction_code} • ` : ''}
                      {r.admin_remarks || r.branch_notes}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div style={{ padding: '28px 16px', textAlign: 'center', color: '#64748b' }}>
                No Load Balance requests yet.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── SECTION 2: PAYOUT REQUESTS HISTORY ── */}
      {canShowPayoutsTab && activeSection === 'payouts' && (
        <div className="bw-panel">
          <div className="bw-desktop-table">
            <table className="bw-table">
              <thead>
                <tr>
                  <th>Request #</th>
                  <th>Requested Date</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th>Status</th>
                  <th>Payment Ref</th>
                  <th>Notes / Admin Remarks</th>
                </tr>
              </thead>
              <tbody>
                {payoutRequests.length > 0 ? (
                  payoutRequests.map((r) => (
                    <tr key={r.id}>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700, color: '#dc2626' }}>BPR-{r.id}</td>
                      <td>{r.requested_at}</td>
                      <td style={{ textAlign: 'right', fontWeight: 800, color: '#0f172a' }}>{fmtNpr(r.requested_amount)}</td>
                      <td>
                        <span className={`bw-badge ${r.status === 'PAID' ? 'paid' : r.status === 'REJECTED' ? 'rejected' : 'pending'}`}>
                          {r.status}
                        </span>
                      </td>
                      <td style={{ fontFamily: 'monospace' }}>{r.payment_reference || '—'}</td>
                      <td style={{ fontSize: '12px', color: '#475569' }}>
                        {r.admin_remarks || r.branch_notes || '—'}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="6" style={{ padding: '36px 20px', textAlign: 'center', color: '#64748b' }}>
                      No earning payout requests submitted yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="bw-mobile-cards">
            {payoutRequests.length > 0 ? (
              payoutRequests.map((r) => (
                <div key={`mp-${r.id}`} className="bw-mcard">
                  <div className="bw-mcard-row">
                    <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#dc2626' }}>BPR-{r.id}</span>
                    <span className={`bw-badge ${r.status === 'PAID' ? 'paid' : r.status === 'REJECTED' ? 'rejected' : 'pending'}`}>
                      {r.status}
                    </span>
                  </div>
                  <div className="bw-mcard-row">
                    <span style={{ fontSize: '12.5px', color: '#64748b' }}>{r.requested_at}</span>
                    <span style={{ fontWeight: 800, fontSize: '15px', color: '#0f172a' }}>{fmtNpr(r.requested_amount)}</span>
                  </div>
                  {(r.payment_reference || r.admin_remarks || r.branch_notes) && (
                    <div style={{ fontSize: '12px', color: '#475569' }}>
                      {r.payment_reference ? `Ref: ${r.payment_reference} • ` : ''}
                      {r.admin_remarks || r.branch_notes}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div style={{ padding: '28px 16px', textAlign: 'center', color: '#64748b' }}>
                No payout requests yet.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── MODAL 1: Transfer Earning Balance -> Operational Wallet ── */}
      {transferModalOpen && (
        <div className="modal-backdrop" onClick={() => setTransferModalOpen(false)}>
          <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>Transfer Earnings → Wallet Balance</h2>
              <button type="button" className="modal-close" onClick={() => setTransferModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleSubmitTransfer} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div className="bw-meta-strip">
                  <span>Available Earning Balance:</span>
                  <b style={{ color: '#15803d', fontSize: '15px' }}>{fmtNpr(availableEarning)}</b>
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
                    Transfer Amount (NPR) *
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="1"
                    max={availableEarning}
                    step="0.01"
                    className="bw-input"
                    value={transferAmount}
                    onChange={(e) => setTransferAmount(e.target.value)}
                    required
                  />
                  <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                    {[0.25, 0.5, 1].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        className="bw-pill"
                        onClick={() => setTransferAmount(String(Math.floor(availableEarning * pct * 100) / 100))}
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
                    placeholder="e.g. Funding operational wallet for dispatch charges"
                    value={transferRemarks}
                    onChange={(e) => setTransferRemarks(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', paddingTop: '8px' }}>
                  <button type="button" className="bw-action-btn outline" onClick={() => setTransferModalOpen(false)}>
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

      {/* ── MODAL 2: Request Earning Payout ── */}
      {payoutModalOpen && (
        <div className="modal-backdrop" onClick={() => setPayoutModalOpen(false)}>
          <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>Request Earning Payout</h2>
              <button type="button" className="modal-close" onClick={() => setPayoutModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleSubmitPayoutRequest} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div className="bw-meta-strip">
                  <span>Available for Withdrawal:</span>
                  <b style={{ color: '#15803d', fontSize: '15px' }}>{fmtNpr(availableEarning)}</b>
                </div>

                {branchInfo.bank_name && (
                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px 12px', fontSize: '12.5px' }}>
                    <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Building2 size={14} color="#dc2626" /> Registered Payout Bank Account
                    </div>
                    <div>
                      {branchInfo.bank_name} • A/C: <code style={{ fontWeight: 700 }}>{branchInfo.account_number || '—'}</code> ({branchInfo.account_holder_name || branchInfo.name})
                    </div>
                  </div>
                )}

                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
                    Withdrawal Amount (NPR) *
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="1"
                    max={availableEarning}
                    step="0.01"
                    className="bw-input"
                    value={payoutAmount}
                    onChange={(e) => setPayoutAmount(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
                    Notes for Head Office Finance
                  </label>
                  <textarea
                    rows={3}
                    className="bw-input"
                    style={{ minHeight: '78px', resize: 'vertical' }}
                    placeholder="Optional bank transfer note or urgency..."
                    value={payoutNotes}
                    onChange={(e) => setPayoutNotes(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', paddingTop: '8px' }}>
                  <button type="button" className="bw-action-btn outline" onClick={() => setPayoutModalOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="bw-action-btn primary-green" disabled={isRequestingPayout}>
                    {isRequestingPayout ? <Loader2 size={14} className="spin" /> : <Banknote size={14} />}
                    <span>{isRequestingPayout ? 'Submitting...' : 'Submit Payout Request'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
      {/* ── MODAL 3: Load Balance (Operational Wallet Top-up Request) ── */}
      {loadModalOpen && (
        <div className="modal-backdrop" onClick={() => setLoadModalOpen(false)}>
          <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>Load Wallet Balance</h2>
              <button type="button" className="modal-close" onClick={() => setLoadModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleSubmitLoadBalance} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div className="bw-meta-strip">
                  <span>Current Wallet Balance:</span>
                  <b style={{ color: '#1d4ed8', fontSize: '15px' }}>{fmtNpr(wallet.operational_wallet_balance)}</b>
                </div>

                {/* Official R.T.C. Courier QR Code & Bank Payment Details */}
                {paymentSettings &&
                  paymentSettings.is_active !== 0 &&
                  paymentSettings.show_to_branches !== 0 &&
                  ((Array.isArray(paymentSettings.qr_codes) && paymentSettings.qr_codes.some((q) => q?.qr_image)) ||
                    (Array.isArray(paymentSettings.bank_accounts) && paymentSettings.bank_accounts.length > 0)) && (() => {
                    const validQrs = (paymentSettings.qr_codes || []).filter((q) => q && q.qr_image);
                    const validBanks = (paymentSettings.bank_accounts || []).filter((a) => a && (a.bank_name || a.account_number));
                    const hasBoth = validQrs.length > 0 && validBanks.length > 0;
                    const showQr = validQrs.length > 0 && (!hasBoth || activePaymentTab === 'qr');
                    const showBank = validBanks.length > 0 && (!hasBoth || activePaymentTab === 'bank');

                    return (
                      <div
                        style={{
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: '12px',
                          padding: '12px 14px',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                            flexWrap: 'wrap',
                            marginBottom: '10px',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                            <QrCode size={16} color="#dc2626" />
                            <span style={{ fontSize: '12.5px', fontWeight: 800, color: '#0f172a' }}>
                              {company?.name || 'R.T.C. Courier Pvt. Ltd.'} — Scan QR to Pay
                            </span>
                          </div>

                          {hasBoth && (
                            <div style={{ display: 'inline-flex', background: '#e2e8f0', borderRadius: '8px', padding: '2px', gap: '2px' }}>
                              <button
                                type="button"
                                onClick={() => setActivePaymentTab('qr')}
                                style={{
                                  padding: '4px 10px',
                                  borderRadius: '6px',
                                  border: 'none',
                                  fontSize: '11.5px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  background: activePaymentTab === 'qr' ? '#dc2626' : 'transparent',
                                  color: activePaymentTab === 'qr' ? '#ffffff' : '#475569',
                                }}
                              >
                                Scan QR ({validQrs.length})
                              </button>
                              <button
                                type="button"
                                onClick={() => setActivePaymentTab('bank')}
                                style={{
                                  padding: '4px 10px',
                                  borderRadius: '6px',
                                  border: 'none',
                                  fontSize: '11.5px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  background: activePaymentTab === 'bank' ? '#dc2626' : 'transparent',
                                  color: activePaymentTab === 'bank' ? '#ffffff' : '#475569',
                                }}
                              >
                                Bank A/C ({validBanks.length})
                              </button>
                            </div>
                          )}
                        </div>

                        {showQr && (
                          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
                            {validQrs.map((qr, idx) => (
                              <div
                                key={idx}
                                onClick={() => {
                                  setSelectedEnlargedQr(qr);
                                  if (qr.name) {
                                    const nm = qr.name.toLowerCase();
                                    if (nm.includes('esewa')) setLoadPaymentMethod('eSewa');
                                    else if (nm.includes('khalti')) setLoadPaymentMethod('Khalti');
                                    else setLoadPaymentMethod('Fonepay / QR');
                                  } else {
                                    setLoadPaymentMethod('Fonepay / QR');
                                  }
                                }}
                                style={{
                                  background: '#ffffff',
                                  border: '1.5px solid #fecaca',
                                  borderRadius: '10px',
                                  padding: '10px 12px',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  alignItems: 'center',
                                  cursor: 'pointer',
                                  boxShadow: '0 2px 8px rgba(15, 23, 42, 0.06)',
                                  minWidth: '150px',
                                }}
                                title="Click to enlarge & scan"
                              >
                                <img
                                  src={qr.qr_image}
                                  alt={qr.name || 'R.T.C. Courier QR Code'}
                                  style={{
                                    width: '150px',
                                    height: '165px',
                                    objectFit: 'contain',
                                    borderRadius: '6px',
                                  }}
                                />
                                <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#0f172a', marginTop: '6px', textAlign: 'center' }}>
                                  {qr.name || 'R.T.C. Courier QR'}
                                </div>
                                <div style={{ fontSize: '11px', color: '#dc2626', fontWeight: 700, marginTop: '2px' }}>
                                  Tap to enlarge &amp; scan
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {showBank && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {validBanks.map((acc, idx) => (
                              <div
                                key={idx}
                                style={{
                                  background: '#ffffff',
                                  border: '1px solid #e2e8f0',
                                  borderRadius: '8px',
                                  padding: '10px 12px',
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                                  <div>
                                    <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
                                      {acc.bank_name || 'Bank Account'}
                                    </div>
                                    <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>
                                      A/C Name: <b style={{ color: '#1e293b' }}>{acc.account_name || '—'}</b>
                                    </div>
                                    {acc.branch && (
                                      <div style={{ fontSize: '11px', color: '#64748b', marginTop: '1px' }}>
                                        Branch: <b>{acc.branch}</b>
                                      </div>
                                    )}
                                  </div>
                                  {acc.account_number && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleCopyAccount(acc.account_number, idx);
                                        setLoadPaymentMethod('Bank Transfer');
                                      }}
                                      style={{
                                        padding: '4px 10px',
                                        borderRadius: '6px',
                                        border: '1px solid #cbd5e1',
                                        background: copiedAccountIdx === idx ? '#dcfce7' : '#f8fafc',
                                        color: copiedAccountIdx === idx ? '#166534' : '#334155',
                                        fontSize: '11px',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        whiteSpace: 'nowrap',
                                      }}
                                    >
                                      {copiedAccountIdx === idx ? <Check size={12} /> : <Copy size={12} />}
                                      <span>{copiedAccountIdx === idx ? 'Copied!' : 'Copy A/C'}</span>
                                    </button>
                                  )}
                                </div>
                                {acc.account_number && (
                                  <div
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      background: '#f1f5f9',
                                      padding: '5px 10px',
                                      borderRadius: '6px',
                                      marginTop: '8px',
                                    }}
                                  >
                                    <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>A/C Number:</span>
                                    <span style={{ fontSize: '13px', fontWeight: 800, color: '#dc2626', letterSpacing: '0.5px' }}>
                                      {acc.account_number}
                                    </span>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {paymentSettings.instructions && (
                          <div
                            style={{
                              marginTop: '10px',
                              padding: '7px 10px',
                              borderRadius: '7px',
                              background: '#fffbeb',
                              border: '1px solid #fde68a',
                              color: '#92400e',
                              fontSize: '11.5px',
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: '6px',
                              lineHeight: 1.4,
                            }}
                          >
                            <Info size={14} style={{ flexShrink: 0, marginTop: '1px', color: '#d97706' }} />
                            <span>{paymentSettings.instructions}</span>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
                    Load Amount (NPR) *
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="1"
                    step="0.01"
                    className="bw-input"
                    placeholder="Enter amount (e.g. 5000)"
                    value={loadAmount}
                    onChange={(e) => setLoadAmount(e.target.value)}
                    required
                  />
                  <div className="bw-pills-row" style={{ marginTop: '8px' }}>
                    {[1000, 5000, 10000, 25000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className="bw-pill"
                        onClick={() => setLoadAmount(String(preset))}
                      >
                        + NPR {preset.toLocaleString()}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
                    Payment Method *
                  </label>
                  <select
                    className="bw-select"
                    value={loadPaymentMethod}
                    onChange={(e) => setLoadPaymentMethod(e.target.value)}
                  >
                    <option value="Bank Transfer">Bank Transfer / Mobile Banking</option>
                    <option value="Fonepay / QR">Fonepay / QR Payment</option>
                    <option value="eSewa">eSewa</option>
                    <option value="Khalti">Khalti</option>
                    <option value="ConnectIPS">ConnectIPS</option>
                    <option value="Cash Deposit">Bank Cash Deposit Voucher</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
                    Transaction / Voucher Reference Number *
                  </label>
                  <input
                    type="text"
                    className="bw-input"
                    placeholder="e.g. FONEPAY-882910 or Bank Voucher #"
                    value={loadReferenceNo}
                    onChange={(e) => setLoadReferenceNo(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
                    Payment Receipt / Screenshot (Optional)
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <label
                      className="bw-action-btn outline"
                      style={{ flex: '0 0 auto', padding: '8px 14px', cursor: 'pointer' }}
                    >
                      <Upload size={14} />
                      <span>{loadReceiptUrl ? 'Change Receipt Image' : 'Upload Receipt Image'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleReceiptFileChange}
                        style={{ display: 'none' }}
                      />
                    </label>
                    {loadReceiptUrl && (
                      <button
                        type="button"
                        className="bw-pill"
                        onClick={() => setLoadReceiptUrl('')}
                        style={{ color: '#dc2626', borderColor: '#fca5a5' }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  {loadReceiptUrl && (
                    <div style={{ marginTop: '10px' }}>
                      <img
                        src={loadReceiptUrl}
                        alt="Payment receipt preview"
                        style={{
                          maxWidth: '100%',
                          maxHeight: '160px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          objectFit: 'contain',
                        }}
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
                    Remarks / Depositor Note (Optional)
                  </label>
                  <textarea
                    rows={2}
                    className="bw-input"
                    style={{ minHeight: '64px', resize: 'vertical' }}
                    placeholder="Depositor name, bank name, or note for Head Office Finance..."
                    value={loadNotes}
                    onChange={(e) => setLoadNotes(e.target.value)}
                  />
                </div>

                <div style={{ fontSize: '12px', color: '#475569', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '8px', padding: '9px 12px' }}>
                  Once verified and approved by Head Office Finance, the amount will be credited to your <b>Wallet Balance</b> immediately with an immutable ledger code.
                </div>

                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', paddingTop: '6px' }}>
                  <button type="button" className="bw-action-btn outline" onClick={() => setLoadModalOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="bw-action-btn primary-blue" disabled={isSubmittingLoad}>
                    {isSubmittingLoad ? <Loader2 size={14} className="spin" /> : <PlusCircle size={14} />}
                    <span>{isSubmittingLoad ? 'Submitting...' : 'Submit Load Request'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 4: Receipt Preview Lightbox ── */}
      {receiptPreviewUrl && (
        <div className="modal-backdrop" onClick={() => setReceiptPreviewUrl('')}>
          <div className="modal modal-wide" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '640px' }}>
            <div className="modal-head">
              <h2>Payment Receipt</h2>
              <button type="button" className="modal-close" onClick={() => setReceiptPreviewUrl('')}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body" style={{ textAlign: 'center' }}>
              <img
                src={receiptPreviewUrl}
                alt="Payment receipt"
                style={{ maxWidth: '100%', maxHeight: '72vh', borderRadius: '10px', objectFit: 'contain' }}
              />
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 5: Enlarged Scan-to-Pay QR Code Lightbox ── */}
      {selectedEnlargedQr && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 1100 }}
          onClick={() => setSelectedEnlargedQr(null)}
        >
          <div
            className="modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '380px', width: '92%' }}
          >
            <div className="modal-head">
              <h2>Scan to Pay ({selectedEnlargedQr.name || 'R.T.C. Courier QR'})</h2>
              <button type="button" className="modal-close" onClick={() => setSelectedEnlargedQr(null)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body" style={{ textAlign: 'center' }}>
              <img
                src={selectedEnlargedQr.qr_image}
                alt={selectedEnlargedQr.name || 'R.T.C. Courier QR'}
                style={{
                  width: '270px',
                  maxWidth: '100%',
                  maxHeight: '320px',
                  objectFit: 'contain',
                  borderRadius: '10px',
                  border: '1px solid #e2e8f0',
                  margin: '0 auto',
                  display: 'block',
                }}
              />
              <p style={{ margin: '12px 0 0', fontSize: '12.5px', color: '#475569' }}>
                Scan this official <b>{company?.name || 'R.T.C. Courier Pvt. Ltd.'}</b> QR code from eSewa, Khalti, Fonepay, or your mobile banking app, then enter the Reference Number below.
              </p>
              <button
                type="button"
                onClick={() => setSelectedEnlargedQr(null)}
                style={{
                  marginTop: '14px',
                  padding: '8px 24px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#dc2626',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default BranchCommissionWalletPage;
