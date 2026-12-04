import React, { useState, useEffect } from 'react';
import { Phone, CheckCircle2, AlertCircle } from 'lucide-react';
import { useCompany } from '../../../context/CompanyContext';
import { usePlatform } from '../../../context/PlatformContext';
import { useModal } from '../../../context/ModalContext';
import { CompanyThemeCard } from './CompanyThemeCard';
import defaultLogo from '../../../assets/logo-transparent.png';
import './CompanyThemeSettings.css';

export function CompanyThemeSettingsPage() {
  const { company, helplineNumber, helplineLabel, updateCompanyTheme } = useCompany();
  const { companies, updateCompany } = usePlatform();
  const { openModal, closeModal } = useModal();

  const [selectedCompanyId, setSelectedCompanyId] = useState(company?.id || 1);
  const [helplineInput, setHelplineInput] = useState(helplineNumber || '');
  const [helplineLabelInput, setHelplineLabelInput] = useState(helplineLabel || 'Helpline');
  const [savingHelpline, setSavingHelpline] = useState(false);
  const [helplineFeedback, setHelplineFeedback] = useState(null);

  useEffect(() => {
    setHelplineInput(helplineNumber || '');
    setHelplineLabelInput(helplineLabel || 'Helpline');
  }, [helplineNumber, helplineLabel]);

  const handleSaveHelpline = async (e) => {
    e.preventDefault();
    const cleaned = String(helplineInput || '').trim();
    if (!cleaned) {
      setHelplineFeedback({ type: 'error', message: 'Please enter a valid Company Helpline Number.' });
      return;
    }
    setSavingHelpline(true);
    setHelplineFeedback(null);
    try {
      const res = await updateCompanyTheme({
        helpline_number: cleaned,
        helpline_label: String(helplineLabelInput || '').trim() || 'Helpline',
      });
      if (res && res.success === false) {
        throw new Error(res.error || 'Failed to save helpline number');
      }
      setHelplineFeedback({
        type: 'success',
        message: 'Company Helpline Number saved to Cloudflare D1 and updated live on Branch Portal.',
      });
    } catch (err) {
      setHelplineFeedback({ type: 'error', message: err.message || 'Failed to save helpline number.' });
    } finally {
      setSavingHelpline(false);
    }
  };

  const activeEditingCompany =
    companies.find((c) => Number(c.id) === Number(selectedCompanyId)) || company;

  const handleSaveTheme = async (updates) => {
    // If saving the currently logged-in company, use updateCompanyTheme
    if (Number(selectedCompanyId) === Number(company?.id)) {
      await updateCompanyTheme(updates);
    } else {
      updateCompany(selectedCompanyId, updates);
    }
  };

  const handleOpenModal = (targetComp) => {
    openModal(
      `Theme & Logo — ${targetComp.name}`,
      <CompanyThemeCard
        company={targetComp}
        onSave={async (updates) => {
          if (Number(targetComp.id) === Number(company?.id)) {
            await updateCompanyTheme(updates);
          } else {
            updateCompany(targetComp.id, updates);
          }
        }}
        onClose={closeModal}
      />
    );
  };

  return (
    <div className="theme-settings-container">
      {/* Page Header */}
      <div className="theme-settings-header">
        <h1>Company & Theme Settings</h1>
        <p>
          Customize your company's logo, brand theme colour, and visual appearance across all admin, branch, and vendor portals.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 600px) 1fr', gap: '32px', alignItems: 'start' }}>
        {/* Left: The Exact Theme & Logo Customizer Card (Matches Screenshot) */}
        <div>
          <CompanyThemeCard
            company={activeEditingCompany}
            onSave={handleSaveTheme}
          />
        </div>

        {/* Right: Company Helpline Setting, D1 Database Status & Brand Guidelines */}
        <div>
          {/* Company Helpline Number Setting (Displayed in Branch Portal Top Header) */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '16px',
              padding: '24px',
              boxShadow: '0 2px 10px rgba(0, 0, 0, 0.02)',
              marginBottom: '24px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Phone size={18} color="#dc2626" />
                <span>Company Helpline Number</span>
              </h3>
              <span
                style={{
                  background: '#eff6ff',
                  color: '#1d4ed8',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  padding: '3px 10px',
                  borderRadius: '9999px',
                }}
              >
                Branch Portal Header
              </span>
            </div>

            <p style={{ margin: '0 0 14px', fontSize: '12.5px', color: '#64748b', lineHeight: 1.55 }}>
              Configure the official company helpline displayed prominently in the top header bar of the Branch Portal so branches can quickly reach Head Office support.
            </p>

            {helplineFeedback && (
              <div
                style={{
                  marginBottom: '12px',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: helplineFeedback.type === 'success' ? '#f0fdf4' : '#fef2f2',
                  border: `1px solid ${helplineFeedback.type === 'success' ? '#86efac' : '#fca5a5'}`,
                  color: helplineFeedback.type === 'success' ? '#166534' : '#991b1b',
                }}
              >
                {helplineFeedback.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
                <span>{helplineFeedback.message}</span>
              </div>
            )}

            <form onSubmit={handleSaveHelpline} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                    Display Label
                  </label>
                  <input
                    type="text"
                    value={helplineLabelInput}
                    onChange={(e) => setHelplineLabelInput(e.target.value)}
                    placeholder="e.g. Helpline"
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '13.5px',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                    Helpline Phone Number *
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={helplineInput}
                    onChange={(e) => setHelplineInput(e.target.value)}
                    placeholder="e.g. 9847060846 / 071-540123"
                    required
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '13.5px',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>

              {/* Live Branch Header Preview */}
              <div
                style={{
                  background: 'var(--theme-color, #dc2626)',
                  color: '#ffffff',
                  padding: '9px 14px',
                  borderRadius: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap',
                  fontSize: '13px',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontWeight: 700 }}>
                  <Phone size={14} />
                  <span>{(helplineLabelInput || 'Helpline').trim()}: {helplineInput.trim() || '9847060846'}</span>
                </span>
                <span style={{ fontSize: '11px', opacity: 0.85 }}>Live Branch Header Preview</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="submit"
                  disabled={savingHelpline}
                  style={{
                    padding: '9px 18px',
                    borderRadius: '8px',
                    border: 'none',
                    background: 'var(--theme-color, #dc2626)',
                    color: '#ffffff',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: savingHelpline ? 'not-allowed' : 'pointer',
                    opacity: savingHelpline ? 0.7 : 1,
                  }}
                >
                  {savingHelpline ? 'Saving to D1...' : 'Save Helpline Number'}
                </button>
              </div>
            </form>
          </div>

          {/* Cloudflare D1 Database Table Info */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '16px',
              padding: '24px',
              boxShadow: '0 2px 10px rgba(0, 0, 0, 0.02)',
              marginBottom: '24px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>⚡</span> Cloudflare D1 Database Table
              </h3>
              <span
                style={{
                  background: '#dcfce7',
                  color: '#15803d',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  padding: '3px 10px',
                  borderRadius: '9999px',
                }}
              >
                ● Connected
              </span>
            </div>

            <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '13px' }}>
                <span style={{ color: '#64748b', fontWeight: 600 }}>D1 Table:</span>
                <code style={{ color: '#0f172a', fontWeight: 700, background: '#e2e8f0', padding: '2px 6px', borderRadius: '4px' }}>system_theme</code>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '13px' }}>
                <span style={{ color: '#64748b', fontWeight: 600 }}>Database Binding:</span>
                <code style={{ color: '#0f172a', fontWeight: 700 }}>rtc (my-db)</code>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                <span style={{ color: '#64748b', fontWeight: 600 }}>Scope:</span>
                <span style={{ color: '#16a34a', fontWeight: 600 }}>Whole System Theme Color</span>
              </div>
            </div>

            <p style={{ margin: 0, fontSize: '12.5px', color: '#64748b', lineHeight: 1.6 }}>
              Any changes made here are saved directly to the Cloudflare D1 <code>system_theme</code> table, ensuring all users, branches, and merchants load the updated theme across their sessions.
            </p>
          </div>

          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '16px',
              padding: '24px',
              boxShadow: '0 2px 10px rgba(0, 0, 0, 0.02)',
              marginBottom: '24px',
            }}
          >
            <h3 style={{ margin: '0 0 12px', fontSize: '16px', fontWeight: 700, color: '#1e293b' }}>
              Brand Theme Guidelines
            </h3>
            <ul style={{ margin: 0, paddingLeft: '20px', color: '#64748b', fontSize: '13.5px', lineHeight: 1.8 }}>
              <li>
                <strong>Logo display:</strong> Your logo is shown in the left navigation sidebar of the admin, branch, and vendor portals, and on printed shipping labels and invoices.
              </li>
              <li>
                <strong>Dynamic Color Engine:</strong> Changing the theme colour instantly recalibrates top bars, active menu items, pill badges, and primary action buttons.
              </li>
              <li>
                <strong>Logo Color Extraction:</strong> Use the <em>"Take colour from logo"</em> button to automatically sample the dominant saturated color from your uploaded graphic.
              </li>
              <li>
                <strong>Persistent Cloud Storage:</strong> All logo graphics and theme colour codes are safely saved to the Cloudflare D1 <code>system_theme</code> table.
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Datatable: Configured Companies */}
      <div className="theme-datatable-card">
        <div className="theme-datatable-header">
          <h3>Registered Companies & Branding</h3>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="theme-table">
            <thead>
              <tr>
                <th>Logo</th>
                <th>Company Name</th>
                <th>Slug</th>
                <th>Theme Colour</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {companies.map((c) => {
                const color = c.theme_color || '#dc2626';
                const isCurrent = Number(c.id) === Number(activeEditingCompany?.id);
                return (
                  <tr
                    key={c.id}
                    style={{
                      background: isCurrent ? 'rgba(220, 38, 38, 0.02)' : 'transparent',
                    }}
                  >
                    <td>
                      <div className="theme-table-logo-thumb">
                        <img
                          src={c.logo_url || defaultLogo}
                          alt={c.name}
                        />
                      </div>
                    </td>
                    <td>
                      <strong style={{ color: '#0f172a' }}>{c.name}</strong>
                      {Number(c.id) === Number(company?.id) && (
                        <span
                          style={{
                            marginLeft: '8px',
                            background: `${color}18`,
                            color: color,
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '9999px',
                          }}
                        >
                          Active Portal
                        </span>
                      )}
                    </td>
                    <td>
                      <code style={{ background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px', fontSize: '12px' }}>
                        {c.slug}
                      </code>
                    </td>
                    <td>
                      <div className="theme-table-swatch-badge">
                        <span
                          className="theme-table-swatch-circle"
                          style={{ backgroundColor: color }}
                        />
                        <span>{color}</span>
                      </div>
                    </td>
                    <td>
                      <span
                        style={{
                          padding: '3px 10px',
                          borderRadius: '9999px',
                          fontSize: '12px',
                          fontWeight: 600,
                          background: c.status === 'active' ? '#dcfce7' : '#fee2e2',
                          color: c.status === 'active' ? '#15803d' : '#b91c1c',
                        }}
                      >
                        {c.status || 'active'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className="theme-btn-outline"
                          style={{ padding: '4px 12px', fontSize: '12.5px' }}
                          onClick={() => {
                            setSelectedCompanyId(c.id);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                        >
                          Customize
                        </button>
                        <button
                          type="button"
                          className="theme-btn-outline"
                          style={{ padding: '4px 12px', fontSize: '12.5px' }}
                          onClick={() => handleOpenModal(c)}
                        >
                          Open Modal
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

