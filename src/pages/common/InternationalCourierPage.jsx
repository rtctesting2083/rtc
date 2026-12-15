import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Globe,
  Plane,
  Package,
  Calculator,
  PlusCircle,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  MapPin,
  FileText,
  Scale,
  Edit2,
  Eye,
  X,
  Loader2,
  Sliders,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { useCompany } from '../../context/CompanyContext';
import { useAuth } from '../../context/AuthContext';
import { d1Api } from '../../utils/d1Api';
import { fmtDate } from '../../utils/helpers';
import './InternationalCourierPage.css';

const DhlExpressPanel = React.lazy(() =>
  import('../../components/dhl/DhlExpressPanel').then((m) => ({ default: m.DhlExpressPanel }))
);

const INTL_STATUS_META = {
  BOOKED: { label: 'Booked', bg: '#fef3c7', fg: '#92400e' },
  RECEIVED_AT_HUB: { label: 'Received at Hub', bg: '#dbeafe', fg: '#1d4ed8' },
  CUSTOMS_CLEARANCE: { label: 'Customs Clearance', bg: '#ede9fe', fg: '#6d28d9' },
  DISPATCHED_INTERNATIONAL: { label: 'Dispatched Intl', bg: '#e0f2fe', fg: '#0369a1' },
  IN_TRANSIT: { label: 'In Transit', bg: '#cffafe', fg: '#0e7490' },
  OUT_FOR_DELIVERY: { label: 'Out for Delivery', bg: '#ffedd5', fg: '#c2410c' },
  DELIVERED: { label: 'Delivered', bg: '#dcfce7', fg: '#15803d' },
  ON_HOLD: { label: 'On Hold', bg: '#fee2e2', fg: '#b91c1c' },
  RETURNED: { label: 'Returned', bg: '#f1f5f9', fg: '#475569' },
  CANCELLED: { label: 'Cancelled', bg: '#fee2e2', fg: '#991b1b' },
};

const SERVICE_TIER_OPTIONS = [
  { value: 'EXPRESS_AIR', label: 'Express Air (Priority)' },
  { value: 'STANDARD_AIR', label: 'Standard Air' },
  { value: 'CARGO', label: 'Air Cargo (Heavy / Bulk)' },
];

const ZONE_OPTIONS = ['ZONE_1', 'ZONE_2', 'ZONE_3', 'ZONE_4'];

function fmtNpr(val) {
  return `NPR ${(Number(val) || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function InternationalCourierPage({ portalType = 'admin' }) {
  const outletCtx = useOutletContext() || {};
  const { session } = useAuth() || {};
  const { company, branches = [], customers = [], isPortalMenuEnabled } = useCompany() || {};

  const isAdmin = portalType === 'admin';
  const isBranch = portalType === 'branch';
  const isVendor = portalType === 'vendor';
  const companyId = Number(company?.id || 1);

  const canShowShipmentsTab = !isBranch || !isPortalMenuEnabled || isPortalMenuEnabled('branch', 'intl_shipments');
  const canShowBookTab = !isBranch || !isPortalMenuEnabled || isPortalMenuEnabled('branch', 'intl_book');
  const canShowCalcTab = !isBranch || !isPortalMenuEnabled || isPortalMenuEnabled('branch', 'intl_calculator');

  const currentBranch = useMemo(() => {
    if (!isBranch) return null;
    return (
      outletCtx.currentBranch ||
      (branches || []).find((b) => Number(b.id) === Number(session?.branchId)) ||
      null
    );
  }, [isBranch, outletCtx.currentBranch, branches, session?.branchId]);

  const currentVendor = useMemo(() => {
    if (!isVendor) return null;
    return (
      outletCtx.currentCustomer ||
      (customers || []).find((c) => Number(c.id) === Number(session?.customerId || session?.vendorId)) ||
      null
    );
  }, [isVendor, outletCtx.currentCustomer, customers, session?.customerId, session?.vendorId]);

  // Tabs: 'shipments' | 'book' | 'calculator' | 'countries' | 'rates'
  const [activeTab, setActiveTab] = useState(() =>
    canShowShipmentsTab ? 'shipments' : canShowBookTab ? 'book' : 'calculator'
  );

  useEffect(() => {
    if (!isBranch) return;
    if (activeTab === 'shipments' && !canShowShipmentsTab) {
      if (canShowBookTab) setActiveTab('book');
      else if (canShowCalcTab) setActiveTab('calculator');
    } else if (activeTab === 'book' && !canShowBookTab) {
      if (canShowShipmentsTab) setActiveTab('shipments');
      else if (canShowCalcTab) setActiveTab('calculator');
    } else if (activeTab === 'calculator' && !canShowCalcTab) {
      if (canShowShipmentsTab) setActiveTab('shipments');
      else if (canShowBookTab) setActiveTab('book');
    }
  }, [isBranch, activeTab, canShowShipmentsTab, canShowBookTab, canShowCalcTab]);
  const [feedback, setFeedback] = useState(null);

  // Reference Data
  const [countries, setCountries] = useState([]);
  const [adminCountries, setAdminCountries] = useState([]);
  const [adminRates, setAdminRates] = useState([]);

  // Shipments List
  const [shipments, setShipments] = useState([]);
  const [summary, setSummary] = useState({ total: 0, booked: 0, in_customs_or_transit: 0, delivered: 0, on_hold_or_returned: 0, total_charge_npr: 0 });
  const [loadingShipments, setLoadingShipments] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [countryFilter, setCountryFilter] = useState('ALL');

  // Booking Form State
  const [shipperName, setShipperName] = useState('');
  const [shipperPhone, setShipperPhone] = useState('');
  const [shipperAddress, setShipperAddress] = useState('');
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [receiverEmail, setReceiverEmail] = useState('');
  const [destCountryCode, setDestCountryCode] = useState('AE');
  const [receiverCity, setReceiverCity] = useState('');
  const [receiverPostalCode, setReceiverPostalCode] = useState('');
  const [receiverAddress, setReceiverAddress] = useState('');
  const [serviceTier, setServiceTier] = useState('STANDARD_AIR');
  const [contentDescription, setContentDescription] = useState('');
  const [hsCode, setHsCode] = useState('');
  const [declaredValueNpr, setDeclaredValueNpr] = useState('5000');
  const [actualWeightKg, setActualWeightKg] = useState('1');
  const [lengthCm, setLengthCm] = useState('');
  const [widthCm, setWidthCm] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [carrierPartner, setCarrierPartner] = useState('');
  const [externalAwb, setExternalAwb] = useState('');
  const [livePricing, setLivePricing] = useState(null);
  const [calculatingRate, setCalculatingRate] = useState(false);
  const [submittingBooking, setSubmittingBooking] = useState(false);

  // Standalone Rate Calculator State
  const [calcCountry, setCalcCountry] = useState('AE');
  const [calcTier, setCalcTier] = useState('EXPRESS_AIR');
  const [calcWeight, setCalcWeight] = useState('1.5');
  const [calcL, setCalcL] = useState('30');
  const [calcW, setCalcW] = useState('25');
  const [calcH, setCalcH] = useState('20');
  const [calcResult, setCalcResult] = useState(null);
  const [calcLoading, setCalcLoading] = useState(false);

  // Detail & Status Modal
  const [detailData, setDetailData] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [statusModalTarget, setStatusModalTarget] = useState(null);
  const [nextStatus, setNextStatus] = useState('RECEIVED_AT_HUB');
  const [statusLocation, setStatusLocation] = useState('KTM International Hub');
  const [statusRemarks, setStatusRemarks] = useState('');
  const [statusPartner, setStatusPartner] = useState('');
  const [statusExtAwb, setStatusExtAwb] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  // Admin Country & Rate Forms
  const [countryForm, setCountryForm] = useState({
    id: null,
    country_code: '',
    country_name: '',
    zone_code: 'ZONE_2',
    service_tier: 'STANDARD_AIR',
    estimated_transit_days: '5-8 business days',
    is_active: true,
  });
  const [savingCountry, setSavingCountry] = useState(false);

  const [rateForm, setRateForm] = useState({
    id: null,
    zone_code: 'ZONE_1',
    service_tier: 'STANDARD_AIR',
    base_weight_kg: '0.5',
    base_rate_npr: '1350',
    extra_slab_kg: '0.5',
    extra_slab_rate_npr: '350',
    volumetric_divisor: '5000',
    fuel_surcharge_pct: '5',
    is_active: true,
  });
  const [savingRate, setSavingRate] = useState(false);

  const showToast = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 6000);
  };

  // Pre-fill shipper info for Branch or Vendor portals
  useEffect(() => {
    if (isVendor && currentVendor) {
      setShipperName((prev) => prev || currentVendor.name || currentVendor.business_name || '');
      setShipperPhone((prev) => prev || currentVendor.phone || '');
      const addrStr =
        typeof currentVendor.address === 'string'
          ? currentVendor.address
          : currentVendor.city || currentVendor.district || 'Nepal';
      setShipperAddress((prev) => prev || addrStr);
    } else if (isBranch && currentBranch) {
      setShipperAddress((prev) => prev || `${currentBranch.name}, ${currentBranch.district || 'Nepal'}`);
    }
  }, [isVendor, isBranch, currentVendor, currentBranch]);

  const loadCountries = useCallback(async () => {
    const res = await d1Api.getIntlCountries(companyId, false);
    if (res?.success && Array.isArray(res.countries)) {
      setCountries(res.countries);
      if (res.countries.length > 0 && !res.countries.some((c) => c.country_code === destCountryCode)) {
        setDestCountryCode(res.countries[0].country_code);
      }
    }
    if (isAdmin) {
      const [acRes, arRes] = await Promise.all([
        d1Api.getAdminIntlCountries(companyId),
        d1Api.getAdminIntlRates(companyId),
      ]);
      if (acRes?.success) setAdminCountries(acRes.countries || []);
      if (arRes?.success) setAdminRates(arRes.rates || []);
    }
  }, [companyId, isAdmin]);

  const loadShipments = useCallback(async () => {
    setLoadingShipments(true);
    try {
      const filters = {
        status: statusFilter,
        country_code: countryFilter,
        search: searchTerm.trim(),
      };
      if (isBranch && currentBranch?.id) {
        filters.origin_branch_id = currentBranch.id;
      }
      if (isVendor && (currentVendor?.id || session?.customerId)) {
        filters.vendor_id = Number(currentVendor?.id || session?.customerId);
      }
      const res = await d1Api.getIntlShipments(companyId, filters);
      if (res?.success) {
        setShipments(res.shipments || []);
        setSummary(res.summary || {});
      }
    } finally {
      setLoadingShipments(false);
    }
  }, [companyId, statusFilter, countryFilter, searchTerm, isBranch, isVendor, currentBranch?.id, currentVendor?.id, session?.customerId]);

  useEffect(() => {
    loadCountries();
  }, [loadCountries]);

  useEffect(() => {
    const t = setTimeout(() => loadShipments(), 160);
    return () => clearTimeout(t);
  }, [loadShipments]);

  // Auto-calculate live rate preview whenever booking weight/dimensions/country/tier change
  useEffect(() => {
    if (activeTab !== 'book') return;
    const w = Number(actualWeightKg);
    if (!destCountryCode || !Number.isFinite(w) || w <= 0) {
      setLivePricing(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setCalculatingRate(true);
      const res = await d1Api.calculateIntlRate({
        company_id: companyId,
        destination_country_code: destCountryCode,
        service_tier: serviceTier,
        actual_weight_kg: w,
        length_cm: lengthCm ? Number(lengthCm) : null,
        width_cm: widthCm ? Number(widthCm) : null,
        height_cm: heightCm ? Number(heightCm) : null,
      });
      if (!cancelled) {
        setLivePricing(res?.success ? res : null);
        setCalculatingRate(false);
      }
    }, 260);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeTab, companyId, destCountryCode, serviceTier, actualWeightKg, lengthCm, widthCm, heightCm]);

  const handleBookShipment = async (e) => {
    e.preventDefault();
    setSubmittingBooking(true);
    try {
      const payload = {
        company_id: companyId,
        source_portal: isAdmin ? 'ADMIN' : isBranch ? 'BRANCH' : 'VENDOR',
        origin_branch_id: isBranch ? currentBranch?.id : isVendor ? currentVendor?.branch_id || null : null,
        vendor_id: isVendor ? Number(currentVendor?.id || session?.customerId || 0) || null : null,
        shipper_name: shipperName.trim(),
        shipper_phone: shipperPhone.trim(),
        shipper_address: shipperAddress.trim(),
        receiver_name: receiverName.trim(),
        receiver_phone: receiverPhone.trim(),
        receiver_email: receiverEmail.trim() || null,
        destination_country_code: destCountryCode,
        receiver_city: receiverCity.trim(),
        receiver_postal_code: receiverPostalCode.trim() || null,
        receiver_address: receiverAddress.trim(),
        service_tier: serviceTier,
        content_description: contentDescription.trim(),
        hs_code: hsCode.trim() || null,
        declared_value_npr: Number(declaredValueNpr || 0),
        actual_weight_kg: Number(actualWeightKg),
        length_cm: lengthCm ? Number(lengthCm) : null,
        width_cm: widthCm ? Number(widthCm) : null,
        height_cm: heightCm ? Number(heightCm) : null,
        carrier_partner: isAdmin ? carrierPartner.trim() || null : null,
        external_awb: isAdmin ? externalAwb.trim() || null : null,
        created_by: isAdmin
          ? session?.name || 'Super Administrator'
          : isBranch
          ? currentBranch?.name || 'Branch Staff'
          : currentVendor?.name || 'Vendor',
      };

      const res = await d1Api.createIntlShipment(payload);
      if (res?.success) {
        showToast(
          'success',
          `International AWB ${res.awb} booked successfully! Chargeable: ${res.pricing?.weights?.chargeable_weight_kg} kg · Total: ${fmtNpr(res.pricing?.breakdown?.total_charge_npr)}`
        );
        // Reset receiver & parcel fields
        setReceiverName('');
        setReceiverPhone('');
        setReceiverEmail('');
        setReceiverCity('');
        setReceiverPostalCode('');
        setReceiverAddress('');
        setContentDescription('');
        setHsCode('');
        setActualWeightKg('1');
        setLengthCm('');
        setWidthCm('');
        setHeightCm('');
        setCarrierPartner('');
        setExternalAwb('');
        setActiveTab('shipments');
        loadShipments();
      } else {
        showToast('error', res?.error || 'Failed to book international shipment.');
      }
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handleRunCalculator = async (e) => {
    if (e) e.preventDefault();
    setCalcLoading(true);
    try {
      const res = await d1Api.calculateIntlRate({
        company_id: companyId,
        destination_country_code: calcCountry,
        service_tier: calcTier,
        actual_weight_kg: Number(calcWeight),
        length_cm: calcL ? Number(calcL) : null,
        width_cm: calcW ? Number(calcW) : null,
        height_cm: calcH ? Number(calcH) : null,
      });
      if (res?.success) {
        setCalcResult(res);
      } else {
        showToast('error', res?.error || 'Could not calculate rate.');
      }
    } finally {
      setCalcLoading(false);
    }
  };

  const handleOpenDetail = async (awb) => {
    setLoadingDetail(true);
    setDetailData({ loading: true, awb });
    const res = await d1Api.getIntlShipmentDetail(awb, companyId);
    setLoadingDetail(false);
    if (res?.success && res.found) {
      setDetailData(res);
    } else {
      setDetailData(null);
      showToast('error', res?.error || 'Could not load shipment details.');
    }
  };

  const handleOpenStatusModal = (ship) => {
    setStatusModalTarget(ship);
    setNextStatus(ship.status === 'BOOKED' ? 'RECEIVED_AT_HUB' : ship.status);
    setStatusLocation(ship.status === 'BOOKED' ? 'KTM International Hub' : '');
    setStatusRemarks('');
    setStatusPartner(ship.carrier_partner || '');
    setStatusExtAwb(ship.external_awb || '');
  };

  const handleSaveStatus = async (e) => {
    e.preventDefault();
    if (!statusModalTarget) return;
    setSavingStatus(true);
    try {
      const res = await d1Api.updateIntlShipmentStatus(statusModalTarget.intl_awb_number, {
        company_id: companyId,
        status: nextStatus,
        location_label: statusLocation.trim(),
        remarks: statusRemarks.trim(),
        carrier_partner: statusPartner.trim(),
        external_awb: statusExtAwb.trim(),
        created_by: session?.name || 'Super Administrator',
      });
      if (res?.success) {
        showToast('success', `Updated ${statusModalTarget.intl_awb_number} to ${nextStatus.replace(/_/g, ' ')}.`);
        setStatusModalTarget(null);
        loadShipments();
        if (detailData?.shipment?.intl_awb_number === statusModalTarget.intl_awb_number) {
          setDetailData(res);
        }
      } else {
        showToast('error', res?.error || 'Failed to update status.');
      }
    } finally {
      setSavingStatus(false);
    }
  };

  const handleSaveCountry = async (e) => {
    e.preventDefault();
    setSavingCountry(true);
    try {
      const res = await d1Api.saveAdminIntlCountry({
        company_id: companyId,
        ...countryForm,
      });
      if (res?.success) {
        showToast('success', `Saved destination country ${res.country?.country_name} (${res.country?.country_code}).`);
        setCountryForm({
          id: null,
          country_code: '',
          country_name: '',
          zone_code: 'ZONE_2',
          service_tier: 'STANDARD_AIR',
          estimated_transit_days: '5-8 business days',
          is_active: true,
        });
        loadCountries();
      } else {
        showToast('error', res?.error || 'Failed to save country.');
      }
    } finally {
      setSavingCountry(false);
    }
  };

  const handleSaveRate = async (e) => {
    e.preventDefault();
    setSavingRate(true);
    try {
      const res = await d1Api.saveAdminIntlRate({
        company_id: companyId,
        ...rateForm,
      });
      if (res?.success) {
        showToast('success', `Saved rate card for ${res.rate?.zone_code} · ${res.rate?.service_tier}.`);
        setRateForm({
          id: null,
          zone_code: 'ZONE_1',
          service_tier: 'STANDARD_AIR',
          base_weight_kg: '0.5',
          base_rate_npr: '1350',
          extra_slab_kg: '0.5',
          extra_slab_rate_npr: '350',
          volumetric_divisor: '5000',
          fuel_surcharge_pct: '5',
          is_active: true,
        });
        loadCountries();
      } else {
        showToast('error', res?.error || 'Failed to save rate card.');
      }
    } finally {
      setSavingRate(false);
    }
  };

  const renderStatusPill = (status) => {
    const meta = INTL_STATUS_META[status] || { label: status, bg: '#f1f5f9', fg: '#334155' };
    return (
      <span className="intl-status-pill" style={{ background: meta.bg, color: meta.fg }}>
        {meta.label}
      </span>
    );
  };

  return (
    <div className="intl-page">
      {/* ── Hero Banner ── */}
      <div className="intl-hero">
        <div className="intl-hero-left">
          <div className="intl-hero-icon">
            <Globe size={24} color="#ffffff" />
          </div>
          <div>
            <h1 className="intl-hero-title">International Courier &amp; Cross-Border Cargo</h1>
            <p className="intl-hero-sub">
              Isolated global air express &amp; cargo module · Actual vs. Volumetric billing (NPR) · Customs &amp; AWB tracking
            </p>
          </div>
        </div>

        <div className="intl-hero-actions">
          {canShowBookTab && (
            <button
              type="button"
              className="intl-btn intl-btn-primary"
              onClick={() => setActiveTab('book')}
            >
              <PlusCircle size={15} />
              <span>Book International Parcel</span>
            </button>
          )}
          <button
            type="button"
            className="intl-btn intl-btn-ghost"
            onClick={() => {
              loadCountries();
              loadShipments();
            }}
          >
            <RefreshCw size={14} className={loadingShipments ? 'spin' : ''} />
            <span>Refresh D1</span>
          </button>
        </div>
      </div>

      {/* ── Feedback Toast ── */}
      {feedback && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '10px',
            background: feedback.type === 'error' ? '#fef2f2' : '#f0fdf4',
            border: `1px solid ${feedback.type === 'error' ? '#fca5a5' : '#86efac'}`,
            color: feedback.type === 'error' ? '#b91c1c' : '#15803d',
            fontSize: '13px',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          {feedback.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* ── KPI Strip ── */}
      <div className="intl-kpi-grid">
        <div className="intl-kpi-card">
          <span className="intl-kpi-label">Total International</span>
          <span className="intl-kpi-val">{summary.total || 0}</span>
          <span className="intl-kpi-sub">Cross-border AWBs</span>
        </div>
        <div className="intl-kpi-card">
          <span className="intl-kpi-label">Booked / At Hub</span>
          <span className="intl-kpi-val" style={{ color: '#1d4ed8' }}>{summary.booked || 0}</span>
          <span className="intl-kpi-sub">Ready for customs</span>
        </div>
        <div className="intl-kpi-card">
          <span className="intl-kpi-label">Customs &amp; Transit</span>
          <span className="intl-kpi-val" style={{ color: '#7c3aed' }}>{summary.in_customs_or_transit || 0}</span>
          <span className="intl-kpi-sub">Airborne / gateway</span>
        </div>
        <div className="intl-kpi-card">
          <span className="intl-kpi-label">Delivered</span>
          <span className="intl-kpi-val" style={{ color: '#15803d' }}>{summary.delivered || 0}</span>
          <span className="intl-kpi-sub">Completed globally</span>
        </div>
        <div className="intl-kpi-card">
          <span className="intl-kpi-label">Total Freight Value</span>
          <span className="intl-kpi-val" style={{ fontSize: '18px', color: '#dc2626' }}>
            {fmtNpr(summary.total_charge_npr || 0)}
          </span>
          <span className="intl-kpi-sub">{countries.length} active destinations</span>
        </div>
      </div>

      {/* ── Navigation Tabs ── */}
      <div className="intl-tabs">
        {canShowShipmentsTab && (
          <button
            type="button"
            className={`intl-tab-btn ${activeTab === 'shipments' ? 'active' : ''}`}
            onClick={() => setActiveTab('shipments')}
          >
            <Package size={15} />
            <span>International Shipments ({shipments.length})</span>
          </button>
        )}
        {canShowBookTab && (
          <button
            type="button"
            className={`intl-tab-btn ${activeTab === 'book' ? 'active' : ''}`}
            onClick={() => setActiveTab('book')}
          >
            <Plane size={15} />
            <span>Book Shipment</span>
          </button>
        )}
        {canShowCalcTab && (
          <button
            type="button"
            className={`intl-tab-btn ${activeTab === 'calculator' ? 'active' : ''}`}
            onClick={() => setActiveTab('calculator')}
          >
            <Calculator size={15} />
            <span>Rate &amp; Volumetric Calculator</span>
          </button>
        )}
        {isAdmin && (
          <>
            <button
              type="button"
              className={`intl-tab-btn ${activeTab === 'countries' ? 'active' : ''}`}
              onClick={() => setActiveTab('countries')}
            >
              <Globe size={15} />
              <span>Countries &amp; Zones ({adminCountries.length})</span>
            </button>
            <button
              type="button"
              className={`intl-tab-btn ${activeTab === 'rates' ? 'active' : ''}`}
              onClick={() => setActiveTab('rates')}
            >
              <Sliders size={15} />
              <span>Rate Cards ({adminRates.length})</span>
            </button>
          </>
        )}
        <button
          type="button"
          className={`intl-tab-btn ${activeTab === 'dhl' ? 'active' : ''}`}
          onClick={() => setActiveTab('dhl')}
          style={
            activeTab === 'dhl'
              ? { background: '#d40511', color: '#ffcc00', borderColor: '#d40511' }
              : { borderColor: '#f59e0b', color: '#b45309' }
          }
        >
          <Plane size={15} />
          <span>DHL Express (MyDHL v3.4.1)</span>
        </button>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          ISOLATED TAB: DHL EXPRESS (MyDHL API v3.4.1)
         ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'dhl' && (
        <React.Suspense
          fallback={
            <div className="intl-card" style={{ padding: 20, fontWeight: 600, color: '#64748b' }}>
              Loading DHL Express (MyDHL API v3.4.1) workspace…
            </div>
          }
        >
          <DhlExpressPanel
            companyId={companyId}
            portalType={portalType}
            originBranchId={isBranch ? currentBranch?.id : null}
            vendorId={isVendor ? Number(currentVendor?.id || session?.customerId || 0) || null : null}
            actorName={
              isAdmin
                ? session?.name || 'Super Administrator'
                : isBranch
                ? currentBranch?.name || 'Branch Staff'
                : currentVendor?.name || 'Vendor'
            }
          />
        </React.Suspense>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          TAB 1: INTERNATIONAL SHIPMENTS LIST
         ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'shipments' && (
        <div className="intl-card">
          <div className="intl-toolbar">
            <div className="intl-search-wrap">
              <Search size={15} />
              <input
                type="text"
                className="intl-input intl-search-input"
                placeholder="Search AWB (RTC-INTL-...), receiver, phone, country, external AWB..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <select
              className="intl-select"
              style={{ width: 'auto', minWidth: '170px' }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              {Object.entries(INTL_STATUS_META).map(([key, meta]) => (
                <option key={key} value={key}>{meta.label}</option>
              ))}
            </select>

            <select
              className="intl-select"
              style={{ width: 'auto', minWidth: '170px' }}
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
            >
              <option value="ALL">All Countries</option>
              {countries.map((c) => (
                <option key={c.country_code} value={c.country_code}>
                  {c.country_name} ({c.country_code})
                </option>
              ))}
            </select>
          </div>

          {loadingShipments ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
              <Loader2 size={24} className="spin" style={{ margin: '0 auto 8px' }} />
              <div>Loading international shipments from Cloudflare D1...</div>
            </div>
          ) : shipments.length === 0 ? (
            <div style={{ padding: '40px 16px', textAlign: 'center', color: '#64748b' }}>
              <Globe size={32} color="#94a3b8" style={{ margin: '0 auto 10px' }} />
              <div style={{ fontWeight: 700, fontSize: '14px', color: '#334155' }}>
                No international shipments found yet.
              </div>
              <p style={{ margin: '4px 0 14px', fontSize: '12.5px' }}>
                Book your first cross-border air parcel with automatic volumetric &amp; zone rate calculation.
              </p>
              <button type="button" className="intl-btn intl-btn-primary" onClick={() => setActiveTab('book')}>
                <PlusCircle size={15} />
                <span>Book International Parcel</span>
              </button>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="intl-table-wrap desktop-only">
                <table className="intl-table">
                  <thead>
                    <tr>
                      <th>Intl AWB #</th>
                      <th>Shipper / Origin</th>
                      <th>Receiver &amp; Destination</th>
                      <th>Weight (Actual / Chg)</th>
                      <th>Freight Charge</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shipments.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <button
                            type="button"
                            onClick={() => handleOpenDetail(s.intl_awb_number)}
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: 0,
                              color: '#dc2626',
                              fontWeight: 800,
                              fontFamily: 'monospace',
                              fontSize: '12.5px',
                              cursor: 'pointer',
                            }}
                          >
                            {s.intl_awb_number}
                          </button>
                          <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '2px' }}>
                            {s.source_portal} · {(s.service_tier || '').replace(/_/g, ' ')}
                          </div>
                          {s.external_awb && (
                            <div style={{ fontSize: '10.5px', color: '#0369a1', fontWeight: 600 }}>
                              {s.carrier_partner || 'Partner'}: {s.external_awb}
                            </div>
                          )}
                        </td>
                        <td>
                          <div style={{ fontWeight: 700 }}>{s.shipper_name}</div>
                          <div style={{ fontSize: '11.5px', color: '#64748b' }}>{s.shipper_phone}</div>
                          {s.origin_branch_name && (
                            <div style={{ fontSize: '11px', color: '#dc2626', fontWeight: 600 }}>{s.origin_branch_name}</div>
                          )}
                        </td>
                        <td>
                          <div style={{ fontWeight: 700 }}>{s.receiver_name}</div>
                          <div style={{ fontSize: '11.5px', color: '#475569' }}>
                            {s.receiver_city}, <b>{s.destination_country_name || s.destination_country_code}</b>
                          </div>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>{s.receiver_phone}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 700 }}>{Number(s.chargeable_weight_kg).toFixed(2)} kg</div>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>
                            Actual: {Number(s.actual_weight_kg).toFixed(2)} kg
                            {Number(s.volumetric_weight_kg || 0) > 0 ? ` · Vol: ${Number(s.volumetric_weight_kg).toFixed(2)} kg` : ''}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 800, color: '#0f172a' }}>{fmtNpr(s.calculated_charge_npr)}</div>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>Decl: {fmtNpr(s.declared_value_npr)}</div>
                        </td>
                        <td>
                          {renderStatusPill(s.status)}
                          <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '3px' }}>
                            {fmtDate(s.updated_at || s.created_at)}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="intl-btn intl-btn-secondary"
                              style={{ padding: '5px 9px', fontSize: '11.5px' }}
                              onClick={() => handleOpenDetail(s.intl_awb_number)}
                            >
                              <Eye size={13} />
                              <span>Track</span>
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                className="intl-btn intl-btn-primary"
                                style={{ padding: '5px 9px', fontSize: '11.5px' }}
                                onClick={() => handleOpenStatusModal(s)}
                              >
                                <Edit2 size={13} />
                                <span>Status</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card View */}
              <div className="intl-mobile-list">
                {shipments.map((s) => (
                  <div key={s.id} className="intl-mobile-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontWeight: 800, color: '#dc2626', fontFamily: 'monospace', fontSize: '13.5px' }}>
                        {s.intl_awb_number}
                      </span>
                      {renderStatusPill(s.status)}
                    </div>
                    <div style={{ fontSize: '12.5px' }}>
                      <b>{s.receiver_name}</b> · {s.receiver_city}, <b>{s.destination_country_name || s.destination_country_code}</b>
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                      Shipper: {s.shipper_name} · {Number(s.chargeable_weight_kg).toFixed(2)} kg ·{' '}
                      <b style={{ color: '#0f172a' }}>{fmtNpr(s.calculated_charge_npr)}</b>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                      <button
                        type="button"
                        className="intl-btn intl-btn-secondary"
                        style={{ flex: 1 }}
                        onClick={() => handleOpenDetail(s.intl_awb_number)}
                      >
                        <Eye size={14} />
                        <span>Timeline &amp; Details</span>
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          className="intl-btn intl-btn-primary"
                          style={{ flex: 1 }}
                          onClick={() => handleOpenStatusModal(s)}
                        >
                          <Edit2 size={14} />
                          <span>Update Status</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          TAB 2: BOOK INTERNATIONAL SHIPMENT (WITH LIVE VOLUMETRIC & RATE PREVIEW)
         ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'book' && (
        <form onSubmit={handleBookShipment} className="intl-booking-grid">
          <div className="intl-card">
            <div className="intl-card-head">
              <h3 className="intl-card-title">
                <Plane size={17} color="#dc2626" />
                <span>New International Shipment Booking</span>
              </h3>
            </div>

            {/* Section 1: Shipper Info */}
            <div className="intl-form-section">
              <h4 className="intl-form-section-title">1. Shipper (Sender in Nepal)</h4>
              <div className="intl-grid-2">
                <div className="intl-field">
                  <label>Shipper Full Name *</label>
                  <input className="intl-input" required value={shipperName} onChange={(e) => setShipperName(e.target.value)} placeholder="e.g. Everest Handicrafts Pvt. Ltd." />
                </div>
                <div className="intl-field">
                  <label>Shipper Phone *</label>
                  <input className="intl-input" required value={shipperPhone} onChange={(e) => setShipperPhone(e.target.value)} placeholder="e.g. 9857012345" />
                </div>
              </div>
              <div className="intl-field" style={{ marginTop: '10px' }}>
                <label>Shipper Address *</label>
                <input className="intl-input" required value={shipperAddress} onChange={(e) => setShipperAddress(e.target.value)} placeholder="Street, City, District, Nepal" />
              </div>
            </div>

            {/* Section 2: International Receiver & Destination */}
            <div className="intl-form-section">
              <h4 className="intl-form-section-title">2. Receiver &amp; Destination Country</h4>
              <div className="intl-grid-2">
                <div className="intl-field">
                  <label>Destination Country *</label>
                  <select
                    className="intl-select"
                    required
                    value={destCountryCode}
                    onChange={(e) => setDestCountryCode(e.target.value)}
                  >
                    {countries.map((c) => (
                      <option key={c.country_code} value={c.country_code}>
                        {c.country_name} ({c.country_code} · {c.zone_code})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="intl-field">
                  <label>Service Tier *</label>
                  <select className="intl-select" value={serviceTier} onChange={(e) => setServiceTier(e.target.value)}>
                    {SERVICE_TIER_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="intl-grid-3" style={{ marginTop: '10px' }}>
                <div className="intl-field">
                  <label>Receiver Name *</label>
                  <input className="intl-input" required value={receiverName} onChange={(e) => setReceiverName(e.target.value)} placeholder="Recipient full name" />
                </div>
                <div className="intl-field">
                  <label>Receiver Phone (with Country Code) *</label>
                  <input className="intl-input" required value={receiverPhone} onChange={(e) => setReceiverPhone(e.target.value)} placeholder="+971-50-1234567" />
                </div>
                <div className="intl-field">
                  <label>Receiver Email (Optional)</label>
                  <input type="email" className="intl-input" value={receiverEmail} onChange={(e) => setReceiverEmail(e.target.value)} placeholder="receiver@example.com" />
                </div>
              </div>

              <div className="intl-grid-2" style={{ marginTop: '10px' }}>
                <div className="intl-field">
                  <label>Destination City / State *</label>
                  <input className="intl-input" required value={receiverCity} onChange={(e) => setReceiverCity(e.target.value)} placeholder="e.g. Dubai / London / Sydney" />
                </div>
                <div className="intl-field">
                  <label>Postal / ZIP Code</label>
                  <input className="intl-input" value={receiverPostalCode} onChange={(e) => setReceiverPostalCode(e.target.value)} placeholder="e.g. 00000 / SW1A 1AA / 2000" />
                </div>
              </div>

              <div className="intl-field" style={{ marginTop: '10px' }}>
                <label>Full Destination Street Address *</label>
                <input className="intl-input" required value={receiverAddress} onChange={(e) => setReceiverAddress(e.target.value)} placeholder="Apartment, Building, Street, District" />
              </div>
            </div>

            {/* Section 3: Customs Declaration, Weight & Dimensions */}
            <div className="intl-form-section">
              <h4 className="intl-form-section-title">3. Customs Declaration, Weight &amp; Dimensions</h4>
              <div className="intl-field">
                <label>Detailed Item Contents (Required for Customs) *</label>
                <textarea
                  rows={2}
                  className="intl-textarea"
                  required
                  value={contentDescription}
                  onChange={(e) => setContentDescription(e.target.value)}
                  placeholder="e.g. 2x Pashmina Shawls, 1x Handmade Hemp Bag, Personal Gift Documents (No liquid/batteries)"
                />
              </div>

              <div className="intl-grid-2" style={{ marginTop: '10px' }}>
                <div className="intl-field">
                  <label>Declared Customs Value (NPR) *</label>
                  <input type="number" min="0" step="1" className="intl-input" required value={declaredValueNpr} onChange={(e) => setDeclaredValueNpr(e.target.value)} />
                </div>
                <div className="intl-field">
                  <label>HS Code (Optional)</label>
                  <input className="intl-input" value={hsCode} onChange={(e) => setHsCode(e.target.value)} placeholder="e.g. 6214.20" />
                </div>
              </div>

              <div className="intl-grid-4" style={{ marginTop: '10px' }}>
                <div className="intl-field">
                  <label>Actual Weight (kg) *</label>
                  <input type="number" min="0.1" step="0.1" className="intl-input" required value={actualWeightKg} onChange={(e) => setActualWeightKg(e.target.value)} />
                </div>
                <div className="intl-field">
                  <label>Length (cm)</label>
                  <input type="number" min="0" step="0.5" className="intl-input" value={lengthCm} onChange={(e) => setLengthCm(e.target.value)} placeholder="L" />
                </div>
                <div className="intl-field">
                  <label>Width (cm)</label>
                  <input type="number" min="0" step="0.5" className="intl-input" value={widthCm} onChange={(e) => setWidthCm(e.target.value)} placeholder="W" />
                </div>
                <div className="intl-field">
                  <label>Height (cm)</label>
                  <input type="number" min="0" step="0.5" className="intl-input" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} placeholder="H" />
                </div>
              </div>

              {isAdmin && (
                <div className="intl-grid-2" style={{ marginTop: '10px' }}>
                  <div className="intl-field">
                    <label>International Partner Carrier (Optional)</label>
                    <input className="intl-input" value={carrierPartner} onChange={(e) => setCarrierPartner(e.target.value)} placeholder="e.g. DHL / FedEx / Aramex / Skynet" />
                  </div>
                  <div className="intl-field">
                    <label>Partner External AWB (Optional)</label>
                    <input className="intl-input" value={externalAwb} onChange={(e) => setExternalAwb(e.target.value)} placeholder="e.g. DHL-9920182910" />
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button type="button" className="intl-btn intl-btn-secondary" onClick={() => setActiveTab('shipments')}>
                Cancel
              </button>
              <button type="submit" className="intl-btn intl-btn-primary" disabled={submittingBooking || !livePricing}>
                {submittingBooking ? <Loader2 size={15} className="spin" /> : <Plane size={15} />}
                <span>{submittingBooking ? 'Booking AWB...' : 'Confirm & Generate International AWB'}</span>
              </button>
            </div>
          </div>

          {/* Right Column: Live Volumetric & Tariff Preview */}
          <div className="intl-rate-panel">
            <h3 className="intl-card-title" style={{ marginBottom: '8px' }}>
              <Scale size={17} color="#dc2626" />
              <span>Live Tariff &amp; Weight Summary</span>
            </h3>
            <p style={{ margin: '0 0 10px', fontSize: '12px', color: '#64748b' }}>
              Server-verified D1 rate card calculation using higher of Actual vs. Volumetric weight (`L × W × H / 5000`).
            </p>

            {calculatingRate ? (
              <div style={{ padding: '24px 0', textAlign: 'center', color: '#64748b', fontSize: '12.5px' }}>
                <Loader2 size={20} className="spin" style={{ margin: '0 auto 6px' }} />
                Computing zone rate...
              </div>
            ) : livePricing ? (
              <>
                <div className="intl-rate-total">
                  <div>
                    <div style={{ fontSize: '11px', color: '#fca5a5', fontWeight: 700, textTransform: 'uppercase' }}>
                      Estimated Total Charge
                    </div>
                    <div style={{ fontSize: '22px', fontWeight: 800 }}>
                      {fmtNpr(livePricing.breakdown.total_charge_npr)}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', fontSize: '11.5px', color: '#cbd5e1' }}>
                    <div><b>{livePricing.country.zone_code}</b></div>
                    <div>{livePricing.country.estimated_transit_days}</div>
                  </div>
                </div>

                <div className="intl-rate-row">
                  <span>Destination</span>
                  <b>{livePricing.country.country_name} ({livePricing.country.country_code})</b>
                </div>
                <div className="intl-rate-row">
                  <span>Actual Weight</span>
                  <b>{livePricing.weights.actual_weight_kg} kg</b>
                </div>
                <div className="intl-rate-row">
                  <span>Volumetric Weight</span>
                  <b>{livePricing.weights.volumetric_weight_kg} kg</b>
                </div>
                <div className="intl-rate-row">
                  <span>Chargeable Weight ({livePricing.weights.billing_basis})</span>
                  <b style={{ color: '#dc2626' }}>{livePricing.weights.chargeable_weight_kg} kg</b>
                </div>
                <div className="intl-rate-row">
                  <span>Base Rate (up to {livePricing.breakdown.base_weight_kg} kg)</span>
                  <b>{fmtNpr(livePricing.breakdown.base_rate_npr)}</b>
                </div>
                <div className="intl-rate-row">
                  <span>
                    Extra Weight ({livePricing.breakdown.extra_slabs_count} × {livePricing.breakdown.extra_slab_kg} kg)
                  </span>
                  <b>{fmtNpr(livePricing.breakdown.extra_weight_charge_npr)}</b>
                </div>
                <div className="intl-rate-row">
                  <span>Fuel Surcharge ({livePricing.breakdown.fuel_surcharge_pct}%)</span>
                  <b>{fmtNpr(livePricing.breakdown.fuel_surcharge_npr)}</b>
                </div>
              </>
            ) : (
              <div style={{ padding: '20px', textAlign: 'center', color: '#64748b', fontSize: '12.5px', background: '#f1f5f9', borderRadius: '8px' }}>
                Select destination country and enter weight to preview international tariff.
              </div>
            )}
          </div>
        </form>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          TAB 3: STANDALONE VOLUMETRIC & RATE CALCULATOR
         ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'calculator' && (
        <div className="intl-booking-grid">
          <form onSubmit={handleRunCalculator} className="intl-card">
            <h3 className="intl-card-title" style={{ marginBottom: '14px' }}>
              <Calculator size={17} color="#dc2626" />
              <span>International Volumetric &amp; Zone Rate Calculator</span>
            </h3>
            <div className="intl-grid-2">
              <div className="intl-field">
                <label>Destination Country *</label>
                <select className="intl-select" value={calcCountry} onChange={(e) => setCalcCountry(e.target.value)}>
                  {countries.map((c) => (
                    <option key={c.country_code} value={c.country_code}>
                      {c.country_name} ({c.country_code} · {c.zone_code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="intl-field">
                <label>Service Tier *</label>
                <select className="intl-select" value={calcTier} onChange={(e) => setCalcTier(e.target.value)}>
                  {SERVICE_TIER_OPTIONS.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="intl-grid-4" style={{ marginTop: '12px' }}>
              <div className="intl-field">
                <label>Actual Weight (kg) *</label>
                <input type="number" min="0.1" step="0.1" className="intl-input" required value={calcWeight} onChange={(e) => setCalcWeight(e.target.value)} />
              </div>
              <div className="intl-field">
                <label>Length (cm)</label>
                <input type="number" min="0" step="0.5" className="intl-input" value={calcL} onChange={(e) => setCalcL(e.target.value)} />
              </div>
              <div className="intl-field">
                <label>Width (cm)</label>
                <input type="number" min="0" step="0.5" className="intl-input" value={calcW} onChange={(e) => setCalcW(e.target.value)} />
              </div>
              <div className="intl-field">
                <label>Height (cm)</label>
                <input type="number" min="0" step="0.5" className="intl-input" value={calcH} onChange={(e) => setCalcH(e.target.value)} />
              </div>
            </div>

            <div style={{ marginTop: '14px', display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="intl-btn intl-btn-primary" disabled={calcLoading}>
                {calcLoading ? <Loader2 size={14} className="spin" /> : <Calculator size={14} />}
                <span>Calculate International Tariff</span>
              </button>
            </div>
          </form>

          <div className="intl-rate-panel">
            <h3 className="intl-card-title" style={{ marginBottom: '10px' }}>
              <ShieldCheck size={17} color="#16a34a" />
              <span>Calculated Breakdown</span>
            </h3>
            {calcResult ? (
              <>
                <div className="intl-rate-total">
                  <div>
                    <div style={{ fontSize: '11px', color: '#fca5a5', fontWeight: 700 }}>TOTAL FREIGHT CHARGE</div>
                    <div style={{ fontSize: '24px', fontWeight: 800 }}>{fmtNpr(calcResult.breakdown.total_charge_npr)}</div>
                  </div>
                  <div style={{ textAlign: 'right', fontSize: '11.5px', color: '#cbd5e1' }}>
                    <div>{calcResult.country.zone_code}</div>
                    <div>{calcResult.country.estimated_transit_days}</div>
                  </div>
                </div>
                <div className="intl-rate-row">
                  <span>Actual vs. Volumetric</span>
                  <b>{calcResult.weights.actual_weight_kg} kg vs {calcResult.weights.volumetric_weight_kg} kg</b>
                </div>
                <div className="intl-rate-row">
                  <span>Billed Chargeable Weight ({calcResult.weights.billing_basis})</span>
                  <b style={{ color: '#dc2626' }}>{calcResult.weights.chargeable_weight_kg} kg</b>
                </div>
                <div className="intl-rate-row">
                  <span>Base Rate ({calcResult.breakdown.base_weight_kg} kg)</span>
                  <b>{fmtNpr(calcResult.breakdown.base_rate_npr)}</b>
                </div>
                <div className="intl-rate-row">
                  <span>Extra Slabs ({calcResult.breakdown.extra_slabs_count} × {calcResult.breakdown.extra_slab_kg} kg)</span>
                  <b>{fmtNpr(calcResult.breakdown.extra_weight_charge_npr)}</b>
                </div>
                <div className="intl-rate-row">
                  <span>Fuel Surcharge ({calcResult.breakdown.fuel_surcharge_pct}%)</span>
                  <b>{fmtNpr(calcResult.breakdown.fuel_surcharge_npr)}</b>
                </div>
              </>
            ) : (
              <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '12.5px' }}>
                Click <b>Calculate International Tariff</b> to inspect actual vs. volumetric billing.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          TAB 4 (ADMIN ONLY): COUNTRIES & ZONES SETUP
         ═══════════════════════════════════════════════════════════════════════ */}
      {isAdmin && activeTab === 'countries' && (
        <div className="intl-booking-grid">
          <div className="intl-card">
            <h3 className="intl-card-title" style={{ marginBottom: '12px' }}>
              <Globe size={17} color="#dc2626" />
              <span>Configured Destination Countries &amp; Zones</span>
            </h3>
            <div className="intl-table-wrap">
              <table className="intl-table">
                <thead>
                  <tr>
                    <th>ISO</th>
                    <th>Country</th>
                    <th>Zone</th>
                    <th>Default Tier</th>
                    <th>Transit</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {adminCountries.map((c) => (
                    <tr key={c.id}>
                      <td style={{ fontFamily: 'monospace', fontWeight: 800 }}>{c.country_code}</td>
                      <td style={{ fontWeight: 700 }}>{c.country_name}</td>
                      <td><b>{c.zone_code}</b></td>
                      <td>{(c.service_tier || '').replace(/_/g, ' ')}</td>
                      <td>{c.estimated_transit_days || '—'}</td>
                      <td>
                        <span
                          className="intl-status-pill"
                          style={{
                            background: c.is_active ? '#dcfce7' : '#f1f5f9',
                            color: c.is_active ? '#15803d' : '#64748b',
                          }}
                        >
                          {c.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="intl-btn intl-btn-secondary"
                          style={{ padding: '4px 9px', fontSize: '11px' }}
                          onClick={() =>
                            setCountryForm({
                              id: c.id,
                              country_code: c.country_code,
                              country_name: c.country_name,
                              zone_code: c.zone_code,
                              service_tier: c.service_tier,
                              estimated_transit_days: c.estimated_transit_days || '',
                              is_active: Boolean(c.is_active),
                            })
                          }
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <form onSubmit={handleSaveCountry} className="intl-card">
            <h3 className="intl-card-title" style={{ marginBottom: '12px' }}>
              <PlusCircle size={17} color="#dc2626" />
              <span>{countryForm.id ? 'Edit Country / Zone' : 'Add Destination Country'}</span>
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="intl-grid-2">
                <div className="intl-field">
                  <label>ISO 2-Letter Code *</label>
                  <input
                    className="intl-input"
                    required
                    maxLength={2}
                    placeholder="e.g. AE"
                    value={countryForm.country_code}
                    onChange={(e) => setCountryForm({ ...countryForm, country_code: e.target.value.toUpperCase() })}
                  />
                </div>
                <div className="intl-field">
                  <label>Rate Zone *</label>
                  <select
                    className="intl-select"
                    value={countryForm.zone_code}
                    onChange={(e) => setCountryForm({ ...countryForm, zone_code: e.target.value })}
                  >
                    {ZONE_OPTIONS.map((z) => (
                      <option key={z} value={z}>{z}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="intl-field">
                <label>Country Name *</label>
                <input
                  className="intl-input"
                  required
                  placeholder="e.g. United Arab Emirates (UAE)"
                  value={countryForm.country_name}
                  onChange={(e) => setCountryForm({ ...countryForm, country_name: e.target.value })}
                />
              </div>
              <div className="intl-grid-2">
                <div className="intl-field">
                  <label>Default Service Tier</label>
                  <select
                    className="intl-select"
                    value={countryForm.service_tier}
                    onChange={(e) => setCountryForm({ ...countryForm, service_tier: e.target.value })}
                  >
                    {SERVICE_TIER_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div className="intl-field">
                  <label>Estimated Transit Days</label>
                  <input
                    className="intl-input"
                    placeholder="e.g. 4-6 business days"
                    value={countryForm.estimated_transit_days}
                    onChange={(e) => setCountryForm({ ...countryForm, estimated_transit_days: e.target.value })}
                  />
                </div>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={countryForm.is_active}
                  onChange={(e) => setCountryForm({ ...countryForm, is_active: e.target.checked })}
                />
                <span>Active for Booking</span>
              </label>
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '6px' }}>
                {countryForm.id && (
                  <button
                    type="button"
                    className="intl-btn intl-btn-secondary"
                    onClick={() =>
                      setCountryForm({
                        id: null,
                        country_code: '',
                        country_name: '',
                        zone_code: 'ZONE_2',
                        service_tier: 'STANDARD_AIR',
                        estimated_transit_days: '5-8 business days',
                        is_active: true,
                      })
                    }
                  >
                    Reset
                  </button>
                )}
                <button type="submit" className="intl-btn intl-btn-primary" disabled={savingCountry}>
                  {savingCountry ? 'Saving...' : countryForm.id ? 'Update Country' : 'Save Country'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          TAB 5 (ADMIN ONLY): WEIGHT-SLAB & VOLUMETRIC RATE CARDS
         ═══════════════════════════════════════════════════════════════════════ */}
      {isAdmin && activeTab === 'rates' && (
        <div className="intl-booking-grid">
          <div className="intl-card">
            <h3 className="intl-card-title" style={{ marginBottom: '12px' }}>
              <Sliders size={17} color="#dc2626" />
              <span>Zone Weight-Slab Rate Cards (NPR)</span>
            </h3>
            <div className="intl-table-wrap">
              <table className="intl-table">
                <thead>
                  <tr>
                    <th>Zone</th>
                    <th>Tier</th>
                    <th>Base</th>
                    <th>Extra Slab</th>
                    <th>Vol. Divisor</th>
                    <th>Fuel %</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {adminRates.map((r) => (
                    <tr key={r.id}>
                      <td><b>{r.zone_code}</b></td>
                      <td>{(r.service_tier || '').replace(/_/g, ' ')}</td>
                      <td>
                        <b>{fmtNpr(r.base_rate_npr)}</b>
                        <div style={{ fontSize: '10.5px', color: '#64748b' }}>up to {r.base_weight_kg} kg</div>
                      </td>
                      <td>
                        <b>{fmtNpr(r.extra_slab_rate_npr)}</b>
                        <div style={{ fontSize: '10.5px', color: '#64748b' }}>per {r.extra_slab_kg} kg</div>
                      </td>
                      <td>{r.volumetric_divisor}</td>
                      <td>{r.fuel_surcharge_pct}%</td>
                      <td>
                        <button
                          type="button"
                          className="intl-btn intl-btn-secondary"
                          style={{ padding: '4px 9px', fontSize: '11px' }}
                          onClick={() =>
                            setRateForm({
                              id: r.id,
                              zone_code: r.zone_code,
                              service_tier: r.service_tier,
                              base_weight_kg: String(r.base_weight_kg),
                              base_rate_npr: String(r.base_rate_npr),
                              extra_slab_kg: String(r.extra_slab_kg),
                              extra_slab_rate_npr: String(r.extra_slab_rate_npr),
                              volumetric_divisor: String(r.volumetric_divisor),
                              fuel_surcharge_pct: String(r.fuel_surcharge_pct),
                              is_active: Boolean(r.is_active),
                            })
                          }
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <form onSubmit={handleSaveRate} className="intl-card">
            <h3 className="intl-card-title" style={{ marginBottom: '12px' }}>
              <Sliders size={17} color="#dc2626" />
              <span>{rateForm.id ? 'Edit Rate Card' : 'Add / Update Rate Card'}</span>
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="intl-grid-2">
                <div className="intl-field">
                  <label>Zone *</label>
                  <select className="intl-select" value={rateForm.zone_code} onChange={(e) => setRateForm({ ...rateForm, zone_code: e.target.value })}>
                    {ZONE_OPTIONS.map((z) => (
                      <option key={z} value={z}>{z}</option>
                    ))}
                  </select>
                </div>
                <div className="intl-field">
                  <label>Service Tier *</label>
                  <select className="intl-select" value={rateForm.service_tier} onChange={(e) => setRateForm({ ...rateForm, service_tier: e.target.value })}>
                    {SERVICE_TIER_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="intl-grid-2">
                <div className="intl-field">
                  <label>Base Weight (kg) *</label>
                  <input type="number" step="0.1" min="0.1" className="intl-input" required value={rateForm.base_weight_kg} onChange={(e) => setRateForm({ ...rateForm, base_weight_kg: e.target.value })} />
                </div>
                <div className="intl-field">
                  <label>Base Rate (NPR) *</label>
                  <input type="number" step="1" min="1" className="intl-input" required value={rateForm.base_rate_npr} onChange={(e) => setRateForm({ ...rateForm, base_rate_npr: e.target.value })} />
                </div>
              </div>
              <div className="intl-grid-2">
                <div className="intl-field">
                  <label>Extra Slab (kg) *</label>
                  <input type="number" step="0.1" min="0.1" className="intl-input" required value={rateForm.extra_slab_kg} onChange={(e) => setRateForm({ ...rateForm, extra_slab_kg: e.target.value })} />
                </div>
                <div className="intl-field">
                  <label>Extra Slab Rate (NPR) *</label>
                  <input type="number" step="1" min="0" className="intl-input" required value={rateForm.extra_slab_rate_npr} onChange={(e) => setRateForm({ ...rateForm, extra_slab_rate_npr: e.target.value })} />
                </div>
              </div>
              <div className="intl-grid-2">
                <div className="intl-field">
                  <label>Volumetric Divisor</label>
                  <input type="number" step="100" min="1000" className="intl-input" required value={rateForm.volumetric_divisor} onChange={(e) => setRateForm({ ...rateForm, volumetric_divisor: e.target.value })} />
                </div>
                <div className="intl-field">
                  <label>Fuel Surcharge (%)</label>
                  <input type="number" step="0.5" min="0" max="100" className="intl-input" required value={rateForm.fuel_surcharge_pct} onChange={(e) => setRateForm({ ...rateForm, fuel_surcharge_pct: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                <button type="submit" className="intl-btn intl-btn-primary" disabled={savingRate}>
                  {savingRate ? 'Saving...' : 'Save Rate Card'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          MODAL: INTERNATIONAL AWB TRACKING TIMELINE & CUSTOMS DETAILS
         ═══════════════════════════════════════════════════════════════════════ */}
      {detailData && (
        <div className="modal-backdrop" onClick={() => setDetailData(null)}>
          <div className="modal modal-wide" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '680px' }}>
            <div className="modal-head">
              <h2>
                International AWB {detailData.shipment?.intl_awb_number || detailData.awb}
              </h2>
              <button type="button" className="modal-close" onClick={() => setDetailData(null)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              {loadingDetail || detailData.loading ? (
                <div style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>
                  <Loader2 size={24} className="spin" style={{ margin: '0 auto 8px' }} />
                  Loading AWB timeline...
                </div>
              ) : (
                detailData.shipment && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', background: '#f8fafc', padding: '12px 14px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                      <div>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>Destination Corridor</div>
                        <div style={{ fontWeight: 800, fontSize: '15px', color: '#0f172a' }}>
                          Nepal → {detailData.shipment.receiver_city}, {detailData.shipment.destination_country_name} ({detailData.shipment.destination_country_code})
                        </div>
                      </div>
                      {renderStatusPill(detailData.shipment.status)}
                    </div>

                    <div className="intl-grid-2">
                      <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', fontSize: '12.5px' }}>
                        <div style={{ fontWeight: 800, color: '#475569', marginBottom: '4px' }}>SHIPPER</div>
                        <div><b>{detailData.shipment.shipper_name}</b></div>
                        <div>{detailData.shipment.shipper_phone}</div>
                        <div style={{ color: '#64748b' }}>{detailData.shipment.shipper_address}</div>
                      </div>
                      <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', fontSize: '12.5px' }}>
                        <div style={{ fontWeight: 800, color: '#475569', marginBottom: '4px' }}>RECEIVER</div>
                        <div><b>{detailData.shipment.receiver_name}</b></div>
                        <div>{detailData.shipment.receiver_phone}</div>
                        <div style={{ color: '#64748b' }}>
                          {detailData.shipment.receiver_address}, {detailData.shipment.receiver_city}{' '}
                          {detailData.shipment.receiver_postal_code || ''}
                        </div>
                      </div>
                    </div>

                    <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', fontSize: '12.5px' }}>
                      <div style={{ fontWeight: 800, color: '#475569', marginBottom: '4px' }}>CUSTOMS &amp; BILLING</div>
                      <div><b>Contents:</b> {detailData.shipment.content_description}</div>
                      <div style={{ marginTop: '4px', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                        <span>Declared Value: <b>{fmtNpr(detailData.shipment.declared_value_npr)}</b></span>
                        <span>Chargeable Wt: <b>{detailData.shipment.chargeable_weight_kg} kg</b></span>
                        <span>Total Freight: <b style={{ color: '#dc2626' }}>{fmtNpr(detailData.shipment.calculated_charge_npr)}</b></span>
                      </div>
                      {(detailData.shipment.carrier_partner || detailData.shipment.external_awb) && (
                        <div style={{ marginTop: '4px', color: '#0369a1' }}>
                          <b>Partner Carrier:</b> {detailData.shipment.carrier_partner || '—'} · <b>External AWB:</b> {detailData.shipment.external_awb || '—'}
                        </div>
                      )}
                    </div>

                    <div>
                      <h4 style={{ margin: '0 0 8px', fontSize: '13.5px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Clock size={14} color="#dc2626" />
                        <span>International Customs &amp; Transit Timeline</span>
                      </h4>
                      <div className="intl-timeline">
                        {[...(detailData.events || [])].reverse().map((ev) => (
                          <div key={ev.id} className="intl-timeline-item">
                            <span className="intl-timeline-dot" />
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                              <b style={{ fontSize: '13px', color: '#0f172a' }}>
                                {INTL_STATUS_META[ev.status]?.label || ev.status} — {ev.location_label}
                              </b>
                              <span style={{ fontSize: '11.5px', color: '#64748b' }}>{fmtDate(ev.created_at)}</span>
                            </div>
                            {ev.remarks && (
                              <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>{ev.remarks}</div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {isAdmin && (
                      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="intl-btn intl-btn-primary"
                          onClick={() => handleOpenStatusModal(detailData.shipment)}
                        >
                          <Edit2 size={14} />
                          <span>Update Status / Partner AWB</span>
                        </button>
                      </div>
                    )}
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          MODAL (ADMIN): UPDATE INTERNATIONAL STATUS & PARTNER AWB
         ═══════════════════════════════════════════════════════════════════════ */}
      {isAdmin && statusModalTarget && (
        <div className="modal-backdrop" style={{ zIndex: 1100 }} onClick={() => setStatusModalTarget(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '500px', width: '94%' }}>
            <div className="modal-head">
              <h2>Update International Status — {statusModalTarget.intl_awb_number}</h2>
              <button type="button" className="modal-close" onClick={() => setStatusModalTarget(null)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleSaveStatus} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="intl-field">
                  <label>Milestone Status *</label>
                  <select className="intl-select" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                    {Object.entries(INTL_STATUS_META).map(([k, m]) => (
                      <option key={k} value={k}>{m.label}</option>
                    ))}
                  </select>
                </div>
                <div className="intl-field">
                  <label>Gateway / Hub Location *</label>
                  <input
                    className="intl-input"
                    required
                    value={statusLocation}
                    onChange={(e) => setStatusLocation(e.target.value)}
                    placeholder="e.g. KTM International Hub / TIA Customs / Dubai Gateway"
                  />
                </div>
                <div className="intl-grid-2">
                  <div className="intl-field">
                    <label>Partner Carrier (Optional)</label>
                    <input className="intl-input" value={statusPartner} onChange={(e) => setStatusPartner(e.target.value)} placeholder="DHL / Aramex / FedEx" />
                  </div>
                  <div className="intl-field">
                    <label>External Partner AWB</label>
                    <input className="intl-input" value={statusExtAwb} onChange={(e) => setStatusExtAwb(e.target.value)} placeholder="Partner tracking code" />
                  </div>
                </div>
                <div className="intl-field">
                  <label>Customs / Transit Remarks</label>
                  <textarea
                    rows={2}
                    className="intl-textarea"
                    value={statusRemarks}
                    onChange={(e) => setStatusRemarks(e.target.value)}
                    placeholder="Customs clearance note, flight manifest reference, or delivery remark..."
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
                  <button type="button" className="intl-btn intl-btn-secondary" onClick={() => setStatusModalTarget(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="intl-btn intl-btn-primary" disabled={savingStatus}>
                    {savingStatus ? 'Updating...' : 'Save Milestone Update'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default InternationalCourierPage;
