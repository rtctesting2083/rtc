import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  Key,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Activity,
  Lock,
  Globe,
  Loader2,
  FileText,
} from 'lucide-react';
import { useCompany } from '../../../context/CompanyContext';
import { dhlApi } from '../../../integrations/dhl/dhlApi';
import '../../../components/dhl/DhlExpressPanel.css';

export function DhlSettingsPage() {
  const { company } = useCompany() || {};
  const companyId = Number(company?.id || 1);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [healthResult, setHealthResult] = useState(null);
  const [logs, setLogs] = useState([]);
  const [activeTab, setActiveTab] = useState('config'); // 'config' | 'rotation' | 'logs'

  // Form state (never stores or returns raw secrets)
  const [form, setForm] = useState({
    is_enabled: false,
    environment: 'UAT',
    api_version: '3.4.1',
    default_shipper_account: '',
    default_payer_account: '',
    default_duties_account: '',
    default_origin_country: 'NP',
    default_origin_city: 'Kathmandu',
    default_origin_postal_code: '',
    default_incoterm: 'DAP',
    default_unit_of_measurement: 'metric',
    default_label_format: 'PDF',
    default_label_template: 'ECOM26_84_001',
    default_invoice_template: 'COMMERCIAL_INVOICE_P_10',
    enable_plt_by_default: true,
    allow_branch_portal: true,
    allow_vendor_portal: true,
    credential_source: 'ENV',
    tpv_app_name: '',
    tpv_app_version: '',
    override_api_key: '',
    override_api_secret: '',
  });
  const [meta, setMeta] = useState({});

  const loadSettings = useCallback(async () => {
    setLoading(true);
    const [res, logRes] = await Promise.all([
      dhlApi.getSettings(companyId),
      dhlApi.getLogs({ company_id: companyId, limit: 50 }),
    ]);
    if (res?.success && res.settings) {
      const s = res.settings;
      setMeta(s);
      setForm({
        is_enabled: Boolean(s.is_enabled),
        environment: s.environment || 'UAT',
        api_version: s.api_version || '3.4.1',
        default_shipper_account: s.default_shipper_account || '',
        default_payer_account: s.default_payer_account || '',
        default_duties_account: s.default_duties_account || '',
        default_origin_country: s.default_origin_country || 'NP',
        default_origin_city: s.default_origin_city || 'Kathmandu',
        default_origin_postal_code: s.default_origin_postal_code || '',
        default_incoterm: s.default_incoterm || 'DAP',
        default_unit_of_measurement: s.default_unit_of_measurement || 'metric',
        default_label_format: s.default_label_format || 'PDF',
        default_label_template: s.default_label_template || 'ECOM26_84_001',
        default_invoice_template: s.default_invoice_template || 'COMMERCIAL_INVOICE_P_10',
        enable_plt_by_default: Boolean(s.enable_plt_by_default),
        allow_branch_portal: Boolean(s.allow_branch_portal),
        allow_vendor_portal: Boolean(s.allow_vendor_portal),
        credential_source: s.credential_source || 'ENV',
        tpv_app_name: s.tpv_headers?.['3PV-Application-Name'] || '',
        tpv_app_version: s.tpv_headers?.['3PV-Application-Version'] || '',
        override_api_key: '',
        override_api_secret: '',
      });
    }
    if (logRes?.success) setLogs(logRes.logs || []);
    setLoading(false);
  }, [companyId]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    const tpvHeaders = {};
    if (form.tpv_app_name.trim()) tpvHeaders['3PV-Application-Name'] = form.tpv_app_name.trim();
    if (form.tpv_app_version.trim()) tpvHeaders['3PV-Application-Version'] = form.tpv_app_version.trim();

    const payload = {
      company_id: companyId,
      is_enabled: form.is_enabled,
      environment: form.environment,
      api_version: form.api_version,
      default_shipper_account: form.default_shipper_account,
      default_payer_account: form.default_payer_account,
      default_duties_account: form.default_duties_account,
      default_origin_country: form.default_origin_country,
      default_origin_city: form.default_origin_city,
      default_origin_postal_code: form.default_origin_postal_code,
      default_incoterm: form.default_incoterm,
      default_unit_of_measurement: form.default_unit_of_measurement,
      default_label_format: form.default_label_format,
      default_label_template: form.default_label_template,
      default_invoice_template: form.default_invoice_template,
      enable_plt_by_default: form.enable_plt_by_default,
      allow_branch_portal: form.allow_branch_portal,
      allow_vendor_portal: form.allow_vendor_portal,
      credential_source: form.credential_source,
      tpv_headers: tpvHeaders,
      override_api_key: form.override_api_key.trim() || undefined,
      override_api_secret: form.override_api_secret.trim() || undefined,
    };

    const res = await dhlApi.updateSettings(payload);
    setSaving(false);
    if (res?.success) {
      setFeedback({ type: 'success', msg: 'DHL Express settings saved cleanly (zero impact on domestic operations).' });
      await loadSettings();
    } else {
      setFeedback({ type: 'error', msg: res?.error || 'Failed to save DHL Express settings.' });
    }
  };

  const handleHealthCheck = async () => {
    setTesting(true);
    setHealthResult(null);
    const res = await dhlApi.healthCheck(companyId);
    setHealthResult(res);
    setTesting(false);
    loadSettings();
  };

  if (loading) {
    return (
      <div style={{ padding: 24, display: 'flex', alignItems: 'center', gap: 10 }}>
        <Loader2 size={18} className="spin" />
        <span>Loading DHL Express configuration…</span>
      </div>
    );
  }

  return (
    <div style={{ padding: '18px 22px', maxWidth: 1180, margin: '0 auto' }}>
      <div className="dhl-workspace">
        <div className="dhl-banner">
          <div className="dhl-banner-left">
            <div className="dhl-brand-badge">DHL EXPRESS</div>
            <div>
              <h1 className="dhl-banner-title">MyDHL API v3.4.1 — Configuration, Feature Flag &amp; Secret Rotation</h1>
              <p className="dhl-banner-sub">
                Isolated international carrier adapter · Environment-first Basic Auth secrets · Zero-downtime password rotation
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="dhl-btn dhl-btn-primary" onClick={handleHealthCheck} disabled={testing}>
              {testing ? <Loader2 size={14} className="spin" /> : <Activity size={14} />}
              <span>Verify Credentials / Health Check</span>
            </button>
          </div>
        </div>

        {feedback && (
          <div className={`dhl-alert ${feedback.type === 'error' ? 'error' : 'success'}`}>
            <strong>{feedback.msg}</strong>
          </div>
        )}

        {healthResult && (
          <div className={`dhl-alert ${healthResult.success ? 'success' : 'error'}`}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800 }}>
              {healthResult.success ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
              <span>
                {healthResult.success
                  ? `Connected to MyDHL API (${healthResult.environment}) via ${healthResult.credentialOrigin} credentials in ${healthResult.durationMs}ms`
                  : `Health Check Failed (HTTP ${healthResult.httpStatus || 0}): ${healthResult.error}`}
              </span>
            </div>
          </div>
        )}

        {/* Subtabs */}
        <div className="dhl-subtabs">
          <button type="button" className={`dhl-subtab ${activeTab === 'config' ? 'active' : ''}`} onClick={() => setActiveTab('config')}>
            <Globe size={14} /> Environment &amp; Defaults
          </button>
          <button type="button" className={`dhl-subtab ${activeTab === 'rotation' ? 'active' : ''}`} onClick={() => setActiveTab('rotation')}>
            <Key size={14} /> Secrets &amp; Password Rotation (v2.00)
          </button>
          <button type="button" className={`dhl-subtab ${activeTab === 'logs' ? 'active' : ''}`} onClick={() => setActiveTab('logs')}>
            <FileText size={14} /> API Audit Logs ({logs.length})
          </button>
        </div>

        {/* ── TAB 1: ENVIRONMENT & OPERATIONAL DEFAULTS ── */}
        {activeTab === 'config' && (
          <form onSubmit={handleSave} className="dhl-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="dhl-row-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 800, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={form.is_enabled}
                    onChange={(e) => setForm({ ...form, is_enabled: e.target.checked })}
                  />
                  <span>Enable DHL Express (MyDHL API v3.4.1) Module</span>
                </label>
                <span className="dhl-chip">
                  Credentials: {meta.has_credentials ? `${meta.active_credential_origin} (${meta.api_key_masked})` : 'NOT CONFIGURED'}
                </span>
              </div>
              <span className="dhl-hint">
                When disabled, all `/api/dhl/*` live calls are safely gated and existing domestic &amp; international workflows continue unaffected.
              </span>
            </div>

            <div className="dhl-grid">
              <div className="dhl-field">
                <label>Environment Mode</label>
                <select value={form.environment} onChange={(e) => setForm({ ...form, environment: e.target.value })}>
                  <option value="UAT">UAT / Sandbox (express.api.dhl.com/mydhlapi/test)</option>
                  <option value="PRODUCTION">Production (express.api.dhl.com/mydhlapi)</option>
                </select>
              </div>
              <div className="dhl-field">
                <label>API Version Header (x-version)</label>
                <input value={form.api_version} onChange={(e) => setForm({ ...form, api_version: e.target.value })} />
              </div>
              <div className="dhl-field">
                <label>Default Shipper Account # (9-digit)</label>
                <input value={form.default_shipper_account} onChange={(e) => setForm({ ...form, default_shipper_account: e.target.value })} placeholder="Overrides if ENV account unset" />
              </div>
              <div className="dhl-field">
                <label>Default Payer Account #</label>
                <input value={form.default_payer_account} onChange={(e) => setForm({ ...form, default_payer_account: e.target.value })} />
              </div>
              <div className="dhl-field">
                <label>Default Duties/Taxes (DUT) Account #</label>
                <input value={form.default_duties_account} onChange={(e) => setForm({ ...form, default_duties_account: e.target.value })} />
              </div>
              <div className="dhl-field">
                <label>Default Origin Country (ISO-2)</label>
                <input value={form.default_origin_country} maxLength={2} onChange={(e) => setForm({ ...form, default_origin_country: e.target.value.toUpperCase() })} />
              </div>
              <div className="dhl-field">
                <label>Default Origin City</label>
                <input value={form.default_origin_city} onChange={(e) => setForm({ ...form, default_origin_city: e.target.value })} />
              </div>
              <div className="dhl-field">
                <label>Default Incoterm</label>
                <select value={form.default_incoterm} onChange={(e) => setForm({ ...form, default_incoterm: e.target.value })}>
                  <option value="DAP">DAP — Delivered At Place</option>
                  <option value="DDP">DDP — Delivered Duty Paid</option>
                  <option value="EXW">EXW — Ex Works</option>
                  <option value="FCA">FCA — Free Carrier</option>
                  <option value="CIF">CIF — Cost, Insurance &amp; Freight</option>
                </select>
              </div>
              <div className="dhl-field">
                <label>Default Label Format</label>
                <select value={form.default_label_format} onChange={(e) => setForm({ ...form, default_label_format: e.target.value })}>
                  <option value="PDF">PDF</option>
                  <option value="ZPL">ZPL (Thermal)</option>
                  <option value="EPL">EPL (Thermal)</option>
                  <option value="LP2">LP2</option>
                </select>
              </div>
              <div className="dhl-field">
                <label>Label Template</label>
                <input value={form.default_label_template} onChange={(e) => setForm({ ...form, default_label_template: e.target.value })} />
              </div>
              <div className="dhl-field">
                <label>Commercial Invoice Template</label>
                <select value={form.default_invoice_template} onChange={(e) => setForm({ ...form, default_invoice_template: e.target.value })}>
                  <option value="COMMERCIAL_INVOICE_P_10">COMMERCIAL_INVOICE_P_10 (Portrait)</option>
                  <option value="COMMERCIAL_INVOICE_L_10">COMMERCIAL_INVOICE_L_10 (Landscape)</option>
                  <option value="COMMERCIAL_INVOICE_04">COMMERCIAL_INVOICE_04</option>
                </select>
              </div>
              <div className="dhl-field">
                <label>Optional 3PV-Application-Name Header</label>
                <input value={form.tpv_app_name} onChange={(e) => setForm({ ...form, tpv_app_name: e.target.value })} placeholder="Leave empty unless 3PV partner" />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700 }}>
                <input type="checkbox" checked={form.enable_plt_by_default} onChange={(e) => setForm({ ...form, enable_plt_by_default: e.target.checked })} />
                Enable Paperless Trade (WY) by default
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700 }}>
                <input type="checkbox" checked={form.allow_branch_portal} onChange={(e) => setForm({ ...form, allow_branch_portal: e.target.checked })} />
                Allow Branch Portal Access
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700 }}>
                <input type="checkbox" checked={form.allow_vendor_portal} onChange={(e) => setForm({ ...form, allow_vendor_portal: e.target.checked })} />
                Allow Vendor Portal Access
              </label>
            </div>

            <div>
              <button type="submit" className="dhl-btn dhl-btn-primary" disabled={saving}>
                {saving ? <Loader2 size={14} className="spin" /> : <Save size={14} />}
                <span>Save DHL Settings</span>
              </button>
            </div>
          </form>
        )}

        {/* ── TAB 2: SECRETS & ZERO-DOWNTIME PASSWORD ROTATION ── */}
        {activeTab === 'rotation' && (
          <div className="dhl-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 className="dhl-card-title">
              <Lock size={16} color="#d40511" />
              <span>Environment Secrets &amp; DHL Password Reset Procedure (v2.00)</span>
            </h3>
            <div className="dhl-alert info">
              <strong>Recommended Secret Management (Cloudflare Pages Environment Secrets):</strong>
              <div>
                Configure <code>DHL_API_KEY</code> (or <code>DHL_UAT_API_KEY</code> / <code>DHL_PROD_API_KEY</code>),{' '}
                <code>DHL_API_SECRET</code> (or <code>DHL_UAT_API_SECRET</code> / <code>DHL_PROD_API_SECRET</code>), and{' '}
                <code>DHL_ACCOUNT_NUMBER</code> in Cloudflare Pages → Settings → Environment Variables.
              </div>
              <div>
                <strong>Important (Password Reset v2.00):</strong> Once you click <em>Change password → Yes</em> in{' '}
                <code>https://developer.dhl.com</code>, the old API password stops working immediately. Update{' '}
                <code>DHL_API_SECRET</code> right away and click <strong>Verify Credentials / Health Check</strong> above.
              </div>
            </div>

            <div className="dhl-grid">
              <div className="dhl-row-box">
                <span className="dhl-hint">Active Credential Origin</span>
                <strong>{meta.active_credential_origin || 'MISSING'}</strong>
              </div>
              <div className="dhl-row-box">
                <span className="dhl-hint">Masked API Key</span>
                <strong>{meta.api_key_masked || 'Not Set'}</strong>
              </div>
              <div className="dhl-row-box">
                <span className="dhl-hint">Last Health Check</span>
                <strong>{meta.last_health_check_status || 'Never'}</strong>
                <span className="dhl-hint">{meta.last_health_check_at || ''}</span>
              </div>
              <div className="dhl-row-box">
                <span className="dhl-hint">Last DB Override Rotation</span>
                <strong>{meta.last_password_rotated_at || 'N/A (ENV managed)'}</strong>
              </div>
            </div>

            <form onSubmit={handleSave} className="dhl-row-box">
              <strong>Optional Emergency Fallback Mode (Only if ENV Secrets are not yet bound)</strong>
              <div className="dhl-grid">
                <div className="dhl-field">
                  <label>Credential Resolution Mode</label>
                  <select value={form.credential_source} onChange={(e) => setForm({ ...form, credential_source: e.target.value })}>
                    <option value="ENV">ENV Only (Recommended — Cloudflare Secrets)</option>
                    <option value="ENV_WITH_DB_FALLBACK">ENV First, with DB Rotation Fallback</option>
                  </select>
                </div>
                {form.credential_source === 'ENV_WITH_DB_FALLBACK' && (
                  <>
                    <div className="dhl-field">
                      <label>Rotated API Key (leave blank to keep)</label>
                      <input type="text" value={form.override_api_key} onChange={(e) => setForm({ ...form, override_api_key: e.target.value })} placeholder="New API Key" />
                    </div>
                    <div className="dhl-field">
                      <label>Rotated API Secret / Password (write-only)</label>
                      <input type="password" value={form.override_api_secret} onChange={(e) => setForm({ ...form, override_api_secret: e.target.value })} placeholder="New API Secret" />
                    </div>
                  </>
                )}
              </div>
              <div>
                <button type="submit" className="dhl-btn dhl-btn-primary" disabled={saving}>
                  <ShieldCheck size={14} /> Save Credential Policy
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ── TAB 3: API AUDIT LOGS ── */}
        {activeTab === 'logs' && (
          <div className="dhl-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 className="dhl-card-title" style={{ margin: 0 }}>
                <FileText size={16} color="#d40511" />
                <span>MyDHL API Audit &amp; Error Logs (Secrets Redacted)</span>
              </h3>
              <button type="button" className="dhl-btn dhl-btn-secondary" onClick={loadSettings}>
                <RefreshCw size={13} /> Refresh Logs
              </button>
            </div>
            {logs.length === 0 ? (
              <div className="dhl-alert info">No MyDHL API calls logged yet.</div>
            ) : (
              <div className="dhl-table-wrap">
                <table className="dhl-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Env</th>
                      <th>Operation</th>
                      <th>Endpoint</th>
                      <th>HTTP</th>
                      <th>Duration</th>
                      <th>Tracking / Error</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((l) => (
                      <tr key={l.id}>
                        <td>{l.created_at}</td>
                        <td><span className="dhl-chip">{l.environment}</span></td>
                        <td><strong>{l.operation}</strong></td>
                        <td><code>{l.http_method} {l.endpoint}</code></td>
                        <td>
                          <span className="dhl-chip" style={{ background: l.success ? '#dcfce7' : '#fee2e2', color: l.success ? '#166534' : '#991b1b' }}>
                            {l.http_status || 'ERR'}
                          </span>
                        </td>
                        <td>{l.duration_ms}ms</td>
                        <td>{l.tracking_number || l.error_summary || 'OK'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
