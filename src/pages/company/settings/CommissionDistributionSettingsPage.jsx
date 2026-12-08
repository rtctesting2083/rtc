import React, { useState, useEffect, useMemo } from 'react';
import {
  Sliders,
  Save,
  RotateCw,
  Coins,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Building,
  MapPin,
  Bike,
  Building2,
  Landmark,
  Calculator,
  RefreshCw,
  ArrowRight,
  Globe,
  Map,
} from 'lucide-react';
import { useCompany } from '../../../context/CompanyContext';
import { d1Api } from '../../../utils/d1Api';
import { SearchableBranchFilter } from '../../../components/common/SearchableBranchFilter';

const TIER_ITEMS = [
  {
    key: 'centralOfficeShare',
    group: 'Central Office',
    label: 'R.T.C. Central Office Share (HQ Cut)',
    simLabel: 'R.T.C. Central Office Share (HQ Cut)',
    color: '#475569',
    bg: '#f8fafc',
    border: '#cbd5e1',
    icon: ShieldCheck,
  },
  {
    key: 'destProvinceHubShare',
    group: 'Province Hub Tier',
    label: 'Destination Province Hub Share (Delivery Hub)',
    simLabel: 'Destination Province Hub (Delivery Hub)',
    color: '#7c3aed',
    bg: '#f5f3ff',
    border: '#ddd6fe',
    icon: Globe,
  },
  {
    key: 'originProvinceHubShare',
    group: 'Province Hub Tier',
    label: 'Origin Province Hub Share (Booking / Pickup Hub)',
    simLabel: 'Origin Province Hub (Booking / Pickup Hub)',
    color: '#6366f1',
    bg: '#eef2ff',
    border: '#c7d2fe',
    icon: Globe,
  },
  {
    key: 'destDistrictHubShare',
    group: 'District Hub Tier',
    label: 'Destination District Hub Share (Delivery Hub)',
    simLabel: 'Destination District Hub (Delivery Hub)',
    color: '#0d9488',
    bg: '#f0fdfa',
    border: '#99f6e4',
    icon: Landmark,
  },
  {
    key: 'originDistrictHubShare',
    group: 'District Hub Tier',
    label: 'Origin District Hub Share (Booking / Pickup Hub)',
    simLabel: 'Origin District Hub (Booking / Pickup Hub)',
    color: '#0284c7',
    bg: '#f0f9ff',
    border: '#bae6fd',
    icon: Landmark,
  },
  {
    key: 'destMunicipalityBranchShare',
    group: 'Municipality Branch Tier',
    label: 'Destination Municipality Branch Share (Delivery Hub)',
    simLabel: 'Destination Municipality Branch (Delivery Hub)',
    color: '#059669',
    bg: '#ecfdf5',
    border: '#a7f3d0',
    icon: Building,
  },
  {
    key: 'originMunicipalityBranchShare',
    group: 'Municipality Branch Tier',
    label: 'Origin Municipality Branch Share (Booking / Pickup Hub)',
    simLabel: 'Origin Municipality Branch (Booking / Pickup Hub)',
    color: '#2563eb',
    bg: '#eff6ff',
    border: '#bfdbfe',
    icon: Building2,
  },
  {
    key: 'destWardBranchShare',
    group: 'Ward Branch Tier',
    label: 'Destination Ward Branch Share (Delivery Hub)',
    simLabel: 'Destination Ward Branch (Delivery Hub)',
    color: '#db2777',
    bg: '#fdf2f8',
    border: '#fbcfe8',
    icon: MapPin,
  },
  {
    key: 'originWardBranchShare',
    group: 'Ward Branch Tier',
    label: 'Origin Ward Branch Share (Booking / Pickup Hub)',
    simLabel: 'Origin Ward Branch (Booking / Pickup Hub)',
    color: '#e11d48',
    bg: '#fff1f2',
    border: '#fecdd3',
    icon: Map,
  },
  {
    key: 'deliveryRiderShare',
    group: 'Rider Tier',
    label: 'Delivery Rider Share (Commission-based Rider)',
    simLabel: 'Delivery Rider Share (Commission-based)',
    color: '#16a34a',
    bg: '#f0fdf4',
    border: '#bbf7d0',
    icon: Bike,
  },
  {
    key: 'pickupRiderShare',
    group: 'Rider Tier',
    label: 'Pickup Rider Share (Booking / First-mile Courier)',
    simLabel: 'Pickup Rider Share (First-mile Courier)',
    color: '#d97706',
    bg: '#fffbeb',
    border: '#fde68a',
    icon: Bike,
  },
];

const TIER_GROUPS = [
  { id: 'Central Office', title: 'Central Office', keys: ['centralOfficeShare'] },
  { id: 'Province Hub Tier', title: 'Province Hub Tier', keys: ['destProvinceHubShare', 'originProvinceHubShare'] },
  { id: 'District Hub Tier', title: 'District Hub Tier', keys: ['destDistrictHubShare', 'originDistrictHubShare'] },
  { id: 'Municipality Branch Tier', title: 'Municipality Branch Tier', keys: ['destMunicipalityBranchShare', 'originMunicipalityBranchShare'] },
  { id: 'Ward Branch Tier', title: 'Ward Branch Tier', keys: ['destWardBranchShare', 'originWardBranchShare'] },
  { id: 'Rider Tier', title: 'Rider Tier', keys: ['deliveryRiderShare', 'pickupRiderShare'] },
];

export function CommissionDistributionSettingsPage() {
  const { company, branches = [] } = useCompany();
  const companyId = company?.id || 1;

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [existingRules, setExistingRules] = useState([]);

  // Form State - Rule Metadata
  const [ruleId, setRuleId] = useState(1);
  const [ruleName, setRuleName] = useState('Default Global Commission Split');
  const [scopeType, setScopeType] = useState('GLOBAL');
  const [branchId, setBranchId] = useState('');
  const [isEnabled, setIsEnabled] = useState(true);
  const [calcMode, setCalcMode] = useState('PERCENTAGE'); // 'PERCENTAGE' | 'FIXED_AMOUNT'

  // 11-Tier Core Revenue Sharing Shares (Must sum to 100% in PERCENTAGE mode)
  const [shares, setShares] = useState({
    centralOfficeShare: 20,
    destProvinceHubShare: 5,
    originProvinceHubShare: 5,
    destDistrictHubShare: 5,
    originDistrictHubShare: 5,
    destMunicipalityBranchShare: 10,
    originMunicipalityBranchShare: 10,
    destWardBranchShare: 5,
    originWardBranchShare: 5,
    deliveryRiderShare: 25,
    pickupRiderShare: 5,
  });

  // Operational & Leakage Prevention Settings
  const [salaryRiderRouting, setSalaryRiderRouting] = useState('CENTRAL_OFFICE');
  const [autoCredit, setAutoCredit] = useState(true);
  const [allowRiderOverride, setAllowRiderOverride] = useState(true);
  const [minPayout, setMinPayout] = useState(500);

  // Calculator Simulator State
  const [sampleDeliveryFee, setSampleDeliveryFee] = useState(180);

  const updateShare = (key, rawVal) => {
    const num = Math.max(0, parseFloat(rawVal) || 0);
    setShares((prev) => ({ ...prev, [key]: num }));
  };

  // Load Settings from Cloudflare D1
  const loadSettings = async () => {
    setIsLoading(true);
    setFeedback(null);
    try {
      const res = await d1Api.getCommissionSettings(companyId);
      if (res && res.settings) {
        const s = res.settings;
        setRuleId(s.id || 1);
        setRuleName(s.rule_name || 'Default Global Commission Split');
        setScopeType(s.scope_type || 'GLOBAL');
        setBranchId(s.branch_id ? String(s.branch_id) : '');
        setIsEnabled(Boolean(s.is_enabled));
        setCalcMode(s.calculation_mode === 'FIXED_AMOUNT' || s.calc_mode === 'FLAT' ? 'FIXED_AMOUNT' : 'PERCENTAGE');

        const hasGranular =
          s.dest_province_hub_share !== undefined &&
          s.dest_province_hub_share !== null;

        setShares({
          centralOfficeShare:
            s.central_office_share !== undefined
              ? Number(s.central_office_share)
              : Number(s.company_retention_rate) || 20,
          destProvinceHubShare: hasGranular ? Number(s.dest_province_hub_share || 0) : 0,
          originProvinceHubShare: hasGranular ? Number(s.origin_province_hub_share || 0) : 0,
          destDistrictHubShare: hasGranular ? Number(s.dest_district_hub_share || 0) : 0,
          originDistrictHubShare: hasGranular ? Number(s.origin_district_hub_share || 0) : 0,
          destMunicipalityBranchShare: hasGranular
            ? Number(s.dest_municipality_branch_share || 0)
            : Number(s.destination_branch_share || 0),
          originMunicipalityBranchShare: hasGranular
            ? Number(s.origin_municipality_branch_share || 0)
            : Number(s.origin_branch_share || 0),
          destWardBranchShare: hasGranular ? Number(s.dest_ward_branch_share || 0) : 0,
          originWardBranchShare: hasGranular ? Number(s.origin_ward_branch_share || 0) : 0,
          deliveryRiderShare:
            s.delivery_rider_share !== undefined
              ? Number(s.delivery_rider_share)
              : Number(s.rider_rate) || 30,
          pickupRiderShare:
            s.pickup_rider_share !== undefined ? Number(s.pickup_rider_share) : 0,
        });

        setSalaryRiderRouting(s.salary_rider_routing || 'CENTRAL_OFFICE');
        setAutoCredit(s.auto_credit_on_delivered !== undefined ? Boolean(s.auto_credit_on_delivered) : true);
        setAllowRiderOverride(s.allow_rider_override !== undefined ? Boolean(s.allow_rider_override) : true);
        setMinPayout(Number(s.min_payout_amount) || 500);
      }
      if (res && Array.isArray(res.rules)) {
        setExistingRules(res.rules);
      }
    } catch (e) {
      setFeedback({ type: 'error', message: 'Failed to load commission settings from D1: ' + e.message });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, [companyId]);

  // Total Allocated Core Shares (sum of all 11 items)
  const totalCoreAllocated = useMemo(() => {
    const sum = Object.values(shares).reduce((acc, v) => acc + Number(v || 0), 0);
    return Math.round(sum * 100) / 100;
  }, [shares]);

  const isCoreBalanced = useMemo(() => {
    if (calcMode === 'FIXED_AMOUNT') return true;
    return Math.abs(totalCoreAllocated - 100) <= 0.05;
  }, [calcMode, totalCoreAllocated]);

  // Aggregate subtotals for display & backwards-compatible payload
  const subtotals = useMemo(() => {
    const destNetwork =
      Number(shares.destProvinceHubShare || 0) +
      Number(shares.destDistrictHubShare || 0) +
      Number(shares.destMunicipalityBranchShare || 0) +
      Number(shares.destWardBranchShare || 0);
    const originNetwork =
      Number(shares.originProvinceHubShare || 0) +
      Number(shares.originDistrictHubShare || 0) +
      Number(shares.originMunicipalityBranchShare || 0) +
      Number(shares.originWardBranchShare || 0);
    const ridersTotal =
      Number(shares.deliveryRiderShare || 0) + Number(shares.pickupRiderShare || 0);
    return {
      destNetwork: Math.round(destNetwork * 100) / 100,
      originNetwork: Math.round(originNetwork * 100) / 100,
      ridersTotal: Math.round(ridersTotal * 100) / 100,
    };
  }, [shares]);

  // Live Simulation Breakdown for all 11 tiers
  const simulation = useMemo(() => {
    const fee = Math.max(0, Number(sampleDeliveryFee) || 0);
    const calcAmt = (val) =>
      calcMode === 'PERCENTAGE'
        ? Math.round(fee * (Number(val || 0) / 100) * 100) / 100
        : Math.round(Number(val || 0) * 100) / 100;

    const amounts = {};
    let total = 0;
    TIER_ITEMS.forEach((item) => {
      const a = calcAmt(shares[item.key]);
      amounts[item.key] = a;
      total += a;
    });

    const delRiderAmt = amounts.deliveryRiderShare || 0;
    const reroutedHqAmt = Math.round(((amounts.centralOfficeShare || 0) + delRiderAmt) * 100) / 100;
    const destTotalAmt = Math.round(
      ((amounts.destProvinceHubShare || 0) +
        (amounts.destDistrictHubShare || 0) +
        (amounts.destMunicipalityBranchShare || 0) +
        (amounts.destWardBranchShare || 0)) *
        100
    ) / 100;
    const reroutedDestAmt = Math.round((destTotalAmt + delRiderAmt) * 100) / 100;

    return {
      amounts,
      total: Math.round(total * 100) / 100,
      reroutedHqAmt,
      destTotalAmt,
      reroutedDestAmt,
    };
  }, [sampleDeliveryFee, calcMode, shares]);

  // Auto-Balance Central Office share to make all 11 items sum to 100%
  const handleAutoBalance = () => {
    if (calcMode !== 'PERCENTAGE') return;
    const otherTen = Object.entries(shares)
      .filter(([k]) => k !== 'centralOfficeShare')
      .reduce((acc, [, v]) => acc + Number(v || 0), 0);
    const needed = Math.max(0, Math.round((100 - otherTen) * 100) / 100);
    setShares((prev) => ({ ...prev, centralOfficeShare: needed }));
  };

  // Save Settings to D1
  const handleSave = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setFeedback(null);

    if (calcMode === 'PERCENTAGE' && !isCoreBalanced) {
      setFeedback({
        type: 'error',
        message: `Total Core Delivery Charge Allocation is ${totalCoreAllocated}%. All 11 shares must sum to exactly 100%. Click "Auto-Balance HQ Share" or adjust the sliders before saving.`,
      });
      setIsSaving(false);
      return;
    }

    try {
      const payload = {
        id: ruleId,
        company_id: companyId,
        rule_name: ruleName.trim() || 'Default Global Commission Split',
        scope_type: scopeType,
        branch_id: scopeType === 'SPECIFIC_BRANCH' && branchId ? Number(branchId) : null,
        calculation_mode: calcMode,
        calc_mode: calcMode === 'FIXED_AMOUNT' ? 'FLAT' : 'PERCENTAGE',
        central_office_share: Number(shares.centralOfficeShare),
        dest_province_hub_share: Number(shares.destProvinceHubShare),
        origin_province_hub_share: Number(shares.originProvinceHubShare),
        dest_district_hub_share: Number(shares.destDistrictHubShare),
        origin_district_hub_share: Number(shares.originDistrictHubShare),
        dest_municipality_branch_share: Number(shares.destMunicipalityBranchShare),
        origin_municipality_branch_share: Number(shares.originMunicipalityBranchShare),
        dest_ward_branch_share: Number(shares.destWardBranchShare),
        origin_ward_branch_share: Number(shares.originWardBranchShare),
        delivery_rider_share: Number(shares.deliveryRiderShare),
        pickup_rider_share: Number(shares.pickupRiderShare),
        // Derived legacy aggregates for full compatibility
        destination_branch_share: subtotals.destNetwork,
        origin_branch_share: subtotals.originNetwork,
        province_hub_rate: Math.round((Number(shares.destProvinceHubShare) + Number(shares.originProvinceHubShare)) * 100) / 100,
        district_hub_rate: Math.round((Number(shares.destDistrictHubShare) + Number(shares.originDistrictHubShare)) * 100) / 100,
        municipality_branch_rate: Math.round((Number(shares.destMunicipalityBranchShare) + Number(shares.originMunicipalityBranchShare)) * 100) / 100,
        ward_branch_rate: Math.round((Number(shares.destWardBranchShare) + Number(shares.originWardBranchShare)) * 100) / 100,
        rider_rate: Number(shares.deliveryRiderShare),
        company_retention_rate: Number(shares.centralOfficeShare),
        salary_rider_routing: salaryRiderRouting,
        auto_credit_on_delivered: autoCredit ? 1 : 0,
        allow_rider_override: allowRiderOverride ? 1 : 0,
        min_payout_amount: Number(minPayout),
        is_enabled: isEnabled ? 1 : 0,
        is_active: 1,
      };

      const res = await d1Api.saveCommissionSettings(payload);
      if (res && res.success) {
        setFeedback({
          type: 'success',
          message: '✓ 11-Tier Delivery Charge Commission Distribution Settings saved successfully to Cloudflare D1!',
        });
        await loadSettings();
      } else {
        throw new Error(res?.error || 'Failed to save settings to D1');
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setIsSaving(false);
    }
  };

  // Sync / Recalculate Delivered Orders
  const handleSyncDelivered = async () => {
    if (!window.confirm('Calculate and credit delivery charge commissions for all delivered orders that have not been ledger-split yet?')) {
      return;
    }
    setIsSyncing(true);
    setFeedback(null);
    try {
      const res = await d1Api.syncDeliveredCommissions(companyId);
      if (res && res.success) {
        setFeedback({
          type: 'success',
          message: `✓ ${res.message || 'Delivered orders synchronized successfully!'}`,
        });
      } else {
        throw new Error(res?.error || 'Failed to sync delivered commissions');
      }
    } catch (e) {
      setFeedback({ type: 'error', message: e.message });
    } finally {
      setIsSyncing(false);
    }
  };

  const itemByKey = useMemo(() => {
    const map = {};
    TIER_ITEMS.forEach((it) => {
      map[it.key] = it;
    });
    return map;
  }, []);

  return (
    <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '16px 20px 48px' }}>
      {/* ── Page Header ── */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
          color: '#ffffff',
          borderRadius: '16px',
          padding: '24px 28px',
          marginBottom: '24px',
          boxShadow: '0 4px 20px rgba(0,0,0,0.12)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '14px',
                background: 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 14px rgba(220,38,38,0.4)',
                flexShrink: 0,
              }}
            >
              <Coins size={28} color="#ffffff" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <h1 style={{ margin: 0, fontSize: '22px', fontWeight: 800, letterSpacing: '-0.02em', color: '#ffffff' }}>
                  Delivery Charge Commission Distribution Setting
                </h1>
                <span
                  style={{
                    padding: '3px 10px',
                    borderRadius: '999px',
                    fontSize: '11px',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    background: isEnabled ? '#10b981' : '#64748b',
                    color: '#ffffff',
                  }}
                >
                  {isEnabled ? '● Active Engine' : '○ Engine Disabled'}
                </span>
              </div>
              <p style={{ margin: '6px 0 0', fontSize: '13px', color: '#cbd5e1' }}>
                Automated 11-Tier Revenue Share across Central HQ, Province/District/Municipality/Ward Hubs &amp; Branches, and Riders (Cloudflare D1).
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleSyncDelivered}
              disabled={isSyncing}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: 'rgba(255,255,255,0.12)',
                border: '1px solid rgba(255,255,255,0.22)',
                color: '#ffffff',
                padding: '9px 15px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 600,
                cursor: isSyncing ? 'not-allowed' : 'pointer',
              }}
            >
              <RefreshCw size={14} className={isSyncing ? 'animate-spin' : ''} />
              {isSyncing ? 'Recalculating...' : 'Sync Delivered Orders'}
            </button>
            <button
              type="button"
              onClick={loadSettings}
              disabled={isLoading}
              title="Reload from Cloudflare D1"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                background: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(255,255,255,0.18)',
                color: '#cbd5e1',
                padding: '9px 12px',
                borderRadius: '8px',
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              <RotateCw size={14} className={isLoading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Feedback Notification ── */}
      {feedback && (
        <div
          style={{
            padding: '14px 18px',
            borderRadius: '12px',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: feedback.type === 'success' ? '#ecfdf5' : '#fef2f2',
            border: `1px solid ${feedback.type === 'success' ? '#10b981' : '#ef4444'}`,
            color: feedback.type === 'success' ? '#065f46' : '#991b1b',
            fontSize: '13.5px',
            fontWeight: 600,
            boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {feedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'inherit', fontWeight: 700 }}
          >
            ✕
          </button>
        </div>
      )}

      {/* ── Main Form & Live Preview Split ── */}
      <form onSubmit={handleSave}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(480px, 1fr))', gap: '24px', marginBottom: '24px', alignItems: 'start' }}>
          {/* ════════ COLUMN 1: Settings Form ════════ */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '24px',
              boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
            }}
          >
            {/* Header: Rule Scope & Mode */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Sliders size={20} color="#dc2626" />
                <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                  Commission Sharing Configuration
                </h2>
              </div>

              {/* Calculation Mode Toggle */}
              <div style={{ display: 'flex', background: '#f1f5f9', padding: '3px', borderRadius: '8px' }}>
                <button
                  type="button"
                  onClick={() => setCalcMode('PERCENTAGE')}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '6px',
                    border: 'none',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: calcMode === 'PERCENTAGE' ? '#ffffff' : 'transparent',
                    color: calcMode === 'PERCENTAGE' ? '#0f172a' : '#64748b',
                    boxShadow: calcMode === 'PERCENTAGE' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                  }}
                >
                  % Percentage Split
                </button>
                <button
                  type="button"
                  onClick={() => setCalcMode('FIXED_AMOUNT')}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '6px',
                    border: 'none',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: calcMode === 'FIXED_AMOUNT' ? '#ffffff' : 'transparent',
                    color: calcMode === 'FIXED_AMOUNT' ? '#0f172a' : '#64748b',
                    boxShadow: calcMode === 'FIXED_AMOUNT' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                  }}
                >
                  NPR Fixed Amount
                </button>
              </div>
            </div>

            {/* Scope & Target Rule Card */}
            <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '18px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: scopeType === 'SPECIFIC_BRANCH' ? '12px' : '0' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>
                    Rule Name
                  </label>
                  <input
                    type="text"
                    value={ruleName}
                    onChange={(e) => setRuleName(e.target.value)}
                    placeholder="e.g. Default Global Commission Split"
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '13px',
                      fontWeight: 600,
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>
                    Rule Scope Type
                  </label>
                  <select
                    value={scopeType}
                    onChange={(e) => setScopeType(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '13px',
                      fontWeight: 600,
                      boxSizing: 'border-box',
                    }}
                  >
                    <option value="GLOBAL">GLOBAL (Applies system-wide to all orders)</option>
                    <option value="OWNED_BRANCH">OWNED_BRANCH (RTC Direct-operated Hubs)</option>
                    <option value="FRANCHISE_BRANCH">FRANCHISE_BRANCH (Franchise Partner Hubs)</option>
                    <option value="SPECIFIC_BRANCH">SPECIFIC_BRANCH (Override for one specific hub)</option>
                  </select>
                </div>
              </div>

              {scopeType === 'SPECIFIC_BRANCH' && (
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#dc2626', marginBottom: '6px' }}>
                    Select Override Branch *
                  </label>
                  <SearchableBranchFilter
                    value={branchId}
                    onChange={(val) => setBranchId(val)}
                    branches={branches}
                    showAllOption={false}
                    placeholder="Choose Branch / Hub to override..."
                    height="38px"
                    required
                  />
                </div>
              )}
            </div>

            {/* Master Toggle */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 16px',
                background: isEnabled ? '#f0fdf4' : '#f8fafc',
                borderRadius: '10px',
                border: `1px solid ${isEnabled ? '#bbf7d0' : '#e2e8f0'}`,
                marginBottom: '20px',
              }}
            >
              <div>
                <span style={{ fontSize: '13px', fontWeight: 700, color: isEnabled ? '#166534' : '#1e293b', display: 'block' }}>
                  {isEnabled ? '✓ Commission Calculation Engine Enabled' : '○ Commission Distribution Paused'}
                </span>
                <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                  Automatically calculate and record revenue shares into D1 ledger whenever an order is marked DELIVERED.
                </span>
              </div>
              <label style={{ position: 'relative', display: 'inline-block', width: '44px', height: '24px', cursor: 'pointer', flexShrink: 0 }}>
                <input
                  type="checkbox"
                  checked={isEnabled}
                  onChange={(e) => setIsEnabled(e.target.checked)}
                  style={{ opacity: 0, width: 0, height: 0 }}
                />
                <span
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: isEnabled ? '#16a34a' : '#cbd5e1',
                    borderRadius: '24px',
                    transition: '0.2s',
                  }}
                >
                  <span
                    style={{
                      position: 'absolute',
                      height: '18px',
                      width: '18px',
                      left: isEnabled ? '22px' : '3px',
                      bottom: '3px',
                      backgroundColor: 'white',
                      borderRadius: '50%',
                      transition: '0.2s',
                    }}
                  />
                </span>
              </label>
            </div>

            {/* ════ SECTION 1: 11-Tier Core Delivery Charge Allocation (100% Split) ════ */}
            <div style={{ marginBottom: '22px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '14px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
                    1. Core Delivery Charge Allocation ({calcMode === 'PERCENTAGE' ? '100% Split' : 'Fixed NPR'})
                  </h3>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>
                    Exact 11-tier division across Central Office, Province/District/Municipality/Ward Hubs &amp; Branches, and Riders.
                  </span>
                </div>
                {calcMode === 'PERCENTAGE' && !isCoreBalanced && (
                  <button
                    type="button"
                    onClick={handleAutoBalance}
                    style={{
                      background: '#eff6ff',
                      color: '#1d4ed8',
                      border: '1px solid #bfdbfe',
                      borderRadius: '6px',
                      padding: '5px 10px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Auto-Balance HQ Share
                  </button>
                )}
              </div>

              {/* Grouped 11-Tier Controls in Exact Requested Order */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {TIER_GROUPS.map((group) => (
                  <div
                    key={group.id}
                    style={{
                      background: '#ffffff',
                      border: '1px solid #e2e8f0',
                      borderRadius: '12px',
                      padding: '10px 12px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '11px',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        color: '#64748b',
                        paddingLeft: '2px',
                      }}
                    >
                      {group.title}
                    </div>

                    {group.keys.map((key) => {
                      const item = itemByKey[key];
                      const IconComp = item.icon;
                      const value = shares[key];
                      return (
                        <div
                          key={key}
                          style={{
                            background: '#f8fafc',
                            padding: '10px 12px',
                            borderRadius: '9px',
                            border: '1px solid #e2e8f0',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: calcMode === 'PERCENTAGE' ? '6px' : '0' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                              <IconComp size={16} color={item.color} style={{ flexShrink: 0 }} />
                              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#1e293b' }}>
                                {item.label}
                              </span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                              <input
                                type="number"
                                min="0"
                                max={calcMode === 'PERCENTAGE' ? 100 : 500}
                                step="0.5"
                                value={value}
                                onChange={(e) => updateShare(key, e.target.value)}
                                style={{
                                  width: '72px',
                                  padding: '4px 8px',
                                  borderRadius: '6px',
                                  border: '1px solid #cbd5e1',
                                  fontSize: '13px',
                                  fontWeight: 700,
                                  textAlign: 'right',
                                  background: '#ffffff',
                                }}
                              />
                              <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', minWidth: '24px' }}>
                                {calcMode === 'PERCENTAGE' ? '%' : 'NPR'}
                              </span>
                            </div>
                          </div>
                          {calcMode === 'PERCENTAGE' && (
                            <input
                              type="range"
                              min="0"
                              max="100"
                              step="0.5"
                              value={value}
                              onChange={(e) => updateShare(key, e.target.value)}
                              style={{ width: '100%', accentColor: item.color }}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>

              {/* ── Live Total Allocation Bar ── */}
              <div
                style={{
                  marginTop: '16px',
                  padding: '13px 16px',
                  borderRadius: '10px',
                  background: isCoreBalanced ? '#f0fdf4' : '#fef2f2',
                  border: `1.5px solid ${isCoreBalanced ? '#86efac' : '#fca5a5'}`,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 800, color: isCoreBalanced ? '#166534' : '#991b1b' }}>
                    {calcMode === 'FIXED_AMOUNT'
                      ? `Total Fixed Allocation: NPR ${totalCoreAllocated.toFixed(2)}`
                      : isCoreBalanced
                      ? '✓ Total Allocation: 100% (Balanced across 11 tiers)'
                      : `⚠️ Total Allocation: ${totalCoreAllocated}% (${(totalCoreAllocated - 100) > 0 ? '+' : ''}${(totalCoreAllocated - 100).toFixed(1)}% discrepancy)`}
                  </span>
                  {calcMode === 'PERCENTAGE' && (
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b' }}>
                      Target: Exactly 100%
                    </span>
                  )}
                </div>

                {calcMode === 'PERCENTAGE' && (
                  <div style={{ height: '14px', borderRadius: '7px', display: 'flex', overflow: 'hidden', background: '#e2e8f0', marginBottom: '8px' }}>
                    {TIER_ITEMS.map((item) => {
                      const pct = Number(shares[item.key] || 0);
                      if (pct <= 0) return null;
                      return (
                        <div
                          key={item.key}
                          style={{ width: `${pct}%`, background: item.color }}
                          title={`${item.label}: ${pct}%`}
                        />
                      );
                    })}
                  </div>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '11.5px', fontWeight: 600, color: '#475569' }}>
                  <span>HQ: <b>{shares.centralOfficeShare}{calcMode === 'PERCENTAGE' ? '%' : ' NPR'}</b></span>
                  <span>Destination Hubs/Branches: <b>{subtotals.destNetwork}{calcMode === 'PERCENTAGE' ? '%' : ' NPR'}</b></span>
                  <span>Origin Hubs/Branches: <b>{subtotals.originNetwork}{calcMode === 'PERCENTAGE' ? '%' : ' NPR'}</b></span>
                  <span>Riders: <b>{subtotals.ridersTotal}{calcMode === 'PERCENTAGE' ? '%' : ' NPR'}</b></span>
                </div>
              </div>
            </div>

            {/* ════ SECTION 2: Salary Rider Routing Policy ════ */}
            <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '18px', marginBottom: '22px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                <ShieldCheck size={16} color="#dc2626" />
                <h3 style={{ margin: 0, fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>
                  2. Salary-Based Rider Policy (Leakage Prevention)
                </h3>
              </div>
              <p style={{ margin: '0 0 12px', fontSize: '12px', color: '#64748b' }}>
                When a parcel is delivered by a <b>SALARY</b> rider (who does not receive per-parcel commissions), where should their {shares.deliveryRiderShare}{calcMode === 'PERCENTAGE' ? '%' : ' NPR'} Delivery Rider Share be automatically routed?
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    border: `1.5px solid ${salaryRiderRouting === 'CENTRAL_OFFICE' ? '#dc2626' : '#cbd5e1'}`,
                    background: salaryRiderRouting === 'CENTRAL_OFFICE' ? '#fef2f2' : '#ffffff',
                    cursor: 'pointer',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    color: salaryRiderRouting === 'CENTRAL_OFFICE' ? '#991b1b' : '#334155',
                  }}
                >
                  <input
                    type="radio"
                    name="salary_routing"
                    value="CENTRAL_OFFICE"
                    checked={salaryRiderRouting === 'CENTRAL_OFFICE'}
                    onChange={() => setSalaryRiderRouting('CENTRAL_OFFICE')}
                  />
                  <span>Re-route to Central HQ</span>
                </label>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    border: `1.5px solid ${salaryRiderRouting === 'BRANCH' ? '#0d9488' : '#cbd5e1'}`,
                    background: salaryRiderRouting === 'BRANCH' ? '#f0fdfa' : '#ffffff',
                    cursor: 'pointer',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    color: salaryRiderRouting === 'BRANCH' ? '#0f766e' : '#334155',
                  }}
                >
                  <input
                    type="radio"
                    name="salary_routing"
                    value="BRANCH"
                    checked={salaryRiderRouting === 'BRANCH'}
                    onChange={() => setSalaryRiderRouting('BRANCH')}
                  />
                  <span>Re-route to Destination Branch</span>
                </label>
              </div>
            </div>

            {/* ════ SECTION 3: Additional Settings ════ */}
            <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: '#334155', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={autoCredit}
                  onChange={(e) => setAutoCredit(e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: '#dc2626' }}
                />
                <span><b>Auto-Credit on Order Delivered:</b> Automatically deposit commission earnings into wallets upon status DELIVERED.</span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: '#334155', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={allowRiderOverride}
                  onChange={(e) => setAllowRiderOverride(e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: '#dc2626' }}
                />
                <span><b>Rider Profile Rate Override:</b> Respect individual rider commission rates configured on their courier profile.</span>
              </label>

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '4px' }}>
                <span style={{ fontSize: '13px', color: '#334155', fontWeight: 600 }}>Minimum Payout Threshold (NPR):</span>
                <input
                  type="number"
                  min="0"
                  step="50"
                  value={minPayout}
                  onChange={(e) => setMinPayout(parseFloat(e.target.value) || 0)}
                  style={{ width: '100px', padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px', fontWeight: 700 }}
                />
              </div>
            </div>

            {/* Save Button */}
            <div style={{ marginTop: '24px' }}>
              <button
                type="submit"
                disabled={isSaving || (calcMode === 'PERCENTAGE' && !isCoreBalanced)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  width: '100%',
                  background: calcMode === 'PERCENTAGE' && !isCoreBalanced ? '#94a3b8' : 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
                  color: '#ffffff',
                  border: 'none',
                  padding: '13px 20px',
                  borderRadius: '10px',
                  fontSize: '14.5px',
                  fontWeight: 800,
                  cursor: isSaving || (calcMode === 'PERCENTAGE' && !isCoreBalanced) ? 'not-allowed' : 'pointer',
                  boxShadow: '0 3px 10px rgba(220,38,38,0.25)',
                }}
              >
                <Save size={16} />
                {isSaving ? 'Saving to Cloudflare D1...' : 'Save Commission Settings'}
              </button>
            </div>
          </div>

          {/* ════════ COLUMN 2: Live Simulator & Preview ════════ */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', position: 'sticky', top: '16px' }}>
            {/* Live Commission Simulator Card */}
            <div
              style={{
                background: '#ffffff',
                borderRadius: '16px',
                border: '1px solid #e2e8f0',
                padding: '24px',
                boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                <Calculator size={20} color="#dc2626" />
                <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                  Live Commission Preview Simulator
                </h2>
              </div>
              <p style={{ margin: '0 0 14px', fontSize: '13px', color: '#64748b' }}>
                Test your 11-tier revenue split rules in real time. Enter a delivery fee collected from merchants/customers:
              </p>

              {/* Sample Fee Input Box */}
              <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
                  Sample Delivery Charge (NPR)
                </label>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <input
                    type="number"
                    min="10"
                    step="10"
                    value={sampleDeliveryFee}
                    onChange={(e) => setSampleDeliveryFee(parseFloat(e.target.value) || 0)}
                    style={{
                      flex: 1,
                      minWidth: '110px',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '2px solid #dc2626',
                      fontSize: '17px',
                      fontWeight: 800,
                      color: '#0f172a',
                    }}
                  />
                  <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                    {[120, 150, 180, 200, 300].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setSampleDeliveryFee(preset)}
                        style={{
                          padding: '6px 10px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          background: sampleDeliveryFee === preset ? '#dc2626' : '#ffffff',
                          color: sampleDeliveryFee === preset ? '#ffffff' : '#475569',
                          fontWeight: 700,
                          fontSize: '12px',
                          cursor: 'pointer',
                        }}
                      >
                        Rs.{preset}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Exact 11-Tier Breakdown Result Rows */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {TIER_ITEMS.map((item) => {
                  const IconComp = item.icon;
                  const shareVal = Number(shares[item.key] || 0);
                  const amt = Number(simulation.amounts[item.key] || 0);
                  const isHq = item.key === 'centralOfficeShare';
                  return (
                    <div
                      key={item.key}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 13px',
                        background: item.bg,
                        borderRadius: '10px',
                        border: `1px solid ${item.border}`,
                        opacity: shareVal > 0 ? 1 : 0.7,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                        <IconComp size={16} color={item.color} style={{ flexShrink: 0 }} />
                        <div style={{ minWidth: 0 }}>
                          <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a', display: 'block' }}>
                            {item.simLabel}
                          </span>
                          <span style={{ fontSize: '11px', color: '#475569', display: 'block' }}>
                            {calcMode === 'PERCENTAGE' ? `${shareVal}% share` : `Fixed NPR ${shareVal}`}
                            {isHq && salaryRiderRouting === 'CENTRAL_OFFICE' ? ' • Receives salary rider share' : ''}
                          </span>
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: '10px' }}>
                        <div style={{ fontSize: '14.5px', fontWeight: 800, color: item.color }}>
                          NPR {amt.toFixed(2)}
                        </div>
                        {isHq && salaryRiderRouting === 'CENTRAL_OFFICE' && Number(shares.deliveryRiderShare || 0) > 0 && (
                          <span style={{ fontSize: '10.5px', color: '#16a34a', fontWeight: 600 }}>
                            (Rs. {simulation.reroutedHqAmt.toFixed(2)} if salary rider)
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Total Distributed Footer Row */}
                <div
                  style={{
                    marginTop: '6px',
                    padding: '11px 14px',
                    borderRadius: '10px',
                    background: '#0f172a',
                    color: '#ffffff',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '12.5px', fontWeight: 800 }}>Total Distributed (11 Tiers)</div>
                    <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                      {calcMode === 'PERCENTAGE' ? `${totalCoreAllocated}% of NPR ${Number(sampleDeliveryFee || 0).toFixed(2)}` : 'Fixed sum per delivered parcel'}
                    </div>
                  </div>
                  <div style={{ fontSize: '16px', fontWeight: 800, color: '#4ade80' }}>
                    NPR {simulation.total.toFixed(2)}
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Wallet Ledger Banner */}
            <div
              style={{
                background: 'linear-gradient(135deg, #f8fafc 0%, #edf2f7 100%)',
                borderRadius: '16px',
                border: '1px solid #e2e8f0',
                padding: '18px 22px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px',
              }}
            >
              <div>
                <span style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', display: 'block' }}>
                  Commission Earning Wallets &amp; Payouts
                </span>
                <span style={{ fontSize: '12px', color: '#64748b' }}>
                  Inspect real-time balances, payout requests, and transactional ledgers for all hubs, branches, and riders.
                </span>
              </div>
              <a
                href="/company/commission-wallets"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: '#0f172a',
                  color: '#ffffff',
                  padding: '9px 16px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: 700,
                  textDecoration: 'none',
                  whiteSpace: 'nowrap',
                }}
              >
                Open Wallets <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

export default CommissionDistributionSettingsPage;
