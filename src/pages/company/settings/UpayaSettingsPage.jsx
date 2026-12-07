import React, { useState, useEffect, useMemo } from 'react';
import {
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
  Tag,
  Send,
  Zap,
  Package,
  FileText,
  ChevronDown,
  ChevronUp,
  Webhook,
  Activity,
  Camera,
  MessageSquare,
  Edit2,
  Wallet,
} from 'lucide-react';
import { upayaApi } from '../../../integrations/upaya/upayaApi';
import { useCompany } from '../../../context/CompanyContext';
import { UpayaHandoverModal } from '../../../components/company/UpayaHandoverModal';
import { UpayaCodRequestsTab } from '../../../components/company/UpayaCodRequestsTab';
import {
  UPAYA_ENVIRONMENTS,
  UPAYA_SERVICE_TYPES,
  getUpayaStatusMeta,
} from '../../../integrations/upaya/types';
import './UpayaSettingsPage.css';

export function UpayaSettingsPage() {
  const { findBranch } = useCompany() || {};
  const [activeTab, setActiveTab] = useState('config'); // 'config' | 'orders' | 'cache' | 'webhook' | 'logs'
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);
  const [showAdvancedUrls, setShowAdvancedUrls] = useState(false);

  // Settings State
  const [isEnabled, setIsEnabled] = useState(false);
  const [environment, setEnvironment] = useState('STAGING');
  const [stagingBaseUrl, setStagingBaseUrl] = useState('https://staging-api.upaya.com.np/api/v1/client');
  const [productionBaseUrl, setProductionBaseUrl] = useState('https://portal-api.upaya.com.np/api/v1/client');
  const [stagingApiKey, setStagingApiKey] = useState('');
  const [productionApiKey, setProductionApiKey] = useState('');
  const [showStagingKey, setShowStagingKey] = useState(false);
  const [showProdKey, setShowProdKey] = useState(false);
  const [hasStagingKey, setHasStagingKey] = useState(false);
  const [hasProdKey, setHasProdKey] = useState(false);
  const [defaultServiceTypeId, setDefaultServiceTypeId] = useState(3);
  const [isPrepaidAccount, setIsPrepaidAccount] = useState(false);
  const [autoSyncOrderStatus, setAutoSyncOrderStatus] = useState(true);
  const [webhookSecretSlug, setWebhookSecretSlug] = useState('');
  const [lastReferenceSyncAt, setLastReferenceSyncAt] = useState(null);
  const [defaultFromLocationId, setDefaultFromLocationId] = useState(null);
  const [defaultFromBranchName, setDefaultFromBranchName] = useState('');
  const [detectingOrigin, setDetectingOrigin] = useState(false);

  // Branch-Specific Upaya Sender Accounts State
  const [senderAccounts, setSenderAccounts] = useState([]);
  const [senderAccBranchSearch, setSenderAccBranchSearch] = useState('');
  const [senderAccLocationId, setSenderAccLocationId] = useState('');
  const [senderAccBranchName, setSenderAccBranchName] = useState('');
  const [senderAccHubName, setSenderAccHubName] = useState('');
  const [senderAccApiKey, setSenderAccApiKey] = useState('');
  const [senderAccLabel, setSenderAccLabel] = useState('');
  const [senderAccPrepaid, setSenderAccPrepaid] = useState(false);
  const [savingSenderAccount, setSavingSenderAccount] = useState(false);
  const [unlinkingCode, setUnlinkingCode] = useState('');

  // Reference Cache State (Branches + Areas + Categories)
  const [isSyncingRef, setIsSyncingRef] = useState(false);
  const [refSyncResult, setRefSyncResult] = useState(null);
  const [cachedLocationsCount, setCachedLocationsCount] = useState(0);
  const [branchesList, setBranchesList] = useState([]);
  const [branchesTotal, setBranchesTotal] = useState(906);
  const [branchSearchMode, setBranchSearchMode] = useState('branches'); // 'branches' | 'areas'
  const [locationSearch, setLocationSearch] = useState('');
  const [locationSearchResults, setLocationSearchResults] = useState([]);
  const [locationSearchLoading, setLocationSearchLoading] = useState(false);
  const [categoriesList, setCategoriesList] = useState([]);
  const [categorySearch, setCategorySearch] = useState('');

  // Webhook Registration State
  const [isRegisteringWebhook, setIsRegisteringWebhook] = useState(false);
  const [webhookRegSuccess, setWebhookRegSuccess] = useState('');

  // Orders State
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

  // Track & Proof Modal State
  const [selectedOrderTrack, setSelectedOrderTrack] = useState(null);
  const [trackModalOpen, setTrackModalOpen] = useState(false);
  const [newCommentText, setNewCommentText] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [editingCod, setEditingCod] = useState(false);
  const [newCodValue, setNewCodValue] = useState('');
  const [updatingCod, setUpdatingCod] = useState(false);

  // Logs State
  const [logsList, setLogsList] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logTypeFilter, setLogTypeFilter] = useState('');
  const [logStatusFilter, setLogStatusFilter] = useState('');
  const [logSearchQuery, setLogSearchQuery] = useState('');
  const [selectedRawLog, setSelectedRawLog] = useState(null);

  // COD Requests Summary State (for Hero button & Tab badge)
  const [codSummary, setCodSummary] = useState({
    eligibleOrderCount: 0,
    eligibleNetReceivable: 0,
    pendingRequestCount: 0,
  });

  // Webhook Origin
  const hostOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://rtccourrier.pages.dev';
  const effectiveWebhookUrl = `${hostOrigin}/api/webhooks/upaya/${webhookSecretSlug || 'rtc_upaya_sec'}`;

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

  // Load Settings
  const loadSettings = async () => {
    setIsLoading(true);
    try {
      const res = await upayaApi.getSettings();
      if (res && res.settings) {
        const s = res.settings;
        setIsEnabled(Boolean(s.is_enabled));
        setEnvironment(s.environment || 'STAGING');
        setStagingBaseUrl(s.staging_base_url || 'https://staging-api.upaya.com.np/api/v1/client');
        setProductionBaseUrl(s.production_base_url || 'https://portal-api.upaya.com.np/api/v1/client');
        setStagingApiKey(s.staging_api_key || '');
        setProductionApiKey(s.production_api_key || '');
        setHasStagingKey(Boolean(s.has_staging_key));
        setHasProdKey(Boolean(s.has_production_key));
        setDefaultServiceTypeId(s.default_service_type_id || 3);
        setIsPrepaidAccount(Boolean(s.is_prepaid_account));
        setAutoSyncOrderStatus(Boolean(s.auto_sync_order_status));
        setWebhookSecretSlug(s.webhook_secret_slug || '');
        setLastReferenceSyncAt(s.last_reference_sync_at || null);
        setDefaultFromLocationId(s.default_from_location_id || null);
        setDefaultFromBranchName(s.default_from_branch_name || '');
        if (s.cached_locations_count !== undefined) {
          setCachedLocationsCount(s.cached_locations_count);
        }
      }
    } catch (err) {
      showToast('error', 'Failed to load Upaya settings: ' + err.message, 0);
    } finally {
      setIsLoading(false);
    }
  };

  const loadSenderAccounts = async (envOverride = '') => {
    try {
      const res = await upayaApi.getSenderAccounts(envOverride);
      setSenderAccounts(Array.isArray(res?.accounts) ? res.accounts : []);
    } catch (err) {
      console.warn('Could not load Upaya sender accounts:', err);
    }
  };

  const handleDetectDefaultOrigin = async () => {
    setDetectingOrigin(true);
    try {
      const res = await upayaApi.detectDefaultOrigin();
      if (res?.fromLocationId) {
        setDefaultFromLocationId(res.fromLocationId);
        setDefaultFromBranchName(res.fromBranchName || `Location #${res.fromLocationId}`);
        showToast('success', `Verified Default API Key Origin: ${res.fromBranchName || `Location #${res.fromLocationId}`} (#${res.fromLocationId}).`);
      }
    } catch (err) {
      showToast('error', err.message || 'Failed to detect default Upaya origin.', 0);
    } finally {
      setDetectingOrigin(false);
    }
  };

  const handleSaveSenderAccount = async (e) => {
    e.preventDefault();
    if (!senderAccLocationId || !senderAccBranchName) {
      showToast('error', 'Please select an Upaya Sender Branch first.', 0);
      return;
    }
    if (!senderAccApiKey.trim()) {
      showToast('error', 'Please enter the 32-character Upaya API Key for this Sender Branch.', 0);
      return;
    }
    setSavingSenderAccount(true);
    try {
      const res = await upayaApi.saveSenderAccount({
        environment,
        location_id: Number(senderAccLocationId),
        branch_name: senderAccBranchName,
        hub_name: senderAccHubName,
        account_label: senderAccLabel.trim() || `${senderAccBranchName} Upaya Account`,
        api_key: senderAccApiKey.trim(),
        is_prepaid_account: senderAccPrepaid,
        is_active: true,
      });
      await loadSenderAccounts(environment);
      setSenderAccLocationId('');
      setSenderAccBranchName('');
      setSenderAccHubName('');
      setSenderAccBranchSearch('');
      setSenderAccApiKey('');
      setSenderAccLabel('');
      setSenderAccPrepaid(false);
      if (res?.verificationWarning) {
        showToast('error', `Saved, but ${res.verificationWarning}`, 0);
      } else {
        showToast(
          'success',
          `Verified & saved Upaya Sender Account for ${senderAccBranchName} (Upaya Origin: ${res?.verifiedFromBranchName || senderAccBranchName} #${res?.verifiedFromLocationId || senderAccLocationId}).`
        );
      }
    } catch (err) {
      showToast('error', err.message || 'Failed to save Upaya Sender Account.', 0);
    } finally {
      setSavingSenderAccount(false);
    }
  };

  const handleDeleteSenderAccount = async (acc) => {
    if (!window.confirm(`Remove branch-specific Upaya API Key for "${acc.branch_name}"?`)) return;
    try {
      await upayaApi.deleteSenderAccount(acc.id);
      await loadSenderAccounts(environment);
      showToast('success', `Removed Upaya Sender Account for ${acc.branch_name}.`);
    } catch (err) {
      showToast('error', err.message || 'Failed to delete sender account.', 0);
    }
  };

  const handleUnlinkForRedispatch = async (ord) => {
    const code = ord.tracking_code;
    if (!code) return;
    const refLabel = String(ord.order_reference_id || '').replace(/_/g, '-');
    if (
      !window.confirm(
        `Unlink Upaya waybill ${code} from ${refLabel} so it returns to "Pending Orders Ready for Upaya Handover"?\n\nImportant: Make sure ${code} is cancelled in Upaya Solution Portal first so Upaya does not attempt a duplicate pickup.`
      )
    ) {
      return;
    }
    setUnlinkingCode(code);
    try {
      const res = await upayaApi.unlinkShipmentForRedispatch(code);
      showToast('success', res?.message || `Unlinked ${code}. Ready for re-dispatch.`);
      await loadOrders();
    } catch (err) {
      showToast('error', err.message || 'Could not unlink order.', 0);
    } finally {
      setUnlinkingCode('');
    }
  };

  const loadCategories = async () => {
    try {
      const res = await upayaApi.getCategories();
      if (res && res.categories) {
        setCategoriesList(res.categories);
      }
    } catch {}
  };

  const loadBranches = async () => {
    try {
      const res = await upayaApi.getHubs('');
      const list = res?.branches || res?.hubs || [];
      setBranchesList(list);
      if (res?.total || list.length) {
        setBranchesTotal(res?.total || list.length);
      }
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
          const linkedShipmentIds = new Set(
            (linksToCheck || []).map((l) => Number(l.shipment_id || 0)).filter(Boolean)
          );
          const linkedTrackingNos = new Set(
            (linksToCheck || [])
              .map((l) => String(l.rtc_tracking_number || l.client_order_id || '').trim().toLowerCase())
              .filter(Boolean)
          );
          const excludedStatuses = new Set([
            'delivered',
            'cancelled',
            'returned',
            'returned_to_vendor',
            'out_for_delivery',
          ]);

          const ready = list.filter((o) => {
            if (!o) return false;
            if (o.third_party_order_id && String(o.third_party_order_id).trim()) return false;
            if (linkedShipmentIds.has(Number(o.id))) return false;
            const trkLower = String(o.tracking_number || '').trim().toLowerCase();
            if (trkLower && linkedTrackingNos.has(trkLower)) return false;
            const st = String(o.status || 'pending').toLowerCase().trim();
            if (excludedStatuses.has(st)) return false;
            return true;
          });
          setPendingOrders(ready.slice(0, 200));
        }
      }
    } catch (err) {
      console.warn('Failed to load pending orders for Upaya handover:', err);
    } finally {
      setLoadingPendingOrders(false);
    }
  };

  const loadOrders = async () => {
    setOrdersLoading(true);
    try {
      const res = await upayaApi.getShipmentLinks();
      const fetchedLinks = res?.links || [];
      setOrdersList(fetchedLinks);
      loadPendingOrders(fetchedLinks);
    } catch (err) {
      console.error(err);
    } finally {
      setOrdersLoading(false);
    }
  };

  const loadLogs = async () => {
    setLogsLoading(true);
    try {
      const res = await upayaApi.getLogs({
        type: logTypeFilter,
        status: logStatusFilter,
        tracking_code: logSearchQuery,
        limit: 50,
      });
      setLogsList(res?.logs || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLogsLoading(false);
    }
  };

  const loadCodSummary = async () => {
    try {
      const res = await upayaApi.getCodRequests();
      if (res?.summary) {
        setCodSummary(res.summary);
      }
    } catch {}
  };

  useEffect(() => {
    loadSettings();
    loadSenderAccounts();
    loadCategories();
    loadBranches();
    loadOrders();
    loadCodSummary();
  }, []);

  useEffect(() => {
    if (environment) {
      loadSenderAccounts(environment);
    }
  }, [environment]);

  useEffect(() => {
    if (activeTab === 'cache') {
      loadCategories();
      if (branchesList.length === 0) loadBranches();
    } else if (activeTab === 'orders') {
      loadOrders();
    } else if (activeTab === 'logs') {
      loadLogs();
    }
  }, [activeTab, logTypeFilter, logStatusFilter]);

  // Save Settings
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
        default_service_type_id: Number(defaultServiceTypeId),
        is_prepaid_account: isPrepaidAccount,
        auto_sync_order_status: autoSyncOrderStatus,
        webhook_secret_slug: webhookSecretSlug,
      };

      if (stagingApiKey && !stagingApiKey.includes('•')) {
        payload.staging_api_key = stagingApiKey.trim();
      }
      if (productionApiKey && !productionApiKey.includes('•')) {
        payload.production_api_key = productionApiKey.trim();
      }

      const res = await upayaApi.updateSettings(payload);
      if (res && res.settings) {
        setStagingApiKey(res.settings.staging_api_key || '');
        setProductionApiKey(res.settings.production_api_key || '');
        setHasStagingKey(Boolean(res.settings.has_staging_key));
        setHasProdKey(Boolean(res.settings.has_production_key));
      }
      showToast('success', 'Upaya Client API settings saved to Cloudflare D1.');
    } catch (err) {
      showToast('error', 'Failed to save settings: ' + err.message, 0);
    } finally {
      setIsSaving(false);
    }
  };

  // Regenerate Webhook Slug
  const handleRegenerateSlug = async () => {
    if (!window.confirm('Regenerate the Webhook Secret Slug? Remember to click "Register Webhook on Upaya" immediately afterward so Upaya pushes events to the new URL.')) {
      return;
    }
    try {
      const res = await upayaApi.regenerateWebhookSlug();
      if (res && res.slug) {
        setWebhookSecretSlug(res.slug);
        setWebhookRegSuccess('');
        showToast('success', 'New webhook secret slug generated. Click "Register Webhook on Upaya" to activate.');
      }
    } catch (err) {
      showToast('error', 'Failed to regenerate slug: ' + err.message, 0);
    }
  };

  // Register Webhook on Remote Upaya
  const handleRegisterWebhookRemote = async () => {
    setIsRegisteringWebhook(true);
    setWebhookRegSuccess('');
    try {
      const res = await upayaApi.registerWebhookRemote(effectiveWebhookUrl);
      const msg = res?.data?.message || 'Webhook URL successfully registered on Upaya!';
      setWebhookRegSuccess(msg);
      showToast('success', msg);
    } catch (err) {
      showToast('error', 'Failed to register webhook on Upaya: ' + err.message, 0);
    } finally {
      setIsRegisteringWebhook(false);
    }
  };

  // Sync References
  const handleSyncReferences = async () => {
    setIsSyncingRef(true);
    setRefSyncResult(null);
    setFeedback(null);
    try {
      const res = await upayaApi.syncReferences();
      setRefSyncResult(res);
      setLastReferenceSyncAt(res.syncedAt);
      if (res.locationsSynced !== undefined) {
        setCachedLocationsCount(res.locationsSynced);
      }
      loadCategories();
      loadBranches();
      showToast(
        'success',
        res.message || `Synced ${res.locationsSynced} locations/areas and ${res.categoriesSynced} categories into D1.`
      );
    } catch (err) {
      showToast('error', err.message || 'Reference sync failed. Check your Upaya API key and environment.', 0);
    } finally {
      setIsSyncingRef(false);
    }
  };

  // Search Locations / Areas
  const handleSearchLocations = async (term) => {
    setLocationSearch(term);
    if (branchSearchMode === 'branches') return;
    if (!term || term.trim().length < 2) {
      setLocationSearchResults([]);
      return;
    }
    setLocationSearchLoading(true);
    try {
      const res = await upayaApi.getLocations(term);
      setLocationSearchResults(res?.locations || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLocationSearchLoading(false);
    }
  };

  // Trigger 48-Hour Fallback Reconcile
  const handleReconcileStale = async () => {
    setIsReconciling(true);
    setReconcileResult(null);
    try {
      const res = await upayaApi.reconcileStaleOrders(50);
      setReconcileResult(res);
      loadOrders();
      showToast(
        'success',
        `Stale sync finished: checked ${res.totalChecked} orders, updated ${res.reconciledCount}.`
      );
    } catch (err) {
      showToast('error', 'Reconciliation failed: ' + err.message, 0);
    } finally {
      setIsReconciling(false);
    }
  };

  // Open Track Modal
  const handleOpenTrack = async (trackingCode) => {
    setSelectedOrderTrack({ loading: true, trackingCode });
    setEditingCod(false);
    setTrackModalOpen(true);
    try {
      const res = await upayaApi.trackOrder(trackingCode);
      const trackData = res?.data || res;
      setSelectedOrderTrack(trackData);
      setNewCodValue(String(trackData?.codAmount ?? 0));
      loadOrders();
    } catch (err) {
      setSelectedOrderTrack({ error: err.message, trackingCode });
    }
  };

  // Update COD on Upaya (Allowed while unassigned-pickup)
  const handleUpdateCod = async (e) => {
    e.preventDefault();
    const code = selectedOrderTrack?.orderId || selectedOrderTrack?.trackingCode;
    if (!code) return;
    setUpdatingCod(true);
    try {
      await upayaApi.updateCod(code, Number(newCodValue) || 0);
      setEditingCod(false);
      const res = await upayaApi.trackOrder(code);
      setSelectedOrderTrack(res?.data || res);
      loadOrders();
      showToast('success', `COD updated to NPR ${Number(newCodValue || 0).toLocaleString()} on Upaya.`);
    } catch (err) {
      showToast('error', 'Failed to update COD: ' + err.message, 0);
    } finally {
      setUpdatingCod(false);
    }
  };

  // Add Comment to Order
  const handleAddComment = async (e) => {
    e.preventDefault();
    const code = selectedOrderTrack?.orderId || selectedOrderTrack?.trackingCode;
    if (!newCommentText.trim() || !code) return;
    setCommentSubmitting(true);
    try {
      await upayaApi.addComment(code, newCommentText.trim());
      setNewCommentText('');
      const res = await upayaApi.trackOrder(code);
      setSelectedOrderTrack(res?.data || res);
      showToast('success', 'Comment sent to Upaya operations.');
    } catch (err) {
      showToast('error', 'Failed to send comment: ' + err.message, 0);
    } finally {
      setCommentSubmitting(false);
    }
  };

  // Filtered Views
  const filteredPendingOrders = useMemo(() => {
    const q = pendingSearch.trim().toLowerCase();
    if (!q) return pendingOrders;
    return pendingOrders.filter((o) => {
      const origName = o.branch_id && findBranch ? (findBranch(o.branch_id)?.name || '') : '';
      const destName = o.destination_branch_id && findBranch ? (findBranch(o.destination_branch_id)?.name || '') : '';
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
        if (dispatchedStatusFilter === 'final' && !o.is_final_status) return false;
        if (dispatchedStatusFilter !== 'active' && dispatchedStatusFilter !== 'final' && o.current_status !== dispatchedStatusFilter) {
          return false;
        }
      }
      if (!q) return true;
      return (
        String(o.tracking_code || '').toLowerCase().includes(q) ||
        String(o.order_reference_id || '').toLowerCase().includes(q) ||
        String(o.internal_shipment_id || '').toLowerCase().includes(q) ||
        String(o.current_status || '').toLowerCase().includes(q)
      );
    });
  }, [ordersList, dispatchedSearch, dispatchedStatusFilter]);

  const filteredBranches = useMemo(() => {
    const q = locationSearch.trim().toLowerCase();
    if (!q) return branchesList.slice(0, 40);
    return branchesList
      .filter((b) =>
        String(b.branch_name || b.hub_name || '').toLowerCase().includes(q) ||
        String(b.parent_hub || '').toLowerCase().includes(q) ||
        String(b.area_name || '').toLowerCase().includes(q) ||
        String(b.location_id || '').includes(q)
      )
      .slice(0, 60);
  }, [branchesList, locationSearch]);

  const filteredCategories = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    if (!q) return categoriesList;
    return categoriesList.filter(
      (c) =>
        String(c.category_name || '').toLowerCase().includes(q) ||
        String(c.category_id || '').includes(q)
    );
  }, [categoriesList, categorySearch]);

  if (isLoading) {
    return (
      <div className="upaya-page" style={{ padding: '64px 20px', textAlign: 'center', color: '#64748b' }}>
        <RefreshCw className="animate-spin" size={28} style={{ margin: '0 auto 12px', color: '#dc2626' }} />
        <div style={{ fontWeight: 600, fontSize: '14px' }}>Loading Upaya Client API v1 Module...</div>
      </div>
    );
  }

  const activeEnvMeta = UPAYA_ENVIRONMENTS[environment] || UPAYA_ENVIRONMENTS.STAGING;
  const activeKeyConfigured = environment === 'PRODUCTION' ? hasProdKey : hasStagingKey;

  return (
    <div className="upaya-page">
      {/* ── HERO HEADER ── */}
      <div className="upaya-hero">
        <div className="upaya-hero-top">
          <div className="upaya-hero-brand">
            <div className="upaya-hero-icon">
              <Truck size={26} strokeWidth={2.2} />
            </div>
            <div>
              <div className="upaya-hero-title-row">
                <h1 className="upaya-hero-title">Upaya Client API v1 Integration</h1>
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
                  <span
                    className="upaya-pill-dot"
                    style={{ background: isEnabled ? '#16a34a' : '#94a3b8' }}
                  />
                  {isEnabled ? 'Active' : 'Disabled'}
                </span>
              </div>
              <p className="upaya-hero-subtitle">
                Manage 3PL order handover, 906 destination branches, real-time tracking sync &amp; webhooks — powered by Cloudflare D1.
              </p>
            </div>
          </div>

          <div className="upaya-hero-actions">
            {activeTab !== 'cod' && (
              <button
                type="button"
                className="upaya-btn upaya-btn-green"
                onClick={() => setActiveTab('cod')}
              >
                <Wallet size={15} />
                <span>COD Request</span>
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
              <button
                type="button"
                className="upaya-btn upaya-btn-secondary"
                onClick={() => setActiveTab('orders')}
              >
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
            <div className="upaya-kpi-sub">Pending orders for handover</div>
          </div>
        </button>

        <button type="button" className="upaya-kpi-card" onClick={() => setActiveTab('orders')}>
          <div className="upaya-kpi-icon" style={{ background: '#f0fdf4', color: '#16a34a' }}>
            <Truck size={21} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="upaya-kpi-label">Dispatched (3PL)</div>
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
            <div className="upaya-kpi-label">Upaya Branches</div>
            <div className="upaya-kpi-value">{branchesTotal.toLocaleString()}</div>
            <div className="upaya-kpi-sub">
              {categoriesList.length} categories · {cachedLocationsCount.toLocaleString()} areas
            </div>
          </div>
        </button>

        <button type="button" className="upaya-kpi-card" onClick={() => setActiveTab('config')}>
          <div
            className="upaya-kpi-icon"
            style={{
              background: activeKeyConfigured ? '#f0fdf4' : '#fffbeb',
              color: activeKeyConfigured ? '#15803d' : '#d97706',
            }}
          >
            <Shield size={21} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="upaya-kpi-label">API Connection</div>
            <div className="upaya-kpi-value" style={{ fontSize: '16px' }}>
              {activeKeyConfigured ? 'Key Connected' : 'Key Missing'}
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
            label: 'COD Requests',
            Icon: Wallet,
            badge:
              codSummary.eligibleOrderCount > 0
                ? `${codSummary.eligibleOrderCount} Ready`
                : codSummary.pendingRequestCount > 0
                ? `${codSummary.pendingRequestCount} Open`
                : undefined,
          },
          { id: 'cache', label: 'Branches & Categories', Icon: MapPin, badge: String(branchesTotal) },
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
          {/* Card 1: Module Controls & Target Environment */}
          <div className="upaya-card">
            <div className="upaya-card-header">
              <div>
                <h3 className="upaya-card-title">
                  <Activity size={17} color="#dc2626" />
                  <span>Integration State &amp; Environment</span>
                </h3>
                <p className="upaya-card-desc">
                  Control whether Upaya 3PL dispatch is enabled and choose Staging or Production.
                </p>
              </div>
            </div>

            {/* Master Enable Switch */}
            <div className={`upaya-toggle-row ${isEnabled ? 'highlight-active' : ''}`}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a' }}>
                  Enable Upaya 3PL Integration
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                  Allow order handover, rate estimation, live tracking &amp; webhooks
                </div>
              </div>
              <label className="upaya-switch">
                <input
                  type="checkbox"
                  checked={isEnabled}
                  onChange={(e) => setIsEnabled(e.target.checked)}
                />
                <span className="upaya-switch-slider" />
              </label>
            </div>

            {/* Environment Switcher */}
            <div className="upaya-field" style={{ marginTop: '16px' }}>
              <label className="upaya-label">
                <span>Active Target Environment</span>
                <span style={{ fontSize: '11px', fontWeight: 600, color: '#64748b' }}>
                  {activeEnvMeta.baseUrl}
                </span>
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
                  <div style={{ fontSize: '11.5px', color: '#475569' }}>Sandbox Testing</div>
                  <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '4px', fontFamily: 'monospace' }}>
                    staging-api.upaya.com.np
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
                    portal-api.upaya.com.np
                  </div>
                </button>
              </div>
            </div>

            {/* Service & Financial Policies */}
            <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '16px', marginTop: '8px' }}>
              <div className="upaya-field">
                <label className="upaya-label">
                  <span>Default Delivery Service Type</span>
                </label>
                <select
                  className="upaya-select"
                  value={defaultServiceTypeId}
                  onChange={(e) => setDefaultServiceTypeId(Number(e.target.value))}
                >
                  {UPAYA_SERVICE_TYPES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.title} (ID: {st.id})
                    </option>
                  ))}
                </select>
              </div>

              <div className={`upaya-toggle-row ${isPrepaidAccount ? 'highlight-warn' : ''}`}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13px', color: isPrepaidAccount ? '#b45309' : '#1e293b' }}>
                    Prepaid Account Mode
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                    Enforce <code>cod_amount = 0</code> on all outbound orders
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

              <div className="upaya-toggle-row" style={{ marginBottom: 0 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13px', color: '#1e293b' }}>
                    Auto-Sync Status to Core &amp; Vendor Portal
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                    Automatically reflect Upaya tracking updates on R.T.C. orders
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
            </div>
          </div>

          {/* Card 2: API Keys & Advanced URLs */}
          <div className="upaya-card">
            <div className="upaya-card-header">
              <div>
                <h3 className="upaya-card-title">
                  <Key size={17} color="#15803d" />
                  <span>API Credentials (Server-Side Only)</span>
                </h3>
                <p className="upaya-card-desc">
                  32-character <code>X-API-Key</code> secrets are encrypted in Cloudflare D1 and never exposed to browsers.
                </p>
              </div>
              <span
                className="upaya-pill"
                style={{ background: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0' }}
              >
                <Shield size={12} /> Protected
              </span>
            </div>

            {/* Production Key first if PRODUCTION active */}
            <div className="upaya-field">
              <label className="upaya-label">
                <span>Production API Key (Live)</span>
                {hasProdKey ? (
                  <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 700 }}>
                    ✓ Saved in D1
                  </span>
                ) : (
                  <span style={{ fontSize: '11px', color: '#d97706', fontWeight: 700 }}>
                    Not configured
                  </span>
                )}
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showProdKey ? 'text' : 'password'}
                  className="upaya-input upaya-input-mono"
                  placeholder="Paste 32-character Production API key..."
                  value={productionApiKey}
                  onChange={(e) => setProductionApiKey(e.target.value)}
                  style={{ paddingRight: '40px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowProdKey(!showProdKey)}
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
                  {showProdKey ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Staging Key */}
            <div className="upaya-field">
              <label className="upaya-label">
                <span>Staging API Key (Sandbox)</span>
                {hasStagingKey ? (
                  <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 700 }}>
                    ✓ Saved in D1
                  </span>
                ) : (
                  <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 600 }}>
                    Optional
                  </span>
                )}
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showStagingKey ? 'text' : 'password'}
                  className="upaya-input upaya-input-mono"
                  placeholder="Paste 32-character Staging API key..."
                  value={stagingApiKey}
                  onChange={(e) => setStagingApiKey(e.target.value)}
                  style={{ paddingRight: '40px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowStagingKey(!showStagingKey)}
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
                  {showStagingKey ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '5px' }}>
                Tip: Leave masked value untouched to preserve your currently saved key.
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

            {/* Quick Action Footer */}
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
                <strong style={{ color: '#0f172a' }}>Need to refresh Upaya branches?</strong>
                <div style={{ fontSize: '11px', color: '#64748b' }}>
                  Last synced: {lastReferenceSyncAt ? new Date(lastReferenceSyncAt).toLocaleString() : 'Never'}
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

          {/* Card 3 (Full Width): Multi-Branch Upaya Sender Accounts (Per-Branch API Keys) */}
          <div className="upaya-card" style={{ gridColumn: '1 / -1' }}>
            <div className="upaya-card-header">
              <div>
                <h3 className="upaya-card-title">
                  <MapPin size={18} color="#dc2626" />
                  <span>Branch-Specific Upaya Sender Accounts ({environment})</span>
                </h3>
                <p className="upaya-card-desc">
                  Upaya Client API v1 binds every order&apos;s <strong>Sender Branch</strong> (<code>clientHub</code> / <code>clientLocation</code>) to the Upaya account owning the <code>X-API-Key</code>. Add each origin branch&apos;s Upaya API Key (e.g., <strong>Kathmandu</strong>, <strong>Butwal</strong>, <strong>Pokhara</strong>) here so orders dispatched with that Sender Branch are created under the exact matching hub in the Upaya Solution Portal.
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
                  Default Key Origin:{' '}
                  <strong style={{ color: '#dc2626' }}>
                    {defaultFromBranchName
                      ? `${defaultFromBranchName} (#${defaultFromLocationId})`
                      : 'Not verified yet'}
                  </strong>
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

            {/* Existing Configured Branch Sender Accounts */}
            {senderAccounts.length > 0 && (
              <div className="upaya-table-wrap" style={{ marginBottom: '16px' }}>
                <table className="upaya-table">
                  <thead>
                    <tr>
                      <th>Sender Branch</th>
                      <th>Verified Upaya Origin</th>
                      <th>Account Label</th>
                      <th>API Key (Masked)</th>
                      <th>Billing</th>
                      <th style={{ textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {senderAccounts.map((acc) => {
                      const originMatches =
                        !acc.verified_from_location_id ||
                        Number(acc.verified_from_location_id) === Number(acc.location_id);
                      return (
                        <tr key={acc.id}>
                          <td>
                            <strong style={{ color: '#0f172a' }}>{acc.branch_name}</strong>
                            <div style={{ fontSize: '11px', color: '#64748b' }}>Location #{acc.location_id}</div>
                          </td>
                          <td>
                            <span
                              className="upaya-pill"
                              style={{
                                background: originMatches ? '#dcfce7' : '#fef3c7',
                                color: originMatches ? '#15803d' : '#92400e',
                              }}
                            >
                              {acc.verified_from_branch_name || acc.branch_name}
                              {acc.verified_from_location_id ? ` (#${acc.verified_from_location_id})` : ''}
                            </span>
                          </td>
                          <td style={{ color: '#334155' }}>{acc.account_label || '—'}</td>
                          <td style={{ fontFamily: 'monospace', fontSize: '12px', color: '#475569' }}>
                            {acc.api_key}
                          </td>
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
                              <X size={13} />
                              <span>Remove</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Add / Update Branch Sender Account Form */}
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
                <label className="upaya-label">Upaya Sender Branch *</label>
                <input
                  type="text"
                  className="upaya-input"
                  placeholder="Type branch (e.g., Kathmandu, Pokhara, Butwal)..."
                  value={senderAccBranchSearch}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSenderAccBranchSearch(val);
                    const q = val.trim().toLowerCase();
                    const exact = (branchesList || []).find(
                      (b) => String(b.branch_name || b.hub_name || '').toLowerCase() === q
                    );
                    if (exact) {
                      setSenderAccLocationId(String(exact.location_id));
                      setSenderAccBranchName(exact.branch_name || exact.hub_name);
                      setSenderAccHubName(exact.parent_hub || exact.hub_name || '');
                    } else {
                      setSenderAccLocationId('');
                      setSenderAccBranchName('');
                    }
                  }}
                  list="upaya-sender-branch-datalist"
                />
                <datalist id="upaya-sender-branch-datalist">
                  {(branchesList || []).map((b) => (
                    <option key={b.location_id} value={b.branch_name || b.hub_name} />
                  ))}
                </datalist>
                {senderAccLocationId && (
                  <div style={{ fontSize: '11px', color: '#15803d', fontWeight: 600, marginTop: '3px' }}>
                    ✓ Selected: {senderAccBranchName} (Location #{senderAccLocationId})
                  </div>
                )}
              </div>

              <div>
                <label className="upaya-label">{environment} Upaya API Key *</label>
                <input
                  type="password"
                  className="upaya-input upaya-input-mono"
                  placeholder="32-char X-API-Key from that branch's Upaya portal"
                  value={senderAccApiKey}
                  onChange={(e) => setSenderAccApiKey(e.target.value)}
                />
              </div>

              <div>
                <label className="upaya-label">Account Label (Optional)</label>
                <input
                  type="text"
                  className="upaya-input"
                  placeholder="e.g., RTC Kathmandu Hub Account"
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
                  <span>{savingSenderAccount ? 'Verifying with Upaya...' : 'Verify & Save Branch Key'}</span>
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
                  <span>Pending Orders Ready for Upaya Handover</span>
                  <span
                    className="upaya-pill"
                    style={{ background: '#e0f2fe', color: '#0369a1' }}
                  >
                    {pendingOrders.length} Ready
                  </span>
                </h3>
                <p className="upaya-card-desc">
                  Un-dispatched orders from Vendor, Branch &amp; Admin portals ready for 1-click handover to Upaya 3PL.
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
                  onClick={loadPendingOrders}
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
                      const rawSt = String(ord.status || 'pending').toLowerCase();
                      const stLabel =
                        rawSt === 'received_at_branch'
                          ? 'Received at Branch'
                          : rawSt === 'arrived_at_destination'
                          ? 'Received at Dest'
                          : rawSt === 'pickup_requested'
                          ? 'Pickup Requested'
                          : rawSt === 'in_transit'
                          ? 'In Transit'
                          : rawSt === 'picked_up'
                          ? 'Picked Up'
                          : rawSt === 'assigned'
                          ? 'Assigned'
                          : 'Pending';
                      const stBg =
                        rawSt === 'received_at_branch' || rawSt === 'arrived_at_destination'
                          ? '#dcfce7'
                          : rawSt === 'in_transit'
                          ? '#e0f2fe'
                          : '#fef3c7';
                      const stColor =
                        rawSt === 'received_at_branch' || rawSt === 'arrived_at_destination'
                          ? '#166534'
                          : rawSt === 'in_transit'
                          ? '#0369a1'
                          : '#92400e';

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
                                background: stBg,
                                color: stColor,
                              }}
                            >
                              {stLabel}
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
                              <div
                                style={{
                                  fontSize: '11px',
                                  color: '#0369a1',
                                  fontWeight: 600,
                                  marginTop: '2px',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                                title={destBranch.name}
                              >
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
                              <span>Dispatch to Upaya</span>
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
                <div style={{ fontSize: '12px', marginTop: '4px' }}>
                  New orders created from the Vendor, Branch, or Admin Portal will appear here ready for 1-click handover.
                </div>
              </div>
            )}
          </div>

          {/* Section B: Dispatched Shipments */}
          <div className="upaya-card">
            <div className="upaya-card-header">
              <div>
                <h3 className="upaya-card-title">
                  <Truck size={18} color="#dc2626" />
                  <span>Dispatched Upaya Shipments</span>
                  <span className="upaya-pill" style={{ background: '#f1f5f9', color: '#334155' }}>
                    {ordersList.length} Total
                  </span>
                </h3>
                <p className="upaya-card-desc">
                  Track live Upaya delivery progress, view Proof of Delivery (POD), update COD &amp; message operations.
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
                  ✓ Reconciliation complete: checked <strong>{reconcileResult.totalChecked}</strong> stale orders and updated{' '}
                  <strong>{reconcileResult.reconciledCount}</strong>.
                </span>
              </div>
            )}

            {/* Search & Status Filter Toolbar */}
            <div className="upaya-toolbar">
              <div className="upaya-search-box">
                <Search
                  size={15}
                  color="#94a3b8"
                  style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type="text"
                  placeholder="Search Upaya code, RTC reference, status..."
                  value={dispatchedSearch}
                  onChange={(e) => setDispatchedSearch(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {[
                  { id: 'all', label: 'All' },
                  { id: 'active', label: 'Active' },
                  { id: 'delivered', label: 'Delivered' },
                  { id: 'cancelled', label: 'Cancelled' },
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
                    <th>Upaya Tracking Code</th>
                    <th>R.T.C. Reference</th>
                    <th>Type</th>
                    <th>COD Amount</th>
                    <th>Live Status</th>
                    <th>Last Synced</th>
                    <th style={{ textAlign: 'center' }}>Track &amp; Manage</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDispatchedOrders.map((ord) => {
                    const meta = getUpayaStatusMeta(ord.current_status);
                    let parsedRaw = null;
                    if (ord.raw_details_json) {
                      try { parsedRaw = JSON.parse(ord.raw_details_json); } catch {}
                    }
                    const actualUpayaOrigin = parsedRaw?.clientLocation || parsedRaw?.clientHub || '';
                    const selectedSender = ord.sender_branch_name || '';
                    const originMismatched = Boolean(
                      selectedSender &&
                      actualUpayaOrigin &&
                      !actualUpayaOrigin.toLowerCase().includes(selectedSender.toLowerCase()) &&
                      !selectedSender.toLowerCase().includes(actualUpayaOrigin.toLowerCase())
                    );
                    const canUnlink = ['unassigned-pickup', 'cancelled', 'canceled', 'failed-pickup'].includes(
                      String(ord.current_status || '').toLowerCase()
                    );
                    return (
                      <tr key={ord.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontWeight: 800, color: '#dc2626', fontFamily: 'monospace' }}>
                              {ord.tracking_code || 'Pending'}
                            </span>
                            {ord.tracking_code && (
                              <button
                                type="button"
                                onClick={() => handleCopy(ord.tracking_code, `trk_${ord.id}`)}
                                title="Copy Upaya tracking code"
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  cursor: 'pointer',
                                  color: copiedKey === `trk_${ord.id}` ? '#16a34a' : '#94a3b8',
                                  padding: '2px',
                                }}
                              >
                                {copiedKey === `trk_${ord.id}` ? <Check size={13} /> : <Copy size={13} />}
                              </button>
                            )}
                          </div>
                          {(selectedSender || actualUpayaOrigin) && (
                            <div style={{ fontSize: '11px', color: '#64748b', marginTop: '3px', display: 'flex', gap: '4px', flexWrap: 'wrap', alignItems: 'center' }}>
                              <span>Origin: <strong style={{ color: '#0f172a' }}>{actualUpayaOrigin || selectedSender}</strong></span>
                              {originMismatched && (
                                <span style={{ background: '#fef3c7', color: '#92400e', padding: '1px 5px', borderRadius: '4px', fontSize: '10px', fontWeight: 700 }}>
                                  Selected: {selectedSender}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td>
                          <div style={{ fontWeight: 700, fontFamily: 'monospace', color: '#0f172a' }}>
                            {String(ord.order_reference_id || '').replace(/_/g, '-')}
                          </div>
                          <div style={{ fontSize: '11px', color: '#94a3b8' }}>ID #{ord.internal_shipment_id}</div>
                        </td>
                        <td style={{ textTransform: 'capitalize', color: '#475569' }}>
                          {String(ord.order_type || 'delivery_order').replace(/_/g, ' ')}
                        </td>
                        <td style={{ fontWeight: 700, color: '#0f172a' }}>
                          NPR {Number(ord.cod_amount || 0).toLocaleString()}
                        </td>
                        <td>
                          <span
                            className="upaya-pill"
                            style={{ background: meta.badgeBg, color: meta.badgeColor }}
                          >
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
                              onClick={() => handleOpenTrack(ord.tracking_code)}
                              disabled={!ord.tracking_code}
                              className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                            >
                              <Activity size={13} color="#dc2626" />
                              <span>Live Track &amp; POD</span>
                            </button>
                            {canUnlink && ord.tracking_code && (
                              <button
                                type="button"
                                onClick={() => handleUnlinkForRedispatch(ord)}
                                disabled={unlinkingCode === ord.tracking_code}
                                title="Unlink after cancelling in Upaya Portal to re-dispatch with corrected Sender Branch"
                                className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                                style={{ color: '#b91c1c', borderColor: '#fecaca' }}
                              >
                                <RefreshCw size={12} className={unlinkingCode === ord.tracking_code ? 'animate-spin' : ''} />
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
                        {ordersLoading ? 'Loading dispatched orders...' : 'No dispatched Upaya orders match your filter.'}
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
          TAB 3: BRANCHES & CATEGORIES REFERENCE CACHE
         ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === 'cache' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div className="upaya-card">
            <div className="upaya-card-header">
              <div>
                <h3 className="upaya-card-title">
                  <MapPin size={18} color="#dc2626" />
                  <span>Upaya Destination Branches &amp; Coverage Directory</span>
                </h3>
                <p className="upaya-card-desc">
                  Browse all <strong>{branchesTotal}</strong> cached destination branches and{' '}
                  <strong>{cachedLocationsCount.toLocaleString()}</strong> areas synchronized in Cloudflare D1.
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <div style={{ fontSize: '12px', color: '#64748b' }}>
                  Last Synced:{' '}
                  <strong style={{ color: '#0f172a' }}>
                    {lastReferenceSyncAt ? new Date(lastReferenceSyncAt).toLocaleString() : 'Never'}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={handleSyncReferences}
                  disabled={isSyncingRef}
                  className="upaya-btn upaya-btn-blue upaya-btn-sm"
                >
                  <RefreshCw className={isSyncingRef ? 'animate-spin' : ''} size={14} />
                  <span>{isSyncingRef ? 'Syncing with Upaya...' : 'Sync References Now'}</span>
                </button>
              </div>
            </div>

            {refSyncResult && (
              <div className="upaya-alert upaya-alert-success">
                <span>
                  ✓ Sync successful: <strong>{refSyncResult.locationsSynced}</strong> locations/areas and{' '}
                  <strong>{refSyncResult.categoriesSynced}</strong> product categories updated in D1.
                </span>
              </div>
            )}

            {/* Mode Switcher + Instant Search */}
            <div className="upaya-toolbar">
              <div className="upaya-search-box" style={{ maxWidth: '460px' }}>
                <Search
                  size={15}
                  color="#94a3b8"
                  style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type="text"
                  placeholder={
                    branchSearchMode === 'branches'
                      ? 'Search any of 906 destination branches (e.g., Kathmandu, Pokhara, Arjundhara, Butwal)...'
                      : 'Search local sub-areas (type at least 2 characters)...'
                  }
                  value={locationSearch}
                  onChange={(e) => handleSearchLocations(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => setBranchSearchMode('branches')}
                  className={`upaya-btn upaya-btn-sm ${
                    branchSearchMode === 'branches' ? 'upaya-btn-dark' : 'upaya-btn-secondary'
                  }`}
                >
                  Destination Branches ({branchesTotal})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBranchSearchMode('areas');
                    if (locationSearch.trim().length >= 2) handleSearchLocations(locationSearch);
                  }}
                  className={`upaya-btn upaya-btn-sm ${
                    branchSearchMode === 'areas' ? 'upaya-btn-dark' : 'upaya-btn-secondary'
                  }`}
                >
                  Sub-Areas ({cachedLocationsCount.toLocaleString()})
                </button>
              </div>
            </div>

            {branchSearchMode === 'branches' ? (
              <div className="upaya-table-wrap">
                <table className="upaya-table">
                  <thead>
                    <tr>
                      <th>Branch ID</th>
                      <th>Destination Branch</th>
                      <th>Parent Hub</th>
                      <th>Primary Area ID</th>
                      <th>Primary Area Name</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBranches.map((b) => (
                      <tr key={b.location_id}>
                        <td style={{ fontWeight: 800, color: '#0284c7', fontFamily: 'monospace' }}>
                          #{b.location_id}
                        </td>
                        <td style={{ fontWeight: 700, color: '#0f172a' }}>{b.branch_name || b.hub_name}</td>
                        <td>
                          <span className="upaya-pill" style={{ background: '#f1f5f9', color: '#334155' }}>
                            {b.parent_hub || b.hub_name || '—'}
                          </span>
                        </td>
                        <td style={{ fontFamily: 'monospace', color: '#dc2626', fontWeight: 700 }}>
                          #{b.area_id}
                        </td>
                        <td style={{ color: '#475569' }}>{b.area_name || '—'}</td>
                      </tr>
                    ))}
                    {filteredBranches.length === 0 && (
                      <tr>
                        <td colSpan={5} style={{ padding: '24px', textAlign: 'center', color: '#94a3b8' }}>
                          No destination branches matched "{locationSearch}".
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div>
                {locationSearchLoading && (
                  <div style={{ fontSize: '12.5px', color: '#64748b', marginBottom: '10px' }}>
                    Searching cached areas...
                  </div>
                )}
                {locationSearchResults.length > 0 ? (
                  <div className="upaya-table-wrap">
                    <table className="upaya-table">
                      <thead>
                        <tr>
                          <th>Area ID</th>
                          <th>Area Name</th>
                          <th>Location ID</th>
                          <th>Location Name</th>
                          <th>Hub Name</th>
                        </tr>
                      </thead>
                      <tbody>
                        {locationSearchResults.map((loc) => (
                          <tr key={loc.area_id}>
                            <td style={{ fontWeight: 800, color: '#dc2626', fontFamily: 'monospace' }}>
                              #{loc.area_id}
                            </td>
                            <td style={{ fontWeight: 600 }}>{loc.area_name}</td>
                            <td style={{ fontFamily: 'monospace' }}>{loc.location_id}</td>
                            <td>{loc.location_name}</td>
                            <td style={{ color: '#64748b' }}>{loc.hub_name || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="upaya-empty">
                    Type at least 2 characters above to inspect granular Upaya sub-area IDs.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Product Categories Card */}
          <div className="upaya-card">
            <div className="upaya-card-header">
              <div>
                <h3 className="upaya-card-title">
                  <Tag size={17} color="#0284c7" />
                  <span>Cached Product Categories ({categoriesList.length})</span>
                </h3>
                <p className="upaya-card-desc">
                  Product category IDs mapped during Upaya order creation.
                </p>
              </div>
              <div className="upaya-search-box" style={{ maxWidth: '260px' }}>
                <Search
                  size={14}
                  color="#94a3b8"
                  style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type="text"
                  placeholder="Filter categories..."
                  value={categorySearch}
                  onChange={(e) => setCategorySearch(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {filteredCategories.map((cat) => (
                <div
                  key={cat.category_id}
                  style={{
                    padding: '7px 13px',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '9px',
                    fontSize: '12.5px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                  }}
                >
                  <span style={{ fontWeight: 800, color: '#dc2626', fontFamily: 'monospace' }}>
                    #{cat.category_id}
                  </span>
                  <span style={{ fontWeight: 600, color: '#1e293b' }}>{cat.category_name}</span>
                </div>
              ))}
              {filteredCategories.length === 0 && (
                <div style={{ fontSize: '12.5px', color: '#64748b' }}>
                  No categories found. Click "Sync References Now" above to pull from Upaya.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          TAB 4: WEBHOOK SETUP
         ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === 'webhook' && (
        <div className="upaya-card">
          <div className="upaya-card-header">
            <div>
              <h3 className="upaya-card-title">
                <Zap size={18} color="#dc2626" />
                <span>Real-Time Inbound Webhook Setup</span>
              </h3>
              <p className="upaya-card-desc">
                Receive instant status updates, delivery proofs &amp; rider comments directly from Upaya into Cloudflare D1.
              </p>
            </div>
            <span
              className="upaya-pill"
              style={{ background: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0' }}
            >
              Public HTTPS Endpoint
            </span>
          </div>

          {/* 3-Step Visual Guide */}
          <div className="upaya-steps-grid">
            <div className="upaya-step-box">
              <div className="upaya-step-num">1</div>
              <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>Secure Secret URL</div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>
                Your unique unguessable slug protects this public endpoint without blocking Upaya POST requests.
              </div>
            </div>
            <div className="upaya-step-box">
              <div className="upaya-step-num">2</div>
              <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>Register on Upaya</div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>
                Click the green button below to push this URL directly to Upaya via <code>PUT /update-webhook</code>.
              </div>
            </div>
            <div className="upaya-step-box">
              <div className="upaya-step-num">3</div>
              <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>Auto-Synced Live Status</div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>
                Order milestones sync automatically to both Admin &amp; Vendor Portals with 48h fallback polling.
              </div>
            </div>
          </div>

          {/* Endpoint Box */}
          <div
            style={{
              background: '#0f172a',
              borderRadius: '12px',
              padding: '18px 20px',
              marginBottom: '18px',
              color: '#f8fafc',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Active Webhook Endpoint (HTTP POST)
              </span>
              <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                Slug: <code style={{ color: '#38bdf8' }}>{webhookSecretSlug || 'rtc_upaya_sec'}</code>
              </span>
            </div>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="text"
                readOnly
                value={effectiveWebhookUrl}
                style={{
                  flex: 1,
                  minWidth: '240px',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  border: '1px solid #334155',
                  background: '#1e293b',
                  color: '#f8fafc',
                  fontFamily: 'monospace',
                  fontSize: '13px',
                  fontWeight: 600,
                }}
              />
              <button
                type="button"
                onClick={() => handleCopy(effectiveWebhookUrl, 'webhook_url')}
                className="upaya-btn upaya-btn-secondary"
              >
                {copiedKey === 'webhook_url' ? <Check size={15} color="#16a34a" /> : <Copy size={15} />}
                <span>{copiedKey === 'webhook_url' ? 'Copied!' : 'Copy URL'}</span>
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '14px', flexWrap: 'wrap', gap: '10px' }}>
              <button
                type="button"
                onClick={handleRegisterWebhookRemote}
                disabled={isRegisteringWebhook}
                className="upaya-btn upaya-btn-green"
              >
                {isRegisteringWebhook ? <RefreshCw className="animate-spin" size={15} /> : <Send size={15} />}
                <span>
                  {isRegisteringWebhook ? 'Registering on Upaya...' : 'Register Webhook URL on Upaya'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleRegenerateSlug}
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
                Regenerate Secret Slug
              </button>
            </div>
          </div>

          {webhookRegSuccess && (
            <div className="upaya-alert upaya-alert-success">
              <span>✓ {webhookRegSuccess}</span>
            </div>
          )}

          {/* Safeguards Summary */}
          <div style={{ padding: '16px 18px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', fontSize: '12.5px', color: '#334155', lineHeight: 1.65 }}>
            <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
              Built-in Webhook Reliability &amp; Safeguards
            </div>
            <ul style={{ margin: 0, paddingLeft: '18px' }}>
              <li><strong>Test Payload Shield:</strong> Automatically ignores <code>X-Upaya-Test: true</code> and test events with HTTP <code>200 OK</code>.</li>
              <li><strong>Milestone Verification:</strong> Verifies <code>delivered</code> and <code>returned-to-vendor</code> webhooks against <code>GET /track-order</code> before settling.</li>
              <li><strong>Zero Duplicate / Out-of-Order Bugs:</strong> Keyed idempotently by <code>tracking_code</code> and backed by 48-hour stale reconciliation.</li>
            </ul>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          TAB: COD REQUESTS & SETTLEMENT TRACKER
         ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === 'cod' && (
        <UpayaCodRequestsTab
          onToast={showToast}
          onTrackOrder={handleOpenTrack}
          onSummaryChange={setCodSummary}
          isPrepaidAccount={isPrepaidAccount}
        />
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          TAB 5: API & WEBHOOK LOGS INSPECTOR
         ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === 'logs' && (
        <div className="upaya-card">
          <div className="upaya-card-header">
            <div>
              <h3 className="upaya-card-title">
                <FileText size={18} color="#0f172a" />
                <span>API &amp; Webhook Audit Trail</span>
              </h3>
              <p className="upaya-card-desc">
                Inspect every outbound Upaya API call, inbound webhook notification, HTTP status code, and raw JSON payload.
              </p>
            </div>
            <button
              type="button"
              onClick={loadLogs}
              disabled={logsLoading}
              className="upaya-btn upaya-btn-secondary upaya-btn-sm"
            >
              <RefreshCw className={logsLoading ? 'animate-spin' : ''} size={14} />
              <span>Refresh Logs</span>
            </button>
          </div>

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
                  className={`upaya-btn upaya-btn-sm ${
                    logTypeFilter === t.val ? 'upaya-btn-dark' : 'upaya-btn-secondary'
                  }`}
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
                <option value="422">422 Validation Error</option>
                <option value="429">429 Rate Limit</option>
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
                  placeholder="Tracking code..."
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
                  <th>Endpoint</th>
                  <th>Tracking Code</th>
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
                      <td style={{ fontFamily: 'monospace', fontSize: '11.5px', color: '#334155' }}>
                        {lg.endpoint}
                      </td>
                      <td style={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '12px' }}>
                        {lg.tracking_code || '—'}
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
                        {new Date(lg.created_at).toLocaleString()}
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
                      {logsLoading ? 'Loading audit logs...' : 'No API or webhook logs match your filters.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          MODAL 1: LOG JSON INSPECTOR
         ═══════════════════════════════════════════════════════════════════ */}
      {selectedRawLog && (
        <div className="upaya-modal-backdrop" onClick={() => setSelectedRawLog(null)}>
          <div className="upaya-modal-dialog" style={{ maxWidth: '700px' }} onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingBottom: '12px',
                marginBottom: '14px',
                borderBottom: '1px solid #f1f5f9',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                  Audit Log #{selectedRawLog.id} — HTTP {selectedRawLog.http_status}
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
              <div className="upaya-alert upaya-alert-error" style={{ marginBottom: '12px' }}>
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
          MODAL 2: UPAYA HANDOVER DISPATCH MODAL
         ═══════════════════════════════════════════════════════════════════ */}
      {handoverShipment && (
        <div className="upaya-modal-backdrop" onClick={() => setHandoverShipment(null)}>
          <div className="upaya-modal-dialog" style={{ maxWidth: '820px' }} onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '16px',
                borderBottom: '1px solid #f1f5f9',
                paddingBottom: '12px',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Truck size={20} color="#0284c7" />
                  <span>Dispatch Shipment to Upaya 3PL: {handoverShipment.tracking_number}</span>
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

            <UpayaHandoverModal
              shipment={handoverShipment}
              onClose={() => setHandoverShipment(null)}
              onSuccess={() => {
                const trk = handoverShipment.tracking_number;
                setHandoverShipment(null);
                loadOrders();
                loadPendingOrders();
                showToast('success', `Order ${trk} dispatched to Upaya 3PL successfully!`);
              }}
            />
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          MODAL 3: LIVE TRACKING, COD UPDATE, POD & COMMENTS
         ═══════════════════════════════════════════════════════════════════ */}
      {trackModalOpen && selectedOrderTrack && (
        <div className="upaya-modal-backdrop" onClick={() => setTrackModalOpen(false)}>
          <div className="upaya-modal-dialog" style={{ maxWidth: '720px' }} onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '16px',
                borderBottom: '1px solid #f1f5f9',
                paddingBottom: '12px',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
                  Live Upaya Tracking: {selectedOrderTrack.orderId || selectedOrderTrack.trackingCode}
                </h3>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                  Reference: <strong>{selectedOrderTrack.refId || '—'}</strong>
                  {selectedOrderTrack.clientHub && selectedOrderTrack.receiverHub && (
                    <span> · {selectedOrderTrack.clientHub} → {selectedOrderTrack.receiverHub}</span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTrackModalOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '4px' }}
              >
                <X size={19} />
              </button>
            </div>

            {selectedOrderTrack.loading ? (
              <div style={{ textAlign: 'center', padding: '36px 20px', color: '#64748b' }}>
                <RefreshCw className="animate-spin" size={26} style={{ margin: '0 auto 10px', color: '#dc2626' }} />
                <div style={{ fontWeight: 600 }}>Fetching live tracking details from Upaya...</div>
              </div>
            ) : selectedOrderTrack.error ? (
              <div className="upaya-alert upaya-alert-error">{selectedOrderTrack.error}</div>
            ) : (
              <div>
                {/* Summary Strip */}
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                      <span style={{ fontSize: '15px', fontWeight: 800, color: '#15803d' }}>
                        NPR {selectedOrderTrack.codAmount || 0}
                      </span>
                      {selectedOrderTrack.normalizedStatus === 'unassigned-pickup' && !editingCod && (
                        <button
                          type="button"
                          onClick={() => setEditingCod(true)}
                          title="Update COD (allowed while unassigned-pickup)"
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#0284c7', padding: '2px' }}
                        >
                          <Edit2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '10.5px', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>
                      Service Charge
                    </div>
                    <div style={{ fontSize: '15px', fontWeight: 800, color: '#334155', marginTop: '2px' }}>
                      NPR {selectedOrderTrack.serviceCharge || 0}
                    </div>
                  </div>
                </div>

                {/* Inline COD Editor */}
                {editingCod && (
                  <form
                    onSubmit={handleUpdateCod}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 12px',
                      background: '#eff6ff',
                      border: '1px solid #bfdbfe',
                      borderRadius: '10px',
                      marginBottom: '16px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span style={{ fontSize: '12px', fontWeight: 700, color: '#1e40af' }}>New COD (NPR):</span>
                    <input
                      type="number"
                      min="0"
                      value={newCodValue}
                      onChange={(e) => setNewCodValue(e.target.value)}
                      className="upaya-input"
                      style={{ width: '130px', padding: '6px 10px' }}
                    />
                    <button type="submit" disabled={updatingCod} className="upaya-btn upaya-btn-blue upaya-btn-sm">
                      {updatingCod ? 'Updating...' : 'Save COD'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCod(false)}
                      className="upaya-btn upaya-btn-secondary upaya-btn-sm"
                    >
                      Cancel
                    </button>
                  </form>
                )}

                {/* Vertical Tracking Timeline */}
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
                            Hub: <strong>{h.hubName || '—'}</strong> · By: {h.activityBy || 'System'}
                          </div>
                          {h.actionRemarks && (
                            <div style={{ fontSize: '12px', color: '#334155', marginTop: '4px' }}>
                              {h.actionRemarks}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Proof of Delivery Photos / Signature (if present) */}
                {(selectedOrderTrack.proof?.proofOfDelivery?.signature ||
                  (selectedOrderTrack.proof?.proofOfDelivery?.images || []).length > 0) && (
                  <div style={{ marginBottom: '20px', padding: '14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '12px' }}>
                    <h4 style={{ margin: '0 0 10px', fontSize: '13.5px', fontWeight: 800, color: '#166534', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Camera size={15} />
                      <span>Proof of Delivery (POD)</span>
                    </h4>
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                      {selectedOrderTrack.proof?.proofOfDelivery?.signature && (
                        <a href={selectedOrderTrack.proof.proofOfDelivery.signature} target="_blank" rel="noopener noreferrer">
                          <img
                            src={selectedOrderTrack.proof.proofOfDelivery.signature}
                            alt="POD Signature"
                            style={{ height: '90px', borderRadius: '8px', border: '1px solid #86efac', background: '#fff' }}
                          />
                        </a>
                      )}
                      {(selectedOrderTrack.proof?.proofOfDelivery?.images || []).map((img, i) => (
                        <a key={i} href={img} target="_blank" rel="noopener noreferrer">
                          <img
                            src={img}
                            alt={`POD ${i + 1}`}
                            style={{ width: '90px', height: '90px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #86efac' }}
                          />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {/* Operations Comments Thread & Composer */}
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
                              <strong>{cm.userName || (cm.isClient ? 'R.T.C. Admin' : 'Upaya Ops')}</strong>
                              {cm.isClient ? ' (You)' : ' (Upaya Hub)'}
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
                      placeholder="e.g., Receiver requested delivery after 4 PM..."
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
