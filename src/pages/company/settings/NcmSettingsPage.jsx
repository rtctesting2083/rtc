import React, { useState, useEffect, useMemo } from 'react';
import {
  Globe,
  Truck,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  RefreshCw,
  Shield,
  Sliders,
  X,
  Search,
  Clock,
  Eye,
  EyeOff,
  Key,
  MapPin,
  Send,
  Zap,
  Package,
  FileText,
  ChevronDown,
  ChevronUp,
  Webhook,
  Activity,
  MessageSquare,
  Wallet,
  ExternalLink,
  RotateCcw,
  Printer,
} from 'lucide-react';
import { ncmApi } from '../../../integrations/ncm/ncmApi';
import { useCompany } from '../../../context/CompanyContext';
import { NcmHandoverModal } from '../../../components/company/NcmHandoverModal';
import { NcmCodRequestsTab } from '../../../components/company/NcmCodRequestsTab';
import {
  NCM_ENVIRONMENTS,
  NCM_DELIVERY_TYPES,
  getNcmStatusMeta,
} from '../../../integrations/ncm/types';
import './UpayaSettingsPage.css';

export function NcmSettingsPage() {
  const { findBranch } = useCompany() || {};
  const [activeTab, setActiveTab] = useState('config'); // 'config' | 'orders' | 'cod' | 'cache' | 'webhook' | 'logs'
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);
  const [showAdvancedUrls, setShowAdvancedUrls] = useState(false);

  // Settings State
  const [isEnabled, setIsEnabled] = useState(false);
  const [environment, setEnvironment] = useState('PRODUCTION');
  const [stagingBaseUrl, setStagingBaseUrl] = useState('https://demo.nepalcanmove.com/api');
  const [productionBaseUrl, setProductionBaseUrl] = useState('https://portal.nepalcanmove.com/api');
  const [stagingApiToken, setStagingApiToken] = useState('');
  const [productionApiToken, setProductionApiToken] = useState('');
  const [showStagingToken, setShowStagingToken] = useState(false);
  const [showProdToken, setShowProdToken] = useState(false);
  const [hasStagingToken, setHasStagingToken] = useState(false);
  const [hasProdToken, setHasProdToken] = useState(false);
  const [defaultDeliveryType, setDefaultDeliveryType] = useState('Door2Door');
  const [defaultFromBranch, setDefaultFromBranch] = useState('BUTWAL');
  const [isPrepaidAccount, setIsPrepaidAccount] = useState(false);
  const [autoSyncOrderStatus, setAutoSyncOrderStatus] = useState(true);
  const [autoSyncCodCharges, setAutoSyncCodCharges] = useState(true);
  const [webhookSecretToken, setWebhookSecretToken] = useState('');
  const [lastReferenceSyncAt, setLastReferenceSyncAt] = useState(null);
  const [detectingOrigin, setDetectingOrigin] = useState(false);

  // Multi-Branch NCM Sender Accounts
  const [senderAccounts, setSenderAccounts] = useState([]);
  const [senderAccBranch, setSenderAccBranch] = useState('');
  const [senderAccToken, setSenderAccToken] = useState('');
  const [senderAccLabel, setSenderAccLabel] = useState('');
  const [senderAccPrepaid, setSenderAccPrepaid] = useState(false);
  const [savingSenderAccount, setSavingSenderAccount] = useState(false);
  const [unlinkingCode, setUnlinkingCode] = useState('');

  // Branches Reference Cache
  const [isSyncingRef, setIsSyncingRef] = useState(false);
  const [refSyncResult, setRefSyncResult] = useState(null);
  const [branchesList, setBranchesList] = useState([]);
  const [branchSearch, setBranchSearch] = useState('');
  const [provinceFilter, setProvinceFilter] = useState('all');

  // Webhook Setup
  const defaultHost = typeof window !== 'undefined' ? window.location.origin : 'https://rtccourrier.pages.dev';
  const [selectedDomain, setSelectedDomain] = useState(defaultHost);
  const [customDomainInput, setCustomDomainInput] = useState('');
  const [isRegisteringWebhook, setIsRegisteringWebhook] = useState(false);
  const [webhookRegSuccess, setWebhookRegSuccess] = useState('');
  const [testingWebhook, setTestingWebhook] = useState('');

  const effectiveOrigin =
    selectedDomain === 'custom' ? customDomainInput.trim() || defaultHost : selectedDomain;
  const deliveryWebhookUrl = `${effectiveOrigin}/api/webhooks/ncm/delivery${
    webhookSecretToken ? `?token=${webhookSecretToken}` : ''
  }`;
  const commentWebhookUrl = `${effectiveOrigin}/api/webhooks/ncm/comments${
    webhookSecretToken ? `?token=${webhookSecretToken}` : ''
  }`;

  // Orders & Dispatch Queue
  const [pendingOrders, setPendingOrders] = useState([]);
  const [loadingPendingOrders, setLoadingPendingOrders] = useState(false);
  const [handoverShipment, setHandoverShipment] = useState(null);
  const [pendingSearch, setPendingSearch] = useState('');

  const [ordersList, setOrdersList] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [dispatchedSearch, setDispatchedSearch] = useState('');
  const [dispatchedStatusFilter, setDispatchedStatusFilter] = useState('all');
  const [isReconciling, setIsReconciling] = useState(false);
  const [reconcileResult, setReconcileResult] = useState(null);

  // Live Track & Comments Modal
  const [selectedOrderTrack, setSelectedOrderTrack] = useState(null);
  const [trackModalOpen, setTrackModalOpen] = useState(false);
  const [newCommentText, setNewCommentText] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [initiatingReturn, setInitiatingReturn] = useState(false);

  // Logs & Synced Comments Tab
  const [logsSubView, setLogsSubView] = useState('api'); // 'api' | 'comments'
  const [logsList, setLogsList] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logTypeFilter, setLogTypeFilter] = useState('');
  const [logStatusFilter, setLogStatusFilter] = useState('');
  const [logSearchQuery, setLogSearchQuery] = useState('');
  const [selectedRawLog, setSelectedRawLog] = useState(null);

  const [syncedComments, setSyncedComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentTypeFilter, setCommentTypeFilter] = useState('');

  // COD Summary Badge
  const [codSummary, setCodSummary] = useState({
    eligibleOrderCount: 0,
    eligibleNetReceivable: 0,
    pendingRequestCount: 0,
  });

  const showToast = (type, message, durationMs = 4500) => {
    setFeedback({ type, message });
    if (durationMs > 0) {
      setTimeout(() => {
        setFeedback((curr) => (curr?.message === message ? null : curr));
      }, durationMs);
    }
  };

  const handleCopy = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2200);
  };

  // Loaders
  const loadSettings = async () => {
    setIsLoading(true);
    try {
      const res = await ncmApi.getSettings();
      if (res?.settings) {
        const s = res.settings;
        setIsEnabled(Boolean(s.is_enabled));
        setEnvironment(s.environment || 'PRODUCTION');
        setStagingBaseUrl(s.staging_base_url || 'https://demo.nepalcanmove.com/api');
        setProductionBaseUrl(s.production_base_url || 'https://portal.nepalcanmove.com/api');
        setStagingApiToken(s.staging_api_token || '');
        setProductionApiToken(s.production_api_token || '');
        setHasStagingToken(Boolean(s.has_staging_token));
        setHasProdToken(Boolean(s.has_production_token));
        setDefaultDeliveryType(s.default_delivery_type || 'Door2Door');
        setDefaultFromBranch(s.default_from_branch || 'BUTWAL');
        setIsPrepaidAccount(Boolean(s.is_prepaid_account));
        setAutoSyncOrderStatus(Boolean(s.auto_sync_order_status));
        setAutoSyncCodCharges(Boolean(s.auto_sync_cod_charges));
        setWebhookSecretToken(s.webhook_secret_token || '');
        setLastReferenceSyncAt(s.last_reference_sync_at || null);
      }
    } catch (err) {
      showToast('error', 'Failed to load NCM settings: ' + err.message, 0);
    } finally {
      setIsLoading(false);
    }
  };

  const loadSenderAccounts = async (envOverride = '') => {
    try {
      const res = await ncmApi.getSenderAccounts(envOverride);
      setSenderAccounts(Array.isArray(res?.accounts) ? res.accounts : []);
    } catch {}
  };

  const loadBranches = async () => {
    try {
      const res = await ncmApi.getBranches('');
      setBranchesList(res?.branches || []);
    } catch {}
  };

  const loadPendingOrders = async (dispatchedLinks = null) => {
    setLoadingPendingOrders(true);
    try {
      const res = await fetch('/api/shipments');
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list)) {
          const linksToCheck = Array.isArray(dispatchedLinks) ? dispatchedLinks : ordersList;
          const linkedIds = new Set(
            (linksToCheck || []).map((l) => String(l.internal_shipment_id || '')).filter(Boolean)
          );
          const excluded = new Set(['delivered', 'cancelled', 'returned', 'returned_to_vendor', 'out_for_delivery']);
          const ready = list.filter((o) => {
            if (!o) return false;
            if (o.third_party_order_id && String(o.third_party_order_id).trim()) return false;
            if (linkedIds.has(String(o.id))) return false;
            if (excluded.has(String(o.status || 'pending').toLowerCase().trim())) return false;
            return true;
          });
          setPendingOrders(ready.slice(0, 200));
        }
      }
    } catch {}
    finally {
      setLoadingPendingOrders(false);
    }
  };

  const loadOrders = async () => {
    setOrdersLoading(true);
    try {
      const res = await ncmApi.getShipmentLinks();
      const fetched = res?.links || [];
      setOrdersList(fetched);
      loadPendingOrders(fetched);
    } catch {}
    finally {
      setOrdersLoading(false);
    }
  };

  const loadLogs = async () => {
    setLogsLoading(true);
    try {
      const res = await ncmApi.getApiLogs({
        type: logTypeFilter,
        status: logStatusFilter,
        ncm_order_id: logSearchQuery,
        limit: 60,
      });
      setLogsList(res?.logs || []);
    } catch {}
    finally {
      setLogsLoading(false);
    }
  };

  const loadSyncedComments = async () => {
    setCommentsLoading(true);
    try {
      const res = await ncmApi.getSyncedComments({ type: commentTypeFilter });
      setSyncedComments(res?.comments || []);
    } catch {}
    finally {
      setCommentsLoading(false);
    }
  };

  const loadCodSummary = async () => {
    try {
      const res = await ncmApi.getCodRequests();
      if (res?.summary) setCodSummary(res.summary);
    } catch {}
  };

  useEffect(() => {
    loadSettings();
    loadSenderAccounts();
    loadBranches();
    loadOrders();
    loadCodSummary();
  }, []);

  useEffect(() => {
    if (environment) loadSenderAccounts(environment);
  }, [environment]);

  useEffect(() => {
    if (activeTab === 'orders') loadOrders();
    else if (activeTab === 'cache' && branchesList.length === 0) loadBranches();
    else if (activeTab === 'logs') {
      loadLogs();
      loadSyncedComments();
    }
  }, [activeTab, logTypeFilter, logStatusFilter, commentTypeFilter]);

  // Actions
  const handleSaveSettings = async (e) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    setFeedback(null);
    try {
      const payload = {
        is_enabled: isEnabled,
        environment,
        staging_base_url: stagingBaseUrl,
        production_base_url: productionBaseUrl,
        default_delivery_type: defaultDeliveryType,
        default_from_branch: defaultFromBranch,
        is_prepaid_account: isPrepaidAccount,
        auto_sync_order_status: autoSyncOrderStatus,
        auto_sync_cod_charges: autoSyncCodCharges,
        webhook_secret_token: webhookSecretToken,
      };
      if (stagingApiToken && !stagingApiToken.includes('•')) {
        payload.staging_api_token = stagingApiToken.trim();
      }
      if (productionApiToken && !productionApiToken.includes('•')) {
        payload.production_api_token = productionApiToken.trim();
      }

      const res = await ncmApi.updateSettings(payload);
      if (res?.settings) {
        setStagingApiToken(res.settings.staging_api_token || '');
        setProductionApiToken(res.settings.production_api_token || '');
        setHasStagingToken(Boolean(res.settings.has_staging_token));
        setHasProdToken(Boolean(res.settings.has_production_token));
      }
      showToast('success', 'NCM (Nepal Can Move) 3PL settings saved to Cloudflare D1.');
    } catch (err) {
      showToast('error', 'Failed to save NCM settings: ' + err.message, 0);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDetectDefaultOrigin = async () => {
    setDetectingOrigin(true);
    try {
      const res = await ncmApi.detectDefaultOrigin();
      if (res?.branchName) {
        setDefaultFromBranch(res.branchName);
        showToast('success', `Verified NCM Origin Branch: ${res.branchName}.`);
      }
    } catch (err) {
      showToast('error', err.message || 'Failed to verify NCM origin branch.', 0);
    } finally {
      setDetectingOrigin(false);
    }
  };

  const handleSaveSenderAccount = async (e) => {
    e.preventDefault();
    if (!senderAccBranch.trim()) {
      showToast('error', 'Please select or enter an NCM Sender Branch.', 0);
      return;
    }
    if (!senderAccToken.trim()) {
      showToast('error', 'Please enter the NCM Vendor API Token for this Sender Branch.', 0);
      return;
    }
    setSavingSenderAccount(true);
    try {
      const res = await ncmApi.saveSenderAccount({
        environment,
        branch_name: senderAccBranch.trim().toUpperCase(),
        account_label: senderAccLabel.trim() || `${senderAccBranch.trim().toUpperCase()} NCM Account`,
        api_token: senderAccToken.trim(),
        is_prepaid_account: senderAccPrepaid,
        is_active: true,
      });
      await loadSenderAccounts(environment);
      setSenderAccBranch('');
      setSenderAccToken('');
      setSenderAccLabel('');
      setSenderAccPrepaid(false);
      if (res?.verificationWarning) {
        showToast('info', res.verificationWarning, 6000);
      } else {
        showToast('success', `Verified & saved NCM Sender Account for ${res?.verifiedBranchName || senderAccBranch.toUpperCase()}.`);
      }
    } catch (err) {
      showToast('error', err.message || 'Failed to save NCM Sender Account.', 0);
    } finally {
      setSavingSenderAccount(false);
    }
  };

  const handleDeleteSenderAccount = async (acc) => {
    if (!window.confirm(`Remove branch-specific NCM API Token for "${acc.branch_name}"?`)) return;
    try {
      await ncmApi.deleteSenderAccount(acc.id);
      await loadSenderAccounts(environment);
      showToast('success', `Removed NCM Sender Account for ${acc.branch_name}.`);
    } catch (err) {
      showToast('error', err.message || 'Failed to delete sender account.', 0);
    }
  };

  const handleSyncReferences = async () => {
    setIsSyncingRef(true);
    setRefSyncResult(null);
    try {
      const res = await ncmApi.syncReferences();
      setRefSyncResult(res);
      setLastReferenceSyncAt(res.syncedAt);
      await loadBranches();
      showToast('success', res.message || `Synced ${res.branchesSynced} NCM branches into D1.`);
    } catch (err) {
      showToast('error', err.message || 'Branch sync failed. Check your NCM API token.', 0);
    } finally {
      setIsSyncingRef(false);
    }
  };

  const handleRegenerateSecret = async () => {
    if (!window.confirm('Regenerate webhook secret token? Remember to update or re-register the webhook URL with NCM.')) return;
    try {
      const res = await ncmApi.regenerateWebhookToken();
      if (res?.token) {
        setWebhookSecretToken(res.token);
        setWebhookRegSuccess('');
        showToast('success', 'New NCM webhook secret token generated.');
      }
    } catch (err) {
      showToast('error', err.message, 0);
    }
  };

  const handleRegisterWebhookRemote = async () => {
    setIsRegisteringWebhook(true);
    setWebhookRegSuccess('');
    try {
      const res = await ncmApi.registerWebhookRemote({
        delivery_webhook_url: deliveryWebhookUrl,
        comment_webhook_url: commentWebhookUrl,
      });
      const msg = res?.message || 'Order Delivery Webhook URL successfully registered on NCM!';
      setWebhookRegSuccess(msg);
      showToast('success', msg);
    } catch (err) {
      showToast('error', 'Failed to register webhook on NCM: ' + err.message, 0);
    } finally {
      setIsRegisteringWebhook(false);
    }
  };

  const handleTestLocalWebhook = async (kind) => {
    setTestingWebhook(kind);
    try {
      const endpoint =
        kind === 'comment'
          ? `/api/webhooks/ncm/comments${webhookSecretToken ? `?token=${encodeURIComponent(webhookSecretToken)}` : ''}`
          : `/api/webhooks/ncm/delivery${webhookSecretToken ? `?token=${encodeURIComponent(webhookSecretToken)}` : ''}`;
      const body =
        kind === 'comment'
          ? {
              order_id: 'TEST-123456',
              comment_id: '789000',
              comment: 'Customer not answering the phone (Test Ping)',
              comment_type: 'Info',
              display: 'External',
              status: 'None',
              timestamp: new Date().toISOString(),
              event: 'comment_added',
              test: true,
            }
          : {
              event: 'order.status.changed',
              order_id: 'TEST-123456',
              status: 'In Transit',
              timestamp: new Date().toISOString(),
              test: true,
            };
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await resp.json().catch(() => ({}));
      if (resp.ok) {
        showToast('success', `NCM ${kind === 'comment' ? 'Comment' : 'Delivery'} Webhook test returned HTTP ${resp.status} (${json.status || 'success'}). Check API & Webhook Logs!`);
        loadLogs();
      } else {
        showToast('error', `Webhook test returned HTTP ${resp.status}: ${json.error || 'Error'}`, 0);
      }
    } catch (err) {
      showToast('error', 'Webhook test failed: ' + err.message, 0);
    } finally {
      setTestingWebhook('');
    }
  };

  const handleReconcileStale = async () => {
    setIsReconciling(true);
    setReconcileResult(null);
    try {
      const res = await ncmApi.reconcileStaleOrders(50);
      setReconcileResult(res);
      await loadOrders();
      showToast('success', `Stale sync finished: checked ${res.totalChecked} orders, updated ${res.reconciledCount}.`);
    } catch (err) {
      showToast('error', 'Reconciliation failed: ' + err.message, 0);
    } finally {
      setIsReconciling(false);
    }
  };

  const handleUnlinkForRedispatch = async (ord) => {
    const code = ord.ncm_order_id;
    if (!code) return;
    if (
      !window.confirm(
        `Unlink NCM order #${code} from ${ord.order_reference_id} so it returns to Pending Orders Ready for NCM Handover?`
      )
    ) {
      return;
    }
    setUnlinkingCode(code);
    try {
      const res = await ncmApi.unlinkShipmentForRedispatch(code);
      showToast('success', res?.message || `Unlinked NCM #${code}.`);
      await loadOrders();
    } catch (err) {
      showToast('error', err.message || 'Could not unlink order.', 0);
    } finally {
      setUnlinkingCode('');
    }
  };

  const handleOpenTrack = async (ncmOrderId) => {
    setSelectedOrderTrack({ loading: true, ncmOrderId });
    setTrackModalOpen(true);
    try {
      const res = await ncmApi.trackOrder(ncmOrderId);
      setSelectedOrderTrack(res?.data || res);
      loadOrders();
    } catch (err) {
      setSelectedOrderTrack({ error: err.message, ncmOrderId });
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    const code = selectedOrderTrack?.ncmOrderId || selectedOrderTrack?.orderId;
    if (!newCommentText.trim() || !code) return;
    setCommentSubmitting(true);
    try {
      await ncmApi.addComment(code, newCommentText.trim());
      setNewCommentText('');
      const res = await ncmApi.trackOrder(code);
      setSelectedOrderTrack(res?.data || res);
      showToast('success', 'Comment posted to NCM operations.');
    } catch (err) {
      showToast('error', 'Failed to send comment: ' + err.message, 0);
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleInitiateReturn = async () => {
    const code = selectedOrderTrack?.ncmOrderId || selectedOrderTrack?.orderId;
    if (!code) return;
    const reason = window.prompt(`Enter return (RTO) reason for NCM order #${code}:`, 'Customer unreachable / requested return');
    if (reason === null) return;
    setInitiatingReturn(true);
    try {
      await ncmApi.initiateReturn(code, reason);
      const res = await ncmApi.trackOrder(code);
      setSelectedOrderTrack(res?.data || res);
      showToast('success', `Return (RTO) initiated for NCM order #${code}.`);
    } catch (err) {
      showToast('error', 'Failed to initiate NCM return: ' + err.message, 0);
    } finally {
      setInitiatingReturn(false);
    }
  };

  const handleToggleCommentFollowup = async (comment) => {
    const nextStatus = comment.followup_status === 'Completed' ? 'Pending' : 'Completed';
    try {
      await ncmApi.updateCommentFollowup(comment.id, nextStatus);
      setSyncedComments((prev) =>
        prev.map((c) => (c.id === comment.id ? { ...c, followup_status: nextStatus } : c))
      );
    } catch {}
  };

  // Filtered Views
  const filteredPendingOrders = useMemo(() => {
    const q = pendingSearch.trim().toLowerCase();
    if (!q) return pendingOrders;
    return pendingOrders.filter((o) => {
      const origName = o.branch_id && findBranch ? findBranch(o.branch_id)?.name || '' : '';
      const destName = o.destination_branch_id && findBranch ? findBranch(o.destination_branch_id)?.name || '' : '';
      return (
        String(o.tracking_number || '').toLowerCase().includes(q) ||
        String(o.receiver_name || '').toLowerCase().includes(q) ||
        String(o.receiver_phone || '').toLowerCase().includes(q) ||
        String(o.sender_name || '').toLowerCase().includes(q) ||
        String(o.delivery_address || o.receiver_address || '').toLowerCase().includes(q) ||
        origName.toLowerCase().includes(q) ||
        destName.toLowerCase().includes(q)
      );
    });
  }, [pendingOrders, pendingSearch, findBranch]);

  const filteredDispatchedOrders = useMemo(() => {
    const q = dispatchedSearch.trim().toLowerCase();
    return ordersList.filter((o) => {
      if (dispatchedStatusFilter !== 'all') {
        if (dispatchedStatusFilter === 'active' && o.is_final_status) return false;
        if (dispatchedStatusFilter === 'delivered' && o.current_status !== 'delivered') return false;
        if (
          dispatchedStatusFilter === 'returned' &&
          !['returned-to-vendor', 'rtv-delivered', 'marked-for-rtv', 'cancelled', 'refunded'].includes(o.current_status)
        ) {
          return false;
        }
      }
      if (!q) return true;
      return (
        String(o.ncm_order_id || '').toLowerCase().includes(q) ||
        String(o.order_reference_id || '').toLowerCase().includes(q) ||
        String(o.from_branch || '').toLowerCase().includes(q) ||
        String(o.to_branch || '').toLowerCase().includes(q) ||
        String(o.current_status || '').toLowerCase().includes(q)
      );
    });
  }, [ordersList, dispatchedSearch, dispatchedStatusFilter]);

  const provinces = useMemo(() => {
    const set = new Set(branchesList.map((b) => b.province).filter(Boolean));
    return ['all', ...Array.from(set).sort()];
  }, [branchesList]);

  const filteredBranches = useMemo(() => {
    const q = branchSearch.trim().toLowerCase();
    return branchesList.filter((b) => {
      if (provinceFilter !== 'all' && b.province !== provinceFilter) return false;
      if (!q) return true;
      return (
        String(b.branch_name || '').toLowerCase().includes(q) ||
        String(b.branch_code || '').toLowerCase().includes(q) ||
        String(b.district || '').toLowerCase().includes(q) ||
        String(b.municipality || '').toLowerCase().includes(q) ||
        String(b.areas_covered || '').toLowerCase().includes(q)
      );
    });
  }, [branchesList, branchSearch, provinceFilter]);

  if (isLoading) {
    return (
      <div className="upaya-page" style={{ padding: '64px 20px', textAlign: 'center', color: '#64748b' }}>
        <RefreshCw className="animate-spin" size={28} style={{ margin: '0 auto 12px', color: '#dc2626' }} />
        <div style={{ fontWeight: 600, fontSize: '14px' }}>Loading NCM (Nepal Can Move) 3PL Module...</div>
      </div>
    );
  }

  const activeEnvMeta = NCM_ENVIRONMENTS[environment] || NCM_ENVIRONMENTS.PRODUCTION;
  const activeTokenConfigured = environment === 'PRODUCTION' ? hasProdToken : hasStagingToken;

  return (
    <div className="upaya-page">
      {/* ── HERO HEADER ── */}
      <div className="upaya-hero">
        <div className="upaya-hero-top">
          <div className="upaya-hero-brand">
            <div className="upaya-hero-icon">
              <Globe size={26} strokeWidth={2.2} />
            </div>
            <div>
              <div className="upaya-hero-title-row">
                <h1 className="upaya-hero-title">NCM (Nepal Can Move) 3PL API Integration</h1>
                <span
                  className="upaya-pill"
                  style={{
                    background: environment === 'PRODUCTION' ? '#fee2e2' : '#e0f2fe',
                    color: environment === 'PRODUCTION' ? '#b91c1c' : '#0369a1',
                    border: `1px solid ${environment === 'PRODUCTION' ? '#fca5a5' : '#7dd3fc'}`,
                  }}
                >
                  {environment}
                </span>
                <span
                  className="upaya-pill"
                  style={{
                    background: isEnabled ? '#dcfce7' : '#f1f5f9',
                    color: isEnabled ? '#15803d' : '#64748b',
                    border: `1px solid ${isEnabled ? '#86efac' : '#cbd5e1'}`,
                  }}
                >
                  <span className="upaya-pill-dot" style={{ background: isEnabled ? '#16a34a' : '#94a3b8' }} />
                  {isEnabled ? 'Active' : 'Disabled'}
                </span>
              </div>
              <p className="upaya-hero-subtitle">
                Manage 3PL order handover, nationwide NCM branches, rate estimation, live tracking, COD settlement reports &amp; webhooks — powered by Cloudflare D1.
              </p>
            </div>
          </div>

          <div className="upaya-hero-actions">
            {activeTab !== 'cod' && (
              <button type="button" className="upaya-btn upaya-btn-green" onClick={() => setActiveTab('cod')}>
                <Wallet size={15} />
                <span>COD Reports &amp; Requests</span>
                {codSummary.eligibleOrderCount > 0 && (
                  <span
                    style={{
                      background: 'rgba(255,255,255,0.22)',
                      color: '#fff',
                      fontSize: '11px',
                      fontWeight: 800,
                      padding: '1px 7px',
                      borderRadius: '999px',
                    }}
                  >
                    {codSummary.eligibleOrderCount}
                  </span>
                )}
              </button>
            )}
            {activeTab !== 'orders' && (
              <button type="button" className="upaya-btn upaya-btn-secondary" onClick={() => setActiveTab('orders')}>
                <Package size={15} />
                <span>Dispatch Queue</span>
                {pendingOrders.length > 0 && (
                  <span
                    style={{
                      background: '#dc2626',
                      color: '#fff',
                      fontSize: '11px',
                      fontWeight: 800,
                      padding: '1px 7px',
                      borderRadius: '999px',
                    }}
                  >
                    {pendingOrders.length}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={handleSaveSettings}
              disabled={isSaving}
              className="upaya-btn upaya-btn-primary"
            >
              {isSaving ? <RefreshCw className="animate-spin" size={16} /> : <CheckCircle2 size={16} />}
              <span>{isSaving ? 'Saving...' : 'Save All Settings'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── INLINE TOAST FEEDBACK ── */}
      {feedback && (
        <div
          className={`upaya-alert ${
            feedback.type === 'success'
              ? 'upaya-alert-success'
              : feedback.type === 'error'
              ? 'upaya-alert-error'
              : 'upaya-alert-info'
          }`}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {feedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', padding: '2px' }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* ── QUICK OVERVIEW KPI CARDS ── */}
      <div className="upaya-kpi-grid">
        <button type="button" className="upaya-kpi-card" onClick={() => setActiveTab('orders')}>
          <div className="upaya-kpi-icon" style={{ background: '#eff6ff', color: '#0284c7' }}>
            <Package size={21} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="upaya-kpi-label">Ready to Dispatch</div>
            <div className="upaya-kpi-value">{pendingOrders.length}</div>
            <div className="upaya-kpi-sub">Pending orders for NCM handover</div>
          </div>
        </button>

        <button type="button" className="upaya-kpi-card" onClick={() => setActiveTab('orders')}>
          <div className="upaya-kpi-icon" style={{ background: '#f0fdf4', color: '#16a34a' }}>
            <Truck size={21} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="upaya-kpi-label">Dispatched (NCM 3PL)</div>
            <div className="upaya-kpi-value">{ordersList.length}</div>
            <div className="upaya-kpi-sub">
              {ordersList.filter((o) => !o.is_final_status).length} active in transit
            </div>
          </div>
        </button>

        <button type="button" className="upaya-kpi-card" onClick={() => setActiveTab('cache')}>
          <div className="upaya-kpi-icon" style={{ background: '#fef2f2', color: '#dc2626' }}>
            <MapPin size={21} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="upaya-kpi-label">NCM Branches</div>
            <div className="upaya-kpi-value">{branchesList.length.toLocaleString()}</div>
            <div className="upaya-kpi-sub">
              {Math.max(0, provinces.length - 1)} provinces cached in D1
            </div>
          </div>
        </button>

        <button type="button" className="upaya-kpi-card" onClick={() => setActiveTab('config')}>
          <div
            className="upaya-kpi-icon"
            style={{
              background: activeTokenConfigured ? '#f0fdf4' : '#fffbeb',
              color: activeTokenConfigured ? '#15803d' : '#d97706',
            }}
          >
            <Shield size={21} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="upaya-kpi-label">API Connection</div>
            <div className="upaya-kpi-value" style={{ fontSize: '16px' }}>
              {activeTokenConfigured ? 'Token Connected' : 'Token Missing'}
            </div>
            <div className="upaya-kpi-sub">
              {environment} · {isPrepaidAccount ? 'Prepaid (COD 0)' : 'COD Enabled'}
            </div>
          </div>
        </button>
      </div>

      {/* ── MODERN PILL TAB NAVIGATION ── */}
      <div className="upaya-tabs-wrap">
        {[
          { id: 'config', label: 'Configuration & Keys', Icon: Sliders },
          {
            id: 'orders',
            label: 'Dispatch & Orders',
            Icon: Package,
            badge: pendingOrders.length > 0 ? `${pendingOrders.length} Pending` : String(ordersList.length),
          },
          {
            id: 'cod',
            label: 'COD Reports & Requests',
            Icon: Wallet,
            badge:
              codSummary.eligibleOrderCount > 0
                ? `${codSummary.eligibleOrderCount} Ready`
                : codSummary.pendingRequestCount > 0
                ? `${codSummary.pendingRequestCount} Open`
                : undefined,
          },
          { id: 'cache', label: 'Branches & Coverage', Icon: MapPin, badge: String(branchesList.length) },
          { id: 'webhook', label: 'Webhook Setup', Icon: Webhook },
          { id: 'logs', label: 'API & Webhook Logs', Icon: FileText },
        ].map(({ id, label, Icon, badge }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`upaya-tab-btn ${activeTab === id ? 'active' : ''}`}
          >
            <Icon size={15} />
            <span>{label}</span>
            {badge !== undefined && <span className="upaya-tab-badge">{badge}</span>}
          </button>
        ))}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════
          TAB 1: CONFIGURATION & API KEYS
         ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === 'config' && (
        <div className="upaya-grid-2">
          {/* Card 1: Integration State & Environment */}
          <div className="upaya-card">
            <div className="upaya-card-header">
              <div>
                <h3 className="upaya-card-title">
                  <Activity size={17} color="#dc2626" />
                  <span>Integration State &amp; Environment</span>
                </h3>
                <p className="upaya-card-desc">
                  Control whether NCM 3PL dispatch &amp; webhooks are active and choose Staging (Demo) or Production.
                </p>
              </div>
            </div>

            <div className={`upaya-toggle-row ${isEnabled ? 'highlight-active' : ''}`}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a' }}>
                  Enable NCM (Nepal Can Move) Integration
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                  Allow 1-click order dispatch, rate lookup, live tracking &amp; inbound webhooks
                </div>
              </div>
              <label className="upaya-switch">
                <input type="checkbox" checked={isEnabled} onChange={(e) => setIsEnabled(e.target.checked)} />
                <span className="upaya-switch-slider" />
              </label>
            </div>

            {/* Environment Switcher */}
            <div className="upaya-field" style={{ marginTop: '16px' }}>
              <label className="upaya-label">
                <span>Active Target Environment</span>
                <span style={{ fontSize: '11px', fontWeight: 600, color: '#64748b' }}>{activeEnvMeta.baseUrl}</span>
              </label>
              <div className="upaya-env-grid">
                <button
                  type="button"
                  onClick={() => setEnvironment('STAGING')}
                  className={`upaya-env-card ${environment === 'STAGING' ? 'selected-staging' : ''}`}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 800, fontSize: '13.5px', color: '#0369a1' }}>STAGING</span>
                    {environment === 'STAGING' && <CheckCircle2 size={16} color="#0284c7" />}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#475569' }}>NCM Demo Sandbox</div>
                  <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '4px', fontFamily: 'monospace' }}>
                    demo.nepalcanmove.com
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setEnvironment('PRODUCTION')}
                  className={`upaya-env-card ${environment === 'PRODUCTION' ? 'selected-prod' : ''}`}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 800, fontSize: '13.5px', color: '#b91c1c' }}>PRODUCTION</span>
                    {environment === 'PRODUCTION' && <CheckCircle2 size={16} color="#dc2626" />}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#475569' }}>Live Operations</div>
                  <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '4px', fontFamily: 'monospace' }}>
                    portal.nepalcanmove.com
                  </div>
                </button>
              </div>
            </div>

            {/* Delivery Policy Controls */}
            <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '16px', marginTop: '8px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div className="upaya-field">
                  <label className="upaya-label">Default Delivery Type</label>
                  <select
                    className="upaya-select"
                    value={defaultDeliveryType}
                    onChange={(e) => setDefaultDeliveryType(e.target.value)}
                  >
                    {NCM_DELIVERY_TYPES.map((dt) => (
                      <option key={dt.id} value={dt.id}>
                        {dt.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="upaya-field">
                  <label className="upaya-label">Default Origin Branch</label>
                  <input
                    type="text"
                    className="upaya-input"
                    value={defaultFromBranch}
                    onChange={(e) => setDefaultFromBranch(e.target.value.toUpperCase())}
                    list="ncm-default-branch-list"
                    placeholder="e.g., BUTWAL or TINKUNE"
                  />
                  <datalist id="ncm-default-branch-list">
                    {branchesList.map((b) => (
                      <option key={b.branch_name} value={b.branch_name} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className={`upaya-toggle-row ${isPrepaidAccount ? 'highlight-warn' : ''}`}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13px', color: isPrepaidAccount ? '#b45309' : '#1e293b' }}>
                    Prepaid Account Mode
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                    Enforce <code>cod_charge = 0</code> on all outbound NCM dispatches
                  </div>
                </div>
                <label className="upaya-switch">
                  <input
                    type="checkbox"
                    checked={isPrepaidAccount}
                    onChange={(e) => setIsPrepaidAccount(e.target.checked)}
                  />
                  <span className="upaya-switch-slider amber" />
                </label>
              </div>

              <div className="upaya-toggle-row">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13px', color: '#1e293b' }}>
                    Auto-Sync Order Status to Core &amp; Vendor Portal
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                    Reflect NCM delivery, transit, and RTV milestones automatically on RTC shipments
                  </div>
                </div>
                <label className="upaya-switch">
                  <input
                    type="checkbox"
                    checked={autoSyncOrderStatus}
                    onChange={(e) => setAutoSyncOrderStatus(e.target.checked)}
                  />
                  <span className="upaya-switch-slider" />
                </label>
              </div>

              <div className="upaya-toggle-row" style={{ marginBottom: 0 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13px', color: '#1e293b' }}>
                    Auto-Sync COD &amp; Delivery Charges
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                    Record exact NCM delivery charges and COD settlements from live sync &amp; webhooks
                  </div>
                </div>
                <label className="upaya-switch">
                  <input
                    type="checkbox"
                    checked={autoSyncCodCharges}
                    onChange={(e) => setAutoSyncCodCharges(e.target.checked)}
                  />
                  <span className="upaya-switch-slider" />
                </label>
              </div>
            </div>
          </div>

          {/* Card 2: API Credentials & Base URLs */}
          <div className="upaya-card">
            <div className="upaya-card-header">
              <div>
                <h3 className="upaya-card-title">
                  <Key size={17} color="#15803d" />
                  <span>NCM API Credentials (Server-Side Only)</span>
                </h3>
                <p className="upaya-card-desc">
                  <code>Authorization: Token &lt;key&gt;</code> secrets from NCM Portal (Resources &gt; API) are stored in Cloudflare D1 and masked in the UI.
                </p>
              </div>
              <span className="upaya-pill" style={{ background: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0' }}>
                <Shield size={12} /> Protected
              </span>
            </div>

            <div className="upaya-field">
              <label className="upaya-label">
                <span>Production API Token (Live)</span>
                {hasProdToken ? (
                  <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 700 }}>✓ Saved in D1</span>
                ) : (
                  <span style={{ fontSize: '11px', color: '#d97706', fontWeight: 700 }}>Not configured</span>
                )}
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showProdToken ? 'text' : 'password'}
                  className="upaya-input upaya-input-mono"
                  placeholder="Paste Production NCM Vendor API Token..."
                  value={productionApiToken}
                  onChange={(e) => setProductionApiToken(e.target.value)}
                  style={{ paddingRight: '40px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowProdToken(!showProdToken)}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#64748b',
                    padding: '4px',
                  }}
                >
                  {showProdToken ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="upaya-field">
              <label className="upaya-label">
                <span>Staging API Token (Demo Sandbox)</span>
                {hasStagingToken ? (
                  <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 700 }}>✓ Saved in D1</span>
                ) : (
                  <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 600 }}>Optional</span>
                )}
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showStagingToken ? 'text' : 'password'}
                  className="upaya-input upaya-input-mono"
                  placeholder="Paste Demo/Staging NCM API Token..."
                  value={stagingApiToken}
                  onChange={(e) => setStagingApiToken(e.target.value)}
                  style={{ paddingRight: '40px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowStagingToken(!showStagingToken)}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#64748b',
                    padding: '4px',
                  }}
                >
                  {showStagingToken ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '5px' }}>
                Tip: Leave masked value untouched to preserve your currently saved token.
              </div>
            </div>

            {/* Collapsible Advanced Base URLs */}
            <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '14px', marginTop: '14px' }}>
              <button
                type="button"
                onClick={() => setShowAdvancedUrls(!showAdvancedUrls)}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  width: '100%',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  color: '#475569',
                }}
              >
                <span>Advanced API Base URLs</span>
                {showAdvancedUrls ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>

              {showAdvancedUrls && (
                <div style={{ marginTop: '12px' }}>
                  <div className="upaya-field">
                    <label className="upaya-label">Production Base URL</label>
                    <input
                      type="text"
                      className="upaya-input upaya-input-mono"
                      value={productionBaseUrl}
                      onChange={(e) => setProductionBaseUrl(e.target.value)}
                      style={{ fontSize: '12px', background: '#f8fafc' }}
                    />
                  </div>
                  <div className="upaya-field" style={{ marginBottom: 0 }}>
                    <label className="upaya-label">Staging Base URL</label>
                    <input
                      type="text"
                      className="upaya-input upaya-input-mono"
                      value={stagingBaseUrl}
                      onChange={(e) => setStagingBaseUrl(e.target.value)}
                      style={{ fontSize: '12px', background: '#f8fafc' }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Quick Sync Footer */}
            <div
              style={{
                marginTop: '20px',
                padding: '14px 16px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '11px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              <div style={{ fontSize: '12px', color: '#475569' }}>
                <strong style={{ color: '#0f172a' }}>Need to refresh NCM branch list?</strong>
                <div style={{ fontSize: '11px', color: '#64748b' }}>
                  Last synced: {lastReferenceSyncAt ? new Date(lastReferenceSyncAt).toLocaleString() : 'Built-in Nepal Hub Catalog'}
                </div>
              </div>
              <button
                type="button"
                onClick={handleSyncReferences}
                disabled={isSyncingRef}
                className="upaya-btn upaya-btn-blue upaya-btn-sm"
              >
                <RefreshCw className={isSyncingRef ? 'animate-spin' : ''} size={14} />
                <span>{isSyncingRef ? 'Syncing...' : 'Sync References'}</span>
              </button>
            </div>
          </div>

          {/* Card 3 (Full Width): Branch-Specific NCM Sender Accounts */}
          <div className="upaya-card" style={{ gridColumn: '1 / -1' }}>
            <div className="upaya-card-header">
              <div>
                <h3 className="upaya-card-title">
                  <MapPin size={18} color="#dc2626" />
                  <span>Branch-Specific NCM Sender Accounts ({environment})</span>
                </h3>
                <p className="upaya-card-desc">
                  Configure per-branch NCM Vendor API tokens (e.g., <strong>BUTWAL</strong>, <strong>TINKUNE</strong>, <strong>POKHARA</strong>, <strong>BIRATNAGAR</strong>) so orders dispatched from different RTC origin hubs automatically authenticate with that branch&apos;s NCM vendor account.
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontSize: '12px',
                    padding: '5px 10px',
                    borderRadius: '8px',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    color: '#334155',
                    fontWeight: 600,
                  }}
                >
                  Default Origin: <strong style={{ color: '#dc2626' }}>{defaultFromBranch || 'BUTWAL'}</strong>
                </span>
                <button
                  type="button"
                  onClick={handleDetectDefaultOrigin}
                  disabled={detectingOrigin}
                  className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                >
                  <RefreshCw size={13} className={detectingOrigin ? 'animate-spin' : ''} />
                  <span>{detectingOrigin ? 'Checking...' : 'Verify Default Origin'}</span>
                </button>
              </div>
            </div>

            {senderAccounts.length > 0 && (
              <div className="upaya-table-wrap" style={{ marginBottom: '16px' }}>
                <table className="upaya-table">
                  <thead>
                    <tr>
                      <th>NCM Origin Branch</th>
                      <th>Verified Branch</th>
                      <th>Account Label</th>
                      <th>API Token (Masked)</th>
                      <th>Billing</th>
                      <th style={{ textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {senderAccounts.map((acc) => (
                      <tr key={acc.id}>
                        <td>
                          <strong style={{ color: '#0f172a' }}>{acc.branch_name}</strong>
                        </td>
                        <td>
                          <span className="upaya-pill" style={{ background: '#dcfce7', color: '#15803d' }}>
                            {acc.verified_branch_name || acc.branch_name}
                          </span>
                        </td>
                        <td style={{ color: '#334155' }}>{acc.account_label || '—'}</td>
                        <td style={{ fontFamily: 'monospace', fontSize: '12px', color: '#475569' }}>{acc.api_token}</td>
                        <td>
                          <span
                            className="upaya-pill"
                            style={{
                              background: acc.is_prepaid_account ? '#fffbeb' : '#f1f5f9',
                              color: acc.is_prepaid_account ? '#b45309' : '#334155',
                            }}
                          >
                            {acc.is_prepaid_account ? 'Prepaid (COD 0)' : 'COD Enabled'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            onClick={() => handleDeleteSenderAccount(acc)}
                            className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                            style={{ color: '#dc2626', borderColor: '#fecaca' }}
                          >
                            <X size={13} /> Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <form
              onSubmit={handleSaveSenderAccount}
              style={{
                padding: '14px 16px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                gap: '12px',
                alignItems: 'end',
              }}
            >
              <div>
                <label className="upaya-label">NCM Sender Branch *</label>
                <input
                  type="text"
                  className="upaya-input"
                  placeholder="e.g., BUTWAL, TINKUNE, POKHARA..."
                  value={senderAccBranch}
                  onChange={(e) => setSenderAccBranch(e.target.value)}
                  list="ncm-sender-branch-datalist"
                />
                <datalist id="ncm-sender-branch-datalist">
                  {branchesList.map((b) => (
                    <option key={b.branch_name} value={b.branch_name} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="upaya-label">{environment} NCM API Token *</label>
                <input
                  type="password"
                  className="upaya-input upaya-input-mono"
                  placeholder="Vendor API Token from NCM Portal"
                  value={senderAccToken}
                  onChange={(e) => setSenderAccToken(e.target.value)}
                />
              </div>
              <div>
                <label className="upaya-label">Account Label (Optional)</label>
                <input
                  type="text"
                  className="upaya-input"
                  placeholder="e.g., RTC Butwal NCM Account"
                  value={senderAccLabel}
                  onChange={(e) => setSenderAccLabel(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={senderAccPrepaid}
                    onChange={(e) => setSenderAccPrepaid(e.target.checked)}
                  />
                  <span>Prepaid Account (COD = 0)</span>
                </label>
                <button
                  type="submit"
                  disabled={savingSenderAccount}
                  className="upaya-btn upaya-btn-primary upaya-btn-sm"
                  style={{ justifyContent: 'center' }}
                >
                  {savingSenderAccount ? <RefreshCw size={13} className="animate-spin" /> : <Key size={13} />}
                  <span>{savingSenderAccount ? 'Verifying with NCM...' : 'Verify & Save Branch Token'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          TAB 2: DISPATCH & ORDERS (3PL OPERATIONS)
         ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === 'orders' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Section A: Pending Orders Queue */}
          <div className="upaya-card">
            <div className="upaya-card-header">
              <div>
                <h3 className="upaya-card-title">
                  <Package size={18} color="#0284c7" />
                  <span>Pending Orders Ready for NCM Handover</span>
                  <span className="upaya-pill" style={{ background: '#e0f2fe', color: '#0369a1' }}>
                    {pendingOrders.length} Ready
                  </span>
                </h3>
                <p className="upaya-card-desc">
                  Un-dispatched orders from Vendor, Branch &amp; Admin portals ready for 1-click API handover to Nepal Can Move.
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <div className="upaya-search-box" style={{ minWidth: '200px' }}>
                  <Search
                    size={15}
                    color="#94a3b8"
                    style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)' }}
                  />
                  <input
                    type="text"
                    placeholder="Search tracking #, receiver, phone..."
                    value={pendingSearch}
                    onChange={(e) => setPendingSearch(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => loadPendingOrders()}
                  disabled={loadingPendingOrders}
                  className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                >
                  <RefreshCw size={14} className={loadingPendingOrders ? 'animate-spin' : ''} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {filteredPendingOrders.length > 0 ? (
              <div className="upaya-table-wrap">
                <table className="upaya-table">
                  <thead>
                    <tr>
                      <th>Tracking #</th>
                      <th>Sender / Vendor</th>
                      <th>Receiver</th>
                      <th>Delivery Address</th>
                      <th>COD Amount</th>
                      <th style={{ textAlign: 'center' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPendingOrders.map((ord) => {
                      const origBranch = ord.branch_id && findBranch ? findBranch(ord.branch_id) : null;
                      const destBranch = ord.destination_branch_id && findBranch ? findBranch(ord.destination_branch_id) : null;
                      return (
                        <tr key={ord.id}>
                          <td>
                            <div style={{ fontWeight: 800, color: '#dc2626', fontFamily: 'monospace' }}>
                              {ord.tracking_number}
                            </div>
                            <span
                              style={{
                                display: 'inline-block',
                                marginTop: '3px',
                                padding: '1px 7px',
                                borderRadius: '999px',
                                fontSize: '10px',
                                fontWeight: 700,
                                background: '#fef3c7',
                                color: '#92400e',
                                textTransform: 'capitalize',
                              }}
                            >
                              {String(ord.status || 'pending').replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td style={{ color: '#334155', fontWeight: 600 }}>
                            <div>{ord.sender_name || 'Vendor'}</div>
                            {origBranch && (
                              <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 500, marginTop: '2px' }}>
                                {origBranch.name}
                              </div>
                            )}
                          </td>
                          <td>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>{ord.receiver_name}</div>
                            <div style={{ fontSize: '11.5px', color: '#64748b' }}>{ord.receiver_phone}</div>
                          </td>
                          <td style={{ maxWidth: '260px' }}>
                            <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#334155' }}>
                              {ord.delivery_address || ord.receiver_address || '—'}
                            </div>
                            {destBranch && (
                              <div style={{ fontSize: '11px', color: '#0369a1', fontWeight: 600, marginTop: '2px' }}>
                                Dest: {destBranch.name}
                              </div>
                            )}
                          </td>
                          <td>
                            <span
                              className="upaya-pill"
                              style={{
                                background: Number(ord.cod_amount || 0) > 0 ? '#f0fdf4' : '#f1f5f9',
                                color: Number(ord.cod_amount || 0) > 0 ? '#15803d' : '#475569',
                              }}
                            >
                              NPR {Number(ord.cod_amount || 0).toLocaleString()}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <button
                              type="button"
                              onClick={() =>
                                setHandoverShipment({
                                  ...ord,
                                  orig_branch_name: origBranch?.name || ord.origin_branch_name || '',
                                  orig_branch_district: origBranch?.district || '',
                                  dest_branch_name: destBranch?.name || ord.dest_branch_name || '',
                                  dest_branch_district: destBranch?.district || '',
                                })
                              }
                              className="upaya-btn upaya-btn-blue upaya-btn-sm"
                            >
                              <Truck size={14} />
                              <span>Dispatch to NCM</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="upaya-empty">
                <Package size={28} color="#94a3b8" style={{ margin: '0 auto 8px' }} />
                <div style={{ fontWeight: 700, color: '#334155', fontSize: '13.5px' }}>
                  {pendingSearch ? `No pending orders matching "${pendingSearch}"` : 'All pending orders are dispatched!'}
                </div>
              </div>
            )}
          </div>

          {/* Section B: Dispatched NCM Shipments */}
          <div className="upaya-card">
            <div className="upaya-card-header">
              <div>
                <h3 className="upaya-card-title">
                  <Truck size={18} color="#dc2626" />
                  <span>Dispatched NCM Shipments</span>
                  <span className="upaya-pill" style={{ background: '#f1f5f9', color: '#334155' }}>
                    {ordersList.length} Total
                  </span>
                </h3>
                <p className="upaya-card-desc">
                  Track live NCM milestones, print shipping labels, post comments, initiate returns &amp; reconcile stale orders.
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleReconcileStale}
                  disabled={isReconciling}
                  className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                >
                  <Clock className={isReconciling ? 'animate-spin' : ''} size={14} />
                  <span>{isReconciling ? 'Syncing Stale...' : '48h Stale Sync'}</span>
                </button>
                <button
                  type="button"
                  onClick={loadOrders}
                  disabled={ordersLoading}
                  className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                >
                  <RefreshCw className={ordersLoading ? 'animate-spin' : ''} size={14} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {reconcileResult && (
              <div className="upaya-alert upaya-alert-success">
                <span>
                  ✓ Reconciliation complete: checked <strong>{reconcileResult.totalChecked}</strong> active orders and updated{' '}
                  <strong>{reconcileResult.reconciledCount}</strong>.
                </span>
              </div>
            )}

            <div className="upaya-toolbar">
              <div className="upaya-search-box">
                <Search
                  size={15}
                  color="#94a3b8"
                  style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type="text"
                  placeholder="Search NCM Order ID, RTC reference, branch..."
                  value={dispatchedSearch}
                  onChange={(e) => setDispatchedSearch(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {[
                  { id: 'all', label: 'All' },
                  { id: 'active', label: 'Active' },
                  { id: 'delivered', label: 'Delivered' },
                  { id: 'returned', label: 'Returned / Cancelled' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setDispatchedStatusFilter(f.id)}
                    className={`upaya-btn upaya-btn-sm ${
                      dispatchedStatusFilter === f.id ? 'upaya-btn-dark' : 'upaya-btn-secondary'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="upaya-table-wrap">
              <table className="upaya-table">
                <thead>
                  <tr>
                    <th>NCM Order ID &amp; Route</th>
                    <th>R.T.C. Reference</th>
                    <th>Delivery Type</th>
                    <th>COD Amount</th>
                    <th>Live Status</th>
                    <th>Last Synced</th>
                    <th style={{ textAlign: 'center' }}>Track &amp; Manage</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDispatchedOrders.map((ord) => {
                    const meta = getNcmStatusMeta(ord.current_status);
                    const canUnlink = ['pickup-order-created', 'cancelled', 'on-hold'].includes(
                      String(ord.current_status || '').toLowerCase()
                    );
                    return (
                      <tr key={ord.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontWeight: 800, color: '#dc2626', fontFamily: 'monospace' }}>
                              #{ord.ncm_order_id || 'Pending'}
                            </span>
                            {ord.ncm_order_id && (
                              <button
                                type="button"
                                onClick={() => handleCopy(ord.ncm_order_id, `ncm_${ord.id}`)}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  cursor: 'pointer',
                                  color: copiedKey === `ncm_${ord.id}` ? '#16a34a' : '#94a3b8',
                                  padding: '2px',
                                }}
                              >
                                {copiedKey === `ncm_${ord.id}` ? <Check size={13} /> : <Copy size={13} />}
                              </button>
                            )}
                          </div>
                          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                            <strong>{ord.from_branch}</strong> → <strong>{ord.to_branch}</strong>
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 700, fontFamily: 'monospace', color: '#0f172a' }}>
                            {ord.order_reference_id}
                          </div>
                          <div style={{ fontSize: '11px', color: '#94a3b8' }}>ID #{ord.internal_shipment_id}</div>
                        </td>
                        <td>
                          <span className="upaya-pill" style={{ background: '#f1f5f9', color: '#334155' }}>
                            {ord.delivery_type || 'Door2Door'}
                          </span>
                        </td>
                        <td style={{ fontWeight: 700, color: '#0f172a' }}>
                          NPR {Number(ord.cod_amount || 0).toLocaleString()}
                        </td>
                        <td>
                          <span className="upaya-pill" style={{ background: meta.badgeBg, color: meta.badgeColor }}>
                            {meta.label}
                          </span>
                        </td>
                        <td style={{ fontSize: '11.5px', color: '#64748b' }}>
                          {ord.last_synced_at ? new Date(ord.last_synced_at).toLocaleString() : '—'}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'center' }}>
                            <button
                              type="button"
                              onClick={() => handleOpenTrack(ord.ncm_order_id)}
                              disabled={!ord.ncm_order_id}
                              className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                            >
                              <Activity size={13} color="#dc2626" />
                              <span>Live Track</span>
                            </button>
                            {canUnlink && ord.ncm_order_id && (
                              <button
                                type="button"
                                onClick={() => handleUnlinkForRedispatch(ord)}
                                disabled={unlinkingCode === ord.ncm_order_id}
                                className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                                style={{ color: '#b91c1c', borderColor: '#fecaca' }}
                              >
                                <RefreshCw size={12} className={unlinkingCode === ord.ncm_order_id ? 'animate-spin' : ''} />
                                <span>Re-dispatch</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredDispatchedOrders.length === 0 && (
                    <tr>
                      <td colSpan={7} style={{ padding: '28px', textAlign: 'center', color: '#94a3b8' }}>
                        {ordersLoading ? 'Loading dispatched NCM orders...' : 'No dispatched NCM orders match your filter.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          TAB 3: COD REPORTS & SETTLEMENT REQUESTS
         ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === 'cod' && (
        <NcmCodRequestsTab
          onToast={showToast}
          onTrackOrder={handleOpenTrack}
          onSummaryChange={setCodSummary}
          isPrepaidAccount={isPrepaidAccount}
        />
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          TAB 4: BRANCHES & COVERAGE DIRECTORY
         ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === 'cache' && (
        <div className="upaya-card">
          <div className="upaya-card-header">
            <div>
              <h3 className="upaya-card-title">
                <MapPin size={18} color="#dc2626" />
                <span>NCM Destination Branches &amp; Coverage Directory</span>
              </h3>
              <p className="upaya-card-desc">
                Browse all <strong>{branchesList.length}</strong> cached Nepal Can Move branches &amp; covered areas synchronized in Cloudflare D1.
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <div style={{ fontSize: '12px', color: '#64748b' }}>
                Last Synced:{' '}
                <strong style={{ color: '#0f172a' }}>
                  {lastReferenceSyncAt ? new Date(lastReferenceSyncAt).toLocaleString() : 'Built-in Catalog'}
                </strong>
              </div>
              <button
                type="button"
                onClick={handleSyncReferences}
                disabled={isSyncingRef}
                className="upaya-btn upaya-btn-blue upaya-btn-sm"
              >
                <RefreshCw className={isSyncingRef ? 'animate-spin' : ''} size={14} />
                <span>{isSyncingRef ? 'Syncing with NCM...' : 'Sync References Now'}</span>
              </button>
            </div>
          </div>

          {refSyncResult && (
            <div className="upaya-alert upaya-alert-success">
              <span>
                ✓ Sync successful: <strong>{refSyncResult.branchesSynced}</strong> live branches updated in D1 (Total:{' '}
                <strong>{refSyncResult.totalBranches}</strong>).
              </span>
            </div>
          )}

          <div className="upaya-toolbar">
            <div className="upaya-search-box" style={{ maxWidth: '420px' }}>
              <Search
                size={15}
                color="#94a3b8"
                style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                type="text"
                placeholder="Search branch name, district, municipality, area..."
                value={branchSearch}
                onChange={(e) => setBranchSearch(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {provinces.map((prov) => (
                <button
                  key={prov}
                  type="button"
                  onClick={() => setProvinceFilter(prov)}
                  className={`upaya-btn upaya-btn-sm ${provinceFilter === prov ? 'upaya-btn-dark' : 'upaya-btn-secondary'}`}
                >
                  {prov === 'all' ? `All (${branchesList.length})` : prov}
                </button>
              ))}
            </div>
          </div>

          <div className="upaya-table-wrap">
            <table className="upaya-table">
              <thead>
                <tr>
                  <th>Branch Name</th>
                  <th>Code</th>
                  <th>District / Province</th>
                  <th>Phone</th>
                  <th>Covered Areas</th>
                </tr>
              </thead>
              <tbody>
                {filteredBranches.map((b) => (
                  <tr key={b.branch_name}>
                    <td style={{ fontWeight: 800, color: '#0f172a' }}>{b.branch_name}</td>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0284c7' }}>{b.branch_code || '—'}</td>
                    <td>
                      <div style={{ fontWeight: 600, color: '#1e293b' }}>{b.district || '—'}</div>
                      {b.province && (
                        <span className="upaya-pill" style={{ background: '#f1f5f9', color: '#475569', marginTop: '2px' }}>
                          {b.province}
                        </span>
                      )}
                    </td>
                    <td style={{ fontSize: '12px', color: '#475569', whiteSpace: 'nowrap' }}>{b.phone || '—'}</td>
                    <td style={{ fontSize: '12px', color: '#475569', maxWidth: '340px' }}>{b.areas_covered || '—'}</td>
                  </tr>
                ))}
                {filteredBranches.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ padding: '24px', textAlign: 'center', color: '#94a3b8' }}>
                      No NCM branches matched "{branchSearch}".
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          TAB 5: WEBHOOK SETUP
         ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === 'webhook' && (
        <div className="upaya-card">
          <div className="upaya-card-header">
            <div>
              <h3 className="upaya-card-title">
                <Zap size={18} color="#dc2626" />
                <span>Real-Time Inbound NCM Webhook Setup</span>
              </h3>
              <p className="upaya-card-desc">
                Receive instant NCM delivery milestones, RTV returns, exchanges &amp; customer comments directly into Cloudflare D1.
              </p>
            </div>
            <a
              href="https://vendor.nepalcanmove.com/accounts/vendor/api"
              target="_blank"
              rel="noopener noreferrer"
              className="upaya-pill"
              style={{ background: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0', textDecoration: 'none' }}
            >
              NCM Developer Portal <ExternalLink size={11} />
            </a>
          </div>

          <div className="upaya-steps-grid">
            <div className="upaya-step-box">
              <div className="upaya-step-num">1</div>
              <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>Dual Protected Endpoints</div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>
                Both Delivery and Comment webhooks are authenticated via your unguessable secret token query parameter.
              </div>
            </div>
            <div className="upaya-step-box">
              <div className="upaya-step-num">2</div>
              <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>Register on NCM</div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>
                Click below to register automatically via <code>POST /v2/vendor/webhook</code> or paste URLs in NCM Portal.
              </div>
            </div>
            <div className="upaya-step-box">
              <div className="upaya-step-num">3</div>
              <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>Auto-Synced Milestones</div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>
                Status changes, COD charges &amp; comments reflect automatically in Admin, Vendor &amp; COD Reports.
              </div>
            </div>
          </div>

          {/* Domain Selector */}
          <div style={{ marginBottom: '14px', padding: '12px 14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
            <label className="upaya-label">Target Domain / Base URL</label>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <select
                className="upaya-select"
                value={selectedDomain}
                onChange={(e) => setSelectedDomain(e.target.value)}
                style={{ flex: 1, minWidth: '240px' }}
              >
                <option value={defaultHost}>Current Origin ({defaultHost})</option>
                <option value="https://rtccourier.com.np">https://rtccourier.com.np (Production Custom Domain)</option>
                <option value="https://rtccourrier.pages.dev">https://rtccourrier.pages.dev (Cloudflare Pages)</option>
                <option value="custom">Enter Custom Domain...</option>
              </select>
              {selectedDomain === 'custom' && (
                <input
                  type="text"
                  className="upaya-input"
                  placeholder="https://yourdomain.com"
                  value={customDomainInput}
                  onChange={(e) => setCustomDomainInput(e.target.value)}
                  style={{ flex: 1, minWidth: '220px' }}
                />
              )}
            </div>
          </div>

          {/* Dark Terminal Endpoint Box */}
          <div style={{ background: '#0f172a', borderRadius: '12px', padding: '18px 20px', marginBottom: '18px', color: '#f8fafc' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>
                Order Delivery Webhook URL (HTTP POST)
              </span>
              <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                Token: <code style={{ color: '#38bdf8' }}>{webhookSecretToken || 'not-set'}</code>
              </span>
            </div>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '14px' }}>
              <input
                type="text"
                readOnly
                value={deliveryWebhookUrl}
                style={{
                  flex: 1,
                  minWidth: '240px',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  border: '1px solid #334155',
                  background: '#1e293b',
                  color: '#f8fafc',
                  fontFamily: 'monospace',
                  fontSize: '12.5px',
                }}
              />
              <button type="button" onClick={() => handleCopy(deliveryWebhookUrl, 'delivery_url')} className="upaya-btn upaya-btn-secondary upaya-btn-sm">
                {copiedKey === 'delivery_url' ? <Check size={14} color="#16a34a" /> : <Copy size={14} />}
                <span>{copiedKey === 'delivery_url' ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>

            <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', marginBottom: '6px' }}>
              Order Comment Webhook URL (HTTP POST)
            </div>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="text"
                readOnly
                value={commentWebhookUrl}
                style={{
                  flex: 1,
                  minWidth: '240px',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  border: '1px solid #334155',
                  background: '#1e293b',
                  color: '#f8fafc',
                  fontFamily: 'monospace',
                  fontSize: '12.5px',
                }}
              />
              <button type="button" onClick={() => handleCopy(commentWebhookUrl, 'comment_url')} className="upaya-btn upaya-btn-secondary upaya-btn-sm">
                {copiedKey === 'comment_url' ? <Check size={14} color="#16a34a" /> : <Copy size={14} />}
                <span>{copiedKey === 'comment_url' ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '16px', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleRegisterWebhookRemote}
                  disabled={isRegisteringWebhook}
                  className="upaya-btn upaya-btn-green"
                >
                  {isRegisteringWebhook ? <RefreshCw className="animate-spin" size={15} /> : <Send size={15} />}
                  <span>{isRegisteringWebhook ? 'Registering on NCM...' : 'Auto-Register Delivery URL (API v2)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTestLocalWebhook('delivery')}
                  disabled={Boolean(testingWebhook)}
                  className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                >
                  <Zap size={13} />
                  <span>{testingWebhook === 'delivery' ? 'Testing...' : 'Test Delivery Webhook'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTestLocalWebhook('comment')}
                  disabled={Boolean(testingWebhook)}
                  className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                >
                  <MessageSquare size={13} />
                  <span>{testingWebhook === 'comment' ? 'Testing...' : 'Test Comment Webhook'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleRegenerateSecret}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#fca5a5',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  textDecoration: 'underline',
                }}
              >
                Regenerate Secret Token
              </button>
            </div>
            <div style={{ marginTop: '10px', fontSize: '11.5px', color: '#94a3b8' }}>
              Per NCM Webhook Spec v1.4: <code>POST /api/v2/vendor/webhook</code> sets the <strong>Order Delivery Webhook URL</strong>; paste the <strong>Order Comment Webhook URL</strong> manually in NCM Portal &rarr; <code>/accounts/vendor/api</code>.
            </div>
          </div>

          {webhookRegSuccess && (
            <div className="upaya-alert upaya-alert-success">
              <span>✓ {webhookRegSuccess}</span>
            </div>
          )}

          {/* NCM Webhook v1.4 Supported Events Matrix */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px', marginBottom: '16px' }}>
            <div style={{ padding: '14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', fontSize: '12px' }}>
              <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>Delivery Journey (Order Delivery URL)</div>
              <div style={{ color: '#475569', lineHeight: 1.7 }}>
                <code>pickup_completed</code> · <code>dropoff_collected</code> · <code>order_dispatched</code> · <code>order_arrived</code> · <code>sent_for_delivery</code> · <code>returned_to_warehouse</code> (with <code>returnReason</code>) · <code>delivery_completed</code> (single, with <code>cod_charge</code> &amp; <code>delivery_charge</code>)
              </div>
            </div>
            <div style={{ padding: '14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', fontSize: '12px' }}>
              <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>Return (RTV), Refunds &amp; Exchanges</div>
              <div style={{ color: '#475569', lineHeight: 1.7 }}>
                <code>order_marked_rtv</code> (with <code>returnReason</code>) · <code>send_to_vendor</code> · <code>rtv_delivery</code> (with per-order <code>orders[].delivery_charge</code>) · <code>refund_initiated</code> (<code>customer_order</code> + <code>refund_order</code>) · <code>exchange_initiated</code> (<code>customer_order</code> + <code>exchange_order</code>)
              </div>
            </div>
            <div style={{ padding: '14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', fontSize: '12px' }}>
              <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>Comment Events (Order Comment URL)</div>
              <div style={{ color: '#475569', lineHeight: 1.7 }}>
                <code>comment_added</code> (<code>comment_id</code>, <code>comment_type</code>: <code>Action</code>/<code>Info</code>, <code>status</code>: <code>None</code>/<code>Pending</code>/<code>Completed</code>, <code>display</code>: <code>External</code>) · <code>exchange_initiated</code> (carries exchange comment)
              </div>
            </div>
          </div>

          {/* Safeguards + Cloudflare 1010 Tip */}
          <div style={{ padding: '16px 18px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '12px', fontSize: '12.5px', color: '#78350f', lineHeight: 1.6 }}>
            <div style={{ fontWeight: 800, color: '#92400e', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <AlertTriangle size={15} />
              <span>Webhook v1.4 Compliance &amp; Cloudflare 403 (Error 1010) Tip</span>
            </div>
            <ul style={{ margin: 0, paddingLeft: '18px' }}>
              <li><strong>Idempotency &amp; Fast 2xx Ack:</strong> Duplicate payloads are automatically deduplicated via <code>idempotency_key</code>; unrecognized future events return <code>200 OK</code> without error; test pings return <code>{`{"status":"success"}`}</code>.</li>
              <li><strong>Cloudflare Error 1010 Fix:</strong> Use your custom domain (<code>rtccourier.com.np</code>) with Cloudflare <strong>Browser Integrity Check</strong> OFF for <code>/api/webhooks/ncm/*</code> so <code>User-Agent: NCM-Webhook/1.0</code> always passes cleanly.</li>
            </ul>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          TAB 6: API & WEBHOOK AUDIT LOGS + SYNCED COMMENTS
         ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === 'logs' && (
        <div className="upaya-card">
          <div className="upaya-card-header">
            <div>
              <h3 className="upaya-card-title">
                <FileText size={18} color="#0f172a" />
                <span>NCM API, Webhook Logs &amp; Synced Comments</span>
              </h3>
              <p className="upaya-card-desc">
                Inspect every outbound NCM API request, inbound webhook delivery event, HTTP status code, and staff follow-up comments.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setLogsSubView('api')}
                className={`upaya-btn upaya-btn-sm ${logsSubView === 'api' ? 'upaya-btn-dark' : 'upaya-btn-secondary'}`}
              >
                API &amp; Webhook Logs ({logsList.length})
              </button>
              <button
                type="button"
                onClick={() => setLogsSubView('comments')}
                className={`upaya-btn upaya-btn-sm ${logsSubView === 'comments' ? 'upaya-btn-dark' : 'upaya-btn-secondary'}`}
              >
                <MessageSquare size={13} /> Synced Comments ({syncedComments.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  loadLogs();
                  loadSyncedComments();
                }}
                disabled={logsLoading || commentsLoading}
                className="upaya-btn upaya-btn-secondary upaya-btn-sm"
              >
                <RefreshCw className={logsLoading || commentsLoading ? 'animate-spin' : ''} size={14} /> Refresh
              </button>
            </div>
          </div>

          {logsSubView === 'api' ? (
            <>
              <div className="upaya-toolbar">
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {[
                    { val: '', label: 'All Events' },
                    { val: 'OUTBOUND_API', label: 'Outbound API' },
                    { val: 'INBOUND_WEBHOOK', label: 'Inbound Webhooks' },
                  ].map((t) => (
                    <button
                      key={t.val || 'all'}
                      type="button"
                      onClick={() => setLogTypeFilter(t.val)}
                      className={`upaya-btn upaya-btn-sm ${logTypeFilter === t.val ? 'upaya-btn-dark' : 'upaya-btn-secondary'}`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <select
                    value={logStatusFilter}
                    onChange={(e) => setLogStatusFilter(e.target.value)}
                    className="upaya-select"
                    style={{ width: 'auto', padding: '7px 12px', fontSize: '12.5px' }}
                  >
                    <option value="">All HTTP Status</option>
                    <option value="200">200 OK</option>
                    <option value="400">400 Bad Request</option>
                    <option value="401">401 Unauthorized</option>
                    <option value="404">404 Not Found</option>
                    <option value="500">500 Server Error</option>
                  </select>
                  <div className="upaya-search-box" style={{ minWidth: '180px', maxWidth: '240px' }}>
                    <Search
                      size={14}
                      color="#94a3b8"
                      style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
                    />
                    <input
                      type="text"
                      placeholder="NCM Order ID..."
                      value={logSearchQuery}
                      onChange={(e) => setLogSearchQuery(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && loadLogs()}
                      style={{ padding: '7px 10px 7px 32px', fontSize: '12.5px' }}
                    />
                  </div>
                  <button type="button" onClick={loadLogs} className="upaya-btn upaya-btn-dark upaya-btn-sm">
                    Apply
                  </button>
                </div>
              </div>

              <div className="upaya-table-wrap">
                <table className="upaya-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Direction</th>
                      <th>Endpoint / Event</th>
                      <th>NCM Order #</th>
                      <th>HTTP</th>
                      <th>Message</th>
                      <th>Timestamp</th>
                      <th style={{ textAlign: 'center' }}>Payload</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logsList.map((lg) => {
                      const isOk = lg.http_status >= 200 && lg.http_status < 300;
                      return (
                        <tr key={lg.id}>
                          <td style={{ color: '#64748b', fontFamily: 'monospace' }}>#{lg.id}</td>
                          <td>
                            <span
                              className="upaya-pill"
                              style={{
                                background: lg.type === 'INBOUND_WEBHOOK' ? '#f0fdf4' : '#eff6ff',
                                color: lg.type === 'INBOUND_WEBHOOK' ? '#166534' : '#1e40af',
                              }}
                            >
                              {lg.type === 'INBOUND_WEBHOOK' ? 'Webhook' : 'Outbound'}
                            </span>
                          </td>
                          <td style={{ fontFamily: 'monospace', fontSize: '11.5px', color: '#334155' }}>{lg.endpoint}</td>
                          <td style={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '12px' }}>
                            {lg.ncm_order_id ? `#${lg.ncm_order_id}` : '—'}
                          </td>
                          <td>
                            <span
                              className="upaya-pill"
                              style={{
                                background: isOk ? '#dcfce7' : '#fee2e2',
                                color: isOk ? '#15803d' : '#b91c1c',
                              }}
                            >
                              {lg.http_status}
                            </span>
                          </td>
                          <td
                            style={{
                              color: isOk ? '#64748b' : '#dc2626',
                              maxWidth: '240px',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                            title={lg.error_detail || 'Success'}
                          >
                            {lg.error_detail || 'Success'}
                          </td>
                          <td style={{ fontSize: '11.5px', color: '#64748b', whiteSpace: 'nowrap' }}>
                            {lg.created_at ? new Date(lg.created_at).toLocaleString() : '—'}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <button
                              type="button"
                              onClick={() => setSelectedRawLog(lg)}
                              className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                              style={{ padding: '4px 10px', fontSize: '11.5px' }}
                            >
                              Inspect JSON
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {logsList.length === 0 && (
                      <tr>
                        <td colSpan={8} style={{ padding: '28px', textAlign: 'center', color: '#94a3b8' }}>
                          {logsLoading ? 'Loading audit logs...' : 'No NCM API or webhook logs match your filters.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <>
              <div className="upaya-toolbar">
                <div style={{ display: 'flex', gap: '6px' }}>
                  {[
                    { val: '', label: 'All Types' },
                    { val: 'Action', label: 'Action Required' },
                    { val: 'Info', label: 'Info' },
                  ].map((f) => (
                    <button
                      key={f.val || 'all'}
                      type="button"
                      onClick={() => setCommentTypeFilter(f.val)}
                      className={`upaya-btn upaya-btn-sm ${commentTypeFilter === f.val ? 'upaya-btn-dark' : 'upaya-btn-secondary'}`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="upaya-table-wrap">
                <table className="upaya-table">
                  <thead>
                    <tr>
                      <th>NCM Order #</th>
                      <th>RTC Tracking #</th>
                      <th>Type</th>
                      <th>Comment</th>
                      <th>Follow-up</th>
                      <th>Timestamp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {syncedComments.map((cm) => (
                      <tr key={cm.id}>
                        <td style={{ fontFamily: 'monospace', fontWeight: 700, color: '#dc2626' }}>#{cm.external_order_id}</td>
                        <td style={{ fontFamily: 'monospace', fontSize: '12px' }}>{cm.internal_tracking_number || '—'}</td>
                        <td>
                          <span
                            className="upaya-pill"
                            style={{
                              background: cm.comment_type === 'Action' ? '#fee2e2' : '#eff6ff',
                              color: cm.comment_type === 'Action' ? '#b91c1c' : '#1d4ed8',
                            }}
                          >
                            {cm.comment_type}
                          </span>
                        </td>
                        <td style={{ maxWidth: '340px', color: '#1e293b' }}>{cm.comment_text}</td>
                        <td>
                          <button
                            type="button"
                            onClick={() => handleToggleCommentFollowup(cm)}
                            className="upaya-pill"
                            style={{
                              cursor: 'pointer',
                              border: 'none',
                              background: cm.followup_status === 'Completed' ? '#dcfce7' : '#fef3c7',
                              color: cm.followup_status === 'Completed' ? '#15803d' : '#92400e',
                            }}
                          >
                            {cm.followup_status || 'Pending'}
                          </button>
                        </td>
                        <td style={{ fontSize: '11.5px', color: '#64748b', whiteSpace: 'nowrap' }}>
                          {cm.created_at ? new Date(cm.created_at).toLocaleString() : '—'}
                        </td>
                      </tr>
                    ))}
                    {syncedComments.length === 0 && (
                      <tr>
                        <td colSpan={6} style={{ padding: '26px', textAlign: 'center', color: '#94a3b8' }}>
                          No NCM order comments synced yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          MODAL 1: RAW JSON LOG INSPECTOR
         ═══════════════════════════════════════════════════════════════════ */}
      {selectedRawLog && (
        <div className="upaya-modal-backdrop" onClick={() => setSelectedRawLog(null)}>
          <div className="upaya-modal-dialog" style={{ maxWidth: '700px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '12px', marginBottom: '14px', borderBottom: '1px solid #f1f5f9' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                  NCM Audit Log #{selectedRawLog.id} — HTTP {selectedRawLog.http_status}
                </h3>
                <div style={{ fontSize: '12px', color: '#64748b', fontFamily: 'monospace', marginTop: '2px' }}>
                  {selectedRawLog.type} · {selectedRawLog.endpoint}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => handleCopy(selectedRawLog.payload_json || '', 'raw_log_json')}
                  className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                >
                  {copiedKey === 'raw_log_json' ? <Check size={13} color="#16a34a" /> : <Copy size={13} />}
                  <span>{copiedKey === 'raw_log_json' ? 'Copied' : 'Copy JSON'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRawLog(null)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '4px' }}
                >
                  <X size={19} />
                </button>
              </div>
            </div>

            {selectedRawLog.error_detail && (
              <div className="upaya-alert upaya-alert-info" style={{ marginBottom: '12px' }}>
                <span>
                  <strong>Detail:</strong> {selectedRawLog.error_detail}
                </span>
              </div>
            )}

            <pre
              style={{
                background: '#0f172a',
                color: '#38bdf8',
                padding: '14px',
                borderRadius: '10px',
                fontSize: '12px',
                overflowX: 'auto',
                maxHeight: '420px',
                margin: 0,
              }}
            >
              {(() => {
                try {
                  return JSON.stringify(JSON.parse(selectedRawLog.payload_json), null, 2);
                } catch {
                  return selectedRawLog.payload_json || 'No payload body';
                }
              })()}
            </pre>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          MODAL 2: NCM HANDOVER DISPATCH MODAL
         ═══════════════════════════════════════════════════════════════════ */}
      {handoverShipment && (
        <div className="upaya-modal-backdrop" onClick={() => setHandoverShipment(null)}>
          <div className="upaya-modal-dialog" style={{ maxWidth: '820px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Truck size={20} color="#dc2626" />
                  <span>Dispatch Shipment to NCM 3PL: {handoverShipment.tracking_number}</span>
                </h3>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>
                  Receiver: <strong>{handoverShipment.receiver_name}</strong> ({handoverShipment.receiver_phone}) · COD: NPR{' '}
                  {Number(handoverShipment.cod_amount || 0).toLocaleString()}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHandoverShipment(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '4px' }}
              >
                <X size={20} />
              </button>
            </div>

            <NcmHandoverModal
              shipment={handoverShipment}
              onClose={() => setHandoverShipment(null)}
              onSuccess={() => {
                const trk = handoverShipment.tracking_number;
                setHandoverShipment(null);
                loadOrders();
                loadPendingOrders();
                showToast('success', `Order ${trk} dispatched to NCM 3PL successfully!`);
              }}
            />
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          MODAL 3: LIVE TRACKING, LABEL, RETURN & COMMENTS
         ═══════════════════════════════════════════════════════════════════ */}
      {trackModalOpen && selectedOrderTrack && (
        <div className="upaya-modal-backdrop" onClick={() => setTrackModalOpen(false)}>
          <div className="upaya-modal-dialog" style={{ maxWidth: '720px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
                  Live NCM Tracking: #{selectedOrderTrack.ncmOrderId || selectedOrderTrack.orderId}
                </h3>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                  Reference: <strong>{selectedOrderTrack.refId || '—'}</strong>
                  {selectedOrderTrack.fromBranch && selectedOrderTrack.toBranch && (
                    <span>
                      {' '}· {selectedOrderTrack.fromBranch} → {selectedOrderTrack.toBranch}
                    </span>
                  )}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {selectedOrderTrack.labelUrl && (
                  <a
                    href={selectedOrderTrack.labelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                    style={{ textDecoration: 'none' }}
                  >
                    <Printer size={13} /> Label
                  </a>
                )}
                {!selectedOrderTrack.loading && !selectedOrderTrack.error && (
                  <button
                    type="button"
                    onClick={handleInitiateReturn}
                    disabled={initiatingReturn}
                    className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                    style={{ color: '#b91c1c', borderColor: '#fecaca' }}
                  >
                    <RotateCcw size={13} /> {initiatingReturn ? 'Requesting...' : 'Initiate Return'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTrackModalOpen(false)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '4px' }}
                >
                  <X size={19} />
                </button>
              </div>
            </div>

            {selectedOrderTrack.loading ? (
              <div style={{ textAlign: 'center', padding: '36px 20px', color: '#64748b' }}>
                <RefreshCw className="animate-spin" size={26} style={{ margin: '0 auto 10px', color: '#dc2626' }} />
                <div style={{ fontWeight: 600 }}>Fetching live tracking details from NCM...</div>
              </div>
            ) : selectedOrderTrack.error ? (
              <div className="upaya-alert upaya-alert-error">{selectedOrderTrack.error}</div>
            ) : (
              <div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                    gap: '10px',
                    padding: '14px 16px',
                    background: '#f8fafc',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    marginBottom: '18px',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '10.5px', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>
                      Current Status
                    </div>
                    <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>
                      {selectedOrderTrack.status || '—'}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '10.5px', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>
                      COD Amount
                    </div>
                    <div style={{ fontSize: '15px', fontWeight: 800, color: '#15803d', marginTop: '2px' }}>
                      NPR {Number(selectedOrderTrack.codAmount || 0).toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '10.5px', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>
                      NCM Delivery Fee
                    </div>
                    <div style={{ fontSize: '15px', fontWeight: 800, color: '#334155', marginTop: '2px' }}>
                      NPR {Number(selectedOrderTrack.serviceCharge || 0).toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* Vertical Tracking History */}
                <div style={{ marginBottom: '20px' }}>
                  <h4 style={{ margin: '0 0 12px', fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>
                    Tracking History Timeline
                  </h4>
                  <div className="upaya-timeline">
                    {(selectedOrderTrack.trackingHistory || []).map((h, idx, arr) => (
                      <div key={idx} className="upaya-timeline-item">
                        <div className="upaya-timeline-track">
                          <span className="upaya-timeline-dot" />
                          {idx !== arr.length - 1 && <span className="upaya-timeline-line" />}
                        </div>
                        <div style={{ flex: 1, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 14px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>{h.status}</span>
                            <span style={{ fontSize: '11.5px', color: '#64748b' }}>{h.createdAt}</span>
                          </div>
                          <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '3px' }}>
                            Hub: <strong>{h.hubName || '—'}</strong> · By: {h.activityBy || 'NCM'}
                          </div>
                          {h.actionRemarks && (
                            <div style={{ fontSize: '12px', color: '#334155', marginTop: '4px' }}>{h.actionRemarks}</div>
                          )}
                        </div>
                      </div>
                    ))}
                    {(!selectedOrderTrack.trackingHistory || selectedOrderTrack.trackingHistory.length === 0) && (
                      <div style={{ fontSize: '12.5px', color: '#94a3b8' }}>No status timeline entries returned yet.</div>
                    )}
                  </div>
                </div>

                {/* Operations Comments Thread */}
                <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '16px' }}>
                  <h4 style={{ margin: '0 0 10px', fontSize: '13.5px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <MessageSquare size={15} color="#0284c7" />
                    <span>Order Comments ({Array.isArray(selectedOrderTrack.comments) ? selectedOrderTrack.comments.length : 0})</span>
                  </h4>

                  {Array.isArray(selectedOrderTrack.comments) && selectedOrderTrack.comments.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px', maxHeight: '190px', overflowY: 'auto' }}>
                      {selectedOrderTrack.comments.map((cm, idx) => (
                        <div
                          key={idx}
                          style={{
                            padding: '9px 12px',
                            borderRadius: '9px',
                            background: cm.isClient ? '#fff1f2' : '#eff6ff',
                            border: `1px solid ${cm.isClient ? '#fecdd3' : '#bfdbfe'}`,
                            fontSize: '12.5px',
                          }}
                        >
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>{cm.comment}</div>
                          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '3px', display: 'flex', justifyContent: 'space-between' }}>
                            <span>
                              <strong>{cm.userName || 'NCM Staff'}</strong>
                            </span>
                            {cm.commentedAt && <span>{cm.commentedAt}</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleAddComment} style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="text"
                      placeholder="e.g., Receiver requested evening delivery..."
                      value={newCommentText}
                      onChange={(e) => setNewCommentText(e.target.value)}
                      className="upaya-input"
                      style={{ flex: 1 }}
                    />
                    <button
                      type="submit"
                      disabled={commentSubmitting || !newCommentText.trim()}
                      className="upaya-btn upaya-btn-dark"
                    >
                      <Send size={14} />
                      <span>{commentSubmitting ? 'Sending...' : 'Send'}</span>
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
