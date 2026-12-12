import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  MessageSquare,
  Search,
  RefreshCw,
  Pin,
  CheckCircle2,
  RotateCcw,
  Trash2,
  Edit2,
  Reply,
  Package,
  MapPin,
  Plus,
  AlertTriangle,
  Lock,
  Globe,
  Send,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCompany } from '../../context/CompanyContext';
import { useModal } from '../../context/ModalContext';
import { d1Api } from '../../utils/d1Api';
import {
  AdminShipmentInspectionView,
  VISIBILITY_META,
  COMMENT_TYPE_META,
  AUTHOR_ROLE_META,
} from '../../components/company/AdminShipmentInspectionView';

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

export function AdminShipmentCommentsPage({ embedded = false }) {
  const { session } = useAuth() || {};
  const { company, shipments = [], findCompanyUser } = useCompany() || {};
  const { openModal, closeModal } = useModal();

  const companyId = Number(company?.id || 1);
  const adminUser = session?.userId && findCompanyUser ? findCompanyUser(session.userId) : null;
  const actorName = adminUser?.name ? `${adminUser.name} (Admin)` : `${company?.name || 'R.T.C.'} Admin`;

  // Filters
  const [quickFilter, setQuickFilter] = useState('ALL'); // ALL | UNRESOLVED | PINNED | ISSUES | ESCALATION | INTERNAL | 3PL
  const [authorRole, setAuthorRole] = useState('ALL');
  const [commentType, setCommentType] = useState('ALL');
  const [visibility, setVisibility] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Data state
  const [loading, setLoading] = useState(true);
  const [comments, setComments] = useState([]);
  const [summary, setSummary] = useState({});
  const [feedback, setFeedback] = useState(null);

  // Inline reply & edit state
  const [replyTargetId, setReplyTargetId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replyVisibility, setReplyVisibility] = useState('SHARED_PORTAL');
  const [replySync3pl, setReplySync3pl] = useState(false);
  const [postingReply, setPostingReply] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState('');

  // Add Comment to Any Shipment Modal state
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newShipQuery, setNewShipQuery] = useState('');
  const [newSelectedShip, setNewSelectedShip] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [newVisibility, setNewVisibility] = useState('SHARED_PORTAL');
  const [newCommentType, setNewCommentType] = useState('GENERAL');
  const [newPinned, setNewPinned] = useState(false);
  const [newSync3pl, setNewSync3pl] = useState(false);
  const [postingNew, setPostingNew] = useState(false);

  const showToast = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4500);
  };

  const loadComments = useCallback(async () => {
    setLoading(true);
    try {
      const filters = {
        company_id: companyId,
        author_role: authorRole,
        comment_type: commentType,
        visibility,
        q: searchTerm,
        limit: 200,
      };
      if (quickFilter === 'UNRESOLVED') filters.is_resolved = '0';
      else if (quickFilter === 'PINNED') filters.is_pinned = '1';
      else if (quickFilter === 'ISSUES') filters.comment_type = 'ISSUES';
      else if (quickFilter === 'ESCALATION') filters.comment_type = 'ESCALATION';
      else if (quickFilter === 'INTERNAL') filters.visibility = 'INTERNAL_ADMIN';
      else if (quickFilter === '3PL') filters.visibility = 'EXTERNAL_3PL_SYNC';

      const res = await d1Api.getAdminShipmentComments(filters);
      if (res?.success) {
        setComments(res.comments || []);
        setSummary(res.summary || {});
      }
    } catch (e) {
      showToast('error', e.message || 'Failed to load comments from D1');
    } finally {
      setLoading(false);
    }
  }, [companyId, quickFilter, authorRole, commentType, visibility, searchTerm]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  const shipmentChoices = useMemo(() => {
    const q = newShipQuery.trim().toLowerCase();
    return (shipments || [])
      .filter((s) => s && !s.deleted_at)
      .filter((s) => {
        if (!q) return true;
        return (
          String(s.tracking_number || '').toLowerCase().includes(q) ||
          String(s.receiver_name || '').toLowerCase().includes(q) ||
          String(s.receiver_phone || '').toLowerCase().includes(q) ||
          String(s.third_party_order_id || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 40);
  }, [shipments, newShipQuery]);

  const handleOpenInspector = (shipIdOrCode, tab = 'details') => {
    openModal(
      tab === 'tracking'
        ? `Tracking View — ${shipIdOrCode}`
        : tab === 'comments'
        ? `Shipment Comments — ${shipIdOrCode}`
        : `Shipment Details — ${shipIdOrCode}`,
      <AdminShipmentInspectionView
        shipmentId={shipIdOrCode}
        initialTab={tab}
        onClose={closeModal}
        onDataChanged={loadComments}
      />,
      'xxwide',
      { hideHeader: true }
    );
  };

  const handleTogglePin = async (c) => {
    const res = await d1Api.updateAdminShipmentComment(c.id, { is_pinned: !c.is_pinned, updated_by: actorName });
    if (res?.success) {
      await loadComments();
    } else {
      showToast('error', res?.error || 'Could not update pin');
    }
  };

  const handleToggleResolve = async (c) => {
    const res = await d1Api.updateAdminShipmentComment(c.id, {
      is_resolved: !c.is_resolved,
      resolved_by: actorName,
    });
    if (res?.success) {
      showToast('success', !c.is_resolved ? 'Comment marked resolved.' : 'Comment reopened.');
      await loadComments();
    } else {
      showToast('error', res?.error || 'Could not update resolution');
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
      showToast('success', 'Comment updated.');
      await loadComments();
    } else {
      showToast('error', res?.error || 'Could not edit comment');
    }
  };

  const handleDelete = async (c) => {
    if (!window.confirm('Remove this comment from active view? (Soft-deleted with audit metadata)')) return;
    const res = await d1Api.deleteAdminShipmentComment(c.id, actorName);
    if (res?.success) {
      showToast('success', 'Comment removed (soft-deleted).');
      await loadComments();
    } else {
      showToast('error', res?.error || 'Could not delete comment');
    }
  };

  const handleSubmitReply = async (c) => {
    if (!replyText.trim()) return;
    setPostingReply(true);
    try {
      const targetKey = c.shipment_id || c.tracking_code;
      const res = await d1Api.postShipmentComment(targetKey, {
        company_id: companyId,
        tracking_code: c.tracking_code,
        author_role: 'ADMIN',
        author_id: session?.userId || 1,
        author_name: actorName,
        visibility: replyVisibility,
        comment_type: c.comment_type || 'GENERAL',
        message: replyText.trim(),
        sync_to_3pl: replySync3pl,
      });
      if (!res?.success) throw new Error(res?.error || 'Failed to post reply');
      setReplyTargetId(null);
      setReplyText('');
      setReplySync3pl(false);
      showToast('success', res.synced_to_3pl ? 'Reply saved & forwarded to 3PL.' : 'Reply posted to D1.');
      await loadComments();
    } catch (e) {
      showToast('error', e.message || 'Reply failed');
    } finally {
      setPostingReply(false);
    }
  };

  const handleCreateNewComment = async (e) => {
    e.preventDefault();
    if (!newSelectedShip || !newMessage.trim()) return;
    setPostingNew(true);
    try {
      const res = await d1Api.postShipmentComment(newSelectedShip, {
        company_id: companyId,
        tracking_code: newSelectedShip,
        author_role: 'ADMIN',
        author_id: session?.userId || 1,
        author_name: actorName,
        visibility: newVisibility,
        comment_type: newCommentType,
        message: newMessage.trim(),
        is_pinned: newPinned,
        sync_to_3pl: newSync3pl,
      });
      if (!res?.success) throw new Error(res?.error || 'Failed to add comment');
      setNewModalOpen(false);
      setNewSelectedShip('');
      setNewMessage('');
      setNewPinned(false);
      setNewSync3pl(false);
      showToast('success', res.synced_to_3pl ? 'Comment posted & synced to 3PL.' : 'Comment added to shipment.');
      await loadComments();
    } catch (err) {
      showToast('error', err.message || 'Could not add comment');
    } finally {
      setPostingNew(false);
    }
  };

  return (
    <div style={{ maxWidth: embedded ? '100%' : '1380px', margin: '0 auto', paddingBottom: '36px' }}>
      {/* Header Banner */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '18px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1 style={{ margin: 0, fontSize: '21px', fontWeight: 800, color: 'var(--theme-color, #dc2626)' }}>
              All Shipments Comments &amp; Operational Notes
            </h1>
            <span
              style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                color: '#334155',
                padding: '3px 9px',
                borderRadius: '999px',
                fontSize: '11px',
                fontWeight: 700,
              }}
            >
              Cloudflare D1 Live
            </span>
          </div>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
            Unified hub to inspect every shipment comment, pin priority notes, resolve escalations, and jump to Shipment Details or Tracking View.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={loadComments}
            disabled={loading}
            style={{
              background: '#ffffff',
              border: '1px solid #cbd5e1',
              color: '#334155',
              borderRadius: '8px',
              padding: '8px 13px',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Refresh D1</span>
          </button>
          <button
            type="button"
            onClick={() => setNewModalOpen(true)}
            style={{
              background: '#dc2626',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              padding: '8px 15px',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 2px 6px rgba(220,38,38,0.25)',
            }}
          >
            <Plus size={15} />
            <span>Add Shipment Comment</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          style={{
            marginBottom: '14px',
            padding: '10px 14px',
            borderRadius: '9px',
            background: feedback.type === 'error' ? '#fef2f2' : '#f0fdf4',
            border: `1px solid ${feedback.type === 'error' ? '#fecaca' : '#bbf7d0'}`,
            color: feedback.type === 'error' ? '#b91c1c' : '#15803d',
            fontSize: '12.5px',
            fontWeight: 700,
          }}
        >
          {feedback.text}
        </div>
      )}

      {/* KPI Summary Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '12px', marginBottom: '16px' }}>
        {[
          { label: 'Total Comments', value: summary.total || 0, sub: `${summary.resolved || 0} resolved`, color: '#0f172a', icon: <MessageSquare size={17} color="#dc2626" />, bg: '#fef2f2' },
          { label: 'Unresolved Action', value: summary.unresolved || 0, sub: 'Open follow-ups', color: '#c2410c', icon: <AlertTriangle size={17} color="#ea580c" />, bg: '#fff7ed' },
          { label: 'Pinned Notes', value: summary.pinned || 0, sub: 'Priority instructions', color: '#b45309', icon: <Pin size={17} color="#d97706" />, bg: '#fffbeb' },
          { label: 'COD / Address / Return', value: summary.issue_flags || 0, sub: `${summary.escalations || 0} open escalations`, color: '#b91c1c', icon: <AlertTriangle size={17} color="#dc2626" />, bg: '#fef2f2' },
        ].map((card) => (
          <div
            key={card.label}
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '11px',
              padding: '13px 15px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>{card.label}</div>
              <div style={{ fontSize: '21px', fontWeight: 800, color: card.color, marginTop: '2px' }}>{card.value}</div>
              <div style={{ fontSize: '11px', color: '#64748b' }}>{card.sub}</div>
            </div>
            <div style={{ width: '36px', height: '36px', borderRadius: '9px', background: card.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {card.icon}
            </div>
          </div>
        ))}
      </div>

      {/* Quick Filter Pills + Search & Dropdowns */}
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px 16px', marginBottom: '16px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px', marginBottom: '12px' }}>
          {[
            { id: 'ALL', label: `All (${summary.total || 0})` },
            { id: 'UNRESOLVED', label: `Unresolved Action Needed (${summary.unresolved || 0})` },
            { id: 'PINNED', label: `Pinned (${summary.pinned || 0})` },
            { id: 'ISSUES', label: `COD / Address / Return (${summary.issue_flags || 0})` },
            { id: 'ESCALATION', label: `Escalations (${summary.escalations || 0})` },
            { id: 'INTERNAL', label: `Internal Admin (${summary.internal_only || 0})` },
            { id: '3PL', label: `3PL Synced (${summary.synced_3pl || 0})` },
          ].map((pill) => {
            const active = quickFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setQuickFilter(pill.id)}
                style={{
                  padding: '5px 11px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: active ? '#dc2626' : '#f8fafc',
                  color: active ? '#ffffff' : '#334155',
                  border: active ? '1px solid #dc2626' : '1px solid #e2e8f0',
                }}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
          <div style={{ position: 'relative' }}>
            <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search AWB, 3PL #, receiver, phone, comment..."
              style={{ width: '100%', padding: '8px 10px 8px 32px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }}
            />
          </div>

          <select
            value={authorRole}
            onChange={(e) => setAuthorRole(e.target.value)}
            style={{ padding: '8px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
          >
            <option value="ALL">All Author Roles</option>
            <option value="ADMIN">Admin</option>
            <option value="BRANCH">Branch</option>
            <option value="VENDOR">Vendor</option>
            <option value="RIDER">Rider</option>
            <option value="EXTERNAL_3PL">External 3PL</option>
            <option value="SYSTEM">System</option>
          </select>

          <select
            value={commentType}
            onChange={(e) => setCommentType(e.target.value)}
            style={{ padding: '8px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
          >
            <option value="ALL">All Comment Types</option>
            <option value="GENERAL">General</option>
            <option value="DELIVERY_INSTRUCTION">Delivery Instruction</option>
            <option value="ADDRESS_ISSUE">Address Issue</option>
            <option value="COD_QUERY">COD Query</option>
            <option value="RETURN_FOLLOWUP">Return Follow-up</option>
            <option value="ESCALATION">Escalation</option>
          </select>

          <select
            value={visibility}
            onChange={(e) => setVisibility(e.target.value)}
            style={{ padding: '8px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
          >
            <option value="ALL">All Visibilities</option>
            <option value="INTERNAL_ADMIN">Internal Admin Only</option>
            <option value="SHARED_PORTAL">Shared Portal</option>
            <option value="EXTERNAL_3PL_SYNC">3PL Synced</option>
          </select>
        </div>
      </div>

      {/* Comments Feed */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {loading ? (
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '40px', textAlign: 'center', color: '#64748b' }}>
            Loading shipment comments from Cloudflare D1...
          </div>
        ) : comments.length === 0 ? (
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '40px', textAlign: 'center', color: '#64748b' }}>
            No shipment comments matching the current filters.
          </div>
        ) : (
          comments.map((c) => {
            const visMeta = VISIBILITY_META[c.visibility] || VISIBILITY_META.SHARED_PORTAL;
            const typeMeta = COMMENT_TYPE_META[c.comment_type] || COMMENT_TYPE_META.GENERAL;
            const roleMeta = AUTHOR_ROLE_META[c.author_role] || AUTHOR_ROLE_META.ADMIN;
            const isReplying = replyTargetId === c.id;
            const isEditing = editingId === c.id;
            const targetShipKey = c.tracking_code || c.shipment_id;

            return (
              <div
                key={c.id}
                style={{
                  background: c.is_pinned ? '#fffbeb' : '#ffffff',
                  border: `1.5px solid ${c.is_pinned ? '#fcd34d' : c.is_resolved ? '#bbf7d0' : '#e2e8f0'}`,
                  borderRadius: '12px',
                  padding: '15px 18px',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                }}
              >
                {/* Top Row: Shipment Identity + Jump Buttons */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', paddingBottom: '10px', borderBottom: '1px solid #f1f5f9' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => handleOpenInspector(targetShipKey, 'details')}
                      style={{
                        background: '#fef2f2',
                        border: '1px solid #fecaca',
                        color: '#dc2626',
                        fontFamily: 'monospace',
                        fontWeight: 800,
                        fontSize: '13px',
                        padding: '3px 9px',
                        borderRadius: '7px',
                        cursor: 'pointer',
                      }}
                    >
                      {c.tracking_code || `#${c.shipment_id}`}
                    </button>
                    {c.shipment_meta?.status_label && (
                      <span style={{ background: '#f1f5f9', color: '#0f172a', padding: '2px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: 700 }}>
                        {c.shipment_meta.status_label}
                      </span>
                    )}
                    {c.third_party_order_id && (
                      <span style={{ background: '#f5f3ff', color: '#6d28d9', padding: '2px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: 700 }}>
                        3PL #{c.third_party_order_id}
                      </span>
                    )}
                    {c.shipment_meta?.receiver_name && (
                      <span style={{ fontSize: '12px', color: '#475569' }}>
                        Receiver: <b>{c.shipment_meta.receiver_name}</b>
                        {c.shipment_meta.receiver_phone ? ` (${c.shipment_meta.receiver_phone})` : ''}
                      </span>
                    )}
                    {c.shipment_meta?.cod_amount > 0 && (
                      <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#15803d' }}>
                        COD: NPR {Number(c.shipment_meta.cod_amount).toLocaleString()}
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => handleOpenInspector(targetShipKey, 'details')}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #cbd5e1',
                        color: '#0f172a',
                        borderRadius: '7px',
                        padding: '4px 10px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      <Package size={12} /> Shipment Details
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenInspector(targetShipKey, 'tracking')}
                      style={{
                        background: '#eff6ff',
                        border: '1px solid #bfdbfe',
                        color: '#1d4ed8',
                        borderRadius: '7px',
                        padding: '4px 10px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      <MapPin size={12} /> Tracking View
                    </button>
                  </div>
                </div>

                {/* Comment Metadata & Badges */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginTop: '10px' }}>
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
                    {c.is_resolved ? (
                      <span style={{ color: '#15803d', fontSize: '11px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                        <CheckCircle2 size={11} /> Resolved{c.resolved_by ? ` · ${c.resolved_by}` : ''}
                      </span>
                    ) : (
                      <span style={{ color: '#c2410c', fontSize: '11px', fontWeight: 700 }}>● Open</span>
                    )}
                  </div>
                  <span style={{ fontSize: '11.5px', color: '#64748b' }}>{fmtTs(c.created_at)}</span>
                </div>

                {/* Comment Body or Inline Edit */}
                {isEditing ? (
                  <div style={{ marginTop: '10px' }}>
                    <textarea
                      rows={2}
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
                    />
                    <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(c.id)}
                        style={{ background: '#15803d', color: '#fff', border: 'none', borderRadius: '6px', padding: '5px 12px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                      >
                        Save Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => { setEditingId(null); setEditingText(''); }}
                        style={{ background: '#f1f5f9', color: '#334155', border: 'none', borderRadius: '6px', padding: '5px 12px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ marginTop: '9px', fontSize: '13.5px', color: '#1e293b', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                    {c.message}
                  </div>
                )}

                {/* Inline Actions Bar */}
                <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap', marginTop: '11px', paddingTop: '9px', borderTop: '1px solid #f1f5f9' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setReplyTargetId(isReplying ? null : c.id);
                      setReplyText('');
                      setReplyVisibility('SHARED_PORTAL');
                      setReplySync3pl(false);
                    }}
                    style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: '6px', padding: '4px 10px', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <Reply size={12} /> Reply
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTogglePin(c)}
                    style={{ background: '#f8fafc', border: '1px solid #e2e8f0', color: c.is_pinned ? '#b45309' : '#475569', borderRadius: '6px', padding: '4px 10px', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <Pin size={12} /> {c.is_pinned ? 'Unpin' : 'Pin'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleResolve(c)}
                    style={{ background: c.is_resolved ? '#f0fdf4' : '#f8fafc', border: '1px solid #e2e8f0', color: c.is_resolved ? '#15803d' : '#334155', borderRadius: '6px', padding: '4px 10px', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    {c.is_resolved ? <RotateCcw size={12} /> : <CheckCircle2 size={12} />}
                    {c.is_resolved ? 'Reopen' : 'Mark Resolved'}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setEditingId(c.id); setEditingText(c.message); }}
                    style={{ background: '#f8fafc', border: '1px solid #e2e8f0', color: '#475569', borderRadius: '6px', padding: '4px 10px', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <Edit2 size={12} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(c)}
                    style={{ background: '#ffffff', border: '1px solid #fecaca', color: '#b91c1c', borderRadius: '6px', padding: '4px 10px', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                </div>

                {/* Inline Quick Reply Box */}
                {isReplying && (
                  <div style={{ marginTop: '10px', padding: '12px', background: '#f8fafc', borderRadius: '9px', border: '1px solid #e2e8f0' }}>
                    <textarea
                      rows={2}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={`Reply to ${c.tracking_code || `#${c.shipment_id}`}...`}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginTop: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <select
                          value={replyVisibility}
                          onChange={(e) => setReplyVisibility(e.target.value)}
                          style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                        >
                          <option value="SHARED_PORTAL">Shared Portal</option>
                          <option value="INTERNAL_ADMIN">Internal Admin Only</option>
                          <option value="EXTERNAL_3PL_SYNC">3PL Sync</option>
                        </select>
                        {c.third_party_order_id && (
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', color: '#5b21b6', fontWeight: 600, cursor: 'pointer' }}>
                            <input type="checkbox" checked={replySync3pl} onChange={(e) => setReplySync3pl(e.target.checked)} />
                            Forward to 3PL
                          </label>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => setReplyTargetId(null)}
                          style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '5px 10px', fontSize: '12px', cursor: 'pointer' }}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={postingReply || !replyText.trim()}
                          onClick={() => handleSubmitReply(c)}
                          style={{ background: '#dc2626', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '5px 12px', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                        >
                          <Send size={12} /> {postingReply ? 'Sending...' : 'Send Reply'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Add Comment to Any Shipment Modal */}
      {newModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <form
            onSubmit={handleCreateNewComment}
            style={{
              background: '#ffffff',
              borderRadius: '14px',
              width: '100%',
              maxWidth: '540px',
              padding: '20px 22px',
              boxShadow: '0 20px 45px rgba(0,0,0,0.2)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                Add Comment to Shipment (D1)
              </h2>
              <button
                type="button"
                onClick={() => setNewModalOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ marginBottom: '10px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                Search &amp; Select Shipment *
              </label>
              <input
                type="text"
                value={newShipQuery}
                onChange={(e) => setNewShipQuery(e.target.value)}
                placeholder="Filter by Tracking #, Receiver, Phone..."
                style={{ width: '100%', padding: '7px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12.5px', marginBottom: '6px', boxSizing: 'border-box' }}
              />
              <select
                required
                value={newSelectedShip}
                onChange={(e) => setNewSelectedShip(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
              >
                <option value="">— Choose Shipment —</option>
                {shipmentChoices.map((s) => (
                  <option key={s.id} value={s.tracking_number}>
                    {s.tracking_number} — {s.receiver_name} ({s.status})
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Visibility</label>
                <select
                  value={newVisibility}
                  onChange={(e) => setNewVisibility(e.target.value)}
                  style={{ width: '100%', padding: '7px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                >
                  <option value="SHARED_PORTAL">Shared Portal</option>
                  <option value="INTERNAL_ADMIN">Internal Admin Only</option>
                  <option value="EXTERNAL_3PL_SYNC">External 3PL Sync</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Category</label>
                <select
                  value={newCommentType}
                  onChange={(e) => setNewCommentType(e.target.value)}
                  style={{ width: '100%', padding: '7px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                >
                  <option value="GENERAL">General</option>
                  <option value="DELIVERY_INSTRUCTION">Delivery Instruction</option>
                  <option value="ADDRESS_ISSUE">Address Issue</option>
                  <option value="COD_QUERY">COD Query</option>
                  <option value="RETURN_FOLLOWUP">Return Follow-up</option>
                  <option value="ESCALATION">Escalation</option>
                </select>
              </div>
            </div>

            <div style={{ marginBottom: '10px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Message *</label>
              <textarea
                rows={3}
                required
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Enter operational note or instruction..."
                style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', marginBottom: '14px', fontSize: '12px' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                <input type="checkbox" checked={newPinned} onChange={(e) => setNewPinned(e.target.checked)} />
                Pin note
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', color: '#5b21b6', fontWeight: 600 }}>
                <input type="checkbox" checked={newSync3pl} onChange={(e) => setNewSync3pl(e.target.checked)} />
                Forward to 3PL if linked
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setNewModalOpen(false)}
                style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '8px 14px', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={postingNew || !newSelectedShip || !newMessage.trim()}
                style={{ background: '#dc2626', color: '#ffffff', border: 'none', borderRadius: '8px', padding: '8px 16px', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
              >
                {postingNew ? 'Saving...' : 'Save Comment'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default AdminShipmentCommentsPage;
