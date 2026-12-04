import React, { useState, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Bike,
  Plus,
  Search,
  X,
  Phone,
  CheckCircle2,
  Clock,
  XCircle,
  Lock,
  Eye,
  Edit3,
} from 'lucide-react';
import { useCompany } from '../../context/CompanyContext';
import { useModal } from '../../context/ModalContext';
import { StatusPill } from '../../components/common/StatusPill';
import { RiderProfileModal } from '../../components/rider/RiderProfileModal';
import { RiderFormModal } from '../../components/company/RiderFormModal';
import { initialsFor } from '../../utils/helpers';
import './BranchDirectoryPages.css';

export function BranchRidersPage() {
  const { currentBranch } = useOutletContext();
  const { couriers = [] } = useCompany();
  const { openModal } = useModal();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'verified' | 'pending' | 'rejected'

  const branchRiders = useMemo(
    () => (couriers || []).filter((c) => Number(c.branch_id) === Number(currentBranch.id)),
    [couriers, currentBranch.id]
  );

  const counts = useMemo(() => {
    const isRejected = (r) => r.verification_status === 'rejected';
    const isVerified = (r) => Boolean(r.verified) && r.verification_status === 'verified';
    const isPending = (r) => !isRejected(r) && !isVerified(r);
    return {
      total: branchRiders.length,
      verified: branchRiders.filter(isVerified).length,
      pending: branchRiders.filter(isPending).length,
      rejected: branchRiders.filter(isRejected).length,
    };
  }, [branchRiders]);

  const filteredRiders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return branchRiders.filter((r) => {
      const isRejected = r.verification_status === 'rejected';
      const isVerified = Boolean(r.verified) && r.verification_status === 'verified';
      const isPending = !isRejected && !isVerified;

      if (statusFilter === 'verified' && !isVerified) return false;
      if (statusFilter === 'pending' && !isPending) return false;
      if (statusFilter === 'rejected' && !isRejected) return false;

      if (q) {
        const match =
          (r.name || '').toLowerCase().includes(q) ||
          (r.rider_id || String(r.id)).toLowerCase().includes(q) ||
          (r.phone || '').toLowerCase().includes(q) ||
          (r.email || '').toLowerCase().includes(q) ||
          (r.vehicle_type || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [branchRiders, statusFilter, search]);

  const handleOpenAdd = () => {
    openModal(
      `Register New Rider — ${currentBranch.name}`,
      <RiderFormModal defaultBranchId={currentBranch.id} lockedBranch={true} />
    );
  };

  const handleOpenEdit = (rider) => {
    if (rider.verified || rider.verification_status === 'verified') {
      alert('This rider has already been verified by RTC Admin. Verified rider details cannot be edited by the branch.');
      return;
    }
    openModal(
      `Edit Rider — ${rider.name}`,
      <RiderFormModal initialRider={rider} defaultBranchId={currentBranch.id} lockedBranch={true} />
    );
  };

  const handleOpenProfile = (rider) => {
    openModal(`Rider Profile — ${rider.name}`, <RiderProfileModal rider={rider} />);
  };

  const renderVerificationBadge = (r) => {
    const isRejected = r.verification_status === 'rejected';
    const isVerified = Boolean(r.verified) && r.verification_status === 'verified';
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

  const renderWorkStatus = (r) => {
    const isRejected = r.verification_status === 'rejected';
    const isVerified = Boolean(r.verified) && r.verification_status === 'verified';
    if (!isVerified && !isRejected) {
      return (
        <span className="bd-badge pending">
          <Lock size={12} /> Awaiting Approval
        </span>
      );
    }
    if (isRejected) {
      return (
        <span className="bd-badge rejected">
          <XCircle size={12} /> Blocked
        </span>
      );
    }
    return <StatusPill status={r.status} type="rider" />;
  };

  return (
    <div className="bd-page">
      {/* Header */}
      <div className="bd-header">
        <div className="bd-header-left">
          <div className="bd-header-icon">
            <Bike size={22} />
          </div>
          <div>
            <h1 className="bd-title">Branch Riders</h1>
            <p className="bd-subtitle">
              Delivery riders operating under <strong>{currentBranch.name}</strong>
            </p>
          </div>
        </div>
        <button type="button" className="bd-cta-btn" onClick={handleOpenAdd}>
          <Plus size={16} strokeWidth={2.6} />
          <span>Add Rider</span>
        </button>
      </div>

      {/* 3 Metric Cards */}
      <div className="bd-stats-grid">
        <div className="bd-stat-card slate">
          <div>
            <div className="bd-stat-label">Total Riders</div>
            <div className="bd-stat-val">{counts.total}</div>
            <div className="bd-stat-sub">Registered for this branch</div>
          </div>
          <div className="bd-stat-icon" style={{ background: '#dbeafe', color: '#1d4ed8' }}>
            <Bike size={20} />
          </div>
        </div>

        <div className="bd-stat-card mint">
          <div>
            <div className="bd-stat-label">Verified &amp; Active</div>
            <div className="bd-stat-val" style={{ color: '#15803d' }}>{counts.verified}</div>
            <div className="bd-stat-sub">Ready for pickup &amp; delivery</div>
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
            <div className="bd-stat-sub">Waiting for Head Office review</div>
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
              placeholder="Search rider name, phone, ID, vehicle..."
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

        {filteredRiders.length === 0 ? (
          <div className="bd-empty">
            <Bike size={38} color="#cbd5e1" />
            <div style={{ fontSize: '15px', fontWeight: 700, color: '#334155' }}>
              {search || statusFilter !== 'all'
                ? 'No riders match your search or filter'
                : 'No riders registered for this branch yet'}
            </div>
            <div style={{ fontSize: '13px', maxWidth: '360px' }}>
              Add your branch delivery riders to assign parcels, track live GPS routes, and manage COD collections.
            </div>
            {!search && statusFilter === 'all' && (
              <button type="button" className="bd-cta-btn" style={{ marginTop: '6px' }} onClick={handleOpenAdd}>
                <Plus size={16} /> Register First Rider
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
                    <th>Rider</th>
                    <th>Phone</th>
                    <th>Vehicle</th>
                    <th>Verification</th>
                    <th>Work Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRiders.map((r) => {
                    const isVerified = Boolean(r.verified) && r.verification_status === 'verified';
                    return (
                      <tr key={r.id}>
                        <td>
                          <div className="bd-entity-cell">
                            <div className="bd-avatar">
                              {r.photo ? <img src={r.photo} alt={r.name} /> : initialsFor(r.name || 'R')}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div className="bd-entity-name">{r.name}</div>
                              <div className="bd-entity-sub">
                                <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>
                                  {r.rider_id || `RDR-${r.id}`}
                                </span>
                                {r.email ? ` · ${r.email}` : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <a href={`tel:${String(r.phone || '').replace(/[^\d+]/g, '')}`} className="bd-phone-link">
                            <Phone size={13} color="#dc2626" />
                            <span>{r.phone || '—'}</span>
                          </a>
                        </td>
                        <td>
                          <span className="bd-badge neutral">
                            <Bike size={12} /> {r.vehicle_type || 'Motorcycle'}
                          </span>
                        </td>
                        <td>{renderVerificationBadge(r)}</td>
                        <td>{renderWorkStatus(r)}</td>
                        <td style={{ textAlign: 'right' }}>
                          <div className="bd-actions">
                            <button type="button" className="bd-btn" onClick={() => handleOpenProfile(r)}>
                              <Eye size={13} /> Profile
                            </button>
                            {isVerified ? (
                              <span
                                className="bd-badge neutral"
                                title="Verified rider details are locked by RTC Admin"
                                style={{ padding: '6px 10px' }}
                              >
                                <Lock size={12} /> Locked
                              </span>
                            ) : (
                              <button type="button" className="bd-btn primary-soft" onClick={() => handleOpenEdit(r)}>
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
              {filteredRiders.map((r) => {
                const isVerified = Boolean(r.verified) && r.verification_status === 'verified';
                return (
                  <div className="bd-mcard" key={`mr-${r.id}`}>
                    <div className="bd-mcard-top">
                      <div className="bd-entity-cell">
                        <div className="bd-avatar">
                          {r.photo ? <img src={r.photo} alt={r.name} /> : initialsFor(r.name || 'R')}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div className="bd-entity-name">{r.name}</div>
                          <div className="bd-entity-sub" style={{ fontFamily: 'monospace' }}>
                            {r.rider_id || `RDR-${r.id}`}
                          </div>
                        </div>
                      </div>
                      {renderVerificationBadge(r)}
                    </div>

                    <div className="bd-mcard-meta">
                      <div className="bd-mcard-row">
                        <a href={`tel:${String(r.phone || '').replace(/[^\d+]/g, '')}`} className="bd-phone-link">
                          <Phone size={13} color="#dc2626" />
                          <span>{r.phone || '—'}</span>
                        </a>
                        <span className="bd-badge neutral">
                          <Bike size={12} /> {r.vehicle_type || 'Motorcycle'}
                        </span>
                      </div>
                      <div className="bd-mcard-row">
                        <span style={{ fontSize: '12px', color: '#64748b' }}>Work Status</span>
                        {renderWorkStatus(r)}
                      </div>
                    </div>

                    <div className="bd-mcard-actions">
                      <button type="button" className="bd-btn" onClick={() => handleOpenProfile(r)}>
                        <Eye size={14} /> Profile
                      </button>
                      {isVerified ? (
                        <button type="button" className="bd-btn" disabled style={{ opacity: 0.65, cursor: 'not-allowed' }}>
                          <Lock size={14} /> Verified
                        </button>
                      ) : (
                        <button type="button" className="bd-btn primary-soft" onClick={() => handleOpenEdit(r)}>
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
    </div>
  );
}
