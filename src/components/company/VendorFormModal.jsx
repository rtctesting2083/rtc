import React, { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { useCompany } from '../../context/CompanyContext';
import { useModal } from '../../context/ModalContext';
import { AddressFields } from '../common/AddressFields';
import { DocumentUpload } from '../common/DocumentUpload';
import { SearchableBranchFilter } from '../common/SearchableBranchFilter';
import { isValidMobile, isValidEmail, emptyAddress } from '../../utils/helpers';
import { VENDOR_DOCUMENTS } from '../../utils/constants';

export function VendorFormModal({
  initialVendor = null,
  defaultBranchId = null,
  lockedBranch = false,
  actorPortal = 'admin',
  onDone = null,
  onClose = null,
  isRegistration = false,
}) {
  const { customers = [], branches = [], vendorTypes = [], vendorCategories = [], addCustomer, updateCustomer } = useCompany();
  const modalCtx = useModal();
  const handleClose = () => {
    if (onClose) onClose();
    else if (modalCtx?.closeModal) modalCtx.closeModal();
  };

  const isEditing = Boolean(initialVendor && initialVendor.id);

  const [name, setName] = useState(initialVendor?.name || '');
  const [phone, setPhone] = useState(initialVendor?.phone || '');
  const [phone2, setPhone2] = useState(initialVendor?.phone2 || '');
  const [password, setPassword] = useState(initialVendor?.password || '');
  const [email, setEmail] = useState(initialVendor?.email || '');
  const [contactPerson, setContactPerson] = useState(initialVendor?.contact_person || '');
  const [vendorType, setVendorType] = useState(initialVendor?.vendor_type || 'E-Commerce / Online Store');
  const [vendorCategory, setVendorCategory] = useState(initialVendor?.vendor_category || 'General Merchandise');
  const [branchId, setBranchId] = useState(initialVendor?.branch_id || defaultBranchId || '');
  const [address, setAddress] = useState(initialVendor?.address || emptyAddress());
  const [tradeName, setTradeName] = useState(initialVendor?.trade_name || initialVendor?.name || '');
  const [panVatNumber, setPanVatNumber] = useState(initialVendor?.pan_vat_number || initialVendor?.pan || '');
  const [isVatRegistered, setIsVatRegistered] = useState(Boolean(initialVendor?.is_vat_registered));
  const [codPayoutSchedule, setCodPayoutSchedule] = useState(initialVendor?.cod_payout_schedule || 'WEEKLY');
  const [bankDetails, setBankDetails] = useState(
    initialVendor?.bank_details || { bank_name: '', branch_name: '', account_holder_name: '', account_number: '' }
  );
  const [verified, setVerified] = useState(
    Boolean(initialVendor?.verified === true || initialVendor?.verification_status === 'verified')
  );
  const [documents, setDocuments] = useState(() => {
    const rawDocs = initialVendor?.documents || {};
    const safeDocs = {};
    if (rawDocs && typeof rawDocs === 'object') {
      Object.keys(rawDocs).forEach((k) => {
        if (rawDocs[k]) {
          safeDocs[k] = rawDocs[k];
        }
      });
    }
    return safeDocs;
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const activeVendorTypeOptions = (vendorTypes || []).filter((vt) => (vt.status || 'active') === 'active');
  const activeVendorCategoryOptions = (vendorCategories || []).filter((vc) => (vc.status || 'active') === 'active');

  const handleBankChange = (field, val) => {
    setBankDetails((prev) => ({ ...prev, [field]: val }));
  };

  const handleDocChange = (key, docObj) => {
    setDocuments((prev) => ({ ...prev, [key]: docObj }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) { setError('Enter a business name.'); return; }
    if (!isValidMobile(phone)) { setError('Enter a valid 10-digit primary phone number starting with 9.'); return; }
    if (phone2 && !isValidMobile(phone2)) { setError('Alternative phone number must be 10 digits starting with 9, or left blank.'); return; }
    if (email && !isValidEmail(email)) { setError('Enter a valid email address, or leave it blank.'); return; }
    if (!password) { setError('Enter an initial login password.'); return; }

    // Duplicate check
    const existing = customers.find(
      (c) => c.phone === phone.trim() && (!isEditing || Number(c.id) !== Number(initialVendor.id))
    );
    if (existing) {
      setError('Another vendor is already registered with this phone number.');
      return;
    }

    const isAutoVerified = isRegistration ? false : verified;

    // Safely resolve branch_id whether branchId is an ID or branch name
    let resolvedBranchId = null;
    if (branchId !== '' && branchId !== null && branchId !== undefined && branchId !== 'all') {
      const numId = Number(branchId);
      if (!Number.isNaN(numId) && numId > 0) {
        resolvedBranchId = numId;
      } else {
        const matchedBranch = (branches || []).find(
          (b) =>
            b &&
            (String(b.id) === String(branchId) ||
              (b.name || '').toLowerCase().trim() === String(branchId).toLowerCase().trim())
        );
        if (matchedBranch?.id) {
          resolvedBranchId = Number(matchedBranch.id);
        }
      }
    }

    const payload = {
      name: name.trim(),
      trade_name: tradeName.trim() || name.trim(),
      pan_vat_number: panVatNumber.trim(),
      is_vat_registered: isVatRegistered,
      cod_payout_schedule: codPayoutSchedule,
      bank_account_holder: bankDetails.account_holder_name || '',
      phone: phone.trim(),
      phone2: phone2.trim(),
      password,
      email: email.trim(),
      contact_person: contactPerson.trim(),
      vendor_type: vendorType,
      vendor_category: vendorCategory,
      branch_id: resolvedBranchId,
      address,
      bank_details: bankDetails,
      documents,
      verified: isAutoVerified,
      verification_status: isAutoVerified ? 'verified' : 'unverified',
      status: isAutoVerified ? 'active' : 'unverified',
      ...(actorPortal ? { actor_portal: actorPortal } : {}),
    };

    if (isEditing && actorPortal === 'branch' && (initialVendor?.verified === true || initialVendor?.verified === 1) && initialVendor?.verification_status === 'verified') {
      setError('This vendor account has been verified by Admin and cannot be edited directly by the branch. Please submit an Edit Request to Admin.');
      return;
    }

    setSaving(true);
    try {
      if (isEditing) {
        const res = await updateCustomer(initialVendor.id, payload);
        if (res && res.success === false) {
          setError(res.error || 'Failed to save vendor changes to database.');
          setSaving(false);
          return;
        }
      } else {
        await addCustomer(payload);
      }

      if (handleClose) handleClose();
      if (onDone) onDone(payload);
    } catch (err) {
      setError(err?.message || 'Failed to save vendor changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = {
    width: '100%',
    height: '40px',
    padding: '0 12px',
    borderRadius: '7px',
    border: '1px solid #cbd5e1',
    background: '#ffffff',
    fontSize: '13px',
    color: '#0f172a',
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
  };

  const labelStyle = {
    display: 'block',
    fontSize: '12px',
    fontWeight: 700,
    color: '#334155',
    marginBottom: '5px',
  };

  const sectionCardStyle = {
    background: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '10px',
    padding: '16px 18px',
    marginBottom: '16px',
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.02)',
  };

  const sectionHeaderStyle = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: '10px',
    marginBottom: '14px',
    borderBottom: '1px solid #f1f5f9',
  };

  return (
    <form onSubmit={handleSubmit} style={{ width: '100%' }}>
      {/* ── Section 1: Business & Login Credentials ── */}
      <div style={sectionCardStyle}>
        <div style={sectionHeaderStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '15px' }}>🏢</span>
            <span style={{ fontSize: '12.5px', fontWeight: 800, color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
              Business & Account Details
            </span>
          </div>
          <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 500 }}>
            Mandatory Credentials (*)
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
          {/* Business Name */}
          <div>
            <label style={labelStyle}>
              Registered Business Name <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <input
              style={inputStyle}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Kathmandu Valley Traders Pvt. Ltd."
              required
            />
          </div>

          {/* Trade / Brand Name */}
          <div>
            <label style={labelStyle}>
              Trade / Store Name <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 400 }}>(Display Name)</span>
            </label>
            <input
              style={inputStyle}
              value={tradeName}
              onChange={(e) => setTradeName(e.target.value)}
              placeholder="e.g. KVT Fashion Store"
            />
          </div>

          {/* PAN / VAT Number */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '5px' }}>
              <label style={{ ...labelStyle, marginBottom: 0 }}>
                PAN / VAT Number (9 Digits)
              </label>
              <a
                href="https://ird.gov.np/pan-search/"
                target="_blank"
                rel="noopener noreferrer"
                title="Verify PAN / VAT on IRD Portal"
                aria-label="Verify PAN / VAT on IRD Portal"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '22px',
                  height: '22px',
                  borderRadius: '6px',
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  color: '#2563eb',
                  textDecoration: 'none',
                  cursor: 'pointer',
                  transition: 'background 0.15s ease, color 0.15s ease',
                  flexShrink: 0,
                }}
              >
                <ExternalLink size={13} strokeWidth={2.25} />
              </a>
            </div>
            <input
              style={inputStyle}
              value={panVatNumber}
              onChange={(e) => setPanVatNumber(e.target.value)}
              placeholder="e.g. 601234567"
              maxLength={15}
            />
          </div>

          {/* VAT Registered Checkbox */}
          <div style={{ display: 'flex', alignItems: 'center', marginTop: '22px' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12.5px', fontWeight: 600, color: '#1e293b' }}>
              <input
                type="checkbox"
                checked={isVatRegistered}
                onChange={(e) => setIsVatRegistered(e.target.checked)}
                style={{ width: '16px', height: '16px', cursor: 'pointer' }}
              />
              <span>VAT Registered Merchant (IRD Tax Compliance)</span>
            </label>
          </div>

          {/* Login Phone */}
          <div>
            <label style={labelStyle}>
              Login Mobile Number (10 digits) <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <input
              style={inputStyle}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="98XXXXXXXX"
              maxLength={10}
              required
            />
          </div>

          {/* Alternative Phone */}
          <div>
            <label style={labelStyle}>
              Alternative Phone <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 400 }}>(Optional)</span>
            </label>
            <input
              style={inputStyle}
              value={phone2}
              onChange={(e) => setPhone2(e.target.value)}
              placeholder="98XXXXXXXX"
              maxLength={10}
            />
          </div>

          {/* Password */}
          <div>
            <label style={labelStyle}>
              Account Password <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <input
              style={inputStyle}
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter initial login password"
              required
            />
          </div>

          {/* Email */}
          <div>
            <label style={labelStyle}>
              Email Address <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 400 }}>(Optional)</span>
            </label>
            <input
              style={inputStyle}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="vendor@example.com"
            />
          </div>

          {/* Contact Person */}
          <div>
            <label style={labelStyle}>
              Contact Person Full Name
            </label>
            <input
              style={inputStyle}
              value={contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
              placeholder="e.g. Sujan Shrestha"
            />
          </div>

          {/* Primary / Origin Branch */}
          <div>
            <label style={labelStyle}>
              Assigned Origin Branch / Hub
            </label>
            <SearchableBranchFilter
              value={branchId}
              valueKey="id"
              onChange={(val) => setBranchId(val === 'all' || val === null || val === undefined ? '' : val)}
              branches={(branches || []).filter((b) => b && b.status !== 'inactive' && b.status !== 'disabled')}
              showAllOption={true}
              allLabel="No specific branch (Select nearest hub)"
              allValue=""
              placeholder="Select Assigned Hub..."
              disabled={lockedBranch}
              height="38px"
            />
          </div>

          {/* Vendor Type */}
          <div>
            <label style={labelStyle}>
              Vendor Type <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <select
              style={inputStyle}
              value={vendorType}
              onChange={(e) => setVendorType(e.target.value)}
              required
            >
              {vendorType && !activeVendorTypeOptions.some((vt) => vt.name === vendorType) && (
                <option value={vendorType}>{vendorType}</option>
              )}
              {activeVendorTypeOptions.map((vt) => (
                <option key={vt.id} value={vt.name}>
                  {vt.name}
                </option>
              ))}
            </select>
          </div>

          {/* Vendor Category */}
          <div>
            <label style={labelStyle}>
              Product / Business Category <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <select
              style={inputStyle}
              value={vendorCategory}
              onChange={(e) => setVendorCategory(e.target.value)}
              required
            >
              {vendorCategory && !activeVendorCategoryOptions.some((vc) => vc.name === vendorCategory) && (
                <option value={vendorCategory}>{vendorCategory}</option>
              )}
              {activeVendorCategoryOptions.map((vc) => (
                <option key={vc.id} value={vc.name}>
                  {vc.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* ── Section 2: Store / Warehouse Address ── */}
      <div style={sectionCardStyle}>
        <div style={sectionHeaderStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '15px' }}>📍</span>
            <span style={{ fontSize: '12.5px', fontWeight: 800, color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
              Store & Pickup Location (Nepal Address)
            </span>
          </div>
          <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 500 }}>
            Riders collect orders from here
          </span>
        </div>
        <AddressFields value={address} onChange={setAddress} />
      </div>

      {/* ── Section 3: Bank Details for COD Remittance ── */}
      <div style={sectionCardStyle}>
        <div style={sectionHeaderStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '15px' }}>🏦</span>
            <span style={{ fontSize: '12.5px', fontWeight: 800, color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
              Bank Details (for COD Settlement)
            </span>
          </div>
          <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 500 }}>
            Direct weekly/daily remittance
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
          <div>
            <label style={labelStyle}>Bank Name</label>
            <input
              style={inputStyle}
              value={bankDetails.bank_name || ''}
              onChange={(e) => handleBankChange('bank_name', e.target.value)}
              placeholder="e.g. Nabil Bank Ltd."
            />
          </div>
          <div>
            <label style={labelStyle}>Bank Branch</label>
            <input
              style={inputStyle}
              value={bankDetails.branch_name || ''}
              onChange={(e) => handleBankChange('branch_name', e.target.value)}
              placeholder="e.g. Butwal Branch"
            />
          </div>
          <div>
            <label style={labelStyle}>Account Holder Name</label>
            <input
              style={inputStyle}
              value={bankDetails.account_holder_name || ''}
              onChange={(e) => handleBankChange('account_holder_name', e.target.value)}
              placeholder="Exact name in bank account"
            />
          </div>
          <div>
            <label style={labelStyle}>Bank Account Number</label>
            <input
              style={inputStyle}
              value={bankDetails.account_number || ''}
              onChange={(e) => handleBankChange('account_number', e.target.value)}
              placeholder="Bank account number"
            />
          </div>
          <div>
            <label style={labelStyle}>COD Settlement Payout Cycle</label>
            <select
              style={inputStyle}
              value={codPayoutSchedule}
              onChange={(e) => setCodPayoutSchedule(e.target.value)}
            >
              <option value="DAILY">Daily (Immediate Day-End Payout)</option>
              <option value="TWICE_WEEKLY">Twice a Week (Tuesday & Friday)</option>
              <option value="WEEKLY">Weekly (Every Sunday)</option>
              <option value="BI_WEEKLY">Bi-Weekly (Every 15 Days)</option>
              <option value="MONTHLY">Monthly (Month End)</option>
            </select>
          </div>
        </div>
      </div>

      {/* ── Section 4: Documents & KYC Verification ── */}
      <div style={sectionCardStyle}>
        <div style={sectionHeaderStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '15px' }}>📁</span>
            <span style={{ fontSize: '12.5px', fontWeight: 800, color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
              Documents & KYC Verification
            </span>
          </div>
          <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 500 }}>
            PDF, JPG or PNG
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '12px' }}>
          {VENDOR_DOCUMENTS.map((doc) => (
            <DocumentUpload
              key={doc.key}
              label={doc.label}
              docKey={doc.key}
              value={documents?.[doc.key] || {}}
              onChange={(newDoc) => handleDocChange(doc.key, newDoc)}
            />
          ))}
        </div>
      </div>

      {!isRegistration && (
        <div style={{ padding: '14px 16px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', marginBottom: '16px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', margin: 0, fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>
            <input
              type="checkbox"
              checked={verified}
              onChange={(e) => setVerified(e.target.checked)}
              style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#16a34a' }}
            />
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              Verify Merchant Account Immediately (Super Admin / Hub Manager Approval)
            </span>
          </label>
          <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px', marginLeft: '28px' }}>
            When verified, the merchant can immediately book delivery orders, request parcel pickups, and deposit wallet funds.
          </div>
        </div>
      )}

      {isRegistration && (
        <div style={{ padding: '14px 16px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '10px', marginBottom: '16px' }}>
          <div style={{ fontSize: '13px', color: '#1e40af', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span>ℹ️</span> Official Merchant Verification Process
          </div>
          <div style={{ fontSize: '12px', color: '#3b82f6', marginTop: '4px', lineHeight: 1.5 }}>
            Upon completing registration, your merchant profile and uploaded KYC documents will be stored securely in RTC Courier central system. Our compliance team verifies details to enable full booking and COD privileges.
          </div>
        </div>
      )}

      {error && (
        <div
          style={{
            padding: '10px 14px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '8px',
            color: '#dc2626',
            fontSize: '12.5px',
            fontWeight: 600,
            marginBottom: '16px',
          }}
        >
          ⚠️ {error}
        </div>
      )}

      <div
        className="row-actions"
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: '10px',
          paddingTop: '16px',
          borderTop: '1px solid #e2e8f0',
        }}
      >
        <button
          type="button"
          onClick={handleClose}
          style={{
            padding: '10px 20px',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            color: '#475569',
            fontSize: '13px',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
        >
          Cancel
        </button>

        <button
          type="submit"
          disabled={saving}
          style={{
            padding: '10px 24px',
            borderRadius: '8px',
            border: 'none',
            background: saving ? '#94a3b8' : '#dc2626',
            color: '#ffffff',
            fontSize: '13.5px',
            fontWeight: 700,
            cursor: saving ? 'not-allowed' : 'pointer',
            boxShadow: '0 2px 4px rgba(220, 38, 38, 0.25)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            transition: 'background 0.15s ease',
          }}
        >
          <span>{saving ? 'Saving...' : isRegistration ? 'Complete Registration' : isEditing ? 'Save Changes' : '+ Add Vendor'}</span>
        </button>
      </div>
    </form>
  );
}
