import React, { useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Clock,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Loader2,
  Eye,
  Phone,
  Mail,
  MapPin,
  Bike,
  CreditCard,
  FileText,
  AlertTriangle,
} from 'lucide-react';
import { useCompany } from '../../context/CompanyContext';
import { useAuth } from '../../context/AuthContext';
import { useModal } from '../../context/ModalContext';
import { addressSummary, isRiderVerified } from '../../utils/helpers';
import { StatusPill } from '../common/StatusPill';
import { DocumentPreviewModal } from '../common/DocumentPreviewModal';

export function RiderProfileModal({ rider: initialRider, onToggleVerification }) {
  const { couriers = [], updateCourier, findBranch } = useCompany();
  const { session } = useAuth() || {};
  const { openModal } = useModal();

  // Find latest live rider data from company context, fallback to initial prop
  const rider = (couriers || []).find((c) => Number(c.id) === Number(initialRider?.id)) || initialRider || {};
  const branch = rider.branch_id ? findBranch(rider.branch_id) : null;

  const isVerified = isRiderVerified(rider);
  const isRejected = rider.verification_status === 'rejected';
  const isPending = !isVerified && !isRejected;

  const [loadingAction, setLoadingAction] = useState(null); // 'verify' | 'reject' | 'revoke'
  const [feedback, setFeedback] = useState(null);

  // Check if current user is admin / company owner who has verification privileges
  const isAdmin = !session?.type || session?.type === 'company' || session?.type === 'admin' || session?.viewingBranchAsAdmin;

  const handlePreviewPhoto = (type) => {
    const file = type === 'license' ? rider.license_photo : rider.photo;
    const label = type === 'license' ? 'Driving License' : 'Rider Profile Photo';
    if (!file) return;

    openModal(
      `Preview — ${label}`,
      <DocumentPreviewModal
        document={{
          file,
          label,
          owner_type: 'rider',
          owner_name: rider.name,
          owner_code: rider.rider_id || `RD-${rider.id}`,
          owner_phone: rider.phone,
          branch_name: branch ? branch.name : 'All branches',
          verification_status: rider.verification_status || (rider.verified ? 'verified' : 'pending'),
          is_image: true,
        }}
      />,
      'wide'
    );
  };

  const handleVerify = async () => {
    const confirmMsg = `Verify ${rider.name}?\n\nThis will mark this courier's driving license and identity as verified & approved. The courier will have full access to accept assignments, delivery routes, and customer COD collections.`;
    if (!window.confirm(confirmMsg)) return;

    setLoadingAction('verify');
    try {
      if (typeof onToggleVerification === 'function') {
        await onToggleVerification(rider, true);
      } else if (typeof updateCourier === 'function') {
        await updateCourier(rider.id, {
          verified: true,
          verification_status: 'verified',
          status: 'available',
          active: true,
        });
      }
      setFeedback({
        type: 'success',
        message: `Courier ${rider.name} is now VERIFIED and active.`,
      });
    } catch (err) {
      console.error('Failed to verify courier:', err);
      setFeedback({ type: 'error', message: 'Failed to verify courier. Please try again.' });
    } finally {
      setLoadingAction(null);
      setTimeout(() => setFeedback(null), 4000);
    }
  };

  const handleReject = async () => {
    const reason = window.prompt(
      `Reject KYC verification for ${rider.name}?\n\nEnter reason for rejection (e.g. Unclear license photo, Expired document, Mismatched name):`,
      'Driving license photo unclear or expired'
    );
    if (reason === null) return; // User cancelled prompt

    setLoadingAction('reject');
    try {
      if (typeof updateCourier === 'function') {
        await updateCourier(rider.id, {
          verified: false,
          verification_status: 'rejected',
          status: 'pending_verification',
          rejection_reason: reason.trim() || 'Rejected by administration',
        });
      }
      setFeedback({
        type: 'warning',
        message: `Verification for ${rider.name} has been REJECTED.`,
      });
    } catch (err) {
      console.error('Failed to reject courier verification:', err);
      setFeedback({ type: 'error', message: 'Failed to reject verification.' });
    } finally {
      setLoadingAction(null);
      setTimeout(() => setFeedback(null), 4000);
    }
  };

  const handleRevoke = async () => {
    const confirmMsg = `Revoke verification for ${rider.name}?\n\nThis will remove their verified badge and set them back to PENDING verification status.`;
    if (!window.confirm(confirmMsg)) return;

    setLoadingAction('revoke');
    try {
      if (typeof onToggleVerification === 'function') {
        await onToggleVerification(rider, false);
      } else if (typeof updateCourier === 'function') {
        await updateCourier(rider.id, {
          verified: false,
          verification_status: 'pending',
          status: 'pending_verification',
        });
      }
      setFeedback({
        type: 'info',
        message: `Verification revoked. ${rider.name} is now pending review.`,
      });
    } catch (err) {
      console.error('Failed to revoke courier verification:', err);
      setFeedback({ type: 'error', message: 'Failed to revoke verification.' });
    } finally {
      setLoadingAction(null);
      setTimeout(() => setFeedback(null), 4000);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '13px' }}>
      {/* ── Top Header Section: Profile Photo, Name & Badges ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
        {rider.photo ? (
          <div style={{ position: 'relative' }}>
            <img
              src={rider.photo}
              alt={rider.name}
              onClick={() => handlePreviewPhoto('profile')}
              title="Click to zoom profile photo 🔍"
              style={{
                width: '72px',
                height: '72px',
                borderRadius: '50%',
                objectFit: 'cover',
                border: isVerified ? '3px solid #16a34a' : isRejected ? '3px solid #dc2626' : '3px solid #f59e0b',
                cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              }}
            />
            <div
              style={{
                position: 'absolute',
                bottom: 0,
                right: 0,
                width: '22px',
                height: '22px',
                borderRadius: '50%',
                background: isVerified ? '#16a34a' : isRejected ? '#dc2626' : '#f59e0b',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '11px',
                border: '2px solid #ffffff',
              }}
              title={isVerified ? 'Verified KYC' : isRejected ? 'Verification Rejected' : 'Pending Verification'}
            >
              {isVerified ? '✓' : isRejected ? '✕' : '⏳'}
            </div>
          </div>
        ) : (
          <div
            style={{
              width: '72px',
              height: '72px',
              borderRadius: '50%',
              background: '#f1f5f9',
              border: '2px dashed #cbd5e1',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '28px',
            }}
          >
            🛵
          </div>
        )}

        <div style={{ flex: 1, minWidth: '200px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>{rider.name}</h3>
            {isVerified && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: '#dcfce7',
                  color: '#15803d',
                  padding: '3px 9px',
                  borderRadius: '12px',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  border: '1px solid #86efac',
                }}
              >
                <ShieldCheck size={13} /> Verified Courier
              </span>
            )}
            {isPending && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: '#fef3c7',
                  color: '#92400e',
                  padding: '3px 9px',
                  borderRadius: '12px',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  border: '1px solid #fde68a',
                }}
              >
                <Clock size={13} /> Pending Verification
              </span>
            )}
            {isRejected && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: '#fee2e2',
                  color: '#b91c1c',
                  padding: '3px 9px',
                  borderRadius: '12px',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  border: '1px solid #fca5a5',
                }}
              >
                <ShieldAlert size={13} /> Verification Rejected
              </span>
            )}
          </div>

          <div style={{ color: '#64748b', fontSize: '12px', marginTop: '4px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <span>Rider ID: <b style={{ color: '#0f172a' }}>{rider.rider_id || `RD-${rider.id}`}</b></span>
            <span>·</span>
            <span>Vehicle: <b style={{ color: '#0f172a' }}>{rider.vehicle_type || 'Motorcycle'}</b></span>
            <span>·</span>
            <span>Branch: <b style={{ color: '#0f172a' }}>{branch ? branch.name : 'All branches'}</b></span>
          </div>

          <div style={{ marginTop: '6px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <StatusPill status={rider.status} type="rider" />
            <span
              style={{
                fontSize: '11.5px',
                fontWeight: 600,
                color: rider.active ? '#16a34a' : '#dc2626',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <span style={{ fontSize: '8px' }}>{rider.active ? '●' : '○'}</span>
              {rider.active ? 'Account Active' : 'Account Disabled'}
            </span>
          </div>
        </div>
      </div>

      {/* ── Real-Time Feedback Notification ── */}
      {feedback && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '6px',
            fontSize: '12.5px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background:
              feedback.type === 'success'
                ? '#f0fdf4'
                : feedback.type === 'warning'
                ? '#fef2f2'
                : feedback.type === 'info'
                ? '#eff6ff'
                : '#fef2f2',
            border: `1px solid ${
              feedback.type === 'success'
                ? '#86efac'
                : feedback.type === 'warning'
                ? '#fca5a5'
                : feedback.type === 'info'
                ? '#bfdbfe'
                : '#fca5a5'
            }`,
            color:
              feedback.type === 'success'
                ? '#15803d'
                : feedback.type === 'warning'
                ? '#b91c1c'
                : feedback.type === 'info'
                ? '#1d4ed8'
                : '#b91c1c',
          }}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 size={16} />
          ) : feedback.type === 'info' ? (
            <RotateCcw size={16} />
          ) : (
            <AlertTriangle size={16} />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* ── 🛡️ Verification Feature Action Card ── */}
      <div
        style={{
          borderRadius: '10px',
          padding: '14px 16px',
          background: isVerified ? '#f0fdf4' : isRejected ? '#fef2f2' : '#fffbeb',
          border: `1.5px solid ${isVerified ? '#86efac' : isRejected ? '#fca5a5' : '#fde68a'}`,
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '14px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '8px',
                background: isVerified ? '#dcfce7' : isRejected ? '#fee2e2' : '#fef3c7',
                color: isVerified ? '#15803d' : isRejected ? '#dc2626' : '#d97706',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {isVerified ? (
                <ShieldCheck size={22} />
              ) : isRejected ? (
                <ShieldAlert size={22} />
              ) : (
                <Clock size={22} />
              )}
            </div>

            <div>
              <div
                style={{
                  fontWeight: 800,
                  fontSize: '13.5px',
                  color: isVerified ? '#15803d' : isRejected ? '#991b1b' : '#92400e',
                }}
              >
                {isVerified
                  ? 'KYC Verification: VERIFIED & APPROVED'
                  : isRejected
                  ? 'KYC Verification: REJECTED'
                  : 'KYC Verification: PENDING ADMIN APPROVAL'}
              </div>

              <div
                style={{
                  fontSize: '12px',
                  color: isVerified ? '#166534' : isRejected ? '#7f1d1d' : '#78350f',
                  marginTop: '2px',
                  lineHeight: '1.4',
                }}
              >
                {isVerified
                  ? 'Driving license and identity credentials have been vetted and approved. This courier is authorized to receive shipment assignments and collect COD.'
                  : isRejected
                  ? `Verification was rejected${rider.rejection_reason ? `: "${rider.rejection_reason}"` : '. Driving license or credentials did not meet criteria.'}`
                  : 'This rider has registered their profile. Please inspect the driving license photo and vehicle details below before approving.'}
              </div>
            </div>
          </div>

          {/* Action Buttons for Administrator */}
          {isAdmin ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {!isVerified && (
                <button
                  type="button"
                  disabled={loadingAction !== null}
                  onClick={handleVerify}
                  style={{
                    padding: '7px 16px',
                    borderRadius: '6px',
                    border: 'none',
                    background: '#16a34a',
                    color: '#ffffff',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: loadingAction ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 1px 3px rgba(22, 163, 74, 0.35)',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    if (!loadingAction) e.currentTarget.style.background = '#15803d';
                  }}
                  onMouseLeave={(e) => {
                    if (!loadingAction) e.currentTarget.style.background = '#16a34a';
                  }}
                >
                  {loadingAction === 'verify' ? (
                    <>
                      <Loader2 size={14} className="animate-spin" /> Verifying...
                    </>
                  ) : (
                    <>
                      <ShieldCheck size={14} /> Verify & Approve Rider
                    </>
                  )}
                </button>
              )}

              {isPending && (
                <button
                  type="button"
                  disabled={loadingAction !== null}
                  onClick={handleReject}
                  style={{
                    padding: '7px 14px',
                    borderRadius: '6px',
                    border: '1px solid #fca5a5',
                    background: '#ffffff',
                    color: '#b91c1c',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: loadingAction ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    if (!loadingAction) e.currentTarget.style.background = '#fef2f2';
                  }}
                  onMouseLeave={(e) => {
                    if (!loadingAction) e.currentTarget.style.background = '#ffffff';
                  }}
                >
                  {loadingAction === 'reject' ? (
                    <>
                      <Loader2 size={14} className="animate-spin" /> Rejecting...
                    </>
                  ) : (
                    <>
                      <XCircle size={14} /> Reject Verification
                    </>
                  )}
                </button>
              )}

              {isRejected && (
                <button
                  type="button"
                  disabled={loadingAction !== null}
                  onClick={handleRevoke}
                  style={{
                    padding: '7px 12px',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#475569',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: loadingAction ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <RotateCcw size={13} /> Reset to Pending
                </button>
              )}

              {isVerified && (
                <button
                  type="button"
                  disabled={loadingAction !== null}
                  onClick={handleRevoke}
                  style={{
                    padding: '7px 14px',
                    borderRadius: '6px',
                    border: '1px solid #fca5a5',
                    background: '#ffffff',
                    color: '#b91c1c',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: loadingAction ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    if (!loadingAction) e.currentTarget.style.background = '#fef2f2';
                  }}
                  onMouseLeave={(e) => {
                    if (!loadingAction) e.currentTarget.style.background = '#ffffff';
                  }}
                >
                  {loadingAction === 'revoke' ? (
                    <>
                      <Loader2 size={13} className="animate-spin" /> Updating...
                    </>
                  ) : (
                    <>
                      <RotateCcw size={13} /> Revoke Verification
                    </>
                  )}
                </button>
              )}
            </div>
          ) : (
            <div style={{ fontSize: '11.5px', color: '#64748b', fontStyle: 'italic' }}>
              Verification is managed by Central Administration.
            </div>
          )}
        </div>
      </div>

      {/* ── Rider Details Panel ── */}
      <div
        className="panel"
        style={{
          padding: '14px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '8px',
        }}
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
          <div>
            <span className="muted" style={{ display: 'block', fontSize: '11px', textTransform: 'uppercase', fontWeight: 600 }}>Mobile Number</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
              <Phone size={13} color="#16a34a" />
              <b style={{ fontFamily: 'monospace', fontSize: '13.5px' }}>{rider.phone}</b>
            </div>
          </div>

          <div>
            <span className="muted" style={{ display: 'block', fontSize: '11px', textTransform: 'uppercase', fontWeight: 600 }}>Email Address</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
              <Mail size={13} color="#64748b" />
              <span>{rider.email || '—'}</span>
            </div>
          </div>

          <div>
            <span className="muted" style={{ display: 'block', fontSize: '11px', textTransform: 'uppercase', fontWeight: 600 }}>Assigned Branch</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
              <MapPin size={13} color="#dc2626" />
              <b style={{ color: '#0f172a' }}>{branch ? branch.name : 'All branches (HQ / Floating)'}</b>
            </div>
          </div>

          <div>
            <span className="muted" style={{ display: 'block', fontSize: '11px', textTransform: 'uppercase', fontWeight: 600 }}>Address</span>
            <div style={{ marginTop: '2px' }}>{addressSummary(rider.address)}</div>
          </div>
        </div>

        <div
          style={{
            borderTop: '1px solid #f1f5f9',
            paddingTop: '10px',
            marginTop: '4px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '10px',
          }}
        >
          <div>
            <span className="muted" style={{ display: 'block', fontSize: '11px', textTransform: 'uppercase', fontWeight: 600 }}>Compensation</span>
            <b style={{ color: '#0f172a' }}>
              {rider.compensation_type === 'SALARY' ? 'Fixed Monthly Salary' : 'Commission-Based'}
            </b>
          </div>

          <div>
            <span className="muted" style={{ display: 'block', fontSize: '11px', textTransform: 'uppercase', fontWeight: 600 }}>Rate / Salary</span>
            <b style={{ color: '#0f172a' }}>
              {rider.compensation_type === 'SALARY'
                ? `Rs. ${Number(rider.base_salary || 0).toLocaleString()} / mo`
                : `${rider.commission_rate ?? 15}% per delivery`}
            </b>
          </div>

          <div>
            <span className="muted" style={{ display: 'block', fontSize: '11px', textTransform: 'uppercase', fontWeight: 600 }}>Operational Duty</span>
            <b style={{ color: rider.duty_status === 'AVAILABLE' ? '#16a34a' : '#d97706' }}>
              {rider.duty_status || 'AVAILABLE'}
            </b>
          </div>

          <div>
            <span className="muted" style={{ display: 'block', fontSize: '11px', textTransform: 'uppercase', fontWeight: 600 }}>Driving License No</span>
            <b style={{ color: '#0f172a', fontFamily: 'monospace' }}>
              {rider.driving_license_number || '— (Not Entered)'}
            </b>
          </div>

          <div>
            <span className="muted" style={{ display: 'block', fontSize: '11px', textTransform: 'uppercase', fontWeight: 600 }}>Vehicle Plate No</span>
            <b style={{ color: '#0f172a', fontFamily: 'monospace' }}>
              {rider.vehicle_plate_number || '— (Not Entered)'}
            </b>
          </div>
        </div>
      </div>

      {/* ── 📄 Driving License KYC Document Section ── */}
      <div
        style={{
          border: '1px solid #e2e8f0',
          borderRadius: '8px',
          padding: '14px 16px',
          background: '#ffffff',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={16} color="#dc2626" />
            <h4 style={{ margin: 0, fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>
              KYC Driving License Photo
            </h4>
          </div>

          {rider.license_photo && (
            <button
              type="button"
              onClick={() => handlePreviewPhoto('license')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                background: '#f8fafc',
                border: '1px solid #cbd5e1',
                padding: '4px 10px',
                borderRadius: '5px',
                fontSize: '11.5px',
                fontWeight: 600,
                color: '#334155',
                cursor: 'pointer',
              }}
            >
              <Eye size={12} /> View Full Size 🔍
            </button>
          )}
        </div>

        {rider.license_photo ? (
          <div>
            <div
              onClick={() => handlePreviewPhoto('license')}
              title="Click to zoom driving license in full size 🔍"
              style={{
                position: 'relative',
                display: 'inline-block',
                cursor: 'pointer',
                borderRadius: '8px',
                overflow: 'hidden',
                border: '2px solid #e2e8f0',
                maxHeight: '220px',
              }}
            >
              <img
                src={rider.license_photo}
                alt="Driving License"
                style={{
                  display: 'block',
                  maxWidth: '100%',
                  maxHeight: '220px',
                  objectFit: 'contain',
                  background: '#0f172a',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  bottom: '6px',
                  right: '6px',
                  background: 'rgba(0,0,0,0.7)',
                  color: '#ffffff',
                  padding: '3px 8px',
                  borderRadius: '4px',
                  fontSize: '11px',
                  fontWeight: 600,
                }}
              >
                🔍 Click to Zoom
              </div>
            </div>
            <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '6px' }}>
              License No: <b>{rider.driving_license_number || 'Unspecified'}</b> · Vehicle Plate: <b>{rider.vehicle_plate_number || 'Unspecified'}</b>
            </div>
          </div>
        ) : (
          <div
            style={{
              padding: '16px',
              background: '#f8fafc',
              border: '1px dashed #cbd5e1',
              borderRadius: '6px',
              textAlign: 'center',
              color: '#64748b',
              fontSize: '12px',
            }}
          >
            <div style={{ fontSize: '20px', marginBottom: '4px' }}>📄</div>
            <strong>No Driving License Photo Uploaded</strong>
            <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
              The rider has not submitted a digital copy of their driving license yet. You can still manually verify if credentials were checked in person.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
