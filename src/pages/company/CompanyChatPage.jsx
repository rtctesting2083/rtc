import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MessageSquare,
  Search,
  Send,
  Settings,
  Power,
  Tag,
  Check,
  CheckCheck,
  ChevronLeft,
  Building2,
  Paperclip,
  X,
  RefreshCw,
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

const fmtShortDate = (iso) => {
  if (!iso) return '';
  try {
    const str = String(iso);
    const d = new Date(str.includes('T') ? str : str.replace(' ', 'T') + 'Z');
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { timeZone: 'Asia/Kathmandu', month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
};

const fmtLastSeen = (iso) => {
  if (!iso) return 'Offline';
  try {
    const str = String(iso);
    const d = new Date(str.includes('T') ? str : str.replace(' ', 'T') + 'Z');
    if (isNaN(d.getTime())) return 'Offline';
    const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
    if (diffSec < 60) return 'Last seen just now';
    if (diffSec < 3600) return `Last seen ${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `Last seen ${Math.floor(diffSec / 3600)}h ago`;
    return `Last seen ${fmtShortDate(iso)}`;
  } catch {
    return 'Offline';
  }
};

const getBranchInitials = (name) => {
  const words = String(name || 'BR').replace(/[^a-zA-Z0-9\s]/g, '').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return String(words[0] || 'BR').slice(0, 2).toUpperCase();
};

// Deterministic client-side top-priority sort matching server ORDER BY:
// 1. Online branches first -> 2. Unread DESC -> 3. Recent activity DESC -> 4. Name ASC
const sortConversationsByPresence = (list = []) =>
  [...list].sort((a, b) => {
    const aOnline = a?.is_online ? 1 : 0;
    const bOnline = b?.is_online ? 1 : 0;
    if (bOnline !== aOnline) return bOnline - aOnline;

    const aUnread = Number(a?.admin_unread_count || 0);
    const bUnread = Number(b?.admin_unread_count || 0);
    if (bUnread !== aUnread) return bUnread - aUnread;

    const aTs = a?.last_message_at || a?.last_seen_at || '';
    const bTs = b?.last_message_at || b?.last_seen_at || '';
    if (aTs && !bTs) return -1;
    if (!aTs && bTs) return 1;
    if (aTs !== bTs) return bTs.localeCompare(aTs);

    return String(a?.branch_name || '').localeCompare(String(b?.branch_name || ''));
  });

export function CompanyChatPage() {
  const navigate = useNavigate();
  const { company } = useCompany();
  const { session } = useAuth() || {};
  const companyId = Number(company?.id || 1);

  const [config, setConfig] = useState({ is_chat_enabled: true, allow_order_tagging: true, allow_branch_attachments: false, polling_interval_seconds: 5 });
  const [conversations, setConversations] = useState([]);
  const [onlineCount, setOnlineCount] = useState(0);
  const [totalUnread, setTotalUnread] = useState(0);
  const [search, setSearch] = useState('');
  const [loadingList, setLoadingList] = useState(true);

  const [selectedBranchId, setSelectedBranchId] = useState(null);
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [draftText, setDraftText] = useState('');
  const [orderTag, setOrderTag] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [togglingMaster, setTogglingMaster] = useState(false);

  const lastMsgIdRef = useRef(0);
  const messagesEndRef = useRef(null);

  const selectedThread = conversations.find((c) => Number(c.branch_id) === Number(selectedBranchId)) || null;

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 60);
  };

  const loadConversations = useCallback(
    async (silent = false) => {
      if (!silent) setLoadingList(true);
      try {
        const res = await d1Api.getAdminChatConversations(companyId, { search: search.trim() });
        if (res?.success) {
          if (res.config) setConfig(res.config);
          const sorted = sortConversationsByPresence(res.conversations || []);
          setConversations(sorted);
          const nextOnline =
            res.online_count !== undefined
              ? Number(res.online_count || 0)
              : sorted.filter((c) => Boolean(c.is_online)).length;
          setOnlineCount(nextOnline);
          const nextUnread = Number(res.total_admin_unread || 0);
          setTotalUnread(nextUnread);
          window.dispatchEvent(new CustomEvent('rtc-chat-unread-updated', { detail: { role: 'ADMIN', unreadCount: nextUnread } }));
        }
      } finally {
        if (!silent) setLoadingList(false);
      }
    },
    [companyId, search]
  );

  // Initial + search fetch
  useEffect(() => {
    const t = setTimeout(() => loadConversations(false), 180);
    return () => clearTimeout(t);
  }, [loadConversations]);

  // Initial full load when selecting a branch thread
  useEffect(() => {
    if (!selectedBranchId) {
      setMessages([]);
      lastMsgIdRef.current = 0;
      return;
    }
    let cancelled = false;
    setLoadingMessages(true);
    setErrorMsg('');
    lastMsgIdRef.current = 0;

    d1Api
      .getChatMessages(selectedBranchId, {
        companyId,
        afterId: 0,
        viewerRole: 'ADMIN',
        markRead: true,
        limit: 120,
      })
      .then((res) => {
        if (cancelled) return;
        if (res?.success) {
          if (res.config) setConfig(res.config);
          const list = res.messages || [];
          setMessages(list);
          lastMsgIdRef.current = list.length ? Number(list[list.length - 1].id) : 0;
          setConversations((prev) => {
            const updated = sortConversationsByPresence(
              prev.map((c) =>
                Number(c.branch_id) === Number(selectedBranchId) ? { ...c, admin_unread_count: 0 } : c
              )
            );
            const nextUnread = updated.reduce((sum, c) => sum + Number(c.admin_unread_count || 0), 0);
            setTotalUnread(nextUnread);
            window.dispatchEvent(new CustomEvent('rtc-chat-unread-updated', { detail: { role: 'ADMIN', unreadCount: nextUnread } }));
            return updated;
          });
          scrollToBottom();
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMessages(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedBranchId, companyId]);

  // Lightweight incremental polling (after_id) + thread list refresh
  useEffect(() => {
    const intervalMs = Math.max(3, Number(config.polling_interval_seconds || 5)) * 1000;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      loadConversations(true);
      if (selectedBranchId) {
        const res = await d1Api.getChatMessages(selectedBranchId, {
          companyId,
          afterId: lastMsgIdRef.current,
          viewerRole: 'ADMIN',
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
            scrollToBottom();
          }
        }
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }, [selectedBranchId, companyId, config.polling_interval_seconds, loadConversations]);

  const handleToggleChatEnabled = async () => {
    setTogglingMaster(true);
    setErrorMsg('');
    try {
      const next = !config.is_chat_enabled;
      const res = await d1Api.updateAdminChatConfig(
        { is_chat_enabled: next, updated_by: session?.name || 'Super Administrator' },
        companyId
      );
      if (res?.success && res.config) {
        setConfig(res.config);
      }
    } finally {
      setTogglingMaster(false);
    }
  };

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
    if (!selectedBranchId || sending) return;
    if (!draftText.trim() && !attachmentUrl) return;
    setSending(true);
    setErrorMsg('');
    try {
      const res = await d1Api.sendChatMessage(selectedBranchId, {
        company_id: companyId,
        sender_role: 'ADMIN',
        sender_user_id: String(session?.userId || session?.id || 'admin'),
        sender_name: session?.name || 'Head Office Admin',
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
      loadConversations(true);
      scrollToBottom();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rtc-chat-shell">
      {/* Top Status & Quick Enable/Disable Bar */}
      <div className="rtc-chat-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <MessageSquare size={20} color="#dc2626" />
          <strong style={{ fontSize: '16px', color: '#0f172a' }}>Branch Support Chat</strong>
          <span
            className={`rtc-chat-online-pill ${onlineCount > 0 ? '' : 'empty'}`}
            title="Branches currently active on Branch Portal"
          >
            <span className={`rtc-chat-presence-dot ${onlineCount > 0 ? 'online' : 'offline'}`} />
            <span>{onlineCount} Online</span>
          </span>
          <span className={`rtc-chat-status-pill ${config.is_chat_enabled ? 'enabled' : 'disabled'}`}>
            <Power size={12} />
            {config.is_chat_enabled ? 'Chat Enabled' : 'Chat Disabled'}
          </span>
          {totalUnread > 0 && (
            <span className="rtc-chat-unread-badge">{totalUnread} unread</span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleToggleChatEnabled}
            disabled={togglingMaster}
            style={{
              minHeight: '38px',
              padding: '6px 12px',
              borderRadius: '8px',
              border: 'none',
              background: config.is_chat_enabled ? '#fee2e2' : '#16a34a',
              color: config.is_chat_enabled ? '#b91c1c' : '#ffffff',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            <Power size={13} />
            <span>{config.is_chat_enabled ? 'Turn OFF' : 'Turn ON'}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/company/settings/chat')}
            style={{
              minHeight: '38px',
              padding: '6px 12px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#334155',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            <Settings size={13} />
            <span>Chat Settings</span>
          </button>
        </div>
      </div>

      {/* Disabled Notice Banner */}
      {!config.is_chat_enabled && (
        <div
          style={{
            background: '#fef2f2',
            border: '1px solid #fca5a5',
            color: '#991b1b',
            borderRadius: '10px',
            padding: '10px 14px',
            fontSize: '13px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <span>Chat is currently DISABLED. Branch portals cannot access chat or send new messages, while history remains preserved.</span>
          <button
            type="button"
            onClick={handleToggleChatEnabled}
            style={{
              padding: '5px 12px',
              borderRadius: '6px',
              border: 'none',
              background: '#16a34a',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Enable Chat Now
          </button>
        </div>
      )}

      {/* Split Thread List + Active Conversation */}
      <div className={`rtc-chat-grid ${mobileShowThread && selectedBranchId ? 'mobile-showing-thread' : 'mobile-showing-list'}`}>
        {/* Left: Branch Threads */}
        <div className="rtc-chat-sidebar">
          <div className="rtc-chat-search-box">
            <div className="rtc-chat-search-wrap">
              <Search
                size={15}
                style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
              />
              <input
                type="text"
                className="rtc-chat-search-input"
                placeholder="Search branch name, code, or phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="rtc-chat-threads">
            {loadingList ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                Loading branches...
              </div>
            ) : conversations.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                No branches matched your search.
              </div>
            ) : (
              conversations.map((c) => {
                const isActive = Number(c.branch_id) === Number(selectedBranchId);
                const isOnline = Boolean(c.is_online);
                return (
                  <button
                    key={c.branch_id}
                    type="button"
                    className={`rtc-chat-thread-item ${isOnline ? 'is-online' : ''} ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      setSelectedBranchId(c.branch_id);
                      setMobileShowThread(true);
                    }}
                  >
                    <div className={`rtc-chat-avatar ${isOnline ? 'online' : ''}`} title={isOnline ? 'Branch Online' : fmtLastSeen(c.last_seen_at)}>
                      {getBranchInitials(c.branch_name)}
                      <span className={`rtc-chat-avatar-dot ${isOnline ? 'online' : 'offline'}`} />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                        <div className="rtc-chat-thread-name" style={{ flex: 1 }}>{c.branch_name}</div>
                        {isOnline && (
                          <span className="rtc-chat-inline-online">
                            <span className="rtc-chat-presence-dot online" style={{ width: '6px', height: '6px' }} />
                            Online
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap', marginTop: '1px' }}>
                        <span>{c.branch_code || `BR-${c.branch_id}`}</span>
                        {c.branch_phone && <span>· {c.branch_phone}</span>}
                        {isOnline && c.active_user_name ? (
                          <span style={{ color: '#15803d', fontWeight: 600 }}>· {c.active_user_name}</span>
                        ) : !isOnline && c.last_seen_at ? (
                          <span style={{ color: '#94a3b8' }}>· {fmtLastSeen(c.last_seen_at)}</span>
                        ) : null}
                      </div>
                      <div className="rtc-chat-thread-preview">
                        {c.last_message_preview
                          ? `${c.last_message_sender_role === 'ADMIN' ? 'You: ' : ''}${c.last_message_preview}`
                          : 'No messages yet — tap to start chat'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px', flexShrink: 0 }}>
                      {c.last_message_at && (
                        <span style={{ fontSize: '10.5px', color: '#64748b' }}>{fmtShortDate(c.last_message_at)}</span>
                      )}
                      {Number(c.admin_unread_count || 0) > 0 && (
                        <span className="rtc-chat-unread-badge">{c.admin_unread_count}</span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Active Branch Thread */}
        <div className="rtc-chat-main">
          {!selectedBranchId ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '28px', textAlign: 'center', color: '#64748b' }}>
              <Building2 size={44} color="#cbd5e1" style={{ marginBottom: '12px' }} />
              <div style={{ fontSize: '16px', fontWeight: 700, color: '#334155' }}>Select a Branch Conversation</div>
              <div style={{ fontSize: '13px', marginTop: '4px', maxWidth: '340px' }}>
                Choose any branch on the left to coordinate pickups, COD settlements, rider handovers, or urgent dispatches.
              </div>
            </div>
          ) : (
            <>
              <div className="rtc-chat-thread-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <button
                    type="button"
                    className="rtc-chat-back-btn"
                    onClick={() => setMobileShowThread(false)}
                    aria-label="Back to branch list"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <div className={`rtc-chat-avatar ${selectedThread?.is_online ? 'online' : ''}`}>
                    {getBranchInitials(selectedThread?.branch_name || `B${selectedBranchId}`)}
                    <span className={`rtc-chat-avatar-dot ${selectedThread?.is_online ? 'online' : 'offline'}`} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <div style={{ fontWeight: 800, fontSize: '14.5px', color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {selectedThread?.branch_name || `Branch #${selectedBranchId}`}
                      </div>
                      {selectedThread?.is_online ? (
                        <span className="rtc-chat-inline-online">
                          <span className="rtc-chat-presence-dot online" style={{ width: '6px', height: '6px' }} />
                          Online
                        </span>
                      ) : (
                        <span className="rtc-chat-inline-offline">
                          <span className="rtc-chat-presence-dot offline" style={{ width: '6px', height: '6px' }} />
                          {fmtLastSeen(selectedThread?.last_seen_at)}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                      {selectedThread?.branch_code || `BR-${selectedBranchId}`}
                      {selectedThread?.branch_phone ? ` · ${selectedThread.branch_phone}` : ''}
                      {selectedThread?.is_online && selectedThread?.active_user_name ? ` · Active: ${selectedThread.active_user_name}` : ''}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => loadConversations(false)}
                  style={{ border: '1px solid #e2e8f0', background: '#ffffff', borderRadius: '8px', padding: '6px 10px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: 600, color: '#475569' }}
                >
                  <RefreshCw size={13} /> Sync
                </button>
              </div>

              <div className="rtc-chat-messages">
                {loadingMessages ? (
                  <div style={{ textAlign: 'center', color: '#64748b', padding: '32px' }}>Loading conversation...</div>
                ) : messages.length === 0 ? (
                  <div style={{ textAlign: 'center', color: '#64748b', padding: '36px 16px', fontSize: '13px' }}>
                    No messages with this branch yet. Send a message below to start the conversation.
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMine = m.sender_role === 'ADMIN';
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
                              <CheckCheck size={13} color="#2563eb" title="Read by branch" />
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

              <form className="rtc-chat-composer" onSubmit={handleSend}>
                {errorMsg && (
                  <div style={{ fontSize: '12px', color: '#b91c1c', background: '#fef2f2', border: '1px solid #fca5a5', padding: '6px 10px', borderRadius: '7px', fontWeight: 600 }}>
                    {errorMsg}
                  </div>
                )}

                {attachmentUrl && (
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: '#f1f5f9', padding: '6px 10px', borderRadius: '8px', width: 'fit-content' }}>
                    <img src={attachmentUrl} alt="Preview" style={{ width: '36px', height: '36px', objectFit: 'cover', borderRadius: '6px' }} />
                    <span style={{ fontSize: '12px', fontWeight: 600 }}>Image attached</span>
                    <button type="button" onClick={() => setAttachmentUrl('')} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#dc2626' }}>
                      <X size={15} />
                    </button>
                  </div>
                )}

                <div className="rtc-chat-composer-tools">
                  {config.allow_order_tagging && (
                    <input
                      type="text"
                      className="rtc-chat-tag-input"
                      placeholder="Optional Order/Tracking ID (e.g. RTC-...)"
                      value={orderTag}
                      onChange={(e) => setOrderTag(e.target.value)}
                      disabled={!config.is_chat_enabled}
                    />
                  )}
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
                      cursor: config.is_chat_enabled ? 'pointer' : 'not-allowed',
                      opacity: config.is_chat_enabled ? 1 : 0.5,
                    }}
                  >
                    <Paperclip size={13} />
                    <span>Photo</span>
                    <input type="file" accept="image/*" onChange={handleAttachImage} disabled={!config.is_chat_enabled} style={{ display: 'none' }} />
                  </label>
                </div>

                <div className="rtc-chat-input-row">
                  <textarea
                    rows={1}
                    className="rtc-chat-textarea"
                    placeholder={config.is_chat_enabled ? 'Type message to branch... (Enter to send)' : 'Chat is disabled — turn ON to reply'}
                    value={draftText}
                    disabled={!config.is_chat_enabled || sending}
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
                    disabled={!config.is_chat_enabled || sending || (!draftText.trim() && !attachmentUrl)}
                  >
                    <Send size={16} />
                    <span>Send</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default CompanyChatPage;
