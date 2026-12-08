import React, { useState, useMemo } from 'react';
import {
  Lock,
  Send,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Loader2,
  Building2,
  MapPin,
  Store,
  ArrowRight,
  FileEdit,
  ShieldCheck,
} from 'lucide-react';
import { useCompany } from '../../context/CompanyContext';
import { AddressFields } from '../common/AddressFields';
import { d1Api } from '../../utils/d1Api';
import { isValidMobile, isValidEmail, emptyAddress, fmtDate } from '../../utils/helpers';

export const VENDOR_EDIT_FIELD_LABELS = {
  name: 'Business Name',
  trade_name: 'Trade / Legal Name',
  contact_person: 'Contact Person',
  phone: 'Primary Phone / Login',
  phone2: 'Alternative Phone',
  email: 'Email Address',
  vendor_type: 'Vendor Type',
  vendor_category: 'Business Category',
  pan_vat_number: 'PAN / VAT Number',
  is_vat_registered: 'VAT Registered',
  cod_payout_schedule: 'COD Payout Schedule',
  province: 'Province',
  district: 'District',
  municipality: 'Municipality',
  ward: 'Ward No.',
  tole: 'Tole / Street',
  bank_name: 'Bank Name',
  bank_branch: 'Bank Branch',
  account_holder_name: 'Account Holder Name',
  account_number: 'Bank Account Number',
  password: 'Login Password',
};

function formatFieldValue(key, val) {
  if (val === undefined || val === null || val === '') return '—';
  if (key === 'password') return '•••••••• (New Password)';
  if (key === 'is_vat_registered') return val ? 'Yes (VAT)' : 'No';
  return String(val);
}

/**
 * Branch Portal Modal: Request Edit for an Admin-Verified Vendor Account
 */
export function BranchVendorEditRequestModal({
  vendor,
  currentBranch,
  requestedBy = '',
  existingPendingRequest = null,
  onSubmitted,
  onClose,
}) {
  const { company, vendorTypes = [], vendorCategories = [] } = useCompany() || {};
  const companyId = Number(company?.id || 1);

  const initialAddr = useMemo(() => {
    const a = vendor?.address || {};
    return {
      ...emptyAddress(),
      province: a.province ?? vendor?.province ?? '',
      district: a.district ?? vendor?.district ?? '',
      municipality: a.municipality ?? vendor?.municipality ?? '',
      ward: a.ward ?? vendor?.ward ?? '',
      tole: a.tole ?? vendor?.tole ?? '',
    };
  }, [vendor]);

  const initialBank = useMemo(() => {
    const b = vendor?.bank_details || {};
    return {
      bank_name: b.bank_name ?? vendor?.bank_name ?? '',
      branch_name: b.branch_name ?? vendor?.bank_branch ?? '',
      account_holder_name: b.account_holder_name ?? vendor?.account_holder_name ?? '',
      account_number: b.account_number ?? vendor?.account_number ?? '',
    };
  }, [vendor]);

  const [name, setName] = useState(vendor?.name || '');
  const [tradeName, setTradeName] = useState(vendor?.trade_name || vendor?.name || '');
  const [contactPerson, setContactPerson] = useState(vendor?.contact_person || '');
  const [phone, setPhone] = useState(vendor?.phone || '');
  const [phone2, setPhone2] = useState(vendor?.phone2 || '');
  const [email, setEmail] = useState(vendor?.email || '');
  const [vendorType, setVendorType] = useState(vendor?.vendor_type || 'E-Commerce / Online Store');
  const [vendorCategory, setVendorCategory] = useState(vendor?.vendor_category || 'General Merchandise');
  const [panVatNumber, setPanVatNumber] = useState(vendor?.pan_vat_number || vendor?.pan || '');
  const [isVatRegistered, setIsVatRegistered] = useState(Boolean(vendor?.is_vat_registered));
  const [codPayoutSchedule, setCodPayoutSchedule] = useState(vendor?.cod_payout_schedule || 'WEEKLY');
  const [address, setAddress] = useState(initialAddr);
  const [bankDetails, setBankDetails] = useState(initialBank);
  const [newPassword, setNewPassword] = useState('');
  const [reason, setReason] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const activeVendorTypeOptions = (vendorTypes || []).filter((vt) => (vt.status || 'active') === 'active');
  const activeVendorCategoryOptions = (vendorCategories || []).filter((vc) => (vc.status || 'active') === 'active');

  // Compute exact diff of changed fields vs current verified vendor values
  const proposedChanges = useMemo(() => {
    const diff = {};
    const check = (key, nextVal, prevVal) => {
      const n = typeof nextVal === 'string' ? nextVal.trim() : nextVal;
      const p = typeof prevVal === 'string' ? prevVal.trim() : prevVal;
      if (String(n ?? '') !== String(p ?? '')) {
        diff[key] = n;
      }
    };

    check('name', name, vendor?.name || '');
    check('trade_name', tradeName, vendor?.trade_name || vendor?.name || '');
    check('contact_person', contactPerson, vendor?.contact_person || '');
    check('phone', phone, vendor?.phone || '');
    check('phone2', phone2, vendor?.phone2 || '');
    check('email', email, vendor?.email || '');
    check('vendor_type', vendorType, vendor?.vendor_type || 'E-Commerce / Online Store');
    check('vendor_category', vendorCategory, vendor?.vendor_category || 'General Merchandise');
    check('pan_vat_number', panVatNumber, vendor?.pan_vat_number || vendor?.pan || '');
    if (Boolean(isVatRegistered) !== Boolean(vendor?.is_vat_registered)) {
      diff.is_vat_registered = Boolean(isVatRegistered);
    }
    check('cod_payout_schedule', codPayoutSchedule, vendor?.cod_payout_schedule || 'WEEKLY');

    check('province', address?.province || '', initialAddr.province || '');
    check('district', address?.district || '', initialAddr.district || '');
    check('municipality', address?.municipality || '', initialAddr.municipality || '');
    check('ward', address?.ward || '', initialAddr.ward || '');
    check('tole', address?.tole || '', initialAddr.tole || '');

    check('bank_name', bankDetails?.bank_name || '', initialBank.bank_name || '');
    check('bank_branch', bankDetails?.branch_name || '', initialBank.branch_name || '');
    check('account_holder_name', bankDetails?.account_holder_name || '', initialBank.account_holder_name || '');
    check('account_number', bankDetails?.account_number || '', initialBank.account_number || '');

    if (newPassword.trim()) {
      diff.password = newPassword.trim();
    }

    return diff;
  }, [
    name, tradeName, contactPerson, phone, phone2, email,
    vendorType, vendorCategory, panVatNumber, isVatRegistered, codPayoutSchedule,
    address, bankDetails, newPassword, vendor, initialAddr, initialBank,
  ]);

  const changedKeys = Object.keys(proposedChanges);

  // If a pending request already exists for this vendor, show its read-only summary
  if (existingPendingRequest) {
    const pChanges = existingPendingRequest.proposed_changes || {};
    const snap = existingPendingRequest.current_snapshot || {};
    const keys = Object.keys(pChanges);
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '13px' }}>
        <div
          style={{
            padding: '12px 14px',
            borderRadius: '10px',
            background: '#fffbeb',
            border: '1px solid #fcd34d',
            color: '#92400e',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
          }}
        >
          <Clock size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
          <div>
            <div style={{ fontWeight: 800 }}>Edit Request Pending Admin Approval</div>
            <div style={{ fontSize: '12px', marginTop: '3px' }}>
              Submitted on <strong>{fmtDate(existingPendingRequest.created_at)}</strong> by{' '}
              <strong>{existingPendingRequest.requested_by || currentBranch?.name}</strong>. Head Office Admin will review and apply your requested changes.
            </div>
          </div>
        </div>

        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 14px' }}>
          <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '4px' }}>
            Reason Provided
          </div>
          <div style={{ color: '#0f172a', fontWeight: 600 }}>{existingPendingRequest.reason}</div>
        </div>

        <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', overflow: 'hidden' }}>
          <div style={{ padding: '9px 14px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', fontSize: '11.5px', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>
            Requested Field Changes ({keys.length})
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
            <thead>
              <tr style={{ background: '#ffffff', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#64748b', fontSize: '11px' }}>
                <th style={{ padding: '8px 12px' }}>Field</th>
                <th style={{ padding: '8px 12px' }}>Current Value</th>
                <th style={{ padding: '8px 12px' }}>Requested Value</th>
              </tr>
            </thead>
            <tbody>
              {keys.map((k) => (
                <tr key={k} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '8px 12px', fontWeight: 700, color: '#334155' }}>
                    {VENDOR_EDIT_FIELD_LABELS[k] || k}
                  </td>
                  <td style={{ padding: '8px 12px', color: '#64748b' }}>{formatFieldValue(k, snap[k])}</td>
                  <td style={{ padding: '8px 12px', color: '#dc2626', fontWeight: 700 }}>
                    {formatFieldValue(k, pChanges[k])}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '8px 18px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#334155',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Business name cannot be empty.');
      return;
    }
    if (!isValidMobile(phone)) {
      setError('Primary phone must be a valid 10-digit mobile number starting with 9.');
      return;
    }
    if (phone2 && !isValidMobile(phone2)) {
      setError('Alternative phone must be 10 digits starting with 9, or left blank.');
      return;
    }
    if (email && !isValidEmail(email)) {
      setError('Enter a valid email address, or leave it blank.');
      return;
    }
    if (changedKeys.length === 0) {
      setError('Please modify at least one field before submitting an edit request to Admin.');
      return;
    }
    if (!reason.trim() || reason.trim().length < 5) {
      setError('Please explain why this verified vendor account needs to be edited (at least 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await d1Api.createVendorEditRequest({
        company_id: companyId,
        vendor_id: Number(vendor.id),
        branch_id: Number(currentBranch.id),
        branch_name: currentBranch.name,
        requested_by: requestedBy || currentBranch.name,
        reason: reason.trim(),
        proposed_changes: proposedChanges,
      });
      if (!res?.success) {
        setError(res?.error || 'Failed to submit edit request.');
        return;
      }
      if (onSubmitted) onSubmitted(res.request);
      if (onClose) onClose();
    } catch (err) {
      setError(err?.message || 'Network error while submitting edit request.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle = {
    width: '100%',
    height: '38px',
    padding: '0 10px',
    borderRadius: '7px',
    border: '1px solid #cbd5e1',
    fontSize: '13px',
    background: '#ffffff',
    color: '#0f172a',
    boxSizing: 'border-box',
  };

  const labelStyle = {
    display: 'block',
    fontSize: '11.5px',
    fontWeight: 700,
    color: '#475569',
    marginBottom: '4px',
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '13px' }}>
      {/* Lock Info Banner */}
      <div
        style={{
          padding: '12px 14px',
          borderRadius: '10px',
          background: '#fef2f2',
          border: '1px solid #fecaca',
          color: '#991b1b',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '10px',
        }}
      >
        <Lock size={17} color="#dc2626" style={{ flexShrink: 0, marginTop: '2px' }} />
        <div>
          <div style={{ fontWeight: 800, fontSize: '13px' }}>
            Verified Vendor Account — Direct Branch Editing Locked
          </div>
          <div style={{ fontSize: '12px', marginTop: '2px', lineHeight: 1.45 }}>
            <strong>{vendor?.name}</strong> ({vendor?.vendor_id || `VND-${vendor?.id}`}) has been verified by Head Office Admin. Modify only the fields that need updating below and submit an <strong>Edit Request to Admin</strong>. Changes will apply automatically once approved.
          </div>
        </div>
      </div>

      {error && (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: '8px',
            background: '#fef2f2',
            border: '1px solid #fca5a5',
            color: '#b91c1c',
            fontSize: '12.5px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <AlertCircle size={15} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      {/* Business & Contact Details */}
      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px' }}>
        <div style={{ fontSize: '11.5px', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Store size={14} color="#dc2626" /> Business &amp; Contact Information
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
          <div>
            <label style={labelStyle}>Business Name *</label>
            <input style={inputStyle} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label style={labelStyle}>Trade / Legal Name</label>
            <input style={inputStyle} value={tradeName} onChange={(e) => setTradeName(e.target.value)} />
          </div>
          <div>
            <label style={labelStyle}>Contact Person</label>
            <input style={inputStyle} value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} />
          </div>
          <div>
            <label style={labelStyle}>Primary Phone (Login) *</label>
            <input style={inputStyle} value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={10} />
          </div>
          <div>
            <label style={labelStyle}>Alternative Phone</label>
            <input style={inputStyle} value={phone2} onChange={(e) => setPhone2(e.target.value)} maxLength={10} />
          </div>
          <div>
            <label style={labelStyle}>Email Address</label>
            <input style={inputStyle} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label style={labelStyle}>Vendor Type</label>
            <select style={inputStyle} value={vendorType} onChange={(e) => setVendorType(e.target.value)}>
              {(activeVendorTypeOptions.length > 0
                ? activeVendorTypeOptions
                : [{ name: 'E-Commerce / Online Store' }, { name: 'Retail Shop' }, { name: 'Wholesale / Distributor' }]
              ).map((vt) => (
                <option key={vt.id || vt.name} value={vt.name}>{vt.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={labelStyle}>Business Category</label>
            <select style={inputStyle} value={vendorCategory} onChange={(e) => setVendorCategory(e.target.value)}>
              {(activeVendorCategoryOptions.length > 0
                ? activeVendorCategoryOptions
                : [{ name: 'General Merchandise' }, { name: 'Fashion & Clothing' }, { name: 'Electronics & Gadgets' }]
              ).map((vc) => (
                <option key={vc.id || vc.name} value={vc.name}>{vc.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={labelStyle}>PAN / VAT Number</label>
            <input style={inputStyle} value={panVatNumber} onChange={(e) => setPanVatNumber(e.target.value)} />
          </div>
          <div>
            <label style={labelStyle}>COD Payout Schedule</label>
            <select style={inputStyle} value={codPayoutSchedule} onChange={(e) => setCodPayoutSchedule(e.target.value)}>
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
              <option value="BIWEEKLY">Bi-Weekly</option>
              <option value="MONTHLY">Monthly</option>
            </select>
          </div>
          <div>
            <label style={labelStyle}>Request Password Reset (Optional)</label>
            <input
              style={inputStyle}
              type="password"
              placeholder="Leave blank to keep unchanged"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', paddingTop: '18px' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '12.5px', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={isVatRegistered}
                onChange={(e) => setIsVatRegistered(e.target.checked)}
              />
              <span>VAT Registered Business</span>
            </label>
          </div>
        </div>
      </div>

      {/* Address */}
      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px' }}>
        <div style={{ fontSize: '11.5px', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <MapPin size={14} color="#dc2626" /> Pickup / Business Address
        </div>
        <AddressFields value={address} onChange={setAddress} />
      </div>

      {/* Bank Details */}
      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px' }}>
        <div style={{ fontSize: '11.5px', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Building2 size={14} color="#dc2626" /> Bank Details (COD Settlement)
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px' }}>
          <div>
            <label style={labelStyle}>Bank Name</label>
            <input
              style={inputStyle}
              value={bankDetails.bank_name || ''}
              onChange={(e) => setBankDetails((prev) => ({ ...prev, bank_name: e.target.value }))}
            />
          </div>
          <div>
            <label style={labelStyle}>Bank Branch</label>
            <input
              style={inputStyle}
              value={bankDetails.branch_name || ''}
              onChange={(e) => setBankDetails((prev) => ({ ...prev, branch_name: e.target.value }))}
            />
          </div>
          <div>
            <label style={labelStyle}>Account Holder Name</label>
            <input
              style={inputStyle}
              value={bankDetails.account_holder_name || ''}
              onChange={(e) => setBankDetails((prev) => ({ ...prev, account_holder_name: e.target.value }))}
            />
          </div>
          <div>
            <label style={labelStyle}>Account Number</label>
            <input
              style={inputStyle}
              value={bankDetails.account_number || ''}
              onChange={(e) => setBankDetails((prev) => ({ ...prev, account_number: e.target.value }))}
            />
          </div>
        </div>
      </div>

      {/* Live Modified Fields Preview */}
      {changedKeys.length > 0 && (
        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '10px', padding: '10px 14px' }}>
          <div style={{ fontSize: '12px', fontWeight: 800, color: '#166534', marginBottom: '6px' }}>
            {changedKeys.length} Field{changedKeys.length > 1 ? 's' : ''} Modified for Admin Approval:
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {changedKeys.map((k) => (
              <span
                key={k}
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '3px 8px',
                  borderRadius: '999px',
                  background: '#ffffff',
                  border: '1px solid #86efac',
                  color: '#15803d',
                }}
              >
                {VENDOR_EDIT_FIELD_LABELS[k] || k}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Reason for Edit Request */}
      <div>
        <label style={{ ...labelStyle, color: '#0f172a', fontSize: '12.5px' }}>
          Reason for Requesting Edit to Admin <span style={{ color: '#dc2626' }}>*</span>
        </label>
        <textarea
          rows={3}
          required
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Explain clearly why this verified vendor's details need updating (e.g., Vendor changed bank account / updated phone number / corrected business address)..."
          style={{
            width: '100%',
            padding: '10px 12px',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            fontSize: '13px',
            resize: 'vertical',
            boxSizing: 'border-box',
          }}
        />
      </div>

      {/* Footer Actions */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '6px' }}>
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          style={{
            padding: '9px 16px',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            color: '#475569',
            fontWeight: 700,
            fontSize: '13px',
            cursor: 'pointer',
          }}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting || changedKeys.length === 0}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            padding: '9px 18px',
            borderRadius: '8px',
            border: 'none',
            background: submitting || changedKeys.length === 0 ? '#94a3b8' : '#dc2626',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: '13px',
            cursor: submitting || changedKeys.length === 0 ? 'not-allowed' : 'pointer',
          }}
        >
          {submitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
          <span>{submitting ? 'Submitting...' : 'Submit Edit Request to Admin'}</span>
        </button>
      </div>
    </form>
  );
}

/**
 * Admin Portal Modal: Review, Approve & Apply, or Reject Branch Vendor Edit Requests
 */
export function AdminVendorEditRequestsModal({
  companyId = 1,
  initialRequests = [],
  reviewedBy = 'Super Administrator',
  onRefresh,
  onVendorUpdated,
  onClose,
}) {
  const [items, setItems] = useState(initialRequests);
  const [filterStatus, setFilterStatus] = useState('pending');
  const [remarksMap, setRemarksMap] = useState({});
  const [processingId, setProcessingId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const reloadLocal = async () => {
    const res = await d1Api.getVendorEditRequests({ companyId });
    if (res?.success && Array.isArray(res.requests)) {
      setItems(res.requests);
    }
    if (onRefresh) await onRefresh();
  };

  const filtered = useMemo(() => {
    if (filterStatus === 'all') return items;
    return (items || []).filter((r) => r.status === filterStatus);
  }, [items, filterStatus]);

  const counts = useMemo(() => ({
    all: items.length,
    pending: items.filter((r) => r.status === 'pending').length,
    approved: items.filter((r) => r.status === 'approved').length,
    rejected: items.filter((r) => r.status === 'rejected').length,
  }), [items]);

  const handleReview = async (req, action) => {
    const label = action === 'approve'
      ? `Approve this edit request and immediately update "${req.vendor_name}" in Cloudflare D1?`
      : `Reject this edit request from ${req.branch_name} for "${req.vendor_name}"?`;
    if (!window.confirm(label)) return;

    setProcessingId(req.id);
    setFeedback(null);
    try {
      const res = await d1Api.reviewVendorEditRequest(req.id, {
        action,
        admin_remarks: (remarksMap[req.id] || '').trim(),
        reviewed_by: reviewedBy,
      });
      if (!res?.success) {
        setFeedback({ type: 'error', text: res?.error || 'Failed to process edit request.' });
        return;
      }
      setFeedback({
        type: 'success',
        text: res.message || (action === 'approve' ? 'Approved and vendor updated!' : 'Request rejected.'),
      });
      await reloadLocal();
      if (action === 'approve' && onVendorUpdated) await onVendorUpdated();
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Network error while reviewing request.' });
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '13px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {[
            { key: 'pending', label: `Pending (${counts.pending})` },
            { key: 'approved', label: `Approved (${counts.approved})` },
            { key: 'rejected', label: `Rejected (${counts.rejected})` },
            { key: 'all', label: `All (${counts.all})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterStatus(tab.key)}
              style={{
                padding: '6px 12px',
                borderRadius: '999px',
                border: filterStatus === tab.key ? '1px solid #dc2626' : '1px solid #cbd5e1',
                background: filterStatus === tab.key ? '#dc2626' : '#ffffff',
                color: filterStatus === tab.key ? '#ffffff' : '#334155',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          style={{
            padding: '6px 12px',
            borderRadius: '7px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            color: '#475569',
            fontWeight: 600,
            fontSize: '12px',
            cursor: 'pointer',
          }}
        >
          Close
        </button>
      </div>

      {feedback && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '8px',
            background: feedback.type === 'error' ? '#fef2f2' : '#f0fdf4',
            border: `1px solid ${feedback.type === 'error' ? '#fca5a5' : '#86efac'}`,
            color: feedback.type === 'error' ? '#b91c1c' : '#15803d',
            fontWeight: 700,
            fontSize: '12.5px',
          }}
        >
          {feedback.text}
        </div>
      )}

      {filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '36px 16px', color: '#64748b', background: '#f8fafc', borderRadius: '10px', border: '1px dashed #cbd5e1' }}>
          <ShieldCheck size={34} color="#cbd5e1" style={{ margin: '0 auto 8px', display: 'block' }} />
          <div style={{ fontWeight: 700, color: '#334155' }}>No {filterStatus === 'all' ? '' : filterStatus} vendor edit requests.</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: '68vh', overflowY: 'auto', paddingRight: '2px' }}>
          {filtered.map((req) => {
            const changes = req.proposed_changes || {};
            const snap = req.current_snapshot || {};
            const changedKeys = Object.keys(changes);
            const isPending = req.status === 'pending';
            const isBusy = processingId === req.id;

            return (
              <div
                key={req.id}
                style={{
                  border: `1px solid ${isPending ? '#fecaca' : '#e2e8f0'}`,
                  borderRadius: '12px',
                  background: '#ffffff',
                  overflow: 'hidden',
                  boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)',
                }}
              >
                {/* Request Header */}
                <div
                  style={{
                    padding: '12px 16px',
                    background: isPending ? '#fef2f2' : '#f8fafc',
                    borderBottom: '1px solid #e2e8f0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '8px',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <FileEdit size={15} color="#dc2626" />
                      <strong style={{ fontSize: '14px', color: '#0f172a' }}>{req.vendor_name}</strong>
                      <span style={{ fontFamily: 'monospace', fontSize: '11.5px', color: '#64748b', fontWeight: 700 }}>
                        ({req.vendor_code || `VND-${req.vendor_id}`})
                      </span>
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '3px' }}>
                      Requested by <strong>{req.branch_name}</strong> ({req.requested_by || 'Branch'}) · {fmtDate(req.created_at)}
                    </div>
                  </div>
                  <span
                    style={{
                      padding: '3px 10px',
                      borderRadius: '999px',
                      fontSize: '11px',
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      background: req.status === 'approved' ? '#dcfce7' : req.status === 'rejected' ? '#fee2e2' : '#fef3c7',
                      color: req.status === 'approved' ? '#15803d' : req.status === 'rejected' ? '#b91c1c' : '#b45309',
                    }}
                  >
                    {req.status}
                  </span>
                </div>

                {/* Reason + Diff Table */}
                <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ fontSize: '12.5px', color: '#334155', background: '#f8fafc', padding: '8px 12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <span style={{ fontWeight: 700, color: '#64748b' }}>Branch Reason: </span>
                    <span style={{ fontWeight: 600, color: '#0f172a' }}>{req.reason}</span>
                  </div>

                  <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                      <thead>
                        <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#64748b', textAlign: 'left', fontSize: '11px' }}>
                          <th style={{ padding: '7px 10px' }}>Field</th>
                          <th style={{ padding: '7px 10px' }}>Current (Verified)</th>
                          <th style={{ padding: '7px 10px' }}>Requested Change</th>
                        </tr>
                      </thead>
                      <tbody>
                        {changedKeys.map((k) => (
                          <tr key={k} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '7px 10px', fontWeight: 700, color: '#334155' }}>
                              {VENDOR_EDIT_FIELD_LABELS[k] || k}
                            </td>
                            <td style={{ padding: '7px 10px', color: '#64748b' }}>
                              {formatFieldValue(k, snap[k])}
                            </td>
                            <td style={{ padding: '7px 10px', color: '#dc2626', fontWeight: 700 }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                                <ArrowRight size={12} color="#dc2626" />
                                {formatFieldValue(k, changes[k])}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {isPending ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', paddingTop: '4px' }}>
                      <input
                        type="text"
                        placeholder="Optional Admin remarks (e.g., Verified via phone call / Approved)..."
                        value={remarksMap[req.id] || ''}
                        onChange={(e) => setRemarksMap((prev) => ({ ...prev, [req.id]: e.target.value }))}
                        style={{
                          flex: '1 1 220px',
                          height: '36px',
                          padding: '0 10px',
                          borderRadius: '7px',
                          border: '1px solid #cbd5e1',
                          fontSize: '12.5px',
                        }}
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleReview(req, 'approve')}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '8px 14px',
                          borderRadius: '7px',
                          border: 'none',
                          background: '#16a34a',
                          color: '#ffffff',
                          fontWeight: 700,
                          fontSize: '12.5px',
                          cursor: isBusy ? 'not-allowed' : 'pointer',
                        }}
                      >
                        {isBusy ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={14} />}
                        <span>Approve &amp; Apply</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleReview(req, 'reject')}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '8px 14px',
                          borderRadius: '7px',
                          border: '1px solid #fca5a5',
                          background: '#ffffff',
                          color: '#dc2626',
                          fontWeight: 700,
                          fontSize: '12.5px',
                          cursor: isBusy ? 'not-allowed' : 'pointer',
                        }}
                      >
                        <XCircle size={14} />
                        <span>Reject</span>
                      </button>
                    </div>
                  ) : (
                    <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                      Reviewed by <strong>{req.reviewed_by || 'Admin'}</strong>
                      {req.reviewed_at ? ` · ${fmtDate(req.reviewed_at)}` : ''}
                      {req.admin_remarks ? ` — "${req.admin_remarks}"` : ''}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
