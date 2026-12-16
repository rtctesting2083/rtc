import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ArrowLeft,
  ShieldAlert,
  Lock,
  Unlock,
  CheckCircle2,
  AlertCircle,
  Calculator,
  Send,
  Loader2,
  RefreshCw,
  Building2,
} from 'lucide-react';
import { fmtMoney } from '../../utils/helpers';
import { vendorCodApi, generateIdempotencyKey } from '../../integrations/cod/vendorCodApi';

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export function VendorCodSettlementWorkspace({
  companyId = 1,
  vendorId,
  branches = [],
  actor = {},
  initialDateFrom = '',
  initialDateTo = '',
  onBack,
  onSettled,
}) {
  const [loading, setLoading] = useState(true);
  const [vendor, setVendor] = useState(null);
  const [shipments, setShipments] = useState([]);
  const [dateFrom, setDateFrom] = useState(initialDateFrom);
  const [dateTo, setDateTo] = useState(initialDateTo);

  // Selection & per-shipment adjustments
  const [selectedIds, setSelectedIds] = useState([]);
  const [defaultCodFeePct, setDefaultCodFeePct] = useState('0');
  const [adjustmentsById, setAdjustmentsById] = useState({});
  const [batchAdjAmount, setBatchAdjAmount] = useState('0');
  const [batchAdjReason, setBatchAdjReason] = useState('');

  // Payout Execution Form
  const [paymentMethod, setPaymentMethod] = useState('BANK_TRANSFER');
  const [paymentReference, setPaymentReference] = useState('');
  const [payoutDate, setPayoutDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payingBranchId, setPayingBranchId] = useState('');
  const [payingAccountLabel, setPayingAccountLabel] = useState('');
  const [notes, setNotes] = useState('');

  // Idempotency key locked per payout session (rotates only after successful payout or selection change)
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateIdempotencyKey(vendorId));

  // Confirmation & Hold modals
  const [previewLoading, setPreviewLoading] = useState(false);
  const [serverPreview, setServerPreview] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [holdModalShip, setHoldModalShip] = useState(null);
  const [holdStatusInput, setHoldStatusInput] = useState('DISPUTED');
  const [holdReasonInput, setHoldReasonInput] = useState('');
  const [savingHold, setSavingHold] = useState(false);

  const loadEligible = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    const res = await vendorCodApi.getVendorEligible(vendorId, {
      company_id: companyId,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
    });
    if (res?.success) {
      setVendor(res.vendor);
      const list = res.shipments || [];
      setShipments(list);
      // Pre-select all eligible (non-held) shipments
      setSelectedIds(list.filter((s) => !s.is_held).map((s) => s.id));
      setIdempotencyKey(generateIdempotencyKey(vendorId));
    } else {
      setErrorMsg(res?.error || 'Failed to load eligible vendor COD shipments.');
    }
    setLoading(false);
  }, [companyId, vendorId, dateFrom, dateTo]);

  useEffect(() => {
    loadEligible();
  }, [loadEligible]);

  const eligibleShipments = useMemo(() => shipments.filter((s) => !s.is_held), [shipments]);
  const allEligibleSelected =
    eligibleShipments.length > 0 && eligibleShipments.every((s) => selectedIds.includes(s.id));

  const toggleSelectAll = () => {
    setIdempotencyKey(generateIdempotencyKey(vendorId));
    if (allEligibleSelected) setSelectedIds([]);
    else setSelectedIds(eligibleShipments.map((s) => s.id));
  };

  const toggleOne = (id) => {
    setIdempotencyKey(generateIdempotencyKey(vendorId));
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const updateRowAdj = (id, field, val) => {
    setIdempotencyKey(generateIdempotencyKey(vendorId));
    setAdjustmentsById((prev) => ({
      ...prev,
      [id]: { ...(prev[id] || {}), [field]: val },
    }));
  };

  // Real-time client calculation preview (server recalculates authoritatively on preview & finalize)
  const liveCalc = useMemo(() => {
    const pct = Math.max(0, Math.min(25, Number(defaultCodFeePct) || 0));
    const selectedSet = new Set(selectedIds);
    let gross = 0;
    let deliv = 0;
    let codFee = 0;
    let other = 0;
    let shipAdj = 0;
    let missingReasons = 0;

    const rows = shipments.map((s) => {
      const ov = adjustmentsById[s.id] || {};
      const g = round2(s.cod_amount);
      const df = round2(s.delivery_fee);
      const cf =
        ov.cod_handling_fee !== undefined && ov.cod_handling_fee !== ''
          ? round2(Math.max(0, Number(ov.cod_handling_fee) || 0))
          : pct > 0
          ? round2((g * pct) / 100)
          : 0;
      const od = round2(Math.max(0, Number(ov.other_deduction) || 0));
      const ad = round2(Number(ov.adjustment_amount) || 0);
      const reason = String(ov.adjustment_reason || '').trim();
      const needsReason = (od > 0 || ad !== 0) && !reason;
      const net = round2(g - df - cf - od + ad);

      if (selectedSet.has(s.id) && !s.is_held) {
        gross = round2(gross + g);
        deliv = round2(deliv + df);
        codFee = round2(codFee + cf);
        other = round2(other + od);
        shipAdj = round2(shipAdj + ad);
        if (needsReason) missingReasons += 1;
      }
      return { ...s, calc: { g, df, cf, od, ad, reason, needsReason, net } };
    });

    const bAdj = round2(batchAdjAmount);
    const batchNeedsReason = bAdj !== 0 && !batchAdjReason.trim();
    const totalAdj = round2(shipAdj + bAdj);
    const totalFees = round2(deliv + codFee + other);
    const netPayable = round2(gross - totalFees + totalAdj);

    return {
      rows,
      selectedCount: selectedIds.length,
      gross,
      deliv,
      codFee,
      other,
      totalFees,
      totalAdj,
      netPayable,
      missingReasons: missingReasons + (batchNeedsReason ? 1 : 0),
    };
  }, [shipments, selectedIds, adjustmentsById, defaultCodFeePct, batchAdjAmount, batchAdjReason]);

  const buildRequestPayload = () => ({
    company_id: companyId,
    vendor_id: Number(vendorId),
    shipment_ids: selectedIds,
    default_cod_fee_pct: Number(defaultCodFeePct) || 0,
    adjustments_by_shipment: adjustmentsById,
    batch_adjustment_amount: Number(batchAdjAmount) || 0,
    batch_adjustment_reason: batchAdjReason.trim(),
    payment_method: paymentMethod,
    payment_reference: paymentReference.trim(),
    payout_date: payoutDate,
    paying_branch_id: payingBranchId ? Number(payingBranchId) : null,
    paying_account_label: payingAccountLabel.trim(),
    notes: notes.trim(),
    idempotency_key: idempotencyKey,
  });

  // Step 1: Server-side math validation & preview before confirmation
  const handleVerifyAndReview = async () => {
    setErrorMsg('');
    if (selectedIds.length === 0) {
      setErrorMsg('Please select at least one eligible COD shipment.');
      return;
    }
    if (['BANK_TRANSFER', 'MOBILE_WALLET_QR'].includes(paymentMethod) && !paymentReference.trim()) {
      setErrorMsg('Transaction / Payment Reference ID is required for Bank Transfer and Mobile Wallet / QR payouts.');
      return;
    }

    setPreviewLoading(true);
    const res = await vendorCodApi.previewSettlement(buildRequestPayload(), actor);
    setPreviewLoading(false);
    if (res?.success) {
      setServerPreview(res);
      setConfirmOpen(true);
    } else {
      setErrorMsg(
        res?.validation_errors?.length
          ? res.validation_errors.join(' | ')
          : res?.error || 'Server validation failed.'
      );
    }
  };

  // Step 2: Finalize payout atomically with idempotency protection
  const handleConfirmFinalize = async () => {
    if (finalizing) return;
    setFinalizing(true);
    setErrorMsg('');
    const res = await vendorCodApi.finalizeBatch(buildRequestPayload(), actor);
    setFinalizing(false);
    if (res?.success) {
      setConfirmOpen(false);
      setIdempotencyKey(generateIdempotencyKey(vendorId));
      if (onSettled) onSettled(res);
    } else {
      setConfirmOpen(false);
      setErrorMsg(res?.error || 'Failed to finalize COD settlement.');
    }
  };

  const handleOpenHoldModal = (ship) => {
    setHoldModalShip(ship);
    setHoldStatusInput(ship.is_held ? 'RELEASED' : 'DISPUTED');
    setHoldReasonInput('');
  };

  const handleSaveHold = async (e) => {
    e.preventDefault();
    if (!holdModalShip || !holdReasonInput.trim()) return;
    setSavingHold(true);
    const res = await vendorCodApi.setShipmentHold(
      {
        company_id: companyId,
        shipment_id: holdModalShip.id,
        hold_status: holdStatusInput,
        reason: holdReasonInput.trim(),
      },
      actor
    );
    setSavingHold(false);
    if (res?.success) {
      setHoldModalShip(null);
      loadEligible();
    } else {
      setErrorMsg(res?.error || 'Failed to update shipment hold.');
    }
  };

  const bank = vendor?.bank_details || {};

  return (
    <div className="vcs-suite">
      {/* Top Bar */}
      <div className="vcs-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button type="button" className="vcs-btn vcs-btn-secondary vcs-btn-sm" onClick={onBack}>
            <ArrowLeft size={14} /> Back to Queue
          </button>
          <div>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
              Settlement Workspace — {vendor?.name || `Vendor #${vendorId}`}
            </div>
            <div style={{ fontSize: 12, color: '#64748b', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <span>ID: {vendor?.vendor_code || `#${vendorId}`}</span>
              {vendor?.phone && <span>Phone: {vendor.phone}</span>}
              {(bank.bank_name || bank.account_number) && (
                <span>
                  <Building2 size={12} style={{ verticalAlign: 'middle' }} /> {bank.bank_name || 'Bank'} · Acc: <strong>{bank.account_number || '—'}</strong>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="vcs-filter-row">
          <div className="vcs-field" style={{ minWidth: 130 }}>
            <label>Delivered From</label>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </div>
          <div className="vcs-field" style={{ minWidth: 130 }}>
            <label>Delivered To</label>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
          <div className="vcs-field" style={{ minWidth: 120 }}>
            <label>COD Fee % (Auto)</label>
            <input
              type="number"
              step="0.1"
              min="0"
              max="25"
              value={defaultCodFeePct}
              onChange={(e) => setDefaultCodFeePct(e.target.value)}
            />
          </div>
          <button type="button" className="vcs-btn vcs-btn-secondary vcs-btn-sm" onClick={loadEligible}>
            <RefreshCw size={13} className={loading ? 'spin' : ''} /> Reload
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="vcs-alert error">
          <AlertCircle size={16} />
          <div><strong>Validation / Action Error:</strong> {errorMsg}</div>
        </div>
      )}

      {loading ? (
        <div className="vcs-card" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Loader2 size={16} className="spin" /> Loading delivered unsettled COD shipments…
        </div>
      ) : (
        <div className="vcs-workspace-grid">
          {/* LEFT: Shipment-Level Breakdown Table */}
          <div className="vcs-card" style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
              <div style={{ fontWeight: 800, fontSize: 14 }}>
                Delivered COD Shipments ({selectedIds.length} of {eligibleShipments.length} eligible selected
                {shipments.length - eligibleShipments.length > 0 ? ` · ${shipments.length - eligibleShipments.length} locked/held` : ''})
              </div>
              <button type="button" className="vcs-btn vcs-btn-secondary vcs-btn-sm" onClick={toggleSelectAll} disabled={eligibleShipments.length === 0}>
                {allEligibleSelected ? 'Deselect All' : 'Select All Eligible'}
              </button>
            </div>

            {shipments.length === 0 ? (
              <div className="vcs-alert info">
                No unsettled delivered COD shipments found for this vendor in the selected date range.
              </div>
            ) : (
              <div className="vcs-table-wrap">
                <table className="vcs-table">
                  <thead>
                    <tr>
                      <th style={{ width: 32 }}>
                        <input type="checkbox" checked={allEligibleSelected} onChange={toggleSelectAll} disabled={eligibleShipments.length === 0} />
                      </th>
                      <th>Tracking / Delivery</th>
                      <th className="vcs-num">Gross COD</th>
                      <th className="vcs-num">Del. Fee</th>
                      <th className="vcs-num">COD Fee</th>
                      <th className="vcs-num">Other Ded.</th>
                      <th className="vcs-num">Adj. (+/-)</th>
                      <th>Reason (Req. if Adj/Ded)</th>
                      <th className="vcs-num">Net Payout</th>
                      <th>Lock / Hold</th>
                    </tr>
                  </thead>
                  <tbody>
                    {liveCalc.rows.map((s) => {
                      const isSel = selectedIds.includes(s.id);
                      const ov = adjustmentsById[s.id] || {};
                      return (
                        <tr key={s.id} className={s.is_held ? 'is-held' : ''}>
                          <td>
                            <input
                              type="checkbox"
                              checked={isSel}
                              disabled={s.is_held}
                              onChange={() => toggleOne(s.id)}
                              title={s.is_held ? 'Locked on hold — release hold first' : 'Include in payout batch'}
                            />
                          </td>
                          <td>
                            <div style={{ fontFamily: 'monospace', fontWeight: 800, color: '#dc2626' }}>{s.tracking_number}</div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>
                              {String(s.delivered_at || '').slice(0, 10)} · {s.receiver_name}
                            </div>
                            {s.is_held && (
                              <span className="vcs-badge hold" style={{ marginTop: 3 }}>
                                <Lock size={10} /> {s.hold?.hold_status}: {s.hold?.reason}
                              </span>
                            )}
                          </td>
                          <td className="vcs-num" style={{ fontWeight: 700, color: '#059669' }}>{fmtMoney(s.calc.g)}</td>
                          <td className="vcs-num" style={{ color: '#b91c1c' }}>-{fmtMoney(s.calc.df)}</td>
                          <td className="vcs-num">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              className="vcs-inline-input"
                              disabled={s.is_held || !isSel}
                              value={ov.cod_handling_fee !== undefined ? ov.cod_handling_fee : s.calc.cf}
                              onChange={(e) => updateRowAdj(s.id, 'cod_handling_fee', e.target.value)}
                            />
                          </td>
                          <td className="vcs-num">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              className="vcs-inline-input"
                              disabled={s.is_held || !isSel}
                              value={ov.other_deduction ?? ''}
                              placeholder="0"
                              onChange={(e) => updateRowAdj(s.id, 'other_deduction', e.target.value)}
                            />
                          </td>
                          <td className="vcs-num">
                            <input
                              type="number"
                              step="0.01"
                              className="vcs-inline-input"
                              disabled={s.is_held || !isSel}
                              value={ov.adjustment_amount ?? ''}
                              placeholder="0"
                              onChange={(e) => updateRowAdj(s.id, 'adjustment_amount', e.target.value)}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              className={`vcs-reason-input ${isSel && s.calc.needsReason ? 'missing' : ''}`}
                              disabled={s.is_held || !isSel}
                              value={ov.adjustment_reason ?? ''}
                              placeholder={s.calc.needsReason ? 'Reason required!' : 'Optional note'}
                              onChange={(e) => updateRowAdj(s.id, 'adjustment_reason', e.target.value)}
                            />
                          </td>
                          <td className="vcs-num" style={{ fontWeight: 800 }}>
                            {fmtMoney(s.calc.net)}
                          </td>
                          <td>
                            <button
                              type="button"
                              className={`vcs-btn vcs-btn-sm ${s.is_held ? 'vcs-btn-primary' : 'vcs-btn-warn'}`}
                              onClick={() => handleOpenHoldModal(s)}
                              title={s.is_held ? 'Release hold / mark verified' : 'Flag dispute or hold'}
                            >
                              {s.is_held ? <Unlock size={12} /> : <Lock size={12} />}
                              <span>{s.is_held ? 'Release' : 'Hold'}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* RIGHT: Live Totals & Payout Execution Form */}
          <div className="vcs-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontWeight: 800, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Calculator size={15} color="#dc2626" /> Payout Summary &amp; Execution
            </div>

            <div className="vcs-summary-box">
              <div className="vcs-summary-line"><span>Selected Shipments</span><strong>{liveCalc.selectedCount}</strong></div>
              <div className="vcs-summary-line"><span>Gross COD Collected</span><strong style={{ color: '#059669' }}>{fmtMoney(liveCalc.gross)}</strong></div>
              <div className="vcs-summary-line"><span>Delivery Charges</span><span style={{ color: '#b91c1c' }}>- {fmtMoney(liveCalc.deliv)}</span></div>
              <div className="vcs-summary-line"><span>COD Handling Fees</span><span style={{ color: '#b91c1c' }}>- {fmtMoney(liveCalc.codFee)}</span></div>
              <div className="vcs-summary-line"><span>Other Deductions</span><span style={{ color: '#b91c1c' }}>- {fmtMoney(liveCalc.other)}</span></div>
              <div className="vcs-summary-line">
                <span>Adjustments (Items + Batch)</span>
                <span>{liveCalc.totalAdj >= 0 ? '+' : ''}{fmtMoney(liveCalc.totalAdj)}</span>
              </div>
              <div className="vcs-summary-line vcs-summary-total">
                <span>Net Payable</span>
                <span style={{ color: liveCalc.netPayable < 0 ? '#dc2626' : '#15803d' }}>{fmtMoney(liveCalc.netPayable)}</span>
              </div>
            </div>

            {/* Batch Adjustment */}
            <div className="vcs-field">
              <label>Batch-Level Adjustment (+/- NPR)</label>
              <input
                type="number"
                step="0.01"
                value={batchAdjAmount}
                onChange={(e) => {
                  setBatchAdjAmount(e.target.value);
                  setIdempotencyKey(generateIdempotencyKey(vendorId));
                }}
              />
            </div>
            {Number(batchAdjAmount) !== 0 && (
              <div className="vcs-field">
                <label>Batch Adjustment Reason (Required)</label>
                <input
                  type="text"
                  value={batchAdjReason}
                  onChange={(e) => setBatchAdjReason(e.target.value)}
                  placeholder="e.g. Prior return deduction / advance recovery"
                  style={!batchAdjReason.trim() ? { borderColor: '#ef4444', background: '#fef2f2' } : undefined}
                />
              </div>
            )}

            {/* Payment Details */}
            <div className="vcs-field">
              <label>Payment Method</label>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                <option value="BANK_TRANSFER">Bank Transfer (IPS / ConnectIPS / RTGS)</option>
                <option value="MOBILE_WALLET_QR">Mobile Wallet / QR (eSewa / Khalti / Fonepay)</option>
                <option value="CASH">Cash Counter Disbursement</option>
                <option value="WALLET_CREDIT">Credit Vendor Ledger / Wallet Balance</option>
              </select>
            </div>

            <div className="vcs-field">
              <label>
                Transaction / Reference ID {['BANK_TRANSFER', 'MOBILE_WALLET_QR'].includes(paymentMethod) ? '(Required)' : '(Optional)'}
              </label>
              <input
                type="text"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="e.g. IPS-9981273 / UTR / Receipt #"
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div className="vcs-field" style={{ minWidth: 0 }}>
                <label>Payout Date</label>
                <input type="date" value={payoutDate} onChange={(e) => setPayoutDate(e.target.value)} />
              </div>
              <div className="vcs-field" style={{ minWidth: 0 }}>
                <label>Paying Branch</label>
                <select value={payingBranchId} onChange={(e) => setPayingBranchId(e.target.value)}>
                  <option value="">Head Office (Admin)</option>
                  {(branches || []).map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="vcs-field">
              <label>Paying Account / Drawer Label</label>
              <input
                type="text"
                value={payingAccountLabel}
                onChange={(e) => setPayingAccountLabel(e.target.value)}
                placeholder="e.g. Nabil Bank Corporate A/C #4421"
              />
            </div>

            <div className="vcs-field">
              <label>Admin Settlement Notes</label>
              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Internal audit remark or payout memo..." />
            </div>

            <button
              type="button"
              className="vcs-btn vcs-btn-primary"
              disabled={previewLoading || liveCalc.selectedCount === 0 || liveCalc.netPayable < 0 || liveCalc.missingReasons > 0}
              onClick={handleVerifyAndReview}
              style={{ width: '100%', padding: '11px 14px' }}
            >
              {previewLoading ? <Loader2 size={15} className="spin" /> : <Send size={15} />}
              <span>Verify &amp; Review Payout ({fmtMoney(liveCalc.netPayable)})</span>
            </button>
            {liveCalc.missingReasons > 0 && (
              <div style={{ fontSize: 11.5, color: '#b91c1c', fontWeight: 600 }}>
                Please provide a reason for all manual deductions / adjustments before continuing.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Final Confirmation Modal (Server-Verified Totals) ── */}
      {confirmOpen && serverPreview?.totals && (
        <div className="vcs-modal-overlay" onClick={() => !finalizing && setConfirmOpen(false)}>
          <div className="vcs-modal narrow" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={18} color="#16a34a" /> Confirm Vendor COD Payout
            </h3>
            <div style={{ fontSize: 12.5, color: '#475569' }}>
              Server-verified totals for <strong>{vendor?.name}</strong> (#{vendorId}). Once finalized, these{' '}
              <strong>{serverPreview.totals.shipments_count}</strong> shipment(s) are locked against double-settlement.
            </div>
            <div className="vcs-summary-box">
              <div className="vcs-summary-line"><span>Gross COD Collected</span><strong>{fmtMoney(serverPreview.totals.gross_cod_total)}</strong></div>
              <div className="vcs-summary-line"><span>Total Fees &amp; Deductions</span><span style={{ color: '#b91c1c' }}>- {fmtMoney(serverPreview.totals.total_fees_and_deductions)}</span></div>
              <div className="vcs-summary-line"><span>Net Adjustments</span><span>{serverPreview.totals.adjustments_total >= 0 ? '+' : ''}{fmtMoney(serverPreview.totals.adjustments_total)}</span></div>
              <div className="vcs-summary-line"><span>Method &amp; Ref</span><strong>{paymentMethod} · {paymentReference || 'Auto'}</strong></div>
              <div className="vcs-summary-line vcs-summary-total">
                <span>Final Net Payable</span>
                <span style={{ color: '#15803d' }}>{fmtMoney(serverPreview.totals.net_payable_total)}</span>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="vcs-btn vcs-btn-secondary" disabled={finalizing} onClick={() => setConfirmOpen(false)}>
                Cancel
              </button>
              <button type="button" className="vcs-btn vcs-btn-primary" disabled={finalizing} onClick={handleConfirmFinalize}>
                {finalizing ? <Loader2 size={14} className="spin" /> : <CheckCircle2 size={14} />}
                <span>{finalizing ? 'Finalizing Payout…' : 'Confirm & Finalize Settlement'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Shipment Hold / Dispute Modal ── */}
      {holdModalShip && (
        <div className="vcs-modal-overlay" onClick={() => !savingHold && setHoldModalShip(null)}>
          <form className="vcs-modal narrow" onSubmit={handleSaveHold} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldAlert size={18} color="#d97706" />
              {holdModalShip.is_held ? 'Release COD Hold' : 'Flag / Lock COD Shipment'} — {holdModalShip.tracking_number}
            </h3>
            <div className="vcs-field">
              <label>Hold / Verification Status</label>
              <select value={holdStatusInput} onChange={(e) => setHoldStatusInput(e.target.value)}>
                {holdModalShip.is_held ? (
                  <option value="RELEASED">RELEASED — Verified &amp; Eligible for Payout</option>
                ) : (
                  <>
                    <option value="DISPUTED">DISPUTED — Customer / COD Amount Dispute</option>
                    <option value="UNVERIFIED">UNVERIFIED — Rider Cash Pending Verification</option>
                    <option value="ON_HOLD">ON_HOLD — Manual Finance Hold</option>
                  </>
                )}
              </select>
            </div>
            <div className="vcs-field">
              <label>Reason / Audit Note (Required)</label>
              <textarea
                rows={3}
                required
                value={holdReasonInput}
                onChange={(e) => setHoldReasonInput(e.target.value)}
                placeholder={holdModalShip.is_held ? 'Explain verification / resolution...' : 'Explain why this shipment is locked from payout...'}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="vcs-btn vcs-btn-secondary" onClick={() => setHoldModalShip(null)}>Cancel</button>
              <button type="submit" className="vcs-btn vcs-btn-primary" disabled={savingHold || !holdReasonInput.trim()}>
                {savingHold ? 'Saving…' : 'Save Hold Status'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
