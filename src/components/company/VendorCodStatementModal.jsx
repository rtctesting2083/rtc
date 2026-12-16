import React, { useState } from 'react';
import {
  Printer,
  Download,
  RotateCcw,
  X,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Clock,
  Building2,
  Loader2,
} from 'lucide-react';
import { fmtMoney } from '../../utils/helpers';
import { vendorCodApi } from '../../integrations/cod/vendorCodApi';

const METHOD_LABELS = {
  BANK_TRANSFER: 'Bank Transfer',
  MOBILE_WALLET_QR: 'Mobile Wallet / QR',
  CASH: 'Cash',
  WALLET_CREDIT: 'Vendor Wallet / Ledger Credit',
};

export function VendorCodStatementModal({
  detail,
  companyName = 'R.T.C. Courier Pvt. Ltd.',
  actor = {},
  onClose,
  onReversed,
}) {
  const [reverseOpen, setReverseOpen] = useState(false);
  const [reversalReason, setReversalReason] = useState('');
  const [reversing, setReversing] = useState(false);
  const [error, setError] = useState('');

  if (!detail?.batch) return null;
  const { batch, items = [], audit_logs = [] } = detail;
  const bank = batch.vendor_bank || {};

  const handleExportCsv = () => {
    const headers = [
      'Settlement Code',
      'Tracking Number',
      'Order Ref',
      'Delivered Date',
      'Receiver',
      'Gross COD (NPR)',
      'Delivery Fee (NPR)',
      'COD Handling Fee (NPR)',
      'Other Deduction (NPR)',
      'Manual Adjustment (NPR)',
      'Adjustment Reason',
      'Net Payout (NPR)',
    ];
    const rows = items.map((it) => [
      batch.settlement_code,
      it.tracking_number,
      it.order_reference || '',
      it.delivered_at || '',
      it.receiver_name || '',
      Number(it.gross_cod_amount || 0).toFixed(2),
      Number(it.delivery_fee_amount || 0).toFixed(2),
      Number(it.cod_handling_fee_amount || 0).toFixed(2),
      Number(it.other_deduction_amount || 0).toFixed(2),
      Number(it.adjustment_amount || 0).toFixed(2),
      it.adjustment_reason || '',
      Number(it.net_payout_amount || 0).toFixed(2),
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${batch.settlement_code}_${batch.vendor_name.replace(/[^a-z0-9]+/gi, '_')}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handlePrintVoucher = () => {
    const win = window.open('', '_blank');
    if (!win) {
      alert('Please allow popups to print or save the Settlement Statement as PDF.');
      return;
    }
    const rowsHtml = items
      .map(
        (it, i) => `
        <tr>
          <td style="text-align:center;">${i + 1}</td>
          <td><strong>${it.tracking_number}</strong>${it.order_reference ? `<br/><small style="color:#64748b">${it.order_reference}</small>` : ''}</td>
          <td>${String(it.delivered_at || '').slice(0, 10) || '—'}</td>
          <td>${it.receiver_name || '—'}</td>
          <td style="text-align:right;">${Number(it.gross_cod_amount || 0).toFixed(2)}</td>
          <td style="text-align:right;color:#b91c1c;">-${Number(it.delivery_fee_amount || 0).toFixed(2)}</td>
          <td style="text-align:right;color:#b91c1c;">-${Number(it.cod_handling_fee_amount || 0).toFixed(2)}</td>
          <td style="text-align:right;color:#b91c1c;">-${Number(it.other_deduction_amount || 0).toFixed(2)}</td>
          <td style="text-align:right;">${Number(it.adjustment_amount || 0) >= 0 ? '+' : ''}${Number(it.adjustment_amount || 0).toFixed(2)}${it.adjustment_reason ? `<br/><small>${it.adjustment_reason}</small>` : ''}</td>
          <td style="text-align:right;font-weight:700;">${Number(it.net_payout_amount || 0).toFixed(2)}</td>
        </tr>`
      )
      .join('');

    win.document.write(`<!doctype html>
      <html>
        <head>
          <title>COD Settlement Statement — ${batch.settlement_code}</title>
          <style>
            body { font-family: Arial, sans-serif; color: #0f172a; margin: 24px; font-size: 12px; }
            .hdr { display:flex; justify-content:space-between; border-bottom:2px solid #dc2626; padding-bottom:12px; margin-bottom:16px; }
            .grid { display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-bottom:16px; }
            .box { border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px; background:#f8fafc; }
            table { width:100%; border-collapse:collapse; margin-top:10px; }
            th, td { border:1px solid #e2e8f0; padding:6px 8px; }
            th { background:#f1f5f9; font-size:11px; text-transform:uppercase; }
            .tot { margin-top:14px; width:340px; margin-left:auto; border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px; }
            .tot div { display:flex; justify-content:space-between; margin:4px 0; }
            .net { border-top:2px solid #0f172a; padding-top:6px; font-size:14px; font-weight:800; }
            @media print { .no-print { display:none; } }
          </style>
        </head>
        <body>
          <div class="no-print" style="margin-bottom:12px;text-align:right;">
            <button onclick="window.print()" style="padding:8px 16px;background:#dc2626;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:700;">Print / Save as PDF</button>
          </div>
          <div class="hdr">
            <div>
              <h2 style="margin:0;color:#dc2626;">${companyName}</h2>
              <div>Vendor COD Payment Settlement Voucher</div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:16px;font-weight:800;">${batch.settlement_code}</div>
              <div>Status: <strong>${batch.status}</strong></div>
              <div>Payout Date: ${batch.payout_date}</div>
            </div>
          </div>
          <div class="grid">
            <div class="box">
              <strong>Vendor Details</strong><br/>
              Name: ${batch.vendor_name} (ID #${batch.vendor_id})<br/>
              Phone: ${batch.vendor_phone || '—'}<br/>
              Bank: ${bank.bank_name || '—'} ${bank.account_number ? `/ Acc: ${bank.account_number}` : ''}<br/>
              Holder: ${bank.account_holder_name || '—'}
            </div>
            <div class="box">
              <strong>Payout &amp; Reconciliation Details</strong><br/>
              Method: ${METHOD_LABELS[batch.payment_method] || batch.payment_method}<br/>
              Reference ID: <strong>${batch.payment_reference || '—'}</strong><br/>
              Paying Branch/Account: ${batch.paying_branch_name || 'Head Office'} ${batch.paying_account_label ? `(${batch.paying_account_label})` : ''}<br/>
              Settled By: ${batch.settled_by_name} (${batch.created_by_role || 'Admin'})
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>#</th><th>Tracking #</th><th>Delivered</th><th>Receiver</th>
                <th>Gross COD</th><th>Del. Fee</th><th>COD Fee</th><th>Other Ded.</th><th>Adj.</th><th>Net Payout</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
          <div class="tot">
            <div><span>Shipments Included:</span><strong>${batch.shipments_count}</strong></div>
            <div><span>Gross COD Collected:</span><span>NPR ${Number(batch.gross_cod_total || 0).toFixed(2)}</span></div>
            <div><span>Delivery Fees Deducted:</span><span>- NPR ${Number(batch.delivery_fee_total || 0).toFixed(2)}</span></div>
            <div><span>COD Handling Fees:</span><span>- NPR ${Number(batch.cod_handling_fee_total || 0).toFixed(2)}</span></div>
            <div><span>Other Deductions:</span><span>- NPR ${Number(batch.other_deductions_total || 0).toFixed(2)}</span></div>
            <div><span>Total Adjustments:</span><span>${Number(batch.adjustments_total || 0) >= 0 ? '+' : ''}NPR ${Number(batch.adjustments_total || 0).toFixed(2)}</span></div>
            <div class="net"><span>Net Settled Payable:</span><span>NPR ${Number(batch.net_payable_total || 0).toFixed(2)}</span></div>
          </div>
          ${batch.notes ? `<p style="margin-top:14px;"><strong>Admin Notes:</strong> ${batch.notes}</p>` : ''}
          ${batch.status === 'REVERSED' ? `<p style="color:#b91c1c;font-weight:700;">REVERSED on ${batch.reversed_at} by ${batch.reversed_by_name}: ${batch.reversal_reason}</p>` : ''}
        </body>
      </html>`);
    win.document.close();
  };

  const handleConfirmReverse = async () => {
    setError('');
    if (reversalReason.trim().length < 5) {
      setError('Please enter a clear reversal reason (at least 5 characters).');
      return;
    }
    setReversing(true);
    const res = await vendorCodApi.reverseBatch(
      batch.id,
      { company_id: batch.company_id || 1, reversal_reason: reversalReason.trim() },
      actor
    );
    setReversing(false);
    if (res?.success) {
      setReverseOpen(false);
      if (onReversed) onReversed(res);
    } else {
      setError(res?.error || 'Failed to reverse settlement batch.');
    }
  };

  return (
    <div className="vcs-modal-overlay" onClick={onClose}>
      <div className="vcs-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>{batch.settlement_code}</h2>
              <span className={`vcs-badge ${batch.status === 'REVERSED' ? 'reversed' : 'settled'}`}>
                {batch.status === 'REVERSED' ? <AlertTriangle size={12} /> : <CheckCircle2 size={12} />}
                {batch.status}
              </span>
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
              Vendor: <strong>{batch.vendor_name}</strong> (#{batch.vendor_id}) · Payout Date: {batch.payout_date} · Settled by {batch.settled_by_name}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="vcs-btn vcs-btn-secondary vcs-btn-sm" onClick={handleExportCsv}>
              <Download size={13} /> Export CSV
            </button>
            <button type="button" className="vcs-btn vcs-btn-primary vcs-btn-sm" onClick={handlePrintVoucher}>
              <Printer size={13} /> Print / PDF Voucher
            </button>
            {batch.status === 'SETTLED' && (
              <button type="button" className="vcs-btn vcs-btn-warn vcs-btn-sm" onClick={() => setReverseOpen((v) => !v)}>
                <RotateCcw size={13} /> Reverse Batch
              </button>
            )}
            <button type="button" className="vcs-btn vcs-btn-secondary vcs-btn-sm" onClick={onClose}>
              <X size={14} />
            </button>
          </div>
        </div>

        {batch.status === 'REVERSED' && (
          <div className="vcs-alert error">
            <AlertTriangle size={16} />
            <div>
              <strong>Batch Reversed</strong> by {batch.reversed_by_name} at {batch.reversed_at}. Reason: {batch.reversal_reason}
            </div>
          </div>
        )}

        {reverseOpen && batch.status === 'SETTLED' && (
          <div className="vcs-alert warning" style={{ flexDirection: 'column', gap: 8 }}>
            <strong>Confirm Batch Reversal — Unlocks {items.length} shipment(s) back to Pending COD</strong>
            <div style={{ fontSize: 12 }}>
              This action is permanently recorded in the audit trail. Original batch figures remain preserved as REVERSED.
            </div>
            <input
              type="text"
              value={reversalReason}
              onChange={(e) => setReversalReason(e.target.value)}
              placeholder="Enter mandatory reversal reason (e.g. Bank transfer bounced / wrong account)..."
              style={{ width: '100%', padding: '8px 10px', borderRadius: 7, border: '1px solid #d97706' }}
            />
            {error && <div style={{ color: '#b91c1c', fontWeight: 700, fontSize: 12 }}>{error}</div>}
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="vcs-btn vcs-btn-danger vcs-btn-sm" onClick={handleConfirmReverse} disabled={reversing}>
                {reversing ? <Loader2 size={13} className="spin" /> : <RotateCcw size={13} />}
                <span>Confirm Reversal</span>
              </button>
              <button type="button" className="vcs-btn vcs-btn-secondary vcs-btn-sm" onClick={() => setReverseOpen(false)}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Vendor + Payment Metadata Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
          <div className="vcs-summary-box">
            <div style={{ fontWeight: 800, fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Building2 size={14} /> Vendor &amp; Bank Snapshot
            </div>
            <div className="vcs-summary-line"><span>Vendor</span><strong>{batch.vendor_name} (#{batch.vendor_id})</strong></div>
            <div className="vcs-summary-line"><span>Phone</span><span>{batch.vendor_phone || '—'}</span></div>
            <div className="vcs-summary-line"><span>Bank / Wallet</span><span>{bank.bank_name || bank.esewa_id || '—'}</span></div>
            <div className="vcs-summary-line"><span>Account # / Holder</span><span>{bank.account_number || '—'} {bank.account_holder_name ? `(${bank.account_holder_name})` : ''}</span></div>
          </div>

          <div className="vcs-summary-box">
            <div style={{ fontWeight: 800, fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 6 }}>
              <ShieldCheck size={14} /> Payout &amp; Audit Metadata
            </div>
            <div className="vcs-summary-line"><span>Method</span><strong>{METHOD_LABELS[batch.payment_method] || batch.payment_method}</strong></div>
            <div className="vcs-summary-line"><span>Reference ID</span><strong>{batch.payment_reference || '—'}</strong></div>
            <div className="vcs-summary-line"><span>Paying Branch / Acc</span><span>{batch.paying_branch_name || 'Head Office'}{batch.paying_account_label ? ` · ${batch.paying_account_label}` : ''}</span></div>
            <div className="vcs-summary-line"><span>Created / Settled</span><span>{String(batch.settled_at || batch.created_at).slice(0, 19).replace('T', ' ')}</span></div>
          </div>
        </div>

        {/* Itemized Shipments Table */}
        <div className="vcs-table-wrap">
          <table className="vcs-table">
            <thead>
              <tr>
                <th>Tracking #</th>
                <th>Delivered</th>
                <th>Receiver</th>
                <th className="vcs-num">Gross COD</th>
                <th className="vcs-num">Del. Fee</th>
                <th className="vcs-num">COD Fee</th>
                <th className="vcs-num">Other Ded.</th>
                <th className="vcs-num">Adjustment</th>
                <th className="vcs-num">Net Payout</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id}>
                  <td>
                    <strong style={{ color: '#dc2626', fontFamily: 'monospace' }}>{it.tracking_number}</strong>
                    {it.order_reference && <div style={{ fontSize: 11, color: '#64748b' }}>Ref: {it.order_reference}</div>}
                  </td>
                  <td>{String(it.delivered_at || '').slice(0, 10) || '—'}</td>
                  <td>{it.receiver_name || '—'}</td>
                  <td className="vcs-num">{fmtMoney(it.gross_cod_amount)}</td>
                  <td className="vcs-num" style={{ color: '#b91c1c' }}>-{fmtMoney(it.delivery_fee_amount)}</td>
                  <td className="vcs-num" style={{ color: '#b91c1c' }}>-{fmtMoney(it.cod_handling_fee_amount)}</td>
                  <td className="vcs-num" style={{ color: '#b91c1c' }}>-{fmtMoney(it.other_deduction_amount)}</td>
                  <td className="vcs-num">
                    {Number(it.adjustment_amount || 0) >= 0 ? '+' : ''}
                    {fmtMoney(it.adjustment_amount)}
                    {it.adjustment_reason && <div style={{ fontSize: 10.5, color: '#64748b' }}>{it.adjustment_reason}</div>}
                  </td>
                  <td className="vcs-num"><strong>{fmtMoney(it.net_payout_amount)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals + Notes */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
          <div className="vcs-summary-box">
            <strong style={{ fontSize: 12.5 }}>Audit Timeline ({audit_logs.length})</strong>
            {audit_logs.map((a) => (
              <div key={a.id} style={{ fontSize: 12, borderLeft: '2px solid #cbd5e1', paddingLeft: 8 }}>
                <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Clock size={12} /> {a.action} · {a.actor_name} ({a.actor_role || 'Admin'})
                </div>
                <div style={{ color: '#475569' }}>{a.summary}</div>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>{a.created_at}</div>
              </div>
            ))}
          </div>

          <div className="vcs-summary-box">
            <div className="vcs-summary-line"><span>Gross COD Collected ({batch.shipments_count} shipments)</span><strong>{fmtMoney(batch.gross_cod_total)}</strong></div>
            <div className="vcs-summary-line"><span>Delivery Charges</span><span style={{ color: '#b91c1c' }}>- {fmtMoney(batch.delivery_fee_total)}</span></div>
            <div className="vcs-summary-line"><span>COD Handling Fees</span><span style={{ color: '#b91c1c' }}>- {fmtMoney(batch.cod_handling_fee_total)}</span></div>
            <div className="vcs-summary-line"><span>Other Deductions</span><span style={{ color: '#b91c1c' }}>- {fmtMoney(batch.other_deductions_total)}</span></div>
            <div className="vcs-summary-line">
              <span>Adjustments {batch.batch_adjustment_reason ? `(${batch.batch_adjustment_reason})` : ''}</span>
              <span>{Number(batch.adjustments_total || 0) >= 0 ? '+' : ''}{fmtMoney(batch.adjustments_total)}</span>
            </div>
            <div className="vcs-summary-line vcs-summary-total">
              <span>Net Settled Payable</span>
              <span style={{ color: '#15803d' }}>{fmtMoney(batch.net_payable_total)}</span>
            </div>
            {batch.notes && <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}><strong>Notes:</strong> {batch.notes}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
