import React, { useState } from 'react';
import { Building2, CreditCard, User, MapPin, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { useCompany } from '../../context/CompanyContext';

const NEPAL_BANKS = [
  'NIC Asia Bank',
  'Nabil Bank',
  'Global IME Bank',
  'Rastriya Banijya Bank (RBB)',
  'Sanima Bank',
  'Siddhartha Bank',
  'Himalayan Bank',
  'Prabhu Bank',
  'Nepal Investment Mega Bank (NIMB)',
  'Kumari Bank',
  'Prime Commercial Bank',
  'NMB Bank',
  'Standard Chartered Bank Nepal',
  'Machhapuchchhre Bank',
  'Citizens Bank International',
  'Laxmi Sunrise Bank',
  'Agricultural Development Bank (ADBL)',
  'Nepal Bank Limited',
  'Everest Bank',
  'Other (Custom Bank)',
];

export function BranchBankDetailsModal({ currentBranch, onClose }) {
  const { updateBranch } = useCompany();

  const currentBank = currentBranch?.bank_details || {};
  const initialBankName = currentBank.bank_name || currentBranch?.bank_name || '';
  const initialIsCustom = Boolean(initialBankName && !NEPAL_BANKS.includes(initialBankName));

  const [bankName, setBankName] = useState(initialIsCustom ? 'Other (Custom Bank)' : initialBankName);
  const [customBank, setCustomBank] = useState(initialIsCustom ? initialBankName : '');
  const [branchName, setBranchName] = useState(currentBank.branch_name || currentBranch?.bank_branch || '');
  const [accountHolder, setAccountHolder] = useState(
    currentBank.account_holder_name || currentBranch?.account_holder_name || currentBranch?.name || ''
  );
  const [accountNumber, setAccountNumber] = useState(
    currentBank.account_number || currentBranch?.account_number || ''
  );

  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const isOtherBank = bankName === 'Other (Custom Bank)';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const effectiveBankName = isOtherBank ? customBank.trim() : bankName.trim();
    if (!effectiveBankName) {
      setErrorMsg('Please select or specify a Bank Name.');
      return;
    }
    if (!accountHolder.trim()) {
      setErrorMsg('Account Holder Name is required.');
      return;
    }
    if (!accountNumber.trim()) {
      setErrorMsg('Bank Account Number is required.');
      return;
    }

    setIsSaving(true);
    try {
      const updatedBankDetails = {
        bank_name: effectiveBankName,
        branch_name: branchName.trim(),
        account_holder_name: accountHolder.trim(),
        account_number: accountNumber.trim(),
      };

      await updateBranch(currentBranch.id, {
        bank_name: effectiveBankName,
        bank_branch: branchName.trim(),
        account_holder_name: accountHolder.trim(),
        account_number: accountNumber.trim(),
        bank_details: updatedBankDetails,
      });

      setSuccessMsg('Branch bank details updated successfully in Cloudflare D1!');
      setTimeout(() => {
        if (onClose) onClose();
      }, 1400);
    } catch (err) {
      console.error('Failed to update branch bank details:', err);
      setErrorMsg(err?.message || 'Failed to save bank details. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div style={{ fontSize: '13.5px', color: '#1e293b' }}>
      <div style={{ marginBottom: '14px', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px' }}>
        <h3 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
          Branch Bank Account Details
        </h3>
        <p style={{ margin: 0, fontSize: '12.5px', color: '#64748b' }}>
          R.T.C. Courier uses these bank details for branch commission payouts and settlement transfers for{' '}
          <strong>{currentBranch?.name}</strong>.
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

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Bank Name Dropdown */}
        <div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '12.5px', marginBottom: '5px' }}>
            <Building2 size={14} color="#dc2626" />
            <span>Bank Name <span style={{ color: '#dc2626' }}>*</span></span>
          </label>
          <select
            value={bankName}
            onChange={(e) => {
              const val = e.target.value;
              setBankName(val);
              if (val === 'Other (Custom Bank)' && !customBank) {
                setCustomBank('');
              }
            }}
            required
            style={{
              width: '100%',
              minHeight: '42px',
              padding: '8px 12px',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              fontSize: '13.5px',
              fontWeight: 500,
              background: '#ffffff',
              outline: 'none',
              boxSizing: 'border-box',
            }}
          >
            <option value="">-- Select Bank --</option>
            {NEPAL_BANKS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        {/* Custom Bank Name Input */}
        {isOtherBank && (
          <div>
            <label style={{ display: 'block', fontWeight: 600, fontSize: '12px', marginBottom: '4px', color: '#475569' }}>
              Specify Bank Name *
            </label>
            <input
              type="text"
              value={customBank}
              onChange={(e) => setCustomBank(e.target.value)}
              placeholder="Enter bank name..."
              required
              style={{
                width: '100%',
                minHeight: '42px',
                padding: '8px 12px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '13.5px',
                boxSizing: 'border-box',
                outline: 'none',
              }}
            />
          </div>
        )}

        {/* Branch Name */}
        <div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '12.5px', marginBottom: '5px' }}>
            <MapPin size={14} color="#dc2626" />
            <span>Bank Branch</span>
          </label>
          <input
            type="text"
            value={branchName}
            onChange={(e) => setBranchName(e.target.value)}
            placeholder="e.g. Butwal Branch, Traffic Chowk, New Road"
            style={{
              width: '100%',
              minHeight: '42px',
              padding: '8px 12px',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              fontSize: '13.5px',
              boxSizing: 'border-box',
              outline: 'none',
            }}
          />
        </div>

        {/* Account Holder Name */}
        <div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '12.5px', marginBottom: '5px' }}>
            <User size={14} color="#dc2626" />
            <span>Account Holder Name <span style={{ color: '#dc2626' }}>*</span></span>
          </label>
          <input
            type="text"
            value={accountHolder}
            onChange={(e) => setAccountHolder(e.target.value)}
            placeholder="Exact registered account holder name"
            required
            style={{
              width: '100%',
              minHeight: '42px',
              padding: '8px 12px',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              fontSize: '13.5px',
              fontWeight: 600,
              boxSizing: 'border-box',
              outline: 'none',
            }}
          />
          <span style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px', display: 'block' }}>
            Must match the exact name registered on the bank account.
          </span>
        </div>

        {/* Bank Account Number */}
        <div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '12.5px', marginBottom: '5px' }}>
            <CreditCard size={14} color="#dc2626" />
            <span>Account Number <span style={{ color: '#dc2626' }}>*</span></span>
          </label>
          <input
            type="text"
            inputMode="numeric"
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value)}
            placeholder="e.g. 0123456789012345"
            required
            style={{
              width: '100%',
              minHeight: '42px',
              padding: '8px 12px',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              fontSize: '13.5px',
              fontFamily: 'monospace',
              fontWeight: 700,
              boxSizing: 'border-box',
              outline: 'none',
            }}
          />
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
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
            disabled={isSaving}
            style={{
              minHeight: '42px',
              padding: '8px 20px',
              borderRadius: '6px',
              border: 'none',
              background: '#dc2626',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 700,
              cursor: isSaving ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 1px 3px rgba(220, 38, 38, 0.3)',
            }}
          >
            {isSaving ? (
              <>
                <Loader2 size={14} className="spin" /> Saving...
              </>
            ) : (
              'Save Bank Details'
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default BranchBankDetailsModal;
