import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Package,
  MapPin,
  MessageSquare,
  RefreshCw,
  Pin,
  CheckCircle2,
  RotateCcw,
  Trash2,
  Edit2,
  Send,
  Copy,
  Check,
  Shield,
  Building2,
  Store,
  Bike,
  Truck,
  Clock,
  Banknote,
  FileText,
  AlertTriangle,
  Globe,
  Eye,
  Lock,
  Plus,
  ArrowLeft,
  Camera,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCompany } from '../../context/CompanyContext';
import { d1Api } from '../../utils/d1Api';

export const VISIBILITY_META = {
  INTERNAL_ADMIN: { label: 'Internal Admin', bg: '#fef2f2', color: '#b91c1c', border: '#fecaca', Icon: Lock },
  SHARED_PORTAL: { label: 'Shared Portal', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe', Icon: Eye },
  EXTERNAL_3PL_SYNC: { label: '3PL Synced', bg: '#f5f3ff', color: '#6d28d9', border: '#ddd6fe', Icon: Globe },
};

export const COMMENT_TYPE_META = {
  GENERAL: { label: 'General', bg: '#f1f5f9', color: '#475569' },
  DELIVERY_INSTRUCTION: { label: 'Delivery Instruction', bg: '#ecfdf5', color: '#047857' },
  ADDRESS_ISSUE: { label: 'Address Issue', bg: '#fff7ed', color: '#c2410c' },
  COD_QUERY: { label: 'COD Query', bg: '#fefce8', color: '#a16207' },
  RETURN_FOLLOWUP: { label: 'Return Follow-up', bg: '#fdf2f8', color: '#be185d' },
  ESCALATION: { label: 'Escalation', bg: '#fef2f2', color: '#b91c1c' },
};

export const AUTHOR_ROLE_META = {
  ADMIN: { label: 'Admin', bg: '#dc2626', fg: '#ffffff' },
  BRANCH: { label: 'Branch', bg: '#2563eb', fg: '#ffffff' },
  VENDOR: { label: 'Vendor', bg: '#16a34a', fg: '#ffffff' },
  RIDER: { label: 'Rider', bg: '#ea580c', fg: '#ffffff' },
  SYSTEM: { label: 'System', bg: '#64748b', fg: '#ffffff' },
  EXTERNAL_3PL: { label: '3PL Partner', bg: '#7c3aed', fg: '#ffffff' },
};

const SOURCE_META = {
  INTERNAL: { label: 'Internal', bg: '#f1f5f9', color: '#334155' },
  RIDER_APP: { label: 'Rider App', bg: '#fff7ed', color: '#c2410c' },
  WEBHOOK: { label: 'Webhook', bg: '#f5f3ff', color: '#6d28d9' },
  API_SYNC: { label: 'API Sync', bg: '#eff6ff', color: '#1d4ed8' },
  ADMIN: { label: 'Admin', bg: '#fef2f2', color: '#b91c1c' },
};

const MILESTONES = [
  { stage: 1, label: 'Booked' },
  { stage: 2, label: 'Picked Up' },
  { stage: 3, label: 'Hub / Transit' },
  { stage: 4, label: 'Out for Delivery' },
  { stage: 5, label: 'Delivered' },
];

function fmtNpr(v) {
  return `NPR ${Math.round(Number(v || 0)).toLocaleString('en-NP')}`;
}

function fmtTs(raw) {
  if (!raw) return '—';
  try {
    let s = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}/.test(s) && !s.includes('Z') && !/[+-]\d{2}:?\d{2}$/.test(s)) {
      s = s.replace(' ', 'T') + 'Z';
    }
    const d = new Date(s);
    if (isNaN(d.getTime())) return String(raw);
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return String(raw);
  }
}

export function AdminShipmentInspectionView({
  shipmentId: propShipmentId = null,
  initialTab = 'details',
  onClose = null,
  standalone = false,
  onDataChanged = null,
}) {
  const params = useParams();
  const navigate = useNavigate();
  const { session } = useAuth() || {};
  const { company, findCompanyUser } = useCompany() || {};

  const shipmentKey = propShipmentId || params?.shipmentId || '';
  const companyId = Number(company?.id || 1);
  const adminUser = session?.userId && findCompanyUser ? findCompanyUser(session.userId) : null;
  const actorName = adminUser?.name ? `${adminUser.name} (Admin)` : `${company?.name || 'R.T.C.'} Admin`;

  const [activeTab, setActiveTab] = useState(initialTab || 'details');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [details, setDetails] = useState(null);
  const [tracking, setTracking] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Comment composer state
  const [msgText, setMsgText] = useState('');
  const [visibility, setVisibility] = useState('SHARED_PORTAL');
  const [commentType, setCommentType] = useState('GENERAL');
  const [pinNew, setPinNew] = useState(false);
  const [syncTo3pl, setSyncTo3pl] = useState(false);
  const [postingComment, setPostingComment] = useState(false);
  const [actionFeedback, setActionFeedback] = useState(null);

  // Inline comment editing state
  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState('');

  // Manual tracking event form
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [evStatusCode, setEvStatusCode] = useState('in_transit');
  const [evStatusLabel, setEvStatusLabel] = useState('');
  const [evHub, setEvHub] = useState('');
  const [evRemarks, setEvRemarks] = useState('');
  const [evUpdateMainStatus, setEvUpdateMainStatus] = useState(false);
  const [savingEvent, setSavingEvent] = useState(false);

  const showToast = (type, text) => {
    setActionFeedback({ type, text });
    setTimeout(() => setActionFeedback(null), 4500);
  };

  const loadAll = useCallback(
    async (refreshLive = true) => {
      if (!shipmentKey) return;
      setLoading(true);
      setError('');
      try {
        const [detRes, trkRes] = await Promise.all([
          d1Api.getAdminShipmentDetails(shipmentKey, companyId),
          d1Api.getAdminShipmentTracking(shipmentKey, companyId, refreshLive),
        ]);
        if (!detRes?.success) {
          setError(detRes?.error || 'Could not load shipment details.');
        } else {
          setDetails(detRes);
        }
        if (trkRes?.success) {
          setTracking(trkRes);
        }
      } catch (e) {
        setError(e.message || 'Failed to load shipment inspection data.');
      } finally {
        setLoading(false);
      }
    },
    [shipmentKey, companyId]
  );

  useEffect(() => {
    loadAll(true);
  }, [loadAll]);

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  const ship = details?.shipment || null;
  const comments = details?.comments || [];
  const commentsSummary = details?.comments_summary || {};
  const timelineEvents = tracking?.events || details?.tracking_events || [];
  const proof = tracking?.proof || ship?.proof || null;
  const milestoneStage = tracking?.milestone_stage || 1;

  const handleCopy = (val) => {
    if (!val) return;
    navigator.clipboard?.writeText(String(val)).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!msgText.trim() || !ship) return;
    setPostingComment(true);
    try {
      const res = await d1Api.postShipmentComment(ship.id || ship.tracking_number, {
        company_id: companyId,
        tracking_code: ship.tracking_number,
        author_role: 'ADMIN',
        author_id: session?.userId || 1,
        author_name: actorName,
        visibility,
        comment_type: commentType,
        message: msgText.trim(),
        is_pinned: pinNew,
        sync_to_3pl: syncTo3pl,
      });
      if (!res?.success) throw new Error(res?.error || 'Failed to add comment');
      setMsgText('');
      setPinNew(false);
      setSyncTo3pl(false);
      showToast(
        'success',
        res.synced_to_3pl
          ? 'Comment saved to D1 and forwarded to 3PL partner.'
          : res.third_party_note || 'Comment saved to Cloudflare D1.'
      );
      await loadAll(false);
      if (onDataChanged) onDataChanged();
    } catch (err) {
      showToast('error', err.message || 'Could not post comment');
    } finally {
      setPostingComment(false);
    }
  };

  const handleTogglePin = async (c) => {
    const res = await d1Api.updateAdminShipmentComment(c.id, { is_pinned: !c.is_pinned, updated_by: actorName });
    if (res?.success) {
      await loadAll(false);
      if (onDataChanged) onDataChanged();
    } else {
      showToast('error', res?.error || 'Could not update pin state');
    }
  };

  const handleToggleResolve = async (c) => {
    const res = await d1Api.updateAdminShipmentComment(c.id, {
      is_resolved: !c.is_resolved,
      resolved_by: actorName,
    });
    if (res?.success) {
      await loadAll(false);
      if (onDataChanged) onDataChanged();
    } else {
      showToast('error', res?.error || 'Could not update resolution status');
    }
  };

  const handleSaveEdit = async (commentId) => {
    if (!editingText.trim()) return;
    const res = await d1Api.updateAdminShipmentComment(commentId, {
      message: editingText.trim(),
      updated_by: actorName,
    });
    if (res?.success) {
      setEditingId(null);
      setEditingText('');
      await loadAll(false);
      if (onDataChanged) onDataChanged();
    } else {
      showToast('error', res?.error || 'Could not save edit');
    }
  };

  const handleDeleteComment = async (c) => {
    if (!window.confirm('Remove this comment from active operational view? (Soft-deleted with audit log)')) return;
    const res = await d1Api.deleteAdminShipmentComment(c.id, actorName);
    if (res?.success) {
      showToast('success', 'Comment removed (audit logged).');
      await loadAll(false);
      if (onDataChanged) onDataChanged();
    } else {
      showToast('error', res?.error || 'Delete failed');
    }
  };

  const handleAppendTrackingEvent = async (e) => {
    e.preventDefault();
    if (!ship) return;
    setSavingEvent(true);
    try {
      const res = await d1Api.appendAdminShipmentTrackingEvent(ship.id || ship.tracking_number, {
        company_id: companyId,
        status_code: evStatusCode,
        status_label: evStatusLabel.trim() || undefined,
        hub_or_location: evHub.trim() || undefined,
        actor_name: actorName,
        remarks: evRemarks.trim() || undefined,
        source: 'ADMIN',
        update_shipment_status: evUpdateMainStatus,
      });
      if (!res?.success) throw new Error(res?.error || 'Failed to append tracking event');
      setShowAddEvent(false);
      setEvStatusLabel('');
      setEvHub('');
      setEvRemarks('');
      setEvUpdateMainStatus(false);
      showToast('success', 'Tracking event appended to D1 timeline.');
      await loadAll(false);
      if (onDataChanged) onDataChanged();
    } catch (err) {
      showToast('error', err.message || 'Could not append event');
    } finally {
      setSavingEvent(false);
    }
  };

  const proofImages = [
    ...(Array.isArray(proof?.proofOfPickup?.images) ? proof.proofOfPickup.images.map((u) => ({ kind: 'Pickup Photo', url: u })) : []),
    ...(proof?.proofOfPickup?.signature ? [{ kind: 'Pickup Signature', url: proof.proofOfPickup.signature }] : []),
    ...(Array.isArray(proof?.proofOfDelivery?.images) ? proof.proofOfDelivery.images.map((u) => ({ kind: 'Delivery Photo', url: u })) : []),
    ...(proof?.proofOfDelivery?.signature ? [{ kind: 'Delivery Signature', url: proof.proofOfDelivery.signature }] : []),
    ...(Array.isArray(proof?.proofOfReturn?.images) ? proof.proofOfReturn.images.map((u) => ({ kind: 'Return Photo', url: u })) : []),
  ];

  return (
    <div style={{ maxWidth: standalone ? '1320px' : '100%', margin: '0 auto', padding: standalone ? '16px 18px 40px' : '4px' }}>
      {/* Standalone Back Header */}
      {standalone && (
        <div style={{ marginBottom: '12px' }}>
          <button
            type="button"
            onClick={() => navigate(-1)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: '#ffffff',
              border: '1px solid #cbd5e1',
              borderRadius: '8px',
              padding: '6px 12px',
              fontSize: '12.5px',
              fontWeight: 700,
              color: '#334155',
              cursor: 'pointer',
            }}
          >
            <ArrowLeft size={14} /> Back
          </button>
        </div>
      )}

      {/* Hero Header Card */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
          color: '#ffffff',
          borderRadius: '14px',
          padding: '18px 20px',
          marginBottom: '16px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontFamily: 'monospace', fontSize: '18px', fontWeight: 800, color: '#ffffff' }}>
                {ship?.tracking_number || shipmentKey}
              </span>
              {ship?.tracking_number && (
                <button
                  type="button"
                  onClick={() => handleCopy(ship.tracking_number)}
                  style={{
                    background: 'rgba(255,255,255,0.12)',
                    border: '1px solid rgba(255,255,255,0.2)',
                    color: '#ffffff',
                    borderRadius: '6px',
                    padding: '3px 8px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  {copiedCode ? <Check size={12} /> : <Copy size={12} />}
                  {copiedCode ? 'Copied' : 'Copy'}
                </button>
              )}
              {ship?.status_label && (
                <span
                  style={{
                    background: '#dc2626',
                    color: '#ffffff',
                    padding: '3px 10px',
                    borderRadius: '999px',
                    fontSize: '11.5px',
                    fontWeight: 700,
                  }}
                >
                  {ship.status_label}
                </span>
              )}
              {ship?.third_party?.tracking_code && (
                <span
                  style={{
                    background: 'rgba(139,92,246,0.25)',
                    border: '1px solid rgba(196,181,253,0.45)',
                    color: '#ede9fe',
                    padding: '3px 9px',
                    borderRadius: '999px',
                    fontSize: '11px',
                    fontWeight: 700,
                  }}
                >
                  3PL: {ship.third_party.courier_name} · #{ship.third_party.tracking_code}
                </span>
              )}
            </div>
            <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '6px', display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
              {ship?.vendor_reference_id && <span>Ref: <b>{ship.vendor_reference_id}</b></span>}
              {ship?.current_hub && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <MapPin size={12} /> {ship.current_hub}
                </span>
              )}
              {ship?.created_at && <span>Booked: {fmtTs(ship.created_at)}</span>}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => loadAll(true)}
              disabled={loading}
              style={{
                background: 'rgba(255,255,255,0.12)',
                border: '1px solid rgba(255,255,255,0.22)',
                color: '#ffffff',
                borderRadius: '8px',
                padding: '7px 12px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Sync D1</span>
            </button>
          </div>
        </div>

        {/* Sub-view Switcher Tabs */}
        <div style={{ display: 'flex', gap: '8px', marginTop: '14px', flexWrap: 'wrap' }}>
          {[
            { id: 'details', label: 'Shipment Details', Icon: Package },
            { id: 'tracking', label: `Tracking View (${timelineEvents.length})`, Icon: MapPin },
            {
              id: 'comments',
              label: `Comments & Notes (${commentsSummary.total || comments.length})`,
              badge: commentsSummary.unresolved > 0 ? `${commentsSummary.unresolved} open` : null,
              Icon: MessageSquare,
            },
          ].map((tab) => {
            const TabIcon = tab.Icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  background: active ? '#dc2626' : 'rgba(255,255,255,0.08)',
                  color: '#ffffff',
                  border: active ? '1px solid #ef4444' : '1px solid rgba(255,255,255,0.16)',
                  borderRadius: '8px',
                  padding: '7px 13px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <TabIcon size={14} />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    style={{
                      background: '#fef08a',
                      color: '#854d0e',
                      padding: '1px 6px',
                      borderRadius: '999px',
                      fontSize: '10.5px',
                      fontWeight: 800,
                    }}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Feedback Banner */}
      {actionFeedback && (
        <div
          style={{
            marginBottom: '14px',
            padding: '10px 14px',
            borderRadius: '9px',
            background: actionFeedback.type === 'error' ? '#fef2f2' : '#f0fdf4',
            border: `1px solid ${actionFeedback.type === 'error' ? '#fecaca' : '#bbf7d0'}`,
            color: actionFeedback.type === 'error' ? '#b91c1c' : '#15803d',
            fontSize: '12.5px',
            fontWeight: 700,
          }}
        >
          {actionFeedback.text}
        </div>
      )}

      {loading && !ship ? (
        <div style={{ padding: '44px 20px', textAlign: 'center', color: '#64748b', fontSize: '13.5px' }}>
          Loading complete shipment details, tracking timeline &amp; comments from Cloudflare D1...
        </div>
      ) : error ? (
        <div style={{ padding: '24px', borderRadius: '10px', background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', fontWeight: 600 }}>
          {error}
        </div>
      ) : !ship ? null : (
        <>
          {/* ════════════════ TAB 1: SHIPMENT DETAILS VIEW ════════════════ */}
          {activeTab === 'details' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '14px' }}>
                {/* Card A: Sender / Branch / Vendor */}
                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', color: '#dc2626', fontWeight: 800, fontSize: '13px' }}>
                    <Store size={16} /> SENDER / ORIGIN BRANCH / VENDOR
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>{ship.sender?.name || '—'}</div>
                  <div style={{ fontSize: '12.5px', color: '#475569', marginTop: '3px' }}>Phone: <b>{ship.sender?.phone || '—'}</b></div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>{ship.sender?.address || '—'}</div>
                  {ship.sender?.origin_branch && (
                    <div style={{ marginTop: '10px', padding: '9px 11px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>
                        <Building2 size={12} style={{ display: 'inline', marginRight: '4px' }} />
                        {ship.sender.origin_branch.name}
                      </div>
                      <div style={{ color: '#64748b', marginTop: '2px' }}>
                        {[ship.sender.origin_branch.municipality, ship.sender.origin_branch.district, ship.sender.origin_branch.province].filter(Boolean).join(' · ') || 'Nepal Network'}
                      </div>
                      <div style={{ color: '#475569', marginTop: '2px', fontSize: '11.5px' }}>
                        Code: <b>{ship.sender.origin_branch.branch_code || '—'}</b> · Tier: <b>{String(ship.sender.origin_branch.tier || '').replace(/_/g, ' ') || 'Branch'}</b>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card B: Receiver & 4-Tier Destination Hierarchy */}
                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', color: '#0284c7', fontWeight: 800, fontSize: '13px' }}>
                    <MapPin size={16} /> RECEIVER &amp; DESTINATION LOCATION
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>{ship.receiver?.name || '—'}</div>
                  <div style={{ fontSize: '12.5px', color: '#475569', marginTop: '3px' }}>
                    Phone: <b>{ship.receiver?.phone || '—'}</b>
                    {ship.receiver?.alt_phone ? ` / Alt: ${ship.receiver.alt_phone}` : ''}
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>{ship.receiver?.address || '—'}</div>
                  {ship.receiver?.destination_branch && (
                    <div style={{ marginTop: '10px', padding: '9px 11px', background: '#f0f9ff', borderRadius: '8px', border: '1px solid #bae6fd', fontSize: '12px' }}>
                      <div style={{ fontWeight: 700, color: '#0369a1' }}>{ship.receiver.destination_branch.name}</div>
                      <div style={{ color: '#0c4a6e', marginTop: '2px' }}>
                        {[ship.receiver.destination_branch.municipality, ship.receiver.destination_branch.district, ship.receiver.destination_branch.province].filter(Boolean).join(' · ') || 'Destination Hub'}
                      </div>
                      <div style={{ color: '#475569', marginTop: '2px', fontSize: '11.5px' }}>
                        Contact: <b>{ship.receiver.destination_branch.phone || '—'}</b>
                      </div>
                    </div>
                  )}
                  {ship.receiver?.rider && (
                    <div style={{ marginTop: '8px', fontSize: '12px', color: '#15803d', fontWeight: 600 }}>
                      <Bike size={12} style={{ display: 'inline', marginRight: '4px' }} />
                      Assigned Rider: {ship.receiver.rider.name} ({ship.receiver.rider.phone})
                    </div>
                  )}
                </div>

                {/* Card C: Parcel Specs & Financials */}
                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', color: '#15803d', fontWeight: 800, fontSize: '13px' }}>
                    <Banknote size={16} /> PARCEL &amp; FINANCIAL / SETTLEMENT
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '12.5px' }}>
                    <div style={{ background: '#f0fdf4', padding: '8px 10px', borderRadius: '8px', border: '1px solid #bbf7d0' }}>
                      <div style={{ fontSize: '10.5px', color: '#166534', fontWeight: 700 }}>COD AMOUNT</div>
                      <div style={{ fontSize: '15px', fontWeight: 800, color: '#15803d' }}>{fmtNpr(ship.financials?.cod_amount)}</div>
                    </div>
                    <div style={{ background: '#eff6ff', padding: '8px 10px', borderRadius: '8px', border: '1px solid #bfdbfe' }}>
                      <div style={{ fontSize: '10.5px', color: '#1e40af', fontWeight: 700 }}>DELIVERY CHARGE</div>
                      <div style={{ fontSize: '15px', fontWeight: 800, color: '#1d4ed8' }}>{fmtNpr(ship.financials?.delivery_fee)}</div>
                    </div>
                  </div>
                  <div style={{ marginTop: '10px', fontSize: '12px', color: '#475569', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div>Order Type: <b>{ship.order_type}</b> · Service: <b>{ship.service_type}</b></div>
                    <div>Category: <b>{ship.parcel?.product_category}</b> · Weight: <b>{ship.parcel?.weight_kg || 0} kg</b></div>
                    <div>Declared Value: <b>{fmtNpr(ship.parcel?.item_value)}</b></div>
                    <div>Description: <b>{ship.parcel?.package_description || '—'}</b></div>
                    <div>
                      Commission Ledger:{' '}
                      <b style={{ color: ship.financials?.commission_settled ? '#15803d' : '#64748b' }}>
                        {ship.financials?.commission_settled ? 'Settled in D1' : 'Pending Delivery'}
                      </b>
                    </div>
                  </div>
                </div>
              </div>

              {/* Linked 3PL Card (if dispatched to Upaya/NCM) */}
              {ship.third_party && (
                <div style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: '12px', padding: '14px 16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, color: '#5b21b6', fontSize: '13px' }}>
                      <Truck size={16} /> LINKED 3PL PARTNER: {ship.third_party.courier_name}
                    </div>
                    <span style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: '13px', color: '#4c1d95' }}>
                      #{ship.third_party.tracking_code}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', marginTop: '8px', fontSize: '12px', color: '#4c1d95' }}>
                    <span>3PL Status: <b>{ship.third_party.current_status || '—'}</b></span>
                    {ship.third_party.sender_branch_name && <span>3PL Sender Hub: <b>{ship.third_party.sender_branch_name}</b></span>}
                    <span>3PL Charge: <b>{fmtNpr(ship.third_party.service_charge)}</b></span>
                    <span>COD Settlement: <b>{ship.third_party.cod_settlement_status || 'Pending'}</b></span>
                    {ship.third_party.last_synced_at && <span>Synced: {fmtTs(ship.third_party.last_synced_at)}</span>}
                  </div>
                </div>
              )}

              {/* Embedded Previews: Recent Comments + Latest Tracking */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '14px' }}>
                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <div style={{ fontWeight: 800, fontSize: '13px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <MessageSquare size={15} color="#dc2626" /> Recent Operational Comments ({comments.length})
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('comments')}
                      style={{ background: 'none', border: 'none', color: '#dc2626', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Manage All →
                    </button>
                  </div>
                  {comments.length === 0 ? (
                    <div style={{ fontSize: '12.5px', color: '#64748b', padding: '10px 0' }}>
                      No comments logged for this shipment yet.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {comments.slice(0, 3).map((c) => (
                        <div key={c.id} style={{ padding: '9px 11px', borderRadius: '8px', background: c.is_pinned ? '#fffbeb' : '#f8fafc', border: '1px solid #e2e8f0' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: '#475569', marginBottom: '3px' }}>
                            <b>{c.author_name} ({c.author_role})</b>
                            <span>{fmtTs(c.created_at)}</span>
                          </div>
                          <div style={{ fontSize: '12.5px', color: '#0f172a' }}>{c.message}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <div style={{ fontWeight: 800, fontSize: '13px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Clock size={15} color="#0284c7" /> Latest Tracking Scans ({timelineEvents.length})
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('tracking')}
                      style={{ background: 'none', border: 'none', color: '#0284c7', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Full Timeline →
                    </button>
                  </div>
                  {timelineEvents.length === 0 ? (
                    <div style={{ fontSize: '12.5px', color: '#64748b', padding: '10px 0' }}>No tracking events recorded yet.</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {[...timelineEvents].reverse().slice(0, 4).map((ev, idx) => (
                        <div key={ev.id || idx} style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', padding: '7px 0', borderBottom: idx < 3 ? '1px solid #f1f5f9' : 'none', fontSize: '12px' }}>
                          <div>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>{ev.status_label}</div>
                            <div style={{ color: '#64748b', fontSize: '11.5px' }}>{ev.hub_or_location || ev.remarks || '—'}</div>
                          </div>
                          <div style={{ color: '#64748b', fontSize: '11px', whiteSpace: 'nowrap' }}>{fmtTs(ev.event_time)}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ════════════════ TAB 2: TRACKING VIEW ════════════════ */}
          {activeTab === 'tracking' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* 5-Stage Milestone Stepper */}
              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px 20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>Live Delivery Milestone Progress</div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>
                      Current Status: <b style={{ color: '#dc2626' }}>{tracking?.status_label || ship.status_label}</b>
                      {tracking?.latest_location ? ` · Hub: ${tracking.latest_location}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddEvent((v) => !v)}
                    style={{
                      background: '#fef2f2',
                      color: '#dc2626',
                      border: '1px solid #fecaca',
                      borderRadius: '8px',
                      padding: '6px 12px',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <Plus size={14} /> Append Tracking Event
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px' }}>
                  {MILESTONES.map((m) => {
                    const reached = milestoneStage >= m.stage;
                    const isCurr = milestoneStage === m.stage;
                    return (
                      <div key={m.stage} style={{ textAlign: 'center' }}>
                        <div
                          style={{
                            width: '30px',
                            height: '30px',
                            borderRadius: '50%',
                            margin: '0 auto 6px',
                            background: isCurr ? '#dc2626' : reached ? '#16a34a' : '#e2e8f0',
                            color: reached ? '#ffffff' : '#64748b',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 800,
                            fontSize: '12px',
                          }}
                        >
                          {reached && !isCurr ? '✓' : m.stage}
                        </div>
                        <div style={{ fontSize: '11.5px', fontWeight: reached ? 700 : 500, color: reached ? '#0f172a' : '#94a3b8' }}>
                          {m.label}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Non-Destructive Manual Event Form */}
                {showAddEvent && (
                  <form
                    onSubmit={handleAppendTrackingEvent}
                    style={{
                      marginTop: '16px',
                      padding: '14px',
                      background: '#f8fafc',
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#0f172a', marginBottom: '10px' }}>
                      Append Immutable Tracking Scan (Cloudflare D1)
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
                      <select
                        value={evStatusCode}
                        onChange={(e) => setEvStatusCode(e.target.value)}
                        style={{ padding: '7px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                      >
                        <option value="pending">Pending / Booked</option>
                        <option value="assigned">Pickup Assigned</option>
                        <option value="picked_up">Picked Up by Rider</option>
                        <option value="received_at_branch">Received At Hub</option>
                        <option value="in_transit">In Transit</option>
                        <option value="arrived_at_destination">Arrived At Destination Hub</option>
                        <option value="out_for_delivery">Out for Delivery</option>
                        <option value="delivered">Delivered</option>
                        <option value="failed">Delivery Failed</option>
                        <option value="returned">Returned</option>
                      </select>
                      <input
                        type="text"
                        placeholder="Custom label (optional)"
                        value={evStatusLabel}
                        onChange={(e) => setEvStatusLabel(e.target.value)}
                        style={{ padding: '7px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                      />
                      <input
                        type="text"
                        placeholder="Hub / Location (e.g. Butwal Hub)"
                        value={evHub}
                        onChange={(e) => setEvHub(e.target.value)}
                        style={{ padding: '7px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                      />
                    </div>
                    <input
                      type="text"
                      placeholder="Operational remarks / scan notes..."
                      value={evRemarks}
                      onChange={(e) => setEvRemarks(e.target.value)}
                      style={{ width: '100%', marginTop: '8px', padding: '7px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginTop: '10px' }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#334155', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={evUpdateMainStatus}
                          onChange={(e) => setEvUpdateMainStatus(e.target.checked)}
                        />
                        Also update shipment current status
                      </label>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => setShowAddEvent(false)}
                          style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: '7px', padding: '6px 12px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={savingEvent}
                          style={{ background: '#dc2626', color: '#fff', border: 'none', borderRadius: '7px', padding: '6px 14px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                        >
                          {savingEvent ? 'Saving...' : 'Append Event'}
                        </button>
                      </div>
                    </div>
                  </form>
                )}
              </div>

              {/* Chronological Step-by-Step Timeline */}
              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px 20px' }}>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '14px' }}>
                  Chronological Tracking Timeline ({timelineEvents.length} events)
                </div>
                {timelineEvents.length === 0 ? (
                  <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>No tracking scans recorded yet.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
                    {[...timelineEvents].reverse().map((ev, idx) => {
                      const srcMeta = SOURCE_META[ev.source] || SOURCE_META.INTERNAL;
                      const isLatest = idx === 0;
                      return (
                        <div key={ev.id || idx} style={{ display: 'flex', gap: '14px', position: 'relative', paddingBottom: idx < timelineEvents.length - 1 ? '16px' : '0' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                            <div
                              style={{
                                width: '12px',
                                height: '12px',
                                borderRadius: '50%',
                                marginTop: '4px',
                                background: isLatest ? '#dc2626' : '#16a34a',
                                boxShadow: isLatest ? '0 0 0 4px rgba(220,38,38,0.18)' : 'none',
                              }}
                            />
                            {idx < timelineEvents.length - 1 && (
                              <div style={{ width: '2px', flex: 1, background: '#e2e8f0', marginTop: '4px' }} />
                            )}
                          </div>
                          <div style={{ flex: 1, background: isLatest ? '#fef2f2' : '#f8fafc', border: `1px solid ${isLatest ? '#fecaca' : '#e2e8f0'}`, borderRadius: '10px', padding: '10px 14px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>{ev.status_label}</span>
                                <span
                                  style={{
                                    padding: '2px 7px',
                                    borderRadius: '999px',
                                    fontSize: '10.5px',
                                    fontWeight: 700,
                                    background: srcMeta.bg,
                                    color: srcMeta.color,
                                  }}
                                >
                                  {srcMeta.label}
                                </span>
                              </div>
                              <span style={{ fontSize: '11.5px', color: '#475569', fontWeight: 600 }}>{fmtTs(ev.event_time)}</span>
                            </div>
                            <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px', display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                              {ev.hub_or_location && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600, color: '#0369a1' }}>
                                  <MapPin size={12} /> {ev.hub_or_location}
                                </span>
                              )}
                              {ev.actor_name && <span>By: <b>{ev.actor_name}</b></span>}
                            </div>
                            {ev.remarks && (
                              <div style={{ fontSize: '12px', color: '#334155', marginTop: '4px' }}>{ev.remarks}</div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Proof of Delivery / Pickup / Return Viewer */}
              {proofImages.length > 0 && (
                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px 20px' }}>
                  <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Camera size={16} color="#dc2626" /> Proof of Pickup / Delivery / Return
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '12px' }}>
                    {proofImages.map((p, i) => (
                      <a
                        key={i}
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: 'block', border: '1px solid #e2e8f0', borderRadius: '10px', overflow: 'hidden', textDecoration: 'none' }}
                      >
                        <img src={p.url} alt={p.kind} style={{ width: '100%', height: '140px', objectFit: 'cover', display: 'block' }} />
                        <div style={{ padding: '6px 10px', fontSize: '11.5px', fontWeight: 700, color: '#334155', background: '#f8fafc' }}>
                          {p.kind}
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ════════════════ TAB 3: SHIPMENT COMMENTS & NOTES ════════════════ */}
          {activeTab === 'comments' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Comment Composer */}
              <form
                onSubmit={handlePostComment}
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '16px',
                }}
              >
                <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a', marginBottom: '10px' }}>
                  Add Operational Comment / Note
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '10px', marginBottom: '10px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#64748b', marginBottom: '4px' }}>
                      Visibility
                    </label>
                    <select
                      value={visibility}
                      onChange={(e) => setVisibility(e.target.value)}
                      style={{ width: '100%', padding: '7px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                    >
                      <option value="SHARED_PORTAL">Shared Portal (Admin/Branch/Vendor)</option>
                      <option value="INTERNAL_ADMIN">Internal Admin Only (Private)</option>
                      <option value="EXTERNAL_3PL_SYNC">External 3PL Sync</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#64748b', marginBottom: '4px' }}>
                      Comment Category
                    </label>
                    <select
                      value={commentType}
                      onChange={(e) => setCommentType(e.target.value)}
                      style={{ width: '100%', padding: '7px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                    >
                      <option value="GENERAL">General Note</option>
                      <option value="DELIVERY_INSTRUCTION">Delivery Instruction</option>
                      <option value="ADDRESS_ISSUE">Address Issue</option>
                      <option value="COD_QUERY">COD Query</option>
                      <option value="RETURN_FOLLOWUP">Return Follow-up</option>
                      <option value="ESCALATION">Escalation (High Priority)</option>
                    </select>
                  </div>
                </div>

                <textarea
                  rows={3}
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder="Write an internal operational note, delivery instruction, COD query, or follow-up..."
                  required
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '13px',
                    boxSizing: 'border-box',
                    resize: 'vertical',
                  }}
                />

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginTop: '10px' }}>
                  <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#334155', cursor: 'pointer' }}>
                      <input type="checkbox" checked={pinNew} onChange={(e) => setPinNew(e.target.checked)} />
                      Pin to top
                    </label>
                    {ship.third_party?.tracking_code && (
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#5b21b6', fontWeight: 600, cursor: 'pointer' }}>
                        <input type="checkbox" checked={syncTo3pl} onChange={(e) => setSyncTo3pl(e.target.checked)} />
                        Sync to {ship.third_party.courier_name} (#{ship.third_party.tracking_code})
                      </label>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={postingComment || !msgText.trim()}
                    style={{
                      background: '#dc2626',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '8px 16px',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      cursor: postingComment ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <Send size={14} />
                    <span>{postingComment ? 'Posting...' : 'Post Comment'}</span>
                  </button>
                </div>
              </form>

              {/* Thread List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {comments.length === 0 ? (
                  <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '28px', textAlign: 'center', color: '#64748b' }}>
                    No comments on this shipment yet.
                  </div>
                ) : (
                  comments.map((c) => {
                    const visMeta = VISIBILITY_META[c.visibility] || VISIBILITY_META.SHARED_PORTAL;
                    const typeMeta = COMMENT_TYPE_META[c.comment_type] || COMMENT_TYPE_META.GENERAL;
                    const roleMeta = AUTHOR_ROLE_META[c.author_role] || AUTHOR_ROLE_META.ADMIN;
                    const isEditing = editingId === c.id;
                    return (
                      <div
                        key={c.id}
                        style={{
                          background: c.is_pinned ? '#fffbeb' : '#ffffff',
                          border: `1px solid ${c.is_pinned ? '#fcd34d' : c.is_resolved ? '#bbf7d0' : '#e2e8f0'}`,
                          borderRadius: '11px',
                          padding: '13px 15px',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                            <span style={{ background: roleMeta.bg, color: roleMeta.fg, padding: '2px 7px', borderRadius: '6px', fontSize: '10.5px', fontWeight: 800 }}>
                              {roleMeta.label}
                            </span>
                            <span style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>{c.author_name}</span>
                            <span style={{ background: visMeta.bg, color: visMeta.color, border: `1px solid ${visMeta.border}`, padding: '1px 7px', borderRadius: '999px', fontSize: '10.5px', fontWeight: 700 }}>
                              {visMeta.label}
                            </span>
                            <span style={{ background: typeMeta.bg, color: typeMeta.color, padding: '1px 7px', borderRadius: '999px', fontSize: '10.5px', fontWeight: 700 }}>
                              {typeMeta.label}
                            </span>
                            {c.is_pinned && (
                              <span style={{ color: '#b45309', fontSize: '11px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <Pin size={11} /> Pinned
                              </span>
                            )}
                            {c.is_resolved && (
                              <span style={{ color: '#15803d', fontSize: '11px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <CheckCircle2 size={11} /> Resolved{c.resolved_by ? ` by ${c.resolved_by}` : ''}
                              </span>
                            )}
                          </div>
                          <span style={{ fontSize: '11px', color: '#64748b' }}>{fmtTs(c.created_at)}</span>
                        </div>

                        {isEditing ? (
                          <div style={{ marginTop: '8px' }}>
                            <textarea
                              rows={2}
                              value={editingText}
                              onChange={(e) => setEditingText(e.target.value)}
                              style={{ width: '100%', padding: '8px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
                            />
                            <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                              <button
                                type="button"
                                onClick={() => handleSaveEdit(c.id)}
                                style={{ background: '#15803d', color: '#fff', border: 'none', borderRadius: '6px', padding: '5px 11px', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => { setEditingId(null); setEditingText(''); }}
                                style={{ background: '#f1f5f9', color: '#334155', border: 'none', borderRadius: '6px', padding: '5px 11px', fontSize: '11.5px', fontWeight: 600, cursor: 'pointer' }}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div style={{ marginTop: '8px', fontSize: '13px', color: '#1e293b', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                            {c.message}
                          </div>
                        )}

                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px', paddingTop: '8px', borderTop: '1px solid #f1f5f9' }}>
                          <button
                            type="button"
                            onClick={() => handleTogglePin(c)}
                            style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '4px 9px', fontSize: '11.5px', fontWeight: 700, color: c.is_pinned ? '#b45309' : '#475569', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                          >
                            <Pin size={12} /> {c.is_pinned ? 'Unpin' : 'Pin'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleResolve(c)}
                            style={{ background: c.is_resolved ? '#f0fdf4' : '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '4px 9px', fontSize: '11.5px', fontWeight: 700, color: c.is_resolved ? '#15803d' : '#334155', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                          >
                            {c.is_resolved ? <RotateCcw size={12} /> : <CheckCircle2 size={12} />}
                            {c.is_resolved ? 'Reopen' : 'Mark Resolved'}
                          </button>
                          <button
                            type="button"
                            onClick={() => { setEditingId(c.id); setEditingText(c.message); }}
                            style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '4px 9px', fontSize: '11.5px', fontWeight: 700, color: '#475569', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                          >
                            <Edit2 size={12} /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteComment(c)}
                            style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', padding: '4px 9px', fontSize: '11.5px', fontWeight: 700, color: '#b91c1c', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                          >
                            <Trash2 size={12} /> Delete
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default AdminShipmentInspectionView;
