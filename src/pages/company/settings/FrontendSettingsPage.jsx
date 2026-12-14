import React, { useState, useEffect } from 'react';
import {
  Globe,
  Palette,
  Save,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Search,
  LogIn,
  Sparkles,
  Phone,
  Mail,
  MapPin,
  Megaphone,
  Eye,
  RotateCcw,
} from 'lucide-react';
import { d1Api } from '../../../utils/d1Api';
import { useAuth } from '../../../context/AuthContext';
import rtcLogo from '../../../assets/logo-transparent.png';

const DEFAULT_FORM = {
  brand_name: 'R.T.C. Courier Pvt. Ltd.',
  brand_tagline: 'Fast, Reliable & Nationwide Courier & Cargo Network',
  logo_url: '',
  primary_color: '#DC2626',
  secondary_color: '#B91C1C',
  accent_color: '#991B1B',
  surface_bg_color: '#FFFBFB',
  hero_title: 'Track Your Shipment & Manage Deliveries Effortlessly',
  hero_subtitle: 'Real-time parcel tracking across Nepal and international destinations.',
  show_tracking_menu: true,
  show_login_menu: true,
  show_service_highlights: true,
  support_phone: '071-540123 / 9857036839',
  support_email: 'support@rtccourier.com.np',
  office_address: 'Butwal-6, Palpa Road, Rupandehi, Nepal',
  announcement_banner: '',
};

const COLOR_PRESETS = [
  {
    name: 'RTC Official Brand Red',
    primary_color: '#DC2626',
    secondary_color: '#B91C1C',
    accent_color: '#991B1B',
    surface_bg_color: '#FFFBFB',
  },
  {
    name: 'RTC Vivid Crimson & Maroon',
    primary_color: '#FB0909',
    secondary_color: '#B91C1C',
    accent_color: '#7F1D1D',
    surface_bg_color: '#FFFBFB',
  },
  {
    name: 'RTC Signature Red & Charcoal',
    primary_color: '#B91C1C',
    secondary_color: '#18181B',
    accent_color: '#DC2626',
    surface_bg_color: '#FAFAFA',
  },
  {
    name: 'Deep Burgundy Executive',
    primary_color: '#991B1B',
    secondary_color: '#DC2626',
    accent_color: '#7F1D1D',
    surface_bg_color: '#FFFBFB',
  },
];

export function FrontendSettingsPage() {
  const { session } = useAuth() || {};
  const [form, setForm] = useState(DEFAULT_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const [updatedMeta, setUpdatedMeta] = useState({ by: '', at: '' });

  const loadSettings = async () => {
    setLoading(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const res = await d1Api.getAdminFrontendSettings();
      if (res?.success && res.settings) {
        const s = res.settings;
        setForm({
          brand_name: s.brand_name || DEFAULT_FORM.brand_name,
          brand_tagline: s.brand_tagline || DEFAULT_FORM.brand_tagline,
          logo_url: s.logo_url || '',
          primary_color: s.primary_color || DEFAULT_FORM.primary_color,
          secondary_color: s.secondary_color || DEFAULT_FORM.secondary_color,
          accent_color: s.accent_color || DEFAULT_FORM.accent_color,
          surface_bg_color: s.surface_bg_color || DEFAULT_FORM.surface_bg_color,
          hero_title: s.hero_title || DEFAULT_FORM.hero_title,
          hero_subtitle: s.hero_subtitle || DEFAULT_FORM.hero_subtitle,
          show_tracking_menu: Boolean(s.show_tracking_menu),
          show_login_menu: Boolean(s.show_login_menu),
          show_service_highlights: Boolean(s.show_service_highlights),
          support_phone: s.support_phone || '',
          support_email: s.support_email || '',
          office_address: s.office_address || '',
          announcement_banner: s.announcement_banner || '',
        });
        setUpdatedMeta({ by: s.updated_by || 'SYSTEM', at: s.updated_at || '' });
      }
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to load frontend settings.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const applyPreset = (preset) => {
    setForm((prev) => ({
      ...prev,
      primary_color: preset.primary_color,
      secondary_color: preset.secondary_color,
      accent_color: preset.accent_color,
      surface_bg_color: preset.surface_bg_color,
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const res = await d1Api.updateAdminFrontendSettings({
        ...form,
        updated_by: session?.name || 'Super Administrator',
      });
      if (!res?.success) {
        throw new Error(res?.error || 'Could not save frontend settings.');
      }
      if (res.settings) {
        setUpdatedMeta({ by: res.settings.updated_by || 'Super Administrator', at: res.settings.updated_at || '' });
      }
      setStatusMsg({ type: 'success', text: res.message || 'Public website settings saved and live immediately!' });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Save failed.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '48px 20px', textAlign: 'center', color: '#64748b' }}>
        <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 10px', color: 'var(--theme-color, #dc2626)' }} />
        <div style={{ fontWeight: 600 }}>Loading Frontend & Public Website Settings...</div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1240px', margin: '0 auto', padding: '4px 0 36px' }}>
      {/* Header Banner */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '14px',
          padding: '16px 20px',
          marginBottom: '18px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #0F2A5E 0%, #E11D48 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Globe size={21} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '19px', fontWeight: 800, color: '#0f172a' }}>
              Frontend / Public Website Settings
            </h1>
            <div style={{ fontSize: '12.5px', color: '#64748b', marginTop: '2px' }}>
              Customize R.T.C. Courier public website colors, hero messaging, menus, and contact info live via Cloudflare D1.
              {updatedMeta.at ? ` · Last updated ${updatedMeta.at} by ${updatedMeta.by}` : ''}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <a
            href="/login"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#334155',
              fontSize: '12.5px',
              fontWeight: 700,
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <ExternalLink size={14} />
            <span>Open Public Site</span>
          </a>
          <button
            type="button"
            onClick={() => setForm(DEFAULT_FORM)}
            style={{
              padding: '8px 12px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: '#f8fafc',
              color: '#475569',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            <RotateCcw size={13} />
            <span>Reset Defaults</span>
          </button>
        </div>
      </div>

      {/* Status Alert */}
      {statusMsg.text && (
        <div
          style={{
            marginBottom: '16px',
            padding: '12px 16px',
            borderRadius: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontSize: '13px',
            fontWeight: 600,
            background: statusMsg.type === 'success' ? '#f0fdf4' : '#fef2f2',
            border: statusMsg.type === 'success' ? '1px solid #86efac' : '1px solid #fca5a5',
            color: statusMsg.type === 'success' ? '#166534' : '#991b1b',
          }}
        >
          {statusMsg.type === 'success' ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <form onSubmit={handleSave}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '18px', alignItems: 'start' }}>
          {/* LEFT COLUMN: Controls */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Card 1: Brand Colors */}
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                <Palette size={17} color={form.secondary_color} />
                <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>Brand Colors & Presets</h2>
              </div>

              {/* Quick Presets */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
                {COLOR_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => applyPreset(p)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      background: '#f8fafc',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      color: '#334155',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ display: 'inline-flex', gap: '3px' }}>
                      <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: p.primary_color, border: '1px solid rgba(0,0,0,0.12)' }} />
                      <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: p.secondary_color, border: '1px solid rgba(0,0,0,0.12)' }} />
                      <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: p.accent_color, border: '1px solid rgba(0,0,0,0.12)' }} />
                    </span>
                    <span>{p.name}</span>
                  </button>
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
                {[
                  { key: 'primary_color', label: 'Primary Color (Header / Brand)' },
                  { key: 'secondary_color', label: 'Secondary Color (Buttons / Accent)' },
                  { key: 'accent_color', label: 'Highlight / CTA Accent' },
                  { key: 'surface_bg_color', label: 'Page Background Surface' },
                ].map((item) => (
                  <div key={item.key} style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>{item.label}</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <input
                        type="color"
                        value={form[item.key]}
                        onChange={(e) => handleField(item.key, e.target.value.toUpperCase())}
                        style={{
                          width: '40px',
                          height: '36px',
                          padding: '2px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          background: '#fff',
                          cursor: 'pointer',
                        }}
                      />
                      <input
                        type="text"
                        value={form[item.key]}
                        onChange={(e) => handleField(item.key, e.target.value)}
                        maxLength={7}
                        placeholder="#0F2A5E"
                        style={{
                          flex: 1,
                          minWidth: 0,
                          padding: '7px 10px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          fontFamily: 'monospace',
                          fontSize: '12.5px',
                          fontWeight: 700,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Card 2: Branding, Hero & Announcement */}
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                <Sparkles size={17} color={form.primary_color} />
                <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>Brand Identity & Hero Copy</h2>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                    Brand Name
                  </label>
                  <input
                    type="text"
                    value={form.brand_name}
                    onChange={(e) => handleField('brand_name', e.target.value)}
                    required
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                    Brand Tagline
                  </label>
                  <input
                    type="text"
                    value={form.brand_tagline}
                    onChange={(e) => handleField('brand_tagline', e.target.value)}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                    Custom Logo URL (Optional — uses RTC Logo by default)
                  </label>
                  <input
                    type="text"
                    value={form.logo_url}
                    onChange={(e) => handleField('logo_url', e.target.value)}
                    placeholder="https://... (leave blank for built-in RTC logo)"
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                    Hero Headline
                  </label>
                  <input
                    type="text"
                    value={form.hero_title}
                    onChange={(e) => handleField('hero_title', e.target.value)}
                    required
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                    Hero Subtitle
                  </label>
                  <textarea
                    rows={2}
                    value={form.hero_subtitle}
                    onChange={(e) => handleField('hero_subtitle', e.target.value)}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', fontFamily: 'inherit', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                    <Megaphone size={13} color={form.accent_color} />
                    <span>Top Announcement Banner (Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={form.announcement_banner}
                    onChange={(e) => handleField('announcement_banner', e.target.value)}
                    placeholder="e.g., Dashain/Tihar Express Delivery Open Across All 77 Districts!"
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>
            </div>

            {/* Card 3: Navigation Menus & Contact Info */}
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px' }}>
              <h2 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                Navigation Menus, Sections & Footer Contact
              </h2>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px' }}>
                {[
                  {
                    key: 'show_tracking_menu',
                    label: 'Show "Order ID Tracking" Menu & Section',
                    desc: 'Displays public Order ID / AWB tracking in header & hero section.',
                    Icon: Search,
                  },
                  {
                    key: 'show_login_menu',
                    label: 'Show "Login" Portal Dropdown Menu',
                    desc: 'Displays quick Admin, Branch, Vendor & Rider login menu in header.',
                    Icon: LogIn,
                  },
                  {
                    key: 'show_service_highlights',
                    label: 'Show Service Highlights & Trust Strip',
                    desc: 'Displays 77-district delivery, COD settlement & international air courier cards.',
                    Icon: Sparkles,
                  },
                ].map(({ key, label, desc, Icon }) => (
                  <label
                    key={key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      background: form[key] ? '#f8fafc' : '#ffffff',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <Icon size={16} color={form[key] ? form.secondary_color : '#94a3b8'} />
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>{label}</div>
                        <div style={{ fontSize: '11.5px', color: '#64748b' }}>{desc}</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(form[key])}
                      onChange={(e) => handleField(key, e.target.checked)}
                      style={{ width: '18px', height: '18px', accentColor: form.secondary_color, cursor: 'pointer' }}
                    />
                  </label>
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                    <Phone size={12} /> Support Phone
                  </label>
                  <input
                    type="text"
                    value={form.support_phone}
                    onChange={(e) => handleField('support_phone', e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                    <Mail size={12} /> Support Email
                  </label>
                  <input
                    type="email"
                    value={form.support_email}
                    onChange={(e) => handleField('support_email', e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>
              <div style={{ marginTop: '10px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  <MapPin size={12} /> Office Address
                </label>
                <input
                  type="text"
                  value={form.office_address}
                  onChange={(e) => handleField('office_address', e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }}
                />
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Live Public Website Preview + Save CTA */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', position: 'sticky', top: '16px' }}>
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', overflow: 'hidden', boxShadow: '0 6px 24px rgba(15,23,42,0.06)' }}>
              <div style={{ padding: '12px 16px', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#f8fafc' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
                  <Eye size={15} color={form.secondary_color} />
                  <span>Live Public Website Preview</span>
                </div>
                <span style={{ fontSize: '11px', color: '#64748b', fontFamily: 'monospace' }}>rtccourier.com.np</span>
              </div>

              <div style={{ background: form.surface_bg_color, paddingBottom: '16px' }}>
                {/* Preview Announcement Bar */}
                {form.announcement_banner?.trim() && (
                  <div
                    style={{
                      background: form.accent_color,
                      color: '#111827',
                      fontSize: '11px',
                      fontWeight: 700,
                      textAlign: 'center',
                      padding: '5px 10px',
                    }}
                  >
                    {form.announcement_banner}
                  </div>
                )}

                {/* Preview Brand Navbar */}
                <div
                  style={{
                    background: form.primary_color,
                    color: '#ffffff',
                    padding: '10px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <img
                      src={form.logo_url || rtcLogo}
                      alt="Logo"
                      style={{ width: '28px', height: '28px', objectFit: 'contain', background: '#ffffff', borderRadius: '6px', padding: '2px' }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '12px', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {form.brand_name}
                      </div>
                      <div style={{ fontSize: '9.5px', opacity: 0.8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {form.brand_tagline}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                    {form.show_tracking_menu && (
                      <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '4px 8px', borderRadius: '6px', background: 'rgba(255,255,255,0.14)' }}>
                        Order ID Tracking
                      </span>
                    )}
                    {form.show_login_menu && (
                      <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '4px 9px', borderRadius: '6px', background: form.secondary_color }}>
                        Login ▾
                      </span>
                    )}
                  </div>
                </div>

                {/* Preview Hero */}
                <div
                  style={{
                    background: `linear-gradient(135deg, ${form.primary_color} 0%, ${form.secondary_color} 100%)`,
                    color: '#ffffff',
                    padding: '18px 16px',
                  }}
                >
                  <div style={{ fontSize: '15px', fontWeight: 800, lineHeight: 1.3 }}>{form.hero_title}</div>
                  <div style={{ fontSize: '11.5px', opacity: 0.9, marginTop: '5px', lineHeight: 1.4 }}>{form.hero_subtitle}</div>
                </div>

                {/* Preview Cards */}
                <div style={{ padding: '12px 14px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  {form.show_tracking_menu && (
                    <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px' }}>
                      <div style={{ fontSize: '11px', fontWeight: 800, color: form.primary_color, marginBottom: '6px' }}>
                        Order ID Tracking
                      </div>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <div style={{ flex: 1, height: '24px', borderRadius: '5px', background: '#f1f5f9', border: '1px solid #cbd5e1' }} />
                        <div style={{ width: '48px', height: '24px', borderRadius: '5px', background: form.secondary_color }} />
                      </div>
                    </div>
                  )}
                  <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 800, color: form.primary_color, marginBottom: '6px' }}>
                      Portal Login (Vendor · Branch · Admin · Rider)
                    </div>
                    <div style={{ height: '24px', borderRadius: '5px', background: form.primary_color, opacity: 0.9 }} />
                  </div>
                </div>

                {form.show_service_highlights && (
                  <div style={{ padding: '0 14px', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                    {['77 Districts', 'Fast COD', 'Intl Air Cargo'].map((item) => (
                      <div
                        key={item}
                        style={{
                          background: '#ffffff',
                          border: '1px solid #e2e8f0',
                          borderTop: `3px solid ${form.accent_color}`,
                          borderRadius: '8px',
                          padding: '7px 6px',
                          textAlign: 'center',
                          fontSize: '10.5px',
                          fontWeight: 700,
                          color: '#334155',
                        }}
                      >
                        {item}
                      </div>
                    ))}
                  </div>
                )}

                {/* Preview Footer */}
                <div style={{ margin: '12px 14px 0', paddingTop: '10px', borderTop: '1px solid #e2e8f0', fontSize: '10px', color: '#64748b', display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'space-between' }}>
                  <span>📞 {form.support_phone || '—'}</span>
                  <span>✉️ {form.support_email || '—'}</span>
                  <span>📍 {form.office_address || '—'}</span>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              style={{
                width: '100%',
                minHeight: '46px',
                borderRadius: '11px',
                border: 'none',
                background: `linear-gradient(135deg, ${form.primary_color} 0%, ${form.secondary_color} 100%)`,
                color: '#ffffff',
                fontSize: '14px',
                fontWeight: 800,
                cursor: saving ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: '0 6px 16px rgba(15, 42, 94, 0.2)',
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? <RefreshCw size={16} className="animate-spin" /> : <Save size={16} />}
              <span>{saving ? 'Saving to Cloudflare D1...' : 'Save Frontend Website Settings'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default FrontendSettingsPage;
