import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  MessageSquare,
  Send,
  Tag,
  Check,
  CheckCheck,
  Paperclip,
  X,
  RefreshCw,
  ShieldAlert,
  Headphones,
} from 'lucide-react';
import { useCompany } from '../../context/CompanyContext';
import { useAuth } from '../../context/AuthContext';
import { d1Api } from '../../utils/d1Api';
import '../common/AdminBranchChat.css';

const fmtTime = (iso) => {
  if (!iso) return '';
  try {
    const str = String(iso);
    const d = new Date(str.includes('T') ? str : str.replace(' ', 'T') + 'Z');
    if (isNaN(d.getTime())) return str;
    return d.toLocaleTimeString('en-US', {
      timeZone: 'Asia/Kathmandu',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
};

export function BranchChatPage() {
  const outletCtx = useOutletContext() || {};
  const { session } = useAuth() || {};
  const { company, branches = [] } = useCompany();

  const resolvedBranch =
    outletCtx.currentBranch ||
    (branches || []).find((b) => Number(b.id) === Number(session?.branchId)) ||
    null;

  const branchId = Number(resolvedBranch?.id || session?.branchId || 0);
  const companyId = Number(company?.id || 1);
  const senderName = outletCtx.staffUser
    ? `${outletCtx.staffUser.name} (${resolvedBranch?.name || 'Branch'})`
    : resolvedBranch?.name || `Branch #${branchId}`;

  const [config, setConfig] = useState({
    is_chat_enabled: true,
    allow_order_tagging: true,
    allow_branch_attachments: false,
    polling_interval_seconds: 5,
  });
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [draftText, setDraftText] = useState('');
  const [orderTag, setOrderTag] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const lastMsgIdRef = useRef(0);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 60);
  };

  const loadInitial = useCallback(async () => {
    if (!branchId) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const cfgRes = await d1Api.getChatConfig(companyId);
      const cfg = cfgRes?.config || cfgRes || {};
      setConfig({
        is_chat_enabled: cfg.is_chat_enabled !== false,
        allow_order_tagging: cfg.allow_order_tagging !== false,
        allow_branch_attachments: Boolean(cfg.allow_branch_attachments),
        polling_interval_seconds: Number(cfg.polling_interval_seconds || 5),
      });

      if (cfg.is_chat_enabled === false) {
        setMessages([]);
        lastMsgIdRef.current = 0;
        return;
      }

      const msgRes = await d1Api.getChatMessages(branchId, {
        companyId,
        afterId: 0,
        viewerRole: 'BRANCH',
        markRead: true,
        limit: 120,
      });
      if (msgRes?.success) {
        if (msgRes.config) setConfig(msgRes.config);
        const list = msgRes.messages || [];
        setMessages(list);
        lastMsgIdRef.current = list.length ? Number(list[list.length - 1].id) : 0;
        window.dispatchEvent(new CustomEvent('rtc-chat-unread-updated', { detail: { role: 'BRANCH', unreadCount: 0 } }));
        scrollToBottom();
      }
    } finally {
      setLoading(false);
    }
  }, [branchId, companyId]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  // Incremental after_id polling
  useEffect(() => {
    if (!branchId) return;
    const intervalMs = Math.max(3, Number(config.polling_interval_seconds || 5)) * 1000;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      if (!config.is_chat_enabled) {
        const cfgRes = await d1Api.getChatConfig(companyId);
        const cfg = cfgRes?.config || cfgRes || {};
        if (cfg.is_chat_enabled !== false) {
          loadInitial();
        }
        return;
      }

      const res = await d1Api.getChatMessages(branchId, {
        companyId,
        afterId: lastMsgIdRef.current,
        viewerRole: 'BRANCH',
        markRead: true,
        limit: 60,
      });
      if (res?.success) {
        if (res.config) setConfig(res.config);
        const incoming = res.messages || [];
        if (incoming.length > 0) {
          setMessages((prev) => {
            const seen = new Set(prev.map((m) => m.id));
            const merged = [...prev, ...incoming.filter((m) => !seen.has(m.id))];
            lastMsgIdRef.current = merged.length ? Number(merged[merged.length - 1].id) : lastMsgIdRef.current;
            return merged;
          });
          window.dispatchEvent(new CustomEvent('rtc-chat-unread-updated', { detail: { role: 'BRANCH', unreadCount: 0 } }));
          scrollToBottom();
        }
      }
    }, intervalMs);

    return () => clearInterval(timer);
  }, [branchId, companyId, config.is_chat_enabled, config.polling_interval_seconds, loadInitial]);

  const handleAttachImage = (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 800;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        setAttachmentUrl(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!branchId || sending || !config.is_chat_enabled) return;
    if (!draftText.trim() && !attachmentUrl) return;
    setSending(true);
    setErrorMsg('');
    try {
      const res = await d1Api.sendChatMessage(branchId, {
        company_id: companyId,
        sender_role: 'BRANCH',
        sender_user_id: String(session?.staffUserId || branchId),
        sender_name: senderName,
        message_text: draftText.trim(),
        related_shipment_id: orderTag.trim() || null,
        attachment_url: attachmentUrl || null,
      });
      if (!res?.success) {
        if (res?.code === 'CHAT_DISABLED') {
          setConfig((prev) => ({ ...prev, is_chat_enabled: false }));
        }
        throw new Error(res?.error || 'Failed to send message');
      }
      if (res.message) {
        setMessages((prev) => {
          const exists = prev.some((m) => m.id === res.message.id);
          const next = exists ? prev : [...prev, res.message];
          lastMsgIdRef.current = Number(res.message.id || lastMsgIdRef.current);
          return next;
        });
      }
      setDraftText('');
      setOrderTag('');
      setAttachmentUrl('');
      scrollToBottom();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSending(false);
    }
  };

  if (!loading && !config.is_chat_enabled) {
    return (
      <div style={{ maxWidth: '580px', margin: '48px auto', padding: '0 16px' }}>
        <div
          style={{
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '16px',
            padding: '36px 24px',
            textAlign: 'center',
            boxShadow: '0 4px 18px rgba(15, 23, 42, 0.05)',
          }}
        >
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '14px',
              background: '#fef2f2',
              color: '#dc2626',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '14px',
            }}
          >
            <ShieldAlert size={28} />
          </div>
          <h2 style={{ margin: '0 0 8px', fontSize: '19px', fontWeight: 800, color: '#0f172a' }}>
            Chat is currently disabled by Admin
          </h2>
          <p style={{ margin: '0 0 20px', fontSize: '13.5px', color: '#64748b', lineHeight: 1.55 }}>
            Company Administration has temporarily turned off Branch Chat. Your previous chat history is safely preserved and will reappear as soon as Admin re-enables chat.
          </p>
          <button
            type="button"
            onClick={loadInitial}
            style={{
              minHeight: '42px',
              padding: '8px 18px',
              borderRadius: '9px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#0f172a',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <RefreshCw size={14} /> Check Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rtc-chat-shell">
      <div className="rtc-chat-grid single-col">
        <div className="rtc-chat-main">
          {/* Header */}
          <div className="rtc-chat-thread-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '10px',
                  background: '#fef2f2',
                  color: '#dc2626',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Headphones size={20} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: '15px', color: '#0f172a' }}>
                  Head Office Admin Support
                </div>
                <div style={{ fontSize: '12px', color: '#15803d', fontWeight: 600 }}>
                  ● Live D1 Sync · {resolvedBranch?.name || `Branch #${branchId}`}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={loadInitial}
              style={{
                border: '1px solid #e2e8f0',
                background: '#ffffff',
                borderRadius: '8px',
                padding: '7px 12px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '12px',
                fontWeight: 700,
                color: '#334155',
              }}
            >
              <RefreshCw size={13} /> Sync
            </button>
          </div>

          {/* Messages */}
          <div className="rtc-chat-messages">
            {loading ? (
              <div style={{ textAlign: 'center', color: '#64748b', padding: '32px' }}>Loading chat history...</div>
            ) : messages.length === 0 ? (
              <div style={{ textAlign: 'center', color: '#64748b', padding: '44px 16px' }}>
                <MessageSquare size={38} color="#cbd5e1" style={{ marginBottom: '10px' }} />
                <div style={{ fontSize: '14.5px', fontWeight: 700, color: '#334155' }}>Start a conversation with Head Office</div>
                <div style={{ fontSize: '12.5px', marginTop: '4px' }}>
                  Ask about pickups, COD settlements, wallet top-ups, riders, or tag a tracking number.
                </div>
              </div>
            ) : (
              messages.map((m) => {
                const isMine = m.sender_role === 'BRANCH';
                return (
                  <div key={m.id} className={`rtc-chat-bubble-row ${isMine ? 'mine' : 'theirs'}`}>
                    <div className="rtc-chat-bubble">
                      {m.related_shipment_id && (
                        <div className="rtc-chat-order-chip">
                          <Tag size={11} /> {m.related_shipment_id}
                        </div>
                      )}
                      <div>{m.message_text}</div>
                      {m.attachment_url && (
                        <img
                          src={m.attachment_url}
                          alt="Attachment"
                          style={{ marginTop: '8px', maxWidth: '240px', maxHeight: '180px', borderRadius: '8px', display: 'block' }}
                        />
                      )}
                    </div>
                    <div className="rtc-chat-meta">
                      <span>{isMine ? 'You' : m.sender_name}</span>
                      <span>·</span>
                      <span>{fmtTime(m.created_at)}</span>
                      {isMine && (
                        m.is_read_by_recipient ? (
                          <CheckCheck size={13} color="#2563eb" title="Read by Admin" />
                        ) : (
                          <Check size={13} color="#94a3b8" title="Sent" />
                        )
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Composer */}
          <form className="rtc-chat-composer" onSubmit={handleSend}>
            {errorMsg && (
              <div style={{ fontSize: '12px', color: '#b91c1c', background: '#fef2f2', border: '1px solid #fca5a5', padding: '6px 10px', borderRadius: '7px', fontWeight: 600 }}>
                {errorMsg}
              </div>
            )}

            {attachmentUrl && (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: '#f1f5f9', padding: '6px 10px', borderRadius: '8px', width: 'fit-content' }}>
                <img src={attachmentUrl} alt="Preview" style={{ width: '36px', height: '36px', objectFit: 'cover', borderRadius: '6px' }} />
                <span style={{ fontSize: '12px', fontWeight: 600 }}>Photo ready</span>
                <button type="button" onClick={() => setAttachmentUrl('')} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#dc2626' }}>
                  <X size={15} />
                </button>
              </div>
            )}

            {(config.allow_order_tagging || config.allow_branch_attachments) && (
              <div className="rtc-chat-composer-tools">
                {config.allow_order_tagging && (
                  <input
                    type="text"
                    className="rtc-chat-tag-input"
                    placeholder="Tag Order / Tracking # (optional)"
                    value={orderTag}
                    onChange={(e) => setOrderTag(e.target.value)}
                  />
                )}
                {config.allow_branch_attachments && (
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      fontSize: '12px',
                      fontWeight: 600,
                      color: '#334155',
                      cursor: 'pointer',
                    }}
                  >
                    <Paperclip size={13} />
                    <span>Photo</span>
                    <input type="file" accept="image/*" onChange={handleAttachImage} style={{ display: 'none' }} />
                  </label>
                )}
              </div>
            )}

            <div className="rtc-chat-input-row">
              <textarea
                rows={1}
                className="rtc-chat-textarea"
                placeholder="Write a message to Head Office Admin..."
                value={draftText}
                disabled={sending}
                onChange={(e) => setDraftText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend(e);
                  }
                }}
              />
              <button
                type="submit"
                className="rtc-chat-send-btn"
                disabled={sending || (!draftText.trim() && !attachmentUrl)}
              >
                <Send size={16} />
                <span>Send</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default BranchChatPage;
