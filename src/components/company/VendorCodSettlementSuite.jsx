import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Banknote,
  History,
  ShieldCheck,
  Search,
  RefreshCw,
  ArrowRight,
  Eye,
  Lock,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Loader2,
  FileText,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCompany } from '../../context/CompanyContext';
import { fmtMoney } from '../../utils/helpers';
import { vendorCodApi } from '../../integrations/cod/vendorCodApi';
import { VendorCodSettlementWorkspace } from './VendorCodSettlementWorkspace';
import { VendorCodStatementModal } from './VendorCodStatementModal';
import './VendorCodSettlementSuite.css';

const STATUS_META = {
  READY: { label: 'Ready', cls: 'ready' },
  PARTIALLY_SETTLED: { label: 'Partially Settled', cls: 'partial' },
  SETTLED: { label: 'Settled', cls: 'settled' },
  PENDING: { label: 'Pending', cls: 'pending' },
  ON_HOLD: { label: 'On Hold', cls: 'hold' },
  REVERSED: { label: 'Reversed', cls: 'reversed' },
};

export function VendorCodSettlementSuite({ onGlobalRefresh }) {
  const { session } = useAuth() || {};
  const { company, branches = [], customers = [], findCompanyUser, findRole } = useCompany() || {};
  const companyId = Number(company?.id || 1);

  const actor = useMemo(() => {
    const cu = session?.userId && findCompanyUser ? findCompanyUser(session.userId) : null;
    const roleObj = cu?.role_id && findRole ? findRole(cu.role_id) : null;
    return {
      userId: cu?.id || session?.userId || null,
      name: cu?.name || session?.name || company?.contact_person || 'Super Administrator',
      role: roleObj?.name || cu?.role_name || 'Super Administrator',
      sessionType: session?.type || 'company',
    };
  }, [session, company, findCompanyUser, findRole]);

  // Sub-views: 'queue' | 'history' | 'audit'
  const [viewMode, setViewMode] = useState('queue');
  const [activeVendorId, setActiveVendorId] = useState(null);
  const [toast, setToast] = useState(null);

  // Queue filters & data
  const [qDateFrom, setQDateFrom] = useState('');
  const [qDateTo, setQDateTo] = useState('');
  const [qBranchId, setQBranchId] = useState('');
  const [qVendorId, setQVendorId] = useState('');
  const [qStatus, setQStatus] = useState('ALL');
  const [qSearch, setQSearch] = useState('');
  const [qSortBy, setQSortBy] = useState('net_payable_amount');
  const [qSortDir, setQSortDir] = useState('desc');
  const [qPage, setQPage] = useState(1);

  const [dashboard, setDashboard] = useState({ summary: {}, queue: [], pagination: { page: 1, total_pages: 1, total: 0 } });
  const [loadingQueue, setLoadingQueue] = useState(true);

  // History filters & data
  const [hSearch, setHSearch] = useState('');
  const [hVendorId, setHVendorId] = useState('');
  const [hStatus, setHStatus] = useState('ALL');
  const [hMethod, setHMethod] = useState('ALL');
  const [hDateFrom, setHDateFrom] = useState('');
  const [hDateTo, setHDateTo] = useState('');
  const [hPage, setHPage] = useState(1);
  const [historyData, setHistoryData] = useState({ batches: [], pagination: { page: 1, total_pages: 1, total: 0 } });
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Audit logs
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingAudit, setLoadingAudit] = useState(false);

  // Drill-down statement modal
  const [statementDetail, setStatementDetail] = useState(null);
  const [loadingStatement, setLoadingStatement] = useState(false);

  const showToast = (type, msg) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 6500);
  };

  const loadDashboard = useCallback(async () => {
    setLoadingQueue(true);
    const res = await vendorCodApi.getDashboard({
      company_id: companyId,
      date_from: qDateFrom || undefined,
      date_to: qDateTo || undefined,
      branch_id: qBranchId || undefined,
      vendor_id: qVendorId || undefined,
      status: qStatus,
      search: qSearch.trim() || undefined,
      sort_by: qSortBy,
      sort_dir: qSortDir,
      page: qPage,
      limit: 20,
    });
    if (res?.success) setDashboard(res);
    setLoadingQueue(false);
  }, [companyId, qDateFrom, qDateTo, qBranchId, qVendorId, qStatus, qSearch, qSortBy, qSortDir, qPage]);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    const res = await vendorCodApi.listBatches({
      company_id: companyId,
      search: hSearch.trim() || undefined,
      vendor_id: hVendorId || undefined,
      status: hStatus,
      payment_method: hMethod,
      date_from: hDateFrom || undefined,
      date_to: hDateTo || undefined,
      page: hPage,
      limit: 20,
    });
    if (res?.success) setHistoryData(res);
    setLoadingHistory(false);
  }, [companyId, hSearch, hVendorId, hStatus, hMethod, hDateFrom, hDateTo, hPage]);

  const loadAudit = useCallback(async () => {
    setLoadingAudit(true);
    const res = await vendorCodApi.listAuditLogs({ company_id: companyId, limit: 100 });
    if (res?.success) setAuditLogs(res.logs || []);
    setLoadingAudit(false);
  }, [companyId]);

  useEffect(() => {
    if (!activeVendorId && viewMode === 'queue') {
      const t = setTimeout(() => loadDashboard(), 150);
      return () => clearTimeout(t);
    }
  }, [activeVendorId, viewMode, loadDashboard]);

  useEffect(() => {
    if (viewMode === 'history') {
      const t = setTimeout(() => loadHistory(), 150);
      return () => clearTimeout(t);
    }
    if (viewMode === 'audit') {
      loadAudit();
    }
  }, [viewMode, loadHistory, loadAudit]);

  const handleOpenStatement = async (batchIdOrCode) => {
    setLoadingStatement(true);
    const res = await vendorCodApi.getBatchDetail(batchIdOrCode, companyId);
    setLoadingStatement(false);
    if (res?.success && res.found) {
      setStatementDetail(res);
    } else {
      showToast('error', res?.error || 'Could not load settlement statement.');
    }
  };

  // If a vendor workspace is open, render the full Settlement Workspace
  if (activeVendorId) {
    return (
      <>
        <VendorCodSettlementWorkspace
          companyId={companyId}
          vendorId={activeVendorId}
          branches={branches}
          actor={actor}
          initialDateFrom={qDateFrom}
          initialDateTo={qDateTo}
          onBack={() => {
            setActiveVendorId(null);
            loadDashboard();
          }}
          onSettled={(result) => {
            setActiveVendorId(null);
            showToast('success', result.message || `Settlement ${result.batch?.settlement_code} finalized!`);
            setStatementDetail(result);
            loadDashboard();
            loadHistory();
            if (onGlobalRefresh) onGlobalRefresh();
          }}
        />
        {statementDetail && (
          <VendorCodStatementModal
            detail={statementDetail}
            companyName={company?.name || 'R.T.C. Courier Pvt. Ltd.'}
            actor={actor}
            onClose={() => setStatementDetail(null)}
            onReversed={(rev) => {
              setStatementDetail(rev);
              showToast('success', rev.message || 'Batch reversed.');
              loadDashboard();
              loadHistory();
              if (onGlobalRefresh) onGlobalRefresh();
            }}
          />
        )}
      </>
    );
  }

  const s = dashboard.summary || {};

  return (
    <div className="vcs-suite">
      {toast && (
        <div className={`vcs-alert ${toast.type === 'error' ? 'error' : 'success'}`}>
          {toast.type === 'error' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
          <strong>{toast.msg}</strong>
        </div>
      )}

      {/* ── 5 Financial Summary KPI Cards ── */}
      <div className="vcs-kpi-grid">
        <div className="vcs-kpi-card">
          <span className="vcs-kpi-label">Pending COD Collectible</span>
          <span className="vcs-kpi-val">{fmtMoney(s.total_pending_cod_collectible || 0)}</span>
          <span className="vcs-kpi-sub">All active + unsettled COD</span>
        </div>
        <div className="vcs-kpi-card">
          <span className="vcs-kpi-label">Ready-to-Settle (Gross)</span>
          <span className="vcs-kpi-val" style={{ color: '#0369a1' }}>{fmtMoney(s.ready_to_settle_gross_cod || 0)}</span>
          <span className="vcs-kpi-sub">
            {s.eligible_shipments_count || 0} eligible · {s.held_shipments_count || 0} held
          </span>
        </div>
        <div className="vcs-kpi-card">
          <span className="vcs-kpi-label">Total Fees &amp; Deductions</span>
          <span className="vcs-kpi-val" style={{ color: '#b91c1c' }}>{fmtMoney(s.total_fees_and_deductions || 0)}</span>
          <span className="vcs-kpi-sub">Delivery &amp; COD handling fees</span>
        </div>
        <div className="vcs-kpi-card">
          <span className="vcs-kpi-label">Net Payable to Vendors</span>
          <span className="vcs-kpi-val" style={{ color: '#15803d' }}>{fmtMoney(s.net_payable_to_vendors || 0)}</span>
          <span className="vcs-kpi-sub">{s.vendors_ready_count || 0} vendor(s) ready for payout</span>
        </div>
        <div className="vcs-kpi-card">
          <span className="vcs-kpi-label">Settled Amount</span>
          <span className="vcs-kpi-val" style={{ color: '#1d4ed8' }}>{fmtMoney(s.settled_amount || 0)}</span>
          <span className="vcs-kpi-sub">{s.settled_batches_count || 0} audited payout batch(es)</span>
        </div>
      </div>

      {/* ── View Switcher ── */}
      <div className="vcs-subnav">
        <div className="vcs-subtabs">
          <button type="button" className={`vcs-subtab ${viewMode === 'queue' ? 'active' : ''}`} onClick={() => setViewMode('queue')}>
            <Banknote size={14} /> Vendor Settlement Queue ({dashboard.pagination?.total || 0})
          </button>
          <button type="button" className={`vcs-subtab ${viewMode === 'history' ? 'active' : ''}`} onClick={() => setViewMode('history')}>
            <History size={14} /> Settlement History &amp; Vouchers
          </button>
          <button type="button" className={`vcs-subtab ${viewMode === 'audit' ? 'active' : ''}`} onClick={() => setViewMode('audit')}>
            <ShieldCheck size={14} /> Audit Trail
          </button>
        </div>

        <button
          type="button"
          className="vcs-btn vcs-btn-secondary vcs-btn-sm"
          onClick={() => (viewMode === 'queue' ? loadDashboard() : viewMode === 'history' ? loadHistory() : loadAudit())}
        >
          <RefreshCw size={13} className={loadingQueue || loadingHistory || loadingAudit ? 'spin' : ''} />
          <span>Refresh Live D1</span>
        </button>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          VIEW 1: VENDOR SETTLEMENT QUEUE
         ══════════════════════════════════════════════════════════════════ */}
      {viewMode === 'queue' && (
        <div className="vcs-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="vcs-filter-row">
            <div className="vcs-field" style={{ flex: 1.4, minWidth: 190 }}>
              <label>Search Vendor</label>
              <input value={qSearch} onChange={(e) => { setQSearch(e.target.value); setQPage(1); }} placeholder="Vendor name, ID, or phone..." />
            </div>
            <div className="vcs-field">
              <label>Vendor</label>
              <select value={qVendorId} onChange={(e) => { setQVendorId(e.target.value); setQPage(1); }}>
                <option value="">All Vendors</option>
                {(customers || []).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="vcs-field">
              <label>Branch</label>
              <select value={qBranchId} onChange={(e) => { setQBranchId(e.target.value); setQPage(1); }}>
                <option value="">All Branches</option>
                {(branches || []).map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div className="vcs-field">
              <label>Queue Status</label>
              <select value={qStatus} onChange={(e) => { setQStatus(e.target.value); setQPage(1); }}>
                <option value="ALL">All Statuses</option>
                <option value="READY">Ready</option>
                <option value="PARTIALLY_SETTLED">Partially Settled</option>
                <option value="ON_HOLD">On Hold</option>
                <option value="SETTLED">Settled</option>
                <option value="PENDING">Pending</option>
              </select>
            </div>
            <div className="vcs-field" style={{ minWidth: 125 }}>
              <label>From Date</label>
              <input type="date" value={qDateFrom} onChange={(e) => { setQDateFrom(e.target.value); setQPage(1); }} />
            </div>
            <div className="vcs-field" style={{ minWidth: 125 }}>
              <label>To Date</label>
              <input type="date" value={qDateTo} onChange={(e) => { setQDateTo(e.target.value); setQPage(1); }} />
            </div>
            <div className="vcs-field" style={{ minWidth: 140 }}>
              <label>Sort By</label>
              <select value={`${qSortBy}:${qSortDir}`} onChange={(e) => { const [sb, sd] = e.target.value.split(':'); setQSortBy(sb); setQSortDir(sd); }}>
                <option value="net_payable_amount:desc">Net Payable (High → Low)</option>
                <option value="net_payable_amount:asc">Net Payable (Low → High)</option>
                <option value="eligible_shipments_count:desc">Eligible Count (High → Low)</option>
                <option value="vendor_name:asc">Vendor Name (A → Z)</option>
              </select>
            </div>
          </div>

          {loadingQueue ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#64748b' }}>
              <Loader2 size={18} className="spin" /> Loading vendor COD settlement queue…
            </div>
          ) : (dashboard.queue || []).length === 0 ? (
            <div className="vcs-alert info">
              No vendors match the current filter criteria. Adjust date range, branch, or status filters above.
            </div>
          ) : (
            <>
              <div className="vcs-table-wrap">
                <table className="vcs-table">
                  <thead>
                    <tr>
                      <th>Vendor</th>
                      <th className="vcs-num">Eligible / Held</th>
                      <th className="vcs-num">Gross COD</th>
                      <th className="vcs-num">Fees / Deductions</th>
                      <th className="vcs-num">Net Payable</th>
                      <th>Last Settlement</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dashboard.queue.map((row) => {
                      const sm = STATUS_META[row.status] || { label: row.status, cls: 'pending' };
                      return (
                        <tr key={row.vendor_id}>
                          <td>
                            <div style={{ fontWeight: 800, color: '#0f172a' }}>{row.vendor_name}</div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>
                              {row.vendor_code} (ID #{row.vendor_id}) · {row.vendor_phone || '—'}
                            </div>
                          </td>
                          <td className="vcs-num">
                            <strong>{row.eligible_shipments_count}</strong> eligible
                            {row.held_shipments_count > 0 && (
                              <div style={{ fontSize: 11, color: '#b91c1c' }}>
                                <Lock size={10} /> {row.held_shipments_count} held ({fmtMoney(row.held_cod_amount)})
                              </div>
                            )}
                          </td>
                          <td className="vcs-num" style={{ fontWeight: 700 }}>{fmtMoney(row.gross_cod_collected)}</td>
                          <td className="vcs-num" style={{ color: '#b91c1c' }}>- {fmtMoney(row.applicable_fees_deductions)}</td>
                          <td className="vcs-num" style={{ fontWeight: 800, color: '#15803d' }}>{fmtMoney(row.net_payable_amount)}</td>
                          <td>{row.last_settlement_date ? String(row.last_settlement_date).slice(0, 10) : 'Never'}</td>
                          <td><span className={`vcs-badge ${sm.cls}`}>{sm.label}</span></td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              className={`vcs-btn vcs-btn-sm ${row.eligible_shipments_count > 0 ? 'vcs-btn-primary' : 'vcs-btn-secondary'}`}
                              onClick={() => setActiveVendorId(row.vendor_id)}
                            >
                              <span>{row.eligible_shipments_count > 0 ? 'Open Settlement Workspace' : 'Inspect / Holds'}</span>
                              <ArrowRight size={13} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="vcs-pagination">
                <span>
                  Page {dashboard.pagination.page} of {dashboard.pagination.total_pages} ({dashboard.pagination.total} vendor(s))
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="vcs-btn vcs-btn-secondary vcs-btn-sm" disabled={qPage <= 1} onClick={() => setQPage((p) => p - 1)}>
                    <ChevronLeft size={13} /> Prev
                  </button>
                  <button
                    type="button"
                    className="vcs-btn vcs-btn-secondary vcs-btn-sm"
                    disabled={qPage >= dashboard.pagination.total_pages}
                    onClick={() => setQPage((p) => p + 1)}
                  >
                    Next <ChevronRight size={13} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          VIEW 2: SETTLEMENT HISTORY & DRILL-DOWN
         ══════════════════════════════════════════════════════════════════ */}
      {viewMode === 'history' && (
        <div className="vcs-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="vcs-filter-row">
            <div className="vcs-field" style={{ flex: 1.4, minWidth: 200 }}>
              <label>Search Settlement / Ref / Admin</label>
              <input value={hSearch} onChange={(e) => { setHSearch(e.target.value); setHPage(1); }} placeholder="VCS-..., vendor, payment ref, admin..." />
            </div>
            <div className="vcs-field">
              <label>Vendor</label>
              <select value={hVendorId} onChange={(e) => { setHVendorId(e.target.value); setHPage(1); }}>
                <option value="">All Vendors</option>
                {(customers || []).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="vcs-field">
              <label>Method</label>
              <select value={hMethod} onChange={(e) => { setHMethod(e.target.value); setHPage(1); }}>
                <option value="ALL">All Methods</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="MOBILE_WALLET_QR">Mobile Wallet / QR</option>
                <option value="CASH">Cash</option>
                <option value="WALLET_CREDIT">Wallet Credit</option>
              </select>
            </div>
            <div className="vcs-field">
              <label>Status</label>
              <select value={hStatus} onChange={(e) => { setHStatus(e.target.value); setHPage(1); }}>
                <option value="ALL">All</option>
                <option value="SETTLED">Settled</option>
                <option value="REVERSED">Reversed</option>
              </select>
            </div>
            <div className="vcs-field" style={{ minWidth: 125 }}>
              <label>From</label>
              <input type="date" value={hDateFrom} onChange={(e) => { setHDateFrom(e.target.value); setHPage(1); }} />
            </div>
            <div className="vcs-field" style={{ minWidth: 125 }}>
              <label>To</label>
              <input type="date" value={hDateTo} onChange={(e) => { setHDateTo(e.target.value); setHPage(1); }} />
            </div>
          </div>

          {loadingHistory ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#64748b' }}>
              <Loader2 size={18} className="spin" /> Loading settlement history…
            </div>
          ) : (historyData.batches || []).length === 0 ? (
            <div className="vcs-alert info">No settlement batches found for the current filters.</div>
          ) : (
            <>
              <div className="vcs-table-wrap">
                <table className="vcs-table">
                  <thead>
                    <tr>
                      <th>Settlement ID</th>
                      <th>Vendor</th>
                      <th>Payout Date</th>
                      <th className="vcs-num">Shipments</th>
                      <th className="vcs-num">Gross COD</th>
                      <th className="vcs-num">Fees / Adj.</th>
                      <th className="vcs-num">Net Settled</th>
                      <th>Method &amp; Ref</th>
                      <th>Settled By</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Voucher</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyData.batches.map((b) => {
                      const sm = STATUS_META[b.status] || { label: b.status, cls: 'settled' };
                      const fees = Number(b.delivery_fee_total || 0) + Number(b.cod_handling_fee_total || 0) + Number(b.other_deductions_total || 0);
                      return (
                        <tr key={b.id}>
                          <td><strong style={{ fontFamily: 'monospace', color: '#dc2626' }}>{b.settlement_code}</strong></td>
                          <td>
                            <strong>{b.vendor_name}</strong>
                            <div style={{ fontSize: 11, color: '#64748b' }}>ID #{b.vendor_id}</div>
                          </td>
                          <td>{b.payout_date}</td>
                          <td className="vcs-num">{b.shipments_count}</td>
                          <td className="vcs-num">{fmtMoney(b.gross_cod_total)}</td>
                          <td className="vcs-num" style={{ fontSize: 11.5 }}>
                            <span style={{ color: '#b91c1c' }}>-{fmtMoney(fees)}</span>
                            {Number(b.adjustments_total || 0) !== 0 && (
                              <div>Adj: {Number(b.adjustments_total) >= 0 ? '+' : ''}{fmtMoney(b.adjustments_total)}</div>
                            )}
                          </td>
                          <td className="vcs-num"><strong style={{ color: '#15803d' }}>{fmtMoney(b.net_payable_total)}</strong></td>
                          <td>
                            <div style={{ fontWeight: 700, fontSize: 11.5 }}>{b.payment_method}</div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>{b.payment_reference || '—'}</div>
                          </td>
                          <td>{b.settled_by_name}</td>
                          <td><span className={`vcs-badge ${sm.cls}`}>{sm.label}</span></td>
                          <td style={{ textAlign: 'right' }}>
                            <button type="button" className="vcs-btn vcs-btn-secondary vcs-btn-sm" onClick={() => handleOpenStatement(b.id)} disabled={loadingStatement}>
                              <Eye size={13} /> Drill-Down
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="vcs-pagination">
                <span>
                  Page {historyData.pagination.page} of {historyData.pagination.total_pages} ({historyData.pagination.total} batch(es))
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="vcs-btn vcs-btn-secondary vcs-btn-sm" disabled={hPage <= 1} onClick={() => setHPage((p) => p - 1)}>
                    <ChevronLeft size={13} /> Prev
                  </button>
                  <button
                    type="button"
                    className="vcs-btn vcs-btn-secondary vcs-btn-sm"
                    disabled={hPage >= historyData.pagination.total_pages}
                    onClick={() => setHPage((p) => p + 1)}
                  >
                    Next <ChevronRight size={13} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          VIEW 3: IMMUTABLE AUDIT TRAIL
         ══════════════════════════════════════════════════════════════════ */}
      {viewMode === 'audit' && (
        <div className="vcs-card">
          <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
            <FileText size={15} color="#dc2626" /> Immutable COD Settlement Audit Trail
          </div>
          {loadingAudit ? (
            <div style={{ padding: 20, color: '#64748b' }}><Loader2 size={16} className="spin" /> Loading audit logs…</div>
          ) : auditLogs.length === 0 ? (
            <div className="vcs-alert info">No COD settlement audit events recorded yet.</div>
          ) : (
            <div className="vcs-table-wrap">
              <table className="vcs-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Action</th>
                    <th>Settlement / Shipment</th>
                    <th>Actor</th>
                    <th>Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((a) => (
                    <tr key={a.id}>
                      <td style={{ whiteSpace: 'nowrap', fontSize: 11.5 }}>{a.created_at}</td>
                      <td>
                        <span className={`vcs-badge ${a.action === 'BATCH_REVERSED' || a.action === 'HOLD_PLACED' ? 'hold' : 'ready'}`}>
                          {a.action}
                        </span>
                      </td>
                      <td>
                        {a.settlement_code ? (
                          <button
                            type="button"
                            className="vcs-btn vcs-btn-secondary vcs-btn-sm"
                            onClick={() => handleOpenStatement(a.settlement_code)}
                          >
                            {a.settlement_code}
                          </button>
                        ) : a.shipment_id ? (
                          `Shipment #${a.shipment_id}`
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <strong>{a.actor_name}</strong>
                        <div style={{ fontSize: 11, color: '#64748b' }}>{a.actor_role || 'Admin'}</div>
                      </td>
                      <td>{a.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {statementDetail && (
        <VendorCodStatementModal
          detail={statementDetail}
          companyName={company?.name || 'R.T.C. Courier Pvt. Ltd.'}
          actor={actor}
          onClose={() => setStatementDetail(null)}
          onReversed={(rev) => {
            setStatementDetail(rev);
            showToast('success', rev.message || 'Batch reversed.');
            loadDashboard();
            loadHistory();
            if (onGlobalRefresh) onGlobalRefresh();
          }}
        />
      )}
    </div>
  );
}
