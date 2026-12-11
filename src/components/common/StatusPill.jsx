import React from 'react';
import { useCompany } from '../../context/CompanyContext';
import { SHIPMENT_STATUS_COLOR_PRESETS } from '../../utils/constants';

export function StatusPill({ status, type = 'shipment', liveLabel = '', liveHub = '' }) {
  const { shipmentStatusSettingFor, shipmentStatusLabel } = useCompany();

  if (type === 'shipment') {
    const settings = shipmentStatusSettingFor ? shipmentStatusSettingFor(status) : null;
    const baseLabel = shipmentStatusLabel ? shipmentStatusLabel(status) : (status || '').replace(/_/g, ' ');
    const label = liveLabel && String(liveLabel).trim() ? String(liveLabel).trim() : baseLabel;
    const preset = settings?.color ? SHIPMENT_STATUS_COLOR_PRESETS[settings.color] : null;
    const titleText = liveHub ? `${label} — ${liveHub}` : label;

    if (preset) {
      return (
        <span
          className="pill"
          style={{ background: preset.bg, color: preset.fg }}
          title={titleText}
        >
          {label}
        </span>
      );
    }

    return <span className={`pill pill-${status}`} title={titleText}>{label}</span>;
  }

  // Non-shipment pills (e.g. rider status, invoice status, company status)
  return (
    <span className={`pill pill-${status}`}>
      {(status || '').replace(/_/g, ' ')}
    </span>
  );
}
