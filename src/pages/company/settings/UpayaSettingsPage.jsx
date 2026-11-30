import React, { useState, useEffect } from 'react';
import {
  Truck,
  Globe,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  RefreshCw,
  ExternalLink,
  Shield,
  Layers,
  MessageSquare,
  FileText,
  Sliders,
  X,
  Search,
  Clock,
  ArrowRight,
  Eye,
  EyeOff,
  Key,
  MapPin,
  Tag,
  DollarSign,
  Send,
  Radio,
  Zap,
} from 'lucide-react';
import { upayaApi } from '../../../integrations/upaya/upayaApi';
import { UpayaHandoverModal } from '../../../components/company/UpayaHandoverModal';
import {
  UPAYA_ENVIRONMENTS,
  UPAYA_SERVICE_TYPES,
  UPAYA_ORDER_TYPES,
  getUpayaStatusMeta,
} from '../../../integrations/upaya/types';

export function UpayaSettingsPage() {
  const [activeTab, setActiveTab] = useState('config'); // 'config' | 'cache' | 'webhook' | 'orders' | 'logs'
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);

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

  // Reference Cache State
  const [isSyncingRef, setIsSyncingRef] = useState(false);
  const [refSyncResult, setRefSyncResult] = useState(null);
  const [cachedLocationsCount, setCachedLocationsCount] = useState(0);
  const [locationSearch, setLocationSearch] = useState('');
  const [locationSearchResults, setLocationSearchResults] = useState([]);
  const [locationSearchLoading, setLocationSearchLoading] = useState(false);
  const [categoriesList, setCategoriesList] = useState([]);

  // Webhook Registration State
  const [isRegisteringWebhook, setIsRegisteringWebhook] = useState(false);
  const [webhookRegSuccess, setWebhookRegSuccess] = useState('');

  // Orders State
  const [ordersList, setOrdersList] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [isReconciling, setIsReconciling] = useState(false);
  const [reconcileResult, setReconcileResult] = useState(null);
  const [selectedOrderTrack, setSelectedOrderTrack] = useState(null);
  const [trackModalOpen, setTrackModalOpen] = useState(false);
  const [newCommentText, setNewCommentText] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);

  // Logs State
  const [logsList, setLogsList] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logTypeFilter, setLogTypeFilter] = useState('');
  const [logStatusFilter, setLogStatusFilter] = useState('');
  const [logSearchQuery, setLogSearchQuery] = useState('');
  const [selectedRawLog, setSelectedRawLog] = useState(null);

  // Webhook Origin
  const hostOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://rtccourrier.pages.dev';
  const effectiveWebhookUrl = `${hostOrigin}/api/webhooks/upaya/${webhookSecretSlug || 'rtc_upaya_sec'}`;

  const handleCopy = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  // Load Settings
  const loadSettings = async () => {
    setIsLoading(true);
    setFeedback(null);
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
        if (s.cached_locations_count !== undefined) {
          setCachedLocationsCount(s.cached_locations_count);
        }
      }
    } catch (err) {
      setFeedback({ type: 'error', message: 'Failed to load Upaya settings: ' + err.message });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
    loadCategories();
  }, []);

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
      setFeedback({ type: 'success', message: 'Upaya 3PL Settings updated and saved successfully!' });
      setTimeout(() => setFeedback(null), 4000);
    } catch (err) {
      setFeedback({ type: 'error', message: 'Failed to save settings: ' + err.message });
    } finally {
      setIsSaving(false);
    }
  };

  // Regenerate Webhook Slug
  const handleRegenerateSlug = async () => {
    if (!window.confirm('Are you sure you want to regenerate the Webhook Secret Slug? Any existing webhook registered on Upaya must be updated immediately with the new URL.')) {
      return;
    }
    try {
      const res = await upayaApi.regenerateWebhookSlug();
      if (res && res.slug) {
        setWebhookSecretSlug(res.slug);
        setFeedback({ type: 'success', message: 'New Webhook secret slug generated!' });
      }
    } catch (err) {
      alert('Failed to regenerate slug: ' + err.message);
    }
  };

  // Register Webhook on Remote Upaya
  const handleRegisterWebhookRemote = async () => {
    setIsRegisteringWebhook(true);
    setWebhookRegSuccess('');
    try {
      const res = await upayaApi.registerWebhookRemote(effectiveWebhookUrl);
      setWebhookRegSuccess(res?.data?.message || 'Webhook URL successfully registered on Upaya!');
    } catch (err) {
      alert('Failed to register webhook on Upaya: ' + err.message);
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
      setFeedback({
        type: 'success',
        message: res.message || `Successfully synchronized ${res.locationsSynced} locations/areas and ${res.categoriesSynced} categories into D1!`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Reference sync failed. Please check your Upaya API key and environment.',
      });
    } finally {
      setIsSyncingRef(false);
    }
  };

  // Load Categories
  const loadCategories = async () => {
    try {
      const res = await upayaApi.getCategories();
      if (res && res.categories) {
        setCategoriesList(res.categories);
      }
    } catch {}
  };

  // Search Locations
  const handleSearchLocations = async (term) => {
    setLocationSearch(term);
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

  // Pending Orders ready for Handover
  const [pendingOrders, setPendingOrders] = useState([]);
  const [loadingPendingOrders, setLoadingPendingOrders] = useState(false);
  const [handoverShipment, setHandoverShipment] = useState(null);

  const loadPendingOrders = async () => {
    setLoadingPendingOrders(true);
    try {
      const res = await fetch('/api/shipments');
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list)) {
          const ready = list.filter(
            (o) => !o.third_party_order_id && String(o.status || '').toLowerCase() === 'pending'
          );
          setPendingOrders(ready.slice(0, 20));
        }
      }
    } catch (err) {
      console.warn('Failed to load pending orders for Upaya handover:', err);
    } finally {
      setLoadingPendingOrders(false);
    }
  };

  // Load Dispatched Orders
  const loadOrders = async () => {
    setOrdersLoading(true);
    try {
      const res = await upayaApi.getShipmentLinks();
      setOrdersList(res?.links || []);
      loadPendingOrders();
    } catch (err) {
      console.error(err);
    } finally {
      setOrdersLoading(false);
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
    } catch (err) {
      alert('Reconciliation failed: ' + err.message);
    } finally {
      setIsReconciling(false);
    }
  };

  // Open Track Modal
  const handleOpenTrack = async (trackingCode) => {
    setSelectedOrderTrack({ loading: true, trackingCode });
    setTrackModalOpen(true);
    try {
      const res = await upayaApi.trackOrder(trackingCode);
      setSelectedOrderTrack(res?.data || res);
    } catch (err) {
      setSelectedOrderTrack({ error: err.message, trackingCode });
    }
  };

  // Add Comment to Order
  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newCommentText.trim() || !selectedOrderTrack?.orderId) return;
    setCommentSubmitting(true);
    try {
      await upayaApi.addComment(selectedOrderTrack.orderId, newCommentText.trim());
      setNewCommentText('');
      // Reload track details
      const res = await upayaApi.trackOrder(selectedOrderTrack.orderId);
      setSelectedOrderTrack(res?.data || res);
    } catch (err) {
      alert('Failed to send comment: ' + err.message);
    } finally {
      setCommentSubmitting(false);
    }
  };

  // Load Logs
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

  useEffect(() => {
    if (activeTab === 'cache') {
      loadCategories();
    } else if (activeTab === 'orders') {
      loadOrders();
    } else if (activeTab === 'logs') {
      loadLogs();
    }
  }, [activeTab, logTypeFilter, logStatusFilter]);

  if (isLoading) {
    return (
      <div style={{ padding: '40px 20px', textAlign: 'center', color: '#64748b' }}>
        <RefreshCw className="animate-spin" size={28} style={{ margin: '0 auto 12px' }} />
        <div>Loading Upaya Client API Module...</div>
      </div>
    );
  }

  const isStaging = environment === 'STAGING';
  const activeEnvMeta = UPAYA_ENVIRONMENTS[environment] || UPAYA_ENVIRONMENTS.STAGING;

  return (
    <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '10px 16px 40px' }}>
      {/* ── Header Card ── */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '12px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 2px 6px rgba(0, 0, 0, 0.04)',
          padding: '24px 28px',
          marginBottom: '20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '10px',
                background: '#fef2f2',
                border: '1px solid #fecaca',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#dc2626',
              }}
            >
              <Truck size={26} strokeWidth={2.2} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <h1 style={{ margin: 0, fontSize: '22px', fontWeight: 800, color: '#0f172a' }}>
                  Upaya Client API v1 Integration
                </h1>
                <span
                  style={{
                    padding: '3px 10px',
                    borderRadius: '20px',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    background: activeEnvMeta.badgeColor,
                    color: activeEnvMeta.textColor,
                    border: '1px solid currentColor',
                  }}
                >
                  {environment}
                </span>
                <span
                  style={{
                    padding: '3px 10px',
                    borderRadius: '20px',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    background: isEnabled ? '#dcfce7' : '#f1f5f9',
                    color: isEnabled ? '#15803d' : '#64748b',
                  }}
                >
                  {isEnabled ? '● Active' : '○ Disabled'}
                </span>
              </div>
              <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                Automated third-party logistics (3PL) order dispatch, real-time tracking, rate estimation &amp; webhooks backed by Cloudflare D1.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              type="button"
              onClick={handleSaveSettings}
              disabled={isSaving}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 22px',
                background: '#dc2626',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                fontSize: '13.5px',
                fontWeight: 700,
                cursor: isSaving ? 'not-allowed' : 'pointer',
                boxShadow: '0 2px 4px rgba(220, 38, 38, 0.25)',
              }}
            >
              {isSaving ? <RefreshCw className="animate-spin" size={16} /> : <CheckCircle2 size={16} />}
              Save All Settings
            </button>
          </div>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            style={{
              marginTop: '16px',
              padding: '12px 16px',
              borderRadius: '8px',
              fontSize: '13.5px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              background: feedback.type === 'success' ? '#f0fdf4' : '#fef2f2',
              color: feedback.type === 'success' ? '#166534' : '#991b1b',
              border: `1px solid ${feedback.type === 'success' ? '#86efac' : '#fca5a5'}`,
            }}
          >
            {feedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* ── Navigation Tabs ── */}
        <div
          style={{
            display: 'flex',
            gap: '8px',
            marginTop: '22px',
            borderBottom: '1px solid #e2e8f0',
            overflowX: 'auto',
            paddingBottom: '2px',
          }}
        >
          {[
            { id: 'config', label: '⚙️ Configuration & Keys' },
            { id: 'cache', label: '📍 Locations & Categories' },
            { id: 'webhook', label: '🔗 Webhook Setup' },
            { id: 'orders', label: '📦 Dispatched Orders (3PL)' },
            { id: 'logs', label: '📜 API & Webhook Logs' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: '9px 18px',
                fontSize: '13px',
                fontWeight: activeTab === tab.id ? 700 : 500,
                color: activeTab === tab.id ? '#dc2626' : '#475569',
                background: 'none',
                border: 'none',
                borderBottom: activeTab === tab.id ? '2px solid #dc2626' : '2px solid transparent',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                transition: 'all 0.15s ease',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── TAB 1: Configuration & Keys ── */}
      {activeTab === 'config' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
          {/* Section A: Integration Mode & Toggle */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: '10px',
              border: '1px solid #e2e8f0',
              padding: '22px',
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.03)',
            }}
          >
            <h3 style={{ margin: '0 0 16px', fontSize: '15.5px', fontWeight: 700, color: '#0f172a' }}>
              1. Integration State &amp; Environment
            </h3>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px', background: '#f8fafc', borderRadius: '8px', marginBottom: '16px' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#1e293b' }}>Enable Upaya 3PL Module</div>
                <div style={{ fontSize: '12px', color: '#64748b' }}>Allow outbound dispatch and webhook reception</div>
              </div>
              <input
                type="checkbox"
                checked={isEnabled}
                onChange={(e) => setIsEnabled(e.target.checked)}
                style={{ width: '20px', height: '20px', cursor: 'pointer', accentColor: '#dc2626' }}
              />
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontWeight: 600, fontSize: '13px', color: '#334155', marginBottom: '6px' }}>
                Active Target Environment:
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setEnvironment('STAGING')}
                  style={{
                    padding: '12px',
                    borderRadius: '8px',
                    border: environment === 'STAGING' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                    background: environment === 'STAGING' ? '#f0f9ff' : '#ffffff',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '13px', color: '#0369a1' }}>STAGING (Test)</div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>staging-api.upaya.com.np</div>
                </button>

                <button
                  type="button"
                  onClick={() => setEnvironment('PRODUCTION')}
                  style={{
                    padding: '12px',
                    borderRadius: '8px',
                    border: environment === 'PRODUCTION' ? '2px solid #dc2626' : '1px solid #cbd5e1',
                    background: environment === 'PRODUCTION' ? '#fef2f2' : '#ffffff',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '13px', color: '#b91c1c' }}>PRODUCTION (Live)</div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>portal-api.upaya.com.np</div>
                </button>
              </div>
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontWeight: 600, fontSize: '12.5px', color: '#475569', marginBottom: '4px' }}>
                Staging Base URL:
              </label>
              <input
                type="text"
                value={stagingBaseUrl}
                onChange={(e) => setStagingBaseUrl(e.target.value)}
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', background: '#f8fafc', color: '#334155' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontWeight: 600, fontSize: '12.5px', color: '#475569', marginBottom: '4px' }}>
                Production Base URL:
              </label>
              <input
                type="text"
                value={productionBaseUrl}
                onChange={(e) => setProductionBaseUrl(e.target.value)}
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', background: '#f8fafc', color: '#334155' }}
              />
            </div>
          </div>

          {/* Section B: API Keys (Protected Server Side) */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: '10px',
              border: '1px solid #e2e8f0',
              padding: '22px',
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.03)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 700, color: '#0f172a' }}>
                2. Upaya API Keys (32-Char Secret)
              </h3>
              <Shield size={18} color="#15803d" />
            </div>

            <p style={{ margin: '0 0 16px', fontSize: '12px', color: '#64748b' }}>
              Keys are stored securely in Cloudflare D1 and sent server-side via <code>X-API-Key</code>. Never exposed to browser clients.
            </p>

            {/* Staging Key */}
            <div style={{ marginBottom: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                <label style={{ fontWeight: 600, fontSize: '13px', color: '#334155' }}>
                  Staging API Key:
                </label>
                {hasStagingKey && (
                  <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 700 }}>✓ Configured in D1</span>
                )}
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  type={showStagingKey ? 'text' : 'password'}
                  placeholder="Paste 32-character Staging API key from Profile → API Key"
                  value={stagingApiKey}
                  onChange={(e) => setStagingApiKey(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 38px 8px 12px',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    fontSize: '13px',
                    fontFamily: 'monospace',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowStagingKey(!showStagingKey)}
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#64748b',
                  }}
                >
                  {showStagingKey ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Production Key */}
            <div style={{ marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                <label style={{ fontWeight: 600, fontSize: '13px', color: '#334155' }}>
                  Production API Key:
                </label>
                {hasProdKey && (
                  <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 700 }}>✓ Configured in D1</span>
                )}
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  type={showProdKey ? 'text' : 'password'}
                  placeholder="Paste 32-character Production API key"
                  value={productionApiKey}
                  onChange={(e) => setProductionApiKey(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 38px 8px 12px',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    fontSize: '13px',
                    fontFamily: 'monospace',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowProdKey(!showProdKey)}
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#64748b',
                  }}
                >
                  {showProdKey ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Section C: Service Defaults & Rules */}
            <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '16px', marginTop: '16px' }}>
              <h4 style={{ margin: '0 0 10px', fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>
                Service &amp; Financial Policies
              </h4>

              <div style={{ marginBottom: '12px' }}>
                <label style={{ display: 'block', fontWeight: 600, fontSize: '12.5px', color: '#475569', marginBottom: '4px' }}>
                  Default Service Type:
                </label>
                <select
                  value={defaultServiceTypeId}
                  onChange={(e) => setDefaultServiceTypeId(Number(e.target.value))}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px' }}
                >
                  {UPAYA_SERVICE_TYPES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.title} (ID: {st.id})
                    </option>
                  ))}
                </select>
              </div>

              {/* Prepaid Toggle */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: isPrepaidAccount ? '#fffbeb' : '#f8fafc', border: `1px solid ${isPrepaidAccount ? '#fcd34d' : '#e2e8f0'}`, borderRadius: '6px', marginBottom: '10px' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '12.5px', color: isPrepaidAccount ? '#b45309' : '#334155' }}>
                    Prepaid Account Mode
                  </div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>
                    If enabled, <code>cod_amount</code> is strictly set to 0 on all outbound orders.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={isPrepaidAccount}
                  onChange={(e) => setIsPrepaidAccount(e.target.checked)}
                  style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#dc2626' }}
                />
              </div>

              {/* Auto Sync Toggle */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '12.5px', color: '#334155' }}>
                    Auto-Sync Core Shipments
                  </div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>
                    Automatically update R.T.C. shipment status when Upaya webhook delivers or returns.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={autoSyncOrderStatus}
                  onChange={(e) => setAutoSyncOrderStatus(e.target.checked)}
                  style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#dc2626' }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 2: Locations & Categories Reference Cache ── */}
      {activeTab === 'cache' && (
        <div style={{ background: '#ffffff', borderRadius: '10px', border: '1px solid #e2e8f0', padding: '24px', boxShadow: '0 1px 3px rgba(0, 0, 0, 0.03)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px', marginBottom: '20px' }}>
            <div>
              <h3 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                Upaya Cached Locations &amp; Product Categories
              </h3>
              <p style={{ margin: 0, fontSize: '12.5px', color: '#64748b' }}>
                Synced directly from Upaya <code>GET /locations</code> and <code>GET /productCategories</code> into D1 tables.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ fontSize: '12px', color: '#64748b' }}>
                Last Synced: <strong>{lastReferenceSyncAt ? new Date(lastReferenceSyncAt).toLocaleString() : 'Never'}</strong>
              </div>
              <button
                type="button"
                onClick={handleSyncReferences}
                disabled={isSyncingRef}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 16px',
                  background: '#0284c7',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: isSyncingRef ? 'not-allowed' : 'pointer',
                }}
              >
                <RefreshCw className={isSyncingRef ? 'animate-spin' : ''} size={15} />
                Sync References Now
              </button>
            </div>
          </div>

          {feedback && (
            <div
              style={{
                marginBottom: '16px',
                padding: '12px 16px',
                borderRadius: '8px',
                fontSize: '13px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                background: feedback.type === 'success' ? '#f0fdf4' : feedback.type === 'warning' ? '#fffbeb' : '#fef2f2',
                color: feedback.type === 'success' ? '#166534' : feedback.type === 'warning' ? '#b45309' : '#991b1b',
                border: `1px solid ${feedback.type === 'success' ? '#86efac' : feedback.type === 'warning' ? '#fcd34d' : '#fca5a5'}`,
              }}
            >
              {feedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
              <span>{feedback.message}</span>
            </div>
          )}

          {refSyncResult && (
            <div style={{ padding: '12px 16px', borderRadius: '8px', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', marginBottom: '20px', fontSize: '13px' }}>
              ✓ Sync successful: <strong>{refSyncResult.locationsSynced}</strong> parent locations/areas and <strong>{refSyncResult.categoriesSynced}</strong> product categories updated in D1.
            </div>
          )}

          {/* Quick Metrics Bar */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginBottom: '20px' }}>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 16px' }}>
              <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Total Cached Areas / Hubs</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
                {cachedLocationsCount.toLocaleString()}
              </div>
            </div>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 16px' }}>
              <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Product Categories</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
                {categoriesList.length}
              </div>
            </div>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 16px' }}>
              <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Active Environment</div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: environment === 'PRODUCTION' ? '#166534' : '#b45309', marginTop: '6px' }}>
                {environment} {hasProdKey || hasStagingKey ? '✓ (Key Loaded)' : '⚠ (Key Missing)'}
              </div>
            </div>
          </div>

          {/* Location Area Search Inspector */}
          <div style={{ marginBottom: '24px' }}>
            <label style={{ display: 'block', fontWeight: 700, fontSize: '13px', color: '#1e293b', marginBottom: '6px' }}>
              Test Search Cached Areas &amp; Locations:
            </label>
            <div style={{ position: 'relative', maxWidth: '500px' }}>
              <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                placeholder="Type area name (e.g., Shankhamul, New Baneshwor, Pokhara)..."
                value={locationSearch}
                onChange={(e) => handleSearchLocations(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px 9px 36px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '13px',
                }}
              />
            </div>

            {locationSearchLoading && <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>Searching cached locations...</div>}

            {locationSearchResults.length > 0 && (
              <div style={{ marginTop: '10px', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', textAlign: 'left' }}>
                  <thead style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                    <tr>
                      <th style={{ padding: '8px 12px' }}>Area ID (area_id)</th>
                      <th style={{ padding: '8px 12px' }}>Area Name</th>
                      <th style={{ padding: '8px 12px' }}>Location ID (location_id)</th>
                      <th style={{ padding: '8px 12px' }}>Location Name</th>
                      <th style={{ padding: '8px 12px' }}>Hub Name</th>
                    </tr>
                  </thead>
                  <tbody>
                    {locationSearchResults.map((loc) => (
                      <tr key={loc.area_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '8px 12px', fontWeight: 700, color: '#dc2626' }}>{loc.area_id}</td>
                        <td style={{ padding: '8px 12px', fontWeight: 600 }}>{loc.area_name}</td>
                        <td style={{ padding: '8px 12px' }}>{loc.location_id}</td>
                        <td style={{ padding: '8px 12px' }}>{loc.location_name}</td>
                        <td style={{ padding: '8px 12px', color: '#64748b' }}>{loc.hub_name || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Categories Grid */}
          <div>
            <h4 style={{ margin: '0 0 10px', fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>
              Cached Product Categories ({categoriesList.length}):
            </h4>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {categoriesList.map((cat) => (
                <div
                  key={cat.category_id}
                  style={{
                    padding: '6px 12px',
                    background: '#f8fafc',
                    border: '1px solid #cbd5e1',
                    borderRadius: '6px',
                    fontSize: '12.5px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span style={{ fontWeight: 800, color: '#dc2626' }}>#{cat.category_id}</span>
                  <span style={{ fontWeight: 600, color: '#334155' }}>{cat.category_name}</span>
                </div>
              ))}
              {categoriesList.length === 0 && (
                <div style={{ fontSize: '12.5px', color: '#64748b' }}>
                  No categories cached yet. Click "Sync References Now" above.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 3: Webhook Setup ── */}
      {activeTab === 'webhook' && (
        <div style={{ background: '#ffffff', borderRadius: '10px', border: '1px solid #e2e8f0', padding: '24px', boxShadow: '0 1px 3px rgba(0, 0, 0, 0.03)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <div>
              <h3 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                Inbound Webhook Configuration
              </h3>
              <p style={{ margin: 0, fontSize: '12.5px', color: '#64748b' }}>
                Upaya sends HTTP POST notifications on order status changes and comments to this endpoint.
              </p>
            </div>
            <Zap size={22} color="#dc2626" />
          </div>

          {/* URL Box */}
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '16px', marginBottom: '18px' }}>
            <label style={{ display: 'block', fontWeight: 700, fontSize: '12.5px', color: '#334155', marginBottom: '6px' }}>
              Your Secure Webhook URL:
            </label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                type="text"
                readOnly
                value={effectiveWebhookUrl}
                style={{
                  flex: 1,
                  padding: '9px 12px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  fontFamily: 'monospace',
                  fontSize: '13px',
                  color: '#0f172a',
                  fontWeight: 600,
                }}
              />
              <button
                type="button"
                onClick={() => handleCopy(effectiveWebhookUrl, 'webhook_url')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 16px',
                  background: '#0f172a',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {copiedKey === 'webhook_url' ? <Check size={14} /> : <Copy size={14} />}
                {copiedKey === 'webhook_url' ? 'Copied' : 'Copy URL'}
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '10px' }}>
              <span style={{ fontSize: '12px', color: '#64748b' }}>
                Secret Slug: <code>{webhookSecretSlug}</code>
              </span>
              <button
                type="button"
                onClick={handleRegenerateSlug}
                style={{ background: 'none', border: 'none', color: '#dc2626', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
              >
                Regenerate Secret Slug
              </button>
            </div>
          </div>

          {/* Register Remote Button */}
          <div style={{ marginBottom: '24px' }}>
            <button
              type="button"
              onClick={handleRegisterWebhookRemote}
              disabled={isRegisteringWebhook}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 18px',
                background: '#15803d',
                color: '#ffffff',
                border: 'none',
                borderRadius: '6px',
                fontSize: '13px',
                fontWeight: 700,
                cursor: isRegisteringWebhook ? 'not-allowed' : 'pointer',
              }}
            >
              <Send size={15} />
              Register This Webhook URL on Upaya (PUT /update-webhook)
            </button>
            {webhookRegSuccess && (
              <span style={{ marginLeft: '12px', fontSize: '12.5px', color: '#15803d', fontWeight: 600 }}>
                ✓ {webhookRegSuccess}
              </span>
            )}
          </div>

          {/* Webhook Guidelines Callout */}
          <div style={{ padding: '16px', background: '#f0fdf4', border: '1px solid #86efac', borderRadius: '8px', fontSize: '13px', color: '#166534', lineHeight: '1.6' }}>
            <div style={{ fontWeight: 700, marginBottom: '6px' }}>Upaya Webhook Compliance &amp; Architecture:</div>
            <ul style={{ margin: 0, paddingLeft: '20px' }}>
              <li><strong>Zero CSRF &amp; Public Endpoint:</strong> Excluded from login barriers, validated strictly by the unique random slug.</li>
              <li><strong>Fast 200 OK:</strong> Replies within 10 seconds to satisfy Upaya's latency check.</li>
              <li><strong>Test Event Shield:</strong> Automatically intercepts <code>X-Upaya-Test: true</code> and test payloads without touching live orders.</li>
              <li><strong>Financial Verification:</strong> On <code>delivered</code> or <code>returned-to-vendor</code>, queries <code>GET /track-order</code> to verify proof before settling.</li>
              <li><strong>Fallback Reconciliation:</strong> Stale orders older than 48 hours are automatically polled because Upaya does not retry failed webhooks.</li>
            </ul>
          </div>
        </div>
      )}

      {/* ── TAB 4: Dispatched Orders (3PL Links) ── */}
      {activeTab === 'orders' && (
        <div style={{ background: '#ffffff', borderRadius: '10px', border: '1px solid #e2e8f0', padding: '24px', boxShadow: '0 1px 3px rgba(0, 0, 0, 0.03)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px', marginBottom: '20px' }}>
            <div>
              <h3 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                Upaya Dispatched Shipments ({ordersList.length})
              </h3>
              <p style={{ margin: 0, fontSize: '12.5px', color: '#64748b' }}>
                All orders handed over to Upaya City Cargo 3PL fleet.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button
                type="button"
                onClick={handleReconcileStale}
                disabled={isReconciling}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 16px',
                  background: '#f8fafc',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  color: '#334155',
                  cursor: isReconciling ? 'not-allowed' : 'pointer',
                }}
              >
                <Clock className={isReconciling ? 'animate-spin' : ''} size={14} />
                Run 48-Hour Stale Sync
              </button>
              <button
                type="button"
                onClick={loadOrders}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 14px',
                  background: '#f1f5f9',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  color: '#334155',
                  cursor: 'pointer',
                }}
              >
                <RefreshCw size={14} /> Refresh
              </button>
            </div>
          </div>

          {reconcileResult && (
            <div style={{ padding: '10px 14px', background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '6px', marginBottom: '16px', fontSize: '12.5px', color: '#065f46' }}>
              Reconciliation complete: checked <strong>{reconcileResult.totalChecked}</strong> stale orders; successfully updated <strong>{reconcileResult.reconciledCount}</strong> orders.
            </div>
          )}

          {/* Pending Orders Ready for Handover */}
          <div style={{ marginBottom: '24px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <h4 style={{ margin: '0 0 2px', fontSize: '14px', fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>📦</span>
                  <span>Pending Orders Ready for Upaya Handover ({pendingOrders.length})</span>
                </h4>
                <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
                  Orders created via Vendor Portal or Admin Portal that can be dispatched to Upaya 3PL.
                </p>
              </div>
              <button
                type="button"
                onClick={loadPendingOrders}
                disabled={loadingPendingOrders}
                style={{ fontSize: '12px', padding: '6px 12px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '6px', cursor: 'pointer', color: '#334155', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <RefreshCw size={13} className={loadingPendingOrders ? 'animate-spin' : ''} /> Refresh Orders
              </button>
            </div>

            {pendingOrders.length > 0 ? (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', background: '#ffffff', borderRadius: '6px', overflow: 'hidden', border: '1px solid #e2e8f0' }}>
                  <thead>
                    <tr style={{ background: '#f1f5f9', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#334155' }}>
                      <th style={{ padding: '8px 12px' }}>Tracking #</th>
                      <th style={{ padding: '8px 12px' }}>Sender</th>
                      <th style={{ padding: '8px 12px' }}>Receiver</th>
                      <th style={{ padding: '8px 12px' }}>Destination Area</th>
                      <th style={{ padding: '8px 12px' }}>COD Amount</th>
                      <th style={{ padding: '8px 12px', textAlign: 'center' }}>Dispatch</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingOrders.map((ord) => (
                      <tr key={ord.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '8px 12px', fontWeight: 700, color: '#dc2626' }}>{ord.tracking_number}</td>
                        <td style={{ padding: '8px 12px', color: '#475569' }}>{ord.sender_name || 'Vendor'}</td>
                        <td style={{ padding: '8px 12px' }}>
                          <div style={{ fontWeight: 600 }}>{ord.receiver_name}</div>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>{ord.receiver_phone}</div>
                        </td>
                        <td style={{ padding: '8px 12px', maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {ord.delivery_address || ord.receiver_address || '—'}
                        </td>
                        <td style={{ padding: '8px 12px', fontWeight: 600 }}>NPR {Number(ord.cod_amount || 0).toLocaleString()}</td>
                        <td style={{ padding: '8px 12px', textAlign: 'center' }}>
                          <button
                            type="button"
                            onClick={() => setHandoverShipment(ord)}
                            style={{
                              padding: '6px 12px',
                              background: '#0284c7',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: '6px',
                              fontSize: '12px',
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                            }}
                          >
                            <Truck size={14} /> Dispatch to Upaya
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div style={{ fontSize: '12.5px', color: '#64748b', textAlign: 'center', padding: '16px', background: '#ffffff', borderRadius: '6px', border: '1px dashed #cbd5e1' }}>
                No un-dispatched pending orders found. New orders created from the Vendor Portal or Admin Portal will appear here ready for 1-click dispatch.
              </div>
            )}
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#334155' }}>
                  <th style={{ padding: '10px 14px', fontWeight: 700 }}>Tracking Code</th>
                  <th style={{ padding: '10px 14px', fontWeight: 700 }}>Reference ID</th>
                  <th style={{ padding: '10px 14px', fontWeight: 700 }}>Internal ID</th>
                  <th style={{ padding: '10px 14px', fontWeight: 700 }}>Order Type</th>
                  <th style={{ padding: '10px 14px', fontWeight: 700 }}>COD Amount</th>
                  <th style={{ padding: '10px 14px', fontWeight: 700 }}>Status</th>
                  <th style={{ padding: '10px 14px', fontWeight: 700 }}>Last Synced</th>
                  <th style={{ padding: '10px 14px', fontWeight: 700, textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {ordersList.map((ord) => {
                  const meta = getUpayaStatusMeta(ord.current_status);
                  return (
                    <tr key={ord.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '12px 14px', fontWeight: 700, color: '#dc2626' }}>
                        {ord.tracking_code || 'Pending'}
                      </td>
                      <td style={{ padding: '12px 14px', fontFamily: 'monospace' }}>{ord.order_reference_id}</td>
                      <td style={{ padding: '12px 14px', color: '#64748b' }}>{ord.internal_shipment_id}</td>
                      <td style={{ padding: '12px 14px' }}>{ord.order_type}</td>
                      <td style={{ padding: '12px 14px', fontWeight: 600 }}>NPR {ord.cod_amount}</td>
                      <td style={{ padding: '12px 14px' }}>
                        <span
                          style={{
                            padding: '3px 8px',
                            borderRadius: '12px',
                            fontSize: '11px',
                            fontWeight: 700,
                            background: meta.badgeBg,
                            color: meta.badgeColor,
                          }}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td style={{ padding: '12px 14px', fontSize: '11.5px', color: '#64748b' }}>
                        {ord.last_synced_at ? new Date(ord.last_synced_at).toLocaleTimeString() : '—'}
                      </td>
                      <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => handleOpenTrack(ord.tracking_code)}
                          disabled={!ord.tracking_code}
                          style={{
                            padding: '5px 10px',
                            background: '#f8fafc',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            color: '#0f172a',
                            cursor: 'pointer',
                          }}
                        >
                          Track &amp; Proof
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {ordersList.length === 0 && (
                  <tr>
                    <td colSpan={8} style={{ padding: '24px', textAlign: 'center', color: '#94a3b8' }}>
                      {ordersLoading ? 'Loading orders...' : 'No orders dispatched to Upaya yet.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── TAB 5: API & Webhook Logs ── */}
      {activeTab === 'logs' && (
        <div style={{ background: '#ffffff', borderRadius: '10px', border: '1px solid #e2e8f0', padding: '24px', boxShadow: '0 1px 3px rgba(0, 0, 0, 0.03)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px', marginBottom: '18px' }}>
            <div>
              <h3 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                Upaya API &amp; Webhook Audit Logs
              </h3>
              <p style={{ margin: 0, fontSize: '12.5px', color: '#64748b' }}>
                Inspection trail of all outbound calls and incoming webhooks for debugging &amp; rate limits.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <select
                value={logTypeFilter}
                onChange={(e) => setLogTypeFilter(e.target.value)}
                style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
              >
                <option value="">All Types</option>
                <option value="OUTBOUND_API">Outbound API Calls</option>
                <option value="INBOUND_WEBHOOK">Inbound Webhooks</option>
              </select>

              <select
                value={logStatusFilter}
                onChange={(e) => setLogStatusFilter(e.target.value)}
                style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
              >
                <option value="">All HTTP Codes</option>
                <option value="200">200 OK</option>
                <option value="400">400 Bad Request</option>
                <option value="401">401 Invalid Key</option>
                <option value="422">422 Validation Error</option>
                <option value="429">429 Rate Limit</option>
                <option value="500">500 Server Error</option>
              </select>

              <input
                type="text"
                placeholder="Search tracking code..."
                value={logSearchQuery}
                onChange={(e) => setLogSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadLogs()}
                style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px', width: '160px' }}
              />

              <button
                type="button"
                onClick={loadLogs}
                style={{ padding: '6px 12px', background: '#0f172a', color: '#ffffff', border: 'none', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
              >
                Filter
              </button>
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#334155' }}>
                  <th style={{ padding: '8px 12px', fontWeight: 700 }}>ID</th>
                  <th style={{ padding: '8px 12px', fontWeight: 700 }}>Type</th>
                  <th style={{ padding: '8px 12px', fontWeight: 700 }}>Endpoint</th>
                  <th style={{ padding: '8px 12px', fontWeight: 700 }}>Tracking Code</th>
                  <th style={{ padding: '8px 12px', fontWeight: 700 }}>HTTP Status</th>
                  <th style={{ padding: '8px 12px', fontWeight: 700 }}>Error / Message</th>
                  <th style={{ padding: '8px 12px', fontWeight: 700 }}>Timestamp</th>
                  <th style={{ padding: '8px 12px', fontWeight: 700, textAlign: 'center' }}>Details</th>
                </tr>
              </thead>
              <tbody>
                {logsList.map((lg) => {
                  const isOk = lg.http_status >= 200 && lg.http_status < 300;
                  return (
                    <tr key={lg.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '8px 12px', color: '#64748b' }}>#{lg.id}</td>
                      <td style={{ padding: '8px 12px' }}>
                        <span
                          style={{
                            padding: '2px 6px',
                            borderRadius: '4px',
                            fontSize: '10.5px',
                            fontWeight: 700,
                            background: lg.type === 'INBOUND_WEBHOOK' ? '#f0fdf4' : '#eff6ff',
                            color: lg.type === 'INBOUND_WEBHOOK' ? '#166534' : '#1e40af',
                          }}
                        >
                          {lg.type}
                        </span>
                      </td>
                      <td style={{ padding: '8px 12px', fontFamily: 'monospace', fontSize: '11.5px' }}>{lg.endpoint}</td>
                      <td style={{ padding: '8px 12px', fontWeight: 600 }}>{lg.tracking_code || '—'}</td>
                      <td style={{ padding: '8px 12px' }}>
                        <span
                          style={{
                            padding: '2px 6px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 700,
                            background: isOk ? '#dcfce7' : '#fee2e2',
                            color: isOk ? '#15803d' : '#b91c1c',
                          }}
                        >
                          {lg.http_status}
                        </span>
                      </td>
                      <td style={{ padding: '8px 12px', color: isOk ? '#64748b' : '#dc2626', maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {lg.error_detail || 'Success'}
                      </td>
                      <td style={{ padding: '8px 12px', fontSize: '11px', color: '#64748b' }}>
                        {new Date(lg.created_at).toLocaleString()}
                      </td>
                      <td style={{ padding: '8px 12px', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => setSelectedRawLog(lg)}
                          style={{
                            padding: '3px 8px',
                            background: '#f8fafc',
                            border: '1px solid #cbd5e1',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          View JSON
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {logsList.length === 0 && (
                  <tr>
                    <td colSpan={8} style={{ padding: '24px', textAlign: 'center', color: '#94a3b8' }}>
                      {logsLoading ? 'Loading logs...' : 'No logs found.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── LOG JSON INSPECT MODAL ── */}
      {selectedRawLog && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 99999,
            padding: '16px',
          }}
          onClick={() => setSelectedRawLog(null)}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '10px',
              padding: '20px',
              maxWidth: '650px',
              width: '100%',
              maxHeight: '80vh',
              overflowY: 'auto',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>
                Log #{selectedRawLog.id} — {selectedRawLog.type} ({selectedRawLog.http_status})
              </h3>
              <button
                type="button"
                onClick={() => setSelectedRawLog(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={18} />
              </button>
            </div>

            {selectedRawLog.error_detail && (
              <div style={{ padding: '8px 12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', color: '#991b1b', fontSize: '12.5px', marginBottom: '12px' }}>
                <strong>Error Detail:</strong> {selectedRawLog.error_detail}
              </div>
            )}

            <div style={{ fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
              Raw JSON Payload:
            </div>
            <pre
              style={{
                background: '#0f172a',
                color: '#38bdf8',
                padding: '12px',
                borderRadius: '8px',
                fontSize: '11.5px',
                overflowX: 'auto',
                maxHeight: '400px',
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

      {/* Upaya Handover Modal Popup */}
      {handoverShipment && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
          onClick={() => setHandoverShipment(null)}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '12px',
              padding: '24px',
              maxWidth: '820px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              position: 'relative',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Truck size={20} color="#0284c7" />
                  <span>Dispatch Shipment to Upaya 3PL: {handoverShipment.tracking_number}</span>
                </h3>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                  Receiver: {handoverShipment.receiver_name} ({handoverShipment.receiver_phone}) | COD: NPR {Number(handoverShipment.cod_amount || 0).toLocaleString()}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHandoverShipment(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            <UpayaHandoverModal
              shipment={handoverShipment}
              onClose={() => setHandoverShipment(null)}
              onSuccess={() => {
                setHandoverShipment(null);
                loadOrders();
                loadPendingOrders();
                setFeedback({ type: 'success', message: `Order ${handoverShipment.tracking_number} successfully dispatched to Upaya 3PL!` });
              }}
            />
          </div>
        </div>
      )}

      {/* ── TRACK ORDER & PROOF MODAL ── */}
      {trackModalOpen && selectedOrderTrack && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 99999,
            padding: '16px',
          }}
          onClick={() => setTrackModalOpen(false)}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '10px',
              padding: '24px',
              maxWidth: '700px',
              width: '100%',
              maxHeight: '85vh',
              overflowY: 'auto',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
                  Live Upaya Tracking: {selectedOrderTrack.orderId || selectedOrderTrack.trackingCode}
                </h3>
                <div style={{ fontSize: '12px', color: '#64748b' }}>
                  Reference ID: {selectedOrderTrack.refId || '—'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTrackModalOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={18} />
              </button>
            </div>

            {selectedOrderTrack.loading ? (
              <div style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                <RefreshCw className="animate-spin" size={24} style={{ margin: '0 auto 8px' }} />
                <div>Fetching live tracking details from Upaya...</div>
              </div>
            ) : selectedOrderTrack.error ? (
              <div style={{ padding: '16px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', color: '#991b1b', fontSize: '13px' }}>
                {selectedOrderTrack.error}
              </div>
            ) : (
              <div>
                {/* Status Bar */}
                <div style={{ padding: '12px 16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>Current Status</div>
                    <div style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>{selectedOrderTrack.status || '—'}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>COD Amount</div>
                    <div style={{ fontSize: '15px', fontWeight: 800, color: '#15803d' }}>NPR {selectedOrderTrack.codAmount || 0}</div>
                  </div>
                </div>

                {/* Tracking History Timeline */}
                <div style={{ marginBottom: '20px' }}>
                  <h4 style={{ margin: '0 0 10px', fontSize: '13.5px', fontWeight: 700, color: '#1e293b' }}>
                    Timeline &amp; Activity Log:
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {(selectedOrderTrack.trackingHistory || []).map((h, idx) => (
                      <div key={idx} style={{ padding: '8px 12px', background: '#f8fafc', borderRadius: '6px', borderLeft: '3px solid #dc2626', fontSize: '12.5px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: '#1e293b' }}>
                          <span>{h.status}</span>
                          <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 400 }}>{h.createdAt}</span>
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                          Hub: {h.hubName || '—'} | By: {h.activityBy || 'System'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Inline Comment Box */}
                <div>
                  <h4 style={{ margin: '0 0 8px', fontSize: '13.5px', fontWeight: 700, color: '#1e293b' }}>
                    Send Message to Upaya Operations:
                  </h4>
                  <form onSubmit={handleAddComment} style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="text"
                      placeholder="e.g., Receiver requested delivery after 4 PM..."
                      value={newCommentText}
                      onChange={(e) => setNewCommentText(e.target.value)}
                      style={{ flex: 1, padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                    />
                    <button
                      type="submit"
                      disabled={commentSubmitting || !newCommentText.trim()}
                      style={{
                        padding: '8px 16px',
                        background: '#0f172a',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '6px',
                        fontSize: '12.5px',
                        fontWeight: 600,
                        cursor: commentSubmitting || !newCommentText.trim() ? 'not-allowed' : 'pointer',
                      }}
                    >
                      {commentSubmitting ? 'Sending...' : 'Send'}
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
