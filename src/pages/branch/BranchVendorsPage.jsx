import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Store,
  Plus,
  Search,
  X,
  Phone,
  MapPin,
  CheckCircle2,
  Clock,
  XCircle,
  Eye,
  Edit3,
  FileCheck2,
  Building2,
  User,
  Lock,
  Send,
} from 'lucide-react';
import { useCompany } from '../../context/CompanyContext';
import { useModal } from '../../context/ModalContext';
import { VendorFormModal } from '../../components/company/VendorFormModal';
import { BranchVendorEditRequestModal } from '../../components/company/VendorEditRequestModals';
import { d1Api } from '../../utils/d1Api';
import { addressSummary, initialsFor, fmtDate } from '../../utils/helpers';
import { VENDOR_DOCUMENTS } from '../../utils/constants';
import './BranchDirectoryPages.css';

export function BranchVendorsPage() {
  const { currentBranch, staffUser } = useOutletContext();
  const { company, customers = [] } = useCompany();
  const { openModal, closeModal } = useModal();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'verified' | 'pending' | 'rejected'
  const [editRequests, setEditRequests] = useState([]);
  const [toastMsg, setToastMsg] = useState('');

  const loadEditRequests = useCallback(async () => {
    if (!currentBranch?.id) return;
    const res = await d1Api.getVendorEditRequests({
      companyId: Number(company?.id || 1),
      branchId: Number(currentBranch.id),
    });
    if (res?.success && Array.isArray(res.requests)) {
      setEditRequests(res.requests);
    }
  }, [company?.id, currentBranch?.id]);

  useEffect(() => {
    loadEditRequests();
  }, [loadEditRequests]);

  const pendingRequestByVendorId = useMemo(() => {
    const map = new Map();
    (editRequests || []).forEach((r) => {
      if (r.status === 'pending' && !map.has(Number(r.vendor_id))) {
        map.set(Number(r.vendor_id), r);
      }
    });
    return map;
  }, [editRequests]);

  const branchVendors = useMemo(
    () => (customers || []).filter((c) => Number(c.branch_id) === Number(currentBranch.id)),
    [customers, currentBranch.id]
  );

  const counts = useMemo(() => {
    const isRejected = (c) => c.verification_status === 'rejected';
    const isVerified = (c) => Boolean(c.verified) && c.verification_status === 'verified';
    const isPending = (c) => !isRejected(c) && !isVerified(c);
    return {
      total: branchVendors.length,
      verified: branchVendors.filter(isVerified).length,
      pending: branchVendors.filter(isPending).length,
      rejected: branchVendors.filter(isRejected).length,
    };
  }, [branchVendors]);

  const filteredVendors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return branchVendors.filter((c) => {
      const isRejected = c.verification_status === 'rejected';
      const isVerified = Boolean(c.verified) && c.verification_status === 'verified';
      const isPending = !isRejected && !isVerified;

      if (statusFilter === 'verified' && !isVerified) return false;
      if (statusFilter === 'pending' && !isPending) return false;
      if (statusFilter === 'rejected' && !isRejected) return false;

      if (q) {
        const match =
          (c.name || '').toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q) ||
          (c.contact_person || '').toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q) ||
          String(c.vendor_id || c.id || '').toLowerCase().includes(q) ||
          addressSummary(c.address).toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [branchVendors, statusFilter, search]);

  const handleOpenAdd = () => {
    openModal(
      `Register Vendor (${currentBranch.name})`,
      <VendorFormModal defaultBranchId={currentBranch.id} lockedBranch={true} actorPortal="branch" />,
      'wide'
    );
  };

  const handleOpenEdit = (customer) => {
    const isVerified = Boolean(customer.verified) && customer.verification_status === 'verified';
    if (isVerified) {
      handleOpenRequestEdit(customer);
      return;
    }
    openModal(
      `Edit Vendor — ${customer.name}`,
      <VendorFormModal initialVendor={customer} defaultBranchId={currentBranch.id} lockedBranch={true} actorPortal="branch" />,
      'wide'
    );
  };

  const handleOpenRequestEdit = (customer) => {
    const existingPending = pendingRequestByVendorId.get(Number(customer.id)) || null;
    openModal(
      existingPending
        ? `Pending Edit Request — ${customer.name}`
        : `Request Vendor Edit to Admin — ${customer.name}`,
      <BranchVendorEditRequestModal
        vendor={customer}
        currentBranch={currentBranch}
        requestedBy={staffUser?.name || currentBranch.name}
        existingPendingRequest={existingPending}
        onSubmitted={() => {
          loadEditRequests();
          setToastMsg(`Edit request for "${customer.name}" has been sent to Admin for approval.`);
          setTimeout(() => setToastMsg(''), 5000);
        }}
        onClose={closeModal}
      />,
      'wide'
    );
  };

  const handleOpenView = (customer) => {
    openModal(
      `Vendor Profile — ${customer.name}`,
      <BranchVendorProfileModal customer={customer} currentBranch={currentBranch} />,
      'wide'
    );
  };

  const renderVerificationBadge = (c) => {
    const isRejected = c.verification_status === 'rejected';
    const isVerified = Boolean(c.verified) && c.verification_status === 'verified';
    if (isVerified) {
      return (
        <span className="bd-badge verified">
          <CheckCircle2 size={13} /> Verified
        </span>
      );
    }
    if (isRejected) {
      return (
        <span className="bd-badge rejected">
          <XCircle size={13} /> Rejected
        </span>
      );
    }
    return (
      <span className="bd-badge pending">
        <Clock size={13} /> Pending Admin
      </span>
    );
  };

  return (
    <div className="bd-page">
      {/* Header */}
      <div className="bd-header">
        <div className="bd-header-left">
          <div className="bd-header-icon">
            <Store size={22} />
          </div>
          <div>
            <h1 className="bd-title">Branch Vendors</h1>
            <p className="bd-subtitle">
              Merchants &amp; online stores registered under <strong>{currentBranch.name}</strong>
            </p>
          </div>
        </div>
        <button type="button" className="bd-cta-btn" onClick={handleOpenAdd}>
          <Plus size={16} strokeWidth={2.6} />
          <span>Register Vendor</span>
        </button>
      </div>

      {/* 3 Metric Cards */}
      {toastMsg && (
        <div
          style={{
            padding: '11px 16px',
            borderRadius: '10px',
            background: '#f0fdf4',
            border: '1px solid #86efac',
            color: '#15803d',
            fontSize: '13px',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
            <CheckCircle2 size={16} />
            {toastMsg}
          </span>
          <button type="button" onClick={() => setToastMsg('')} style={{ background: 'none', border: 'none', color: '#15803d', cursor: 'pointer' }}>
            <X size={14} />
          </button>
        </div>
      )}

      <div className="bd-stats-grid">
        <div className="bd-stat-card slate">
          <div>
            <div className="bd-stat-label">Total Vendors</div>
            <div className="bd-stat-val">{counts.total}</div>
            <div className="bd-stat-sub">Registered at this branch</div>
          </div>
          <div className="bd-stat-icon" style={{ background: '#dbeafe', color: '#1d4ed8' }}>
            <Store size={20} />
          </div>
        </div>

        <div className="bd-stat-card mint">
          <div>
            <div className="bd-stat-label">Verified Vendors</div>
            <div className="bd-stat-val" style={{ color: '#15803d' }}>{counts.verified}</div>
            <div className="bd-stat-sub">Active for bookings &amp; pickups</div>
          </div>
          <div className="bd-stat-icon" style={{ background: '#dcfce7', color: '#15803d' }}>
            <CheckCircle2 size={20} />
          </div>
        </div>

        <div className="bd-stat-card amber">
          <div>
            <div className="bd-stat-label">Pending Approval</div>
            <div className="bd-stat-val" style={{ color: counts.pending > 0 ? '#b45309' : '#64748b' }}>
              {counts.pending}
            </div>
            <div className="bd-stat-sub">Awaiting Head Office verification</div>
          </div>
          <div className="bd-stat-icon" style={{ background: '#fef3c7', color: '#b45309' }}>
            <Clock size={20} />
          </div>
        </div>
      </div>

      {/* Directory Panel */}
      <div className="bd-panel">
        <div className="bd-toolbar">
          <div className="bd-search-wrap">
            <Search
              size={15}
              style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
            />
            <input
              type="text"
              className="bd-search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search vendor name, phone, ID, address..."
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                style={{
                  position: 'absolute',
                  right: '8px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#94a3b8',
                  padding: '4px',
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="bd-pills">
            <button
              type="button"
              className={`bd-pill ${statusFilter === 'all' ? 'active' : ''}`}
              onClick={() => setStatusFilter('all')}
            >
              All ({counts.total})
            </button>
            <button
              type="button"
              className={`bd-pill ${statusFilter === 'verified' ? 'active' : ''}`}
              onClick={() => setStatusFilter('verified')}
            >
              Verified ({counts.verified})
            </button>
            <button
              type="button"
              className={`bd-pill ${statusFilter === 'pending' ? 'active' : ''}`}
              onClick={() => setStatusFilter('pending')}
            >
              Pending ({counts.pending})
            </button>
            {counts.rejected > 0 && (
              <button
                type="button"
                className={`bd-pill ${statusFilter === 'rejected' ? 'active' : ''}`}
                onClick={() => setStatusFilter('rejected')}
              >
                Rejected ({counts.rejected})
              </button>
            )}
          </div>
        </div>

        {filteredVendors.length === 0 ? (
          <div className="bd-empty">
            <Store size={38} color="#cbd5e1" />
            <div style={{ fontSize: '15px', fontWeight: 700, color: '#334155' }}>
              {search || statusFilter !== 'all'
                ? 'No vendors match your search or filter'
                : 'No vendors registered for this branch yet'}
            </div>
            <div style={{ fontSize: '13px', maxWidth: '360px' }}>
              Register local merchants and online shops to book orders and manage pickups directly from your branch.
            </div>
            {!search && statusFilter === 'all' && (
              <button type="button" className="bd-cta-btn" style={{ marginTop: '6px' }} onClick={handleOpenAdd}>
                <Plus size={16} /> Register First Vendor
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="bd-desktop-table">
              <table className="bd-table">
                <thead>
                  <tr>
                    <th>Vendor / Business</th>
                    <th>Phone</th>
                    <th>Contact &amp; Address</th>
                    <th>Status</th>
                    <th>KYC Docs</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVendors.map((c) => {
                    const docCount = Object.keys(c.documents || {}).filter((k) => c.documents[k]?.file).length;
                    const isVerified = Boolean(c.verified) && c.verification_status === 'verified';
                    const pendingReq = pendingRequestByVendorId.get(Number(c.id)) || null;
                    return (
                      <tr key={c.id}>
                        <td>
                          <div className="bd-entity-cell">
                            <div className="bd-avatar">{initialsFor(c.name || 'V')}</div>
                            <div style={{ minWidth: 0 }}>
                              <div className="bd-entity-name">{c.name}</div>
                              <div className="bd-entity-sub">
                                <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>
                                  {c.vendor_id || `VND-${c.id}`}
                                </span>
                                {c.email ? ` · ${c.email}` : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <a href={`tel:${String(c.phone || '').replace(/[^\d+]/g, '')}`} className="bd-phone-link">
                            <Phone size={13} color="#dc2626" />
                            <span>{c.phone || '—'}</span>
                          </a>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, fontSize: '12.5px', color: '#334155' }}>
                            {c.contact_person || '—'}
                          </div>
                          <div style={{ fontSize: '11.5px', color: '#64748b', maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {addressSummary(c.address)}
                          </div>
                        </td>
                        <td>{renderVerificationBadge(c)}</td>
                        <td>
                          <span className={`bd-badge ${docCount > 0 ? 'info' : 'neutral'}`}>
                            <FileCheck2 size={12} /> {docCount} / {VENDOR_DOCUMENTS.length}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div className="bd-actions">
                            <button type="button" className="bd-btn" onClick={() => handleOpenView(c)}>
                              <Eye size={13} /> View
                            </button>
                            {isVerified ? (
                              pendingReq ? (
                                <button
                                  type="button"
                                  className="bd-btn"
                                  onClick={() => handleOpenRequestEdit(c)}
                                  title="Edit request awaiting Admin approval"
                                  style={{ background: '#fffbeb', borderColor: '#fcd34d', color: '#b45309' }}
                                >
                                  <Clock size={13} /> Edit Pending
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="bd-btn primary-soft"
                                  onClick={() => handleOpenRequestEdit(c)}
                                  title="Verified vendor is locked from direct edit — send edit request to Admin"
                                >
                                  <Send size={12} /> Request Edit
                                </button>
                              )
                            ) : (
                              <button type="button" className="bd-btn primary-soft" onClick={() => handleOpenEdit(c)}>
                                <Edit3 size={13} /> Edit
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards (< 768px) */}
            <div className="bd-mobile-cards">
              {filteredVendors.map((c) => {
                const docCount = Object.keys(c.documents || {}).filter((k) => c.documents[k]?.file).length;
                const isVerified = Boolean(c.verified) && c.verification_status === 'verified';
                const pendingReq = pendingRequestByVendorId.get(Number(c.id)) || null;
                return (
                  <div className="bd-mcard" key={`mv-${c.id}`}>
                    <div className="bd-mcard-top">
                      <div className="bd-entity-cell">
                        <div className="bd-avatar">{initialsFor(c.name || 'V')}</div>
                        <div style={{ minWidth: 0 }}>
                          <div className="bd-entity-name">{c.name}</div>
                          <div className="bd-entity-sub" style={{ fontFamily: 'monospace' }}>
                            {c.vendor_id || `VND-${c.id}`}
                          </div>
                        </div>
                      </div>
                      {renderVerificationBadge(c)}
                    </div>

                    <div className="bd-mcard-meta">
                      <div className="bd-mcard-row">
                        <a href={`tel:${String(c.phone || '').replace(/[^\d+]/g, '')}`} className="bd-phone-link">
                          <Phone size={13} color="#dc2626" />
                          <span>{c.phone || '—'}</span>
                        </a>
                        <span className={`bd-badge ${docCount > 0 ? 'info' : 'neutral'}`}>
                          KYC {docCount}/{VENDOR_DOCUMENTS.length}
                        </span>
                      </div>
                      {c.contact_person && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <User size={13} color="#64748b" />
                          <span>{c.contact_person}</span>
                        </div>
                      )}
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                        <MapPin size={13} color="#64748b" style={{ marginTop: '2px', flexShrink: 0 }} />
                        <span>{addressSummary(c.address)}</span>
                      </div>
                    </div>

                    <div className="bd-mcard-actions">
                      <button type="button" className="bd-btn" onClick={() => handleOpenView(c)}>
                        <Eye size={14} /> Profile
                      </button>
                      {isVerified ? (
                        pendingReq ? (
                          <button
                            type="button"
                            className="bd-btn"
                            onClick={() => handleOpenRequestEdit(c)}
                            style={{ background: '#fffbeb', borderColor: '#fcd34d', color: '#b45309' }}
                          >
                            <Clock size={14} /> Edit Pending
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="bd-btn primary-soft"
                            onClick={() => handleOpenRequestEdit(c)}
                          >
                            <Send size={13} /> Request Edit
                          </button>
                        )
                      ) : (
                        <button type="button" className="bd-btn primary-soft" onClick={() => handleOpenEdit(c)}>
                          <Edit3 size={14} /> Edit
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Submitted Edit Requests History (Visible when branch has submitted any requests) */}
      {editRequests.length > 0 && (
        <div className="bd-panel" style={{ padding: '16px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '14px', color: '#0f172a' }}>
              <Lock size={15} color="#dc2626" />
              <span>Vendor Edit Requests Sent to Admin ({editRequests.length})</span>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {editRequests.slice(0, 10).map((r) => (
              <div
                key={r.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '8px',
                  fontSize: '12.5px',
                }}
              >
                <div>
                  <strong style={{ color: '#0f172a' }}>{r.vendor_name}</strong>{' '}
                  <span style={{ color: '#64748b', fontSize: '11.5px' }}>({Object.keys(r.proposed_changes || {}).length} field(s))</span>
                  <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>
                    Reason: {r.reason}
                  </div>
                  {r.admin_remarks && (
                    <div style={{ fontSize: '11.5px', color: r.status === 'approved' ? '#15803d' : '#b91c1c', marginTop: '2px', fontWeight: 600 }}>
                      Admin: {r.admin_remarks}
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span
                    className={`bd-badge ${r.status === 'approved' ? 'verified' : r.status === 'rejected' ? 'rejected' : 'pending'}`}
                    style={{ textTransform: 'capitalize' }}
                  >
                    {r.status}
                  </span>
                  <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '3px' }}>{fmtDate(r.created_at)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function BranchVendorProfileModal({ customer, currentBranch }) {
  const isVerified = Boolean(customer.verified) && customer.verification_status === 'verified';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontSize: '13px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', paddingBottom: '12px', borderBottom: '1px solid #e2e8f0' }}>
        <div className="bd-entity-cell">
          <div className="bd-avatar" style={{ width: '46px', height: '46px', fontSize: '16px' }}>
            {initialsFor(customer.name || 'V')}
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>{customer.name}</h3>
            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
              ID: <b>{customer.vendor_id || `VND-${customer.id}`}</b> · Branch: <b>{currentBranch.name}</b>
            </div>
          </div>
        </div>
        <span className={`bd-badge ${isVerified ? 'verified' : customer.verification_status === 'rejected' ? 'rejected' : 'pending'}`}>
          {isVerified ? 'Verified' : customer.verification_status === 'rejected' ? 'Rejected' : 'Pending Admin'}
        </span>
      </div>

      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px' }}>
          <div><span style={{ color: '#64748b' }}>Primary Phone:</span> <b style={{ color: '#0f172a' }}>{customer.phone || '—'}</b></div>
          <div><span style={{ color: '#64748b' }}>Alt Phone:</span> <b>{customer.phone2 || '—'}</b></div>
          <div><span style={{ color: '#64748b' }}>Email:</span> <b>{customer.email || '—'}</b></div>
          <div><span style={{ color: '#64748b' }}>Contact Person:</span> <b>{customer.contact_person || '—'}</b></div>
          <div style={{ gridColumn: '1 / -1' }}><span style={{ color: '#64748b' }}>Address:</span> <b>{addressSummary(customer.address)}</b></div>
        </div>
      </div>

      {customer.bank_details && (
        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px' }}>
          <div style={{ fontSize: '12px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#475569', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Building2 size={14} color="#dc2626" /> Bank Details (COD Remittance)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '8px' }}>
            <div><span style={{ color: '#64748b' }}>Bank:</span> <b>{customer.bank_details.bank_name || '—'}</b></div>
            <div><span style={{ color: '#64748b' }}>Branch:</span> <b>{customer.bank_details.branch_name || '—'}</b></div>
            <div><span style={{ color: '#64748b' }}>Account Holder:</span> <b>{customer.bank_details.account_holder_name || '—'}</b></div>
            <div><span style={{ color: '#64748b' }}>Account No.:</span> <b style={{ fontFamily: 'monospace' }}>{customer.bank_details.account_number || '—'}</b></div>
          </div>
        </div>
      )}

      <div>
        <div style={{ fontSize: '12px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#475569', marginBottom: '10px' }}>
          Uploaded KYC Documents
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
          {VENDOR_DOCUMENTS.map((docDef) => {
            const doc = customer.documents?.[docDef.key];
            return (
              <div key={docDef.key} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px' }}>
                <div style={{ fontWeight: 700, fontSize: '12px', color: '#0f172a' }}>{docDef.label}</div>
                {doc?.file ? (
                  <div style={{ marginTop: '6px' }}>
                    {doc.is_image ? (
                      <img src={doc.file} alt={docDef.label} style={{ maxWidth: '100%', maxHeight: '110px', borderRadius: '6px', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ color: '#15803d', fontSize: '12px', fontWeight: 600 }}>{doc.file_name || 'File uploaded'}</div>
                    )}
                  </div>
                ) : (
                  <div style={{ color: '#94a3b8', fontSize: '11.5px', marginTop: '4px' }}>Not uploaded</div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
