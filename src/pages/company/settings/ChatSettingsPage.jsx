import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MessageSquare,
  Power,
  Tag,
  Paperclip,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { useCompany } from '../../../context/CompanyContext';
import { useAuth } from '../../../context/AuthContext';
import { d1Api } from '../../../utils/d1Api';

export function ChatSettingsPage() {
  const navigate = useNavigate();
  const { company } = useCompany();
  const { session } = useAuth() || {};
  const companyId = Number(company?.id || 1);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [isChatEnabled, setIsChatEnabled] = useState(true);
  const [allowOrderTagging, setAllowOrderTagging] = useState(true);
  const [allowBranchAttachments, setAllowBranchAttachments] = useState(false);
  const [pollingSeconds, setPollingSeconds] = useState(5);
  const [metaInfo, setMetaInfo] = useState({ updated_by: '', updated_at: '' });

  const loadConfig = async () => {
    setLoading(true);
    try {
      const res = await d1Api.getChatConfig(companyId);
      const cfg = res?.config || res || {};
      setIsChatEnabled(cfg.is_chat_enabled !== false);
      setAllowOrderTagging(cfg.allow_order_tagging !== false);
      setAllowBranchAttachments(Boolean(cfg.allow_branch_attachments));
      setPollingSeconds(Number(cfg.polling_interval_seconds || 5));
      setMetaInfo({ updated_by: cfg.updated_by || 'SYSTEM', updated_at: cfg.updated_at || '' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, [companyId]);

  const persistUpdate = async (patch) => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await d1Api.updateAdminChatConfig(
        {
          is_chat_enabled: isChatEnabled,
          allow_order_tagging: allowOrderTagging,
          allow_branch_attachments: allowBranchAttachments,
          polling_interval_seconds: Number(pollingSeconds || 5),
          updated_by: session?.name || 'Super Administrator',
          ...patch,
        },
        companyId
      );
      if (!res?.success) throw new Error(res?.error || 'Failed to save chat settings');
      const cfg = res.config || {};
      setIsChatEnabled(Boolean(cfg.is_chat_enabled));
      setAllowOrderTagging(Boolean(cfg.allow_order_tagging));
      setAllowBranchAttachments(Boolean(cfg.allow_branch_attachments));
      setPollingSeconds(Number(cfg.polling_interval_seconds || 5));
      setMetaInfo({ updated_by: cfg.updated_by || 'Super Administrator', updated_at: cfg.updated_at || '' });
      setFeedback({ type: 'success', message: res.message || 'Chat settings saved to Cloudflare D1.' });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMaster = () => {
    const next = !isChatEnabled;
    setIsChatEnabled(next);
    persistUpdate({ is_chat_enabled: next });
  };

  return (
    <div style={{ maxWidth: '920px', margin: '0 auto', padding: '8px 4px 40px' }}>
      {/* Hero Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
          color: '#ffffff',
          borderRadius: '16px',
          padding: '22px 24px',
          marginBottom: '20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <MessageSquare size={24} color="#ffffff" />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#ffffff' }}>
              Communication &amp; Branch Chat Settings
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#94a3b8' }}>
              Control real-time Admin &amp; Branch messaging backed by Cloudflare D1 without disrupting core courier operations.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/company/chat')}
          style={{
            minHeight: '42px',
            padding: '8px 16px',
            borderRadius: '10px',
            border: '1px solid rgba(255,255,255,0.22)',
            background: 'rgba(255,255,255,0.1)',
            color: '#ffffff',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <span>Open Branch Chat Inbox</span>
          <ArrowRight size={15} />
        </button>
      </div>

      {feedback && (
        <div
          style={{
            marginBottom: '16px',
            padding: '12px 16px',
            borderRadius: '10px',
            background: feedback.type === 'success' ? '#f0fdf4' : '#fef2f2',
            border: `1px solid ${feedback.type === 'success' ? '#86efac' : '#fca5a5'}`,
            color: feedback.type === 'success' ? '#166534' : '#991b1b',
            fontSize: '13.5px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          {feedback.type === 'success' ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Master Enable / Disable Switch Card */}
      <div
        style={{
          background: '#ffffff',
          border: `2px solid ${isChatEnabled ? '#86efac' : '#fca5a5'}`,
          borderRadius: '16px',
          padding: '22px',
          marginBottom: '18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
          boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
        }}
      >
        <div style={{ flex: '1 1 320px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
            <Power size={20} color={isChatEnabled ? '#16a34a' : '#dc2626'} />
            <h2 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
              Master Switch: Admin &amp; Branch Chat
            </h2>
            <span
              style={{
                padding: '3px 10px',
                borderRadius: '999px',
                fontSize: '11.5px',
                fontWeight: 800,
                background: isChatEnabled ? '#dcfce7' : '#fee2e2',
                color: isChatEnabled ? '#15803d' : '#b91c1c',
              }}
            >
              {isChatEnabled ? 'ENABLED' : 'DISABLED'}
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '13px', color: '#475569', lineHeight: 1.55 }}>
            {isChatEnabled
              ? 'Branches can see the Admin Chat menu and exchange real-time messages with Head Office.'
              : 'Chat entry points are hidden on the Branch Portal and new messages are blocked with HTTP 403 CHAT_DISABLED. All existing chat history remains safely stored in Cloudflare D1.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleMaster}
          disabled={loading || saving}
          style={{
            minHeight: '46px',
            padding: '10px 22px',
            borderRadius: '12px',
            border: 'none',
            background: isChatEnabled ? '#dc2626' : '#16a34a',
            color: '#ffffff',
            fontSize: '14px',
            fontWeight: 800,
            cursor: loading || saving ? 'not-allowed' : 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <Power size={16} />
          <span>{saving ? 'Updating...' : isChatEnabled ? 'Disable Chat' : 'Enable Chat'}</span>
        </button>
      </div>

      {/* Granular Controls Card */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '16px',
          padding: '22px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 800, color: '#0f172a' }}>
          Granular Chat Controls
        </h3>

        {/* Toggle 1: Order / Waybill Tagging */}
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '14px',
            padding: '14px',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            background: '#f8fafc',
            cursor: 'pointer',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
            <Tag size={18} color="#2563eb" style={{ marginTop: '2px', flexShrink: 0 }} />
            <div>
              <div style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a' }}>Allow Order / Waybill Tagging</div>
              <div style={{ fontSize: '12.5px', color: '#64748b' }}>
                Let Admin and Branch teams tag a Shipment Tracking ID (e.g. RTC-20261204-21) directly inside chat messages.
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={allowOrderTagging}
            onChange={(e) => setAllowOrderTagging(e.target.checked)}
            style={{ width: '20px', height: '20px', accentColor: '#dc2626', flexShrink: 0 }}
          />
        </label>

        {/* Toggle 2: Branch Attachments */}
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '14px',
            padding: '14px',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            background: '#f8fafc',
            cursor: 'pointer',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
            <Paperclip size={18} color="#7c3aed" style={{ marginTop: '2px', flexShrink: 0 }} />
            <div>
              <div style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a' }}>Allow Branch Image Attachments</div>
              <div style={{ fontSize: '12.5px', color: '#64748b' }}>
                Allow branches to attach compressed photo notes (e.g. damaged parcel or POD slip) inside chat threads.
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={allowBranchAttachments}
            onChange={(e) => setAllowBranchAttachments(e.target.checked)}
            style={{ width: '20px', height: '20px', accentColor: '#dc2626', flexShrink: 0 }}
          />
        </label>

        {/* Polling Interval */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            padding: '14px',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            background: '#f8fafc',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', flex: '1 1 260px' }}>
            <Clock size={18} color="#0f766e" style={{ marginTop: '2px', flexShrink: 0 }} />
            <div>
              <div style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a' }}>Incremental Refresh Interval (Seconds)</div>
              <div style={{ fontSize: '12.5px', color: '#64748b' }}>
                Controls lightweight <code>after_id</code> polling interval (3 to 60 seconds) to minimize D1 reads.
              </div>
            </div>
          </div>
          <select
            value={pollingSeconds}
            onChange={(e) => setPollingSeconds(Number(e.target.value))}
            style={{
              minHeight: '40px',
              padding: '6px 12px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              fontSize: '13.5px',
              fontWeight: 700,
              background: '#ffffff',
            }}
          >
            <option value={3}>3 seconds (Fast)</option>
            <option value={5}>5 seconds (Recommended)</option>
            <option value={10}>10 seconds (Balanced)</option>
            <option value={15}>15 seconds (Low D1 usage)</option>
            <option value={30}>30 seconds (Battery saver)</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', paddingTop: '6px' }}>
          <div style={{ fontSize: '12px', color: '#64748b' }}>
            Last updated by <strong>{metaInfo.updated_by || 'SYSTEM'}</strong>
            {metaInfo.updated_at ? ` · ${metaInfo.updated_at}` : ''}
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={loadConfig}
              disabled={loading}
              style={{
                minHeight: '42px',
                padding: '8px 14px',
                borderRadius: '9px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <RefreshCw size={14} /> Refresh
            </button>
            <button
              type="button"
              onClick={() => persistUpdate({})}
              disabled={saving}
              style={{
                minHeight: '42px',
                padding: '8px 20px',
                borderRadius: '9px',
                border: 'none',
                background: 'var(--theme-color, #dc2626)',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '13.5px',
                cursor: saving ? 'not-allowed' : 'pointer',
              }}
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ChatSettingsPage;
