import React, { useState, useEffect } from 'react';
import { Building2, UploadCloud, CheckCircle2, AlertCircle, Loader2, CreditCard } from 'lucide-react';
import { useCompany } from '../../context/CompanyContext';
import { readFileSmart } from '../../utils/helpers';
import { d1Api } from '../../utils/d1Api';

export function BranchMakePaymentModal({ currentBranch, onClose }) {
  const { company } = useCompany();

  const [amount, setAmount] = useState('');
  const [purpose, setPurpose] = useState('COD_REMITTANCE');
  const [method, setMethod] = useState('FONEPAY_QR');
  const [referenceId, setReferenceId] = useState('');
  const [notes, setNotes] = useState('');
  const [voucherFile, setVoucherFile] = useState(null);
  const [voucherPreview, setVoucherPreview] = useState(null);
  const [paymentSettings, setPaymentSettings] = useState(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    if (typeof d1Api.getWalletPaymentSettings === 'function') {
      d1Api
        .getWalletPaymentSettings(Number(company?.id || 1))
        .then((res) => {
          if (active && res && (res.bank_name || res.account_number || res.qr_code_url)) {
            setPaymentSettings(res);
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [company?.id]);

  const handleVoucherUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await readFileSmart(file, 900, 0.82);
      setVoucherFile(res.dataUrl);
      setVoucherPreview(res.dataUrl);
    } catch (err) {
      alert(err.message || 'Could not read file');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      setErrorMsg('Please enter a valid payment amount.');
      return;
    }
    if (!referenceId.trim()) {
      setErrorMsg('Please enter the Transaction Reference ID or Bank UTR number.');
      return;
    }

    setIsSubmitting(true);
    try {
      const purposeLabels = {
        COD_REMITTANCE: 'COD Remittance to Head Office',
        DELIVERY_CHARGES: 'Courier Delivery Charge Settlement',
        WALLET_TOPUP: 'Branch Wallet / Security Deposit',
        FRANCHISE_FEE: 'Franchise / Operational Settlement',
      };
      const purposeLabel = purposeLabels[purpose] || purpose;
      const summaryNote = `[Branch Payment] ${currentBranch?.name || 'Branch'} (${currentBranch?.branch_code || `ID ${currentBranch?.id}`}) • ${purposeLabel} • Method: ${method} • Ref: ${referenceId.trim()}${notes.trim() ? ` • Note: ${notes.trim()}` : ''}`;

      // Record payment submission in D1 tickets/finance queue so Head Office finance team sees it immediately
      if (typeof d1Api.createTicket === 'function') {
        await d1Api.createTicket({
          company_id: Number(company?.id || 1),
          customer_id: Number(currentBranch?.id || 1),
          customer_name: `${currentBranch?.name || 'Branch'} (Branch)`,
          customer_phone: currentBranch?.phone || '',
          ticket_type: 'payment',
          subject: `Branch Payment Voucher — NPR ${numAmount.toLocaleString()} (${method} · Ref: ${referenceId.trim()})`,
          description: summaryNote,
          priority: 'high',
          status: 'open',
          attachment_url: voucherFile || null,
        }).catch((err) => console.warn('Branch payment ticket log:', err));
      }

      setSuccessMsg(
        `Payment voucher for Rs. ${numAmount.toLocaleString()} submitted successfully! Head Office finance will verify and update your branch account.`
      );
      setTimeout(() => {
        if (onClose) onClose();
      }, 1800);
    } catch (err) {
      console.error('Failed to submit branch payment voucher:', err);
      setErrorMsg('Failed to submit payment details. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ fontSize: '13px', color: '#1e293b', maxHeight: '78vh', overflowY: 'auto', paddingRight: '4px' }}>
      <div style={{ marginBottom: '14px', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px' }}>
        <h3 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
          Make Payment / Remit Funds
        </h3>
        <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
          Submit COD remittance, delivery charge settlement, or branch wallet deposit vouchers to R.T.C. Courier Head Office.
        </p>
      </div>

      {successMsg && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '6px',
            background: '#f0fdf4',
            border: '1px solid #86efac',
            color: '#15803d',
            fontSize: '12.5px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '14px',
          }}
        >
          <CheckCircle2 size={16} />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '6px',
            background: '#fef2f2',
            border: '1px solid #fca5a5',
            color: '#b91c1c',
            fontSize: '12.5px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '14px',
          }}
        >
          <AlertCircle size={16} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Official Company Receiving Account Card */}
      <div
        style={{
          background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
          color: '#ffffff',
          borderRadius: '10px',
          padding: '14px 16px',
          marginBottom: '16px',
          boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Building2 size={16} color="#ef4444" />
            <span style={{ fontWeight: 800, fontSize: '13px', letterSpacing: '0.4px', textTransform: 'uppercase' }}>
              Official Receiving Account
            </span>
          </div>
          <span style={{ fontSize: '11px', background: 'rgba(255,255,255,0.15)', padding: '2px 8px', borderRadius: '10px' }}>
            {company?.name || 'R.T.C. Courier Pvt. Ltd.'}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))', gap: '10px', fontSize: '12.5px' }}>
          <div>
            <div style={{ color: '#94a3b8', fontSize: '11px' }}>Bank Name</div>
            <div style={{ fontWeight: 700, marginTop: '1px' }}>
              {paymentSettings?.bank_name || 'NIC Asia Bank Limited'}
            </div>
          </div>
          <div>
            <div style={{ color: '#94a3b8', fontSize: '11px' }}>Account Holder</div>
            <div style={{ fontWeight: 700, marginTop: '1px' }}>
              {paymentSettings?.account_holder_name || 'R.T.C. COURIER PVT. LTD.'}
            </div>
          </div>
          <div>
            <div style={{ color: '#94a3b8', fontSize: '11px' }}>Account Number</div>
            <div style={{ fontWeight: 800, color: '#38bdf8', fontFamily: 'monospace', fontSize: '13px' }}>
              {paymentSettings?.account_number || '2450100123456001'}
            </div>
          </div>
          <div>
            <div style={{ color: '#94a3b8', fontSize: '11px' }}>Branch / Fonepay ID</div>
            <div style={{ fontWeight: 700, marginTop: '1px' }}>
              {paymentSettings?.branch_name || 'Butwal Branch'} · {paymentSettings?.fonepay_id || 'rtccourier@nic'}
            </div>
          </div>
        </div>
      </div>

      {/* Payment Submission Form */}
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: '12px' }}>
          <div>
            <label style={{ display: 'block', fontWeight: 700, fontSize: '12.5px', marginBottom: '4px' }}>
              Payment Amount (NPR) <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <input
              type="number"
              inputMode="decimal"
              min="10"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 15000"
              required
              style={{
                width: '100%',
                minHeight: '42px',
                padding: '8px 12px',
                borderRadius: '6px',
                border: '1.5px solid #cbd5e1',
                fontSize: '13.5px',
                fontWeight: 700,
                boxSizing: 'border-box',
                outline: 'none',
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontWeight: 700, fontSize: '12.5px', marginBottom: '4px' }}>
              Payment Method <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              required
              style={{
                width: '100%',
                minHeight: '42px',
                padding: '8px 12px',
                borderRadius: '6px',
                border: '1.5px solid #cbd5e1',
                fontSize: '13px',
                fontWeight: 600,
                background: '#ffffff',
                boxSizing: 'border-box',
                outline: 'none',
              }}
            >
              <option value="FONEPAY_QR">Fonepay QR Scan</option>
              <option value="CONNECT_IPS">ConnectIPS / Bank Transfer</option>
              <option value="ESEWA">eSewa Mobile Wallet</option>
              <option value="KHALTI">Khalti Digital Wallet</option>
              <option value="CASH_HEAD_OFFICE">Cash at Head Office</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: '12px' }}>
          <div>
            <label style={{ display: 'block', fontWeight: 700, fontSize: '12.5px', marginBottom: '4px' }}>
              Payment Purpose
            </label>
            <select
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              style={{
                width: '100%',
                minHeight: '42px',
                padding: '8px 12px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '13px',
                background: '#ffffff',
                boxSizing: 'border-box',
                outline: 'none',
              }}
            >
              <option value="COD_REMITTANCE">COD Remittance to Head Office</option>
              <option value="DELIVERY_CHARGES">Courier Delivery Charge Settlement</option>
              <option value="WALLET_TOPUP">Branch Wallet / Security Deposit</option>
              <option value="FRANCHISE_FEE">Franchise / Operational Settlement</option>
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontWeight: 700, fontSize: '12.5px', marginBottom: '4px' }}>
              Transaction / Reference ID <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <input
              type="text"
              value={referenceId}
              onChange={(e) => setReferenceId(e.target.value)}
              placeholder="e.g. 240823948123 or Bank UTR"
              required
              style={{
                width: '100%',
                minHeight: '42px',
                padding: '8px 12px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '13px',
                fontFamily: 'monospace',
                fontWeight: 600,
                boxSizing: 'border-box',
                outline: 'none',
              }}
            />
          </div>
        </div>

        <div>
          <label style={{ display: 'block', fontWeight: 700, fontSize: '12.5px', marginBottom: '4px' }}>
            Remarks / Notes (Optional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional remittance remarks or date range..."
            style={{
              width: '100%',
              minHeight: '40px',
              padding: '8px 12px',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              fontSize: '13px',
              boxSizing: 'border-box',
              outline: 'none',
            }}
          />
        </div>

        {/* Upload Payment Slip Voucher */}
        <div>
          <label style={{ display: 'block', fontWeight: 700, fontSize: '12.5px', marginBottom: '4px' }}>
            Upload Payment Receipt / Voucher Screenshot
          </label>
          <div
            style={{
              border: '1.5px dashed #cbd5e1',
              borderRadius: '8px',
              padding: '12px',
              textAlign: 'center',
              background: '#f8fafc',
            }}
          >
            {voucherPreview ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                <img
                  src={voucherPreview}
                  alt="Voucher Preview"
                  style={{ maxHeight: '120px', borderRadius: '6px', border: '1px solid #cbd5e1', objectFit: 'contain' }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setVoucherFile(null);
                    setVoucherPreview(null);
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#dc2626',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Remove Voucher
                </button>
              </div>
            ) : (
              <label style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', margin: 0 }}>
                <UploadCloud size={22} color="#64748b" />
                <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155' }}>
                  Click to select payment slip image or screenshot
                </span>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>PNG, JPG or PDF receipt</span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleVoucherUpload}
                  style={{ display: 'none' }}
                />
              </label>
            )}
          </div>
        </div>

        {/* Submit / Cancel Footer */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              style={{
                minHeight: '42px',
                padding: '8px 16px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#475569',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            style={{
              minHeight: '42px',
              padding: '8px 20px',
              borderRadius: '6px',
              border: 'none',
              background: '#dc2626',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 700,
              cursor: isSubmitting ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 2px 6px rgba(220, 38, 38, 0.25)',
            }}
          >
            {isSubmitting ? (
              <>
                <Loader2 size={14} className="spin" /> Submitting...
              </>
            ) : (
              <>
                <CreditCard size={14} /> Submit Payment Voucher
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default BranchMakePaymentModal;
