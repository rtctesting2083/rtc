import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useCompany } from '../../context/CompanyContext';
import { NEPAL_PROVINCES } from '../../utils/constants';
import {
  MapPin,
  Calendar,
  Filter,
  RotateCcw,
  Download,
  CheckCircle2,
  Package,
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Building2,
  RefreshCw,
  Database,
  Store,
  ShieldCheck,
  Clock,
  AlertTriangle,
  Banknote,
} from 'lucide-react';

const formatNpr = (val) => `NPR ${Math.round(Number(val || 0)).toLocaleString('en-NP')}`;

const getSuccessBadgeColors = (rate, total) => {
  if (!total) {
    return { bg: '#f1f5f9', color: '#475569', border: '#e2e8f0' };
  }
  if (rate >= 85) {
    return { bg: '#dcfce7', color: '#15803d', border: '#bbf7d0' };
  }
  if (rate >= 50) {
    return { bg: '#fef3c7', color: '#b45309', border: '#fde68a' };
  }
  return { bg: '#fee2e2', color: '#b91c1c', border: '#fecaca' };
};

export function LocationOrderAnalysisReportPage({ portalType = 'admin' }) {
  const { session } = useAuth();
  const { company, shipments = [], branches = [], findBranch } = useCompany();

  // Determine portal context & scopes
  const companyId = Number(company?.id || session?.companyId || 1);
  const vendorId =
    portalType === 'vendor' ? Number(session?.customerId || session?.vendorId || 1) : null;
  const branchId = portalType === 'branch' ? Number(session?.branchId) : null;
  const currentBranch = (branches || []).find((b) => Number(b.id) === branchId);

  // Filters state
  const [dateRangePreset, setDateRangePreset] = useState('overall'); // 'overall' | 'today' | '7days' | '30days' | 'custom'
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedProvince, setSelectedProvince] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Sorting & table pagination state
  const [sortKey, setSortKey] = useState('delivered');
  const [sortDir, setSortDir] = useState('desc');
  const [showAllRows, setShowAllRows] = useState(false);

  // D1 Database Live Sync State
  const [d1Data, setD1Data] = useState(null);
  const [isD1Loading, setIsD1Loading] = useState(true);
  const [d1LastSynced, setD1LastSynced] = useState(null);
  const [d1Error, setD1Error] = useState(null);

  // Query Cloudflare D1 Database directly
  const fetchD1Report = useCallback(async () => {
    setIsD1Loading(true);
    setD1Error(null);
    try {
      const params = new URLSearchParams({
        company_id: String(companyId),
        portal_type: portalType,
      });
      if (vendorId) params.append('vendor_id', String(vendorId));
      if (branchId) params.append('branch_id', String(branchId));
      if (startDate) params.append('start_date', startDate);
      if (endDate) params.append('end_date', endDate);
      if (selectedProvince) params.append('province', selectedProvince);
      if (selectedLocation) params.append('location', selectedLocation);

      const res = await fetch(`/api/reports/location-order-analysis?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json && json.success && Array.isArray(json.stats)) {
        setD1Data(json);
        setD1LastSynced(new Date());
      } else {
        throw new Error(json?.error || 'Unexpected D1 response');
      }
    } catch (err) {
      console.warn('D1 Location Report live sync error:', err);
      setD1Error(err.message || 'Unable to reach Cloudflare D1 API');
    } finally {
      setIsD1Loading(false);
    }
  }, [companyId, portalType, vendorId, branchId, startDate, endDate, selectedProvince, selectedLocation]);

  useEffect(() => {
    fetchD1Report();
  }, [fetchD1Report]);

  // Build live aggregated locations: strictly from Cloudflare D1 response (no hardcoded seed/mock data).
  // Only falls back to real in-memory shipments from context if the D1 endpoint is temporarily unreachable.
  const locationStats = useMemo(() => {
    if (d1Data && d1Data.success && Array.isArray(d1Data.stats)) {
      return d1Data.stats;
    }
    if (isD1Loading && !d1Error) {
      return [];
    }

    const relevantShipments = (shipments || []).filter((s) => {
      if (!s || s.deleted_at) return false;
      if (vendorId) {
        const isThisVendor = Number(s.customer_id) === vendorId || Number(s.vendor_id) === vendorId;
        if (!isThisVendor) return false;
      }
      if (branchId) {
        const matchesBranch =
          Number(s.branch_id) === branchId ||
          Number(s.destination_branch_id) === branchId ||
          Number(s.current_branch_id) === branchId;
        if (!matchesBranch) return false;
      }
      if (startDate) {
        const created = String(s.created_at || s.booked_at || '').slice(0, 10);
        if (created && created < startDate) return false;
      }
      if (endDate) {
        const created = String(s.created_at || s.booked_at || '').slice(0, 10);
        if (created && created > endDate) return false;
      }
      return true;
    });

    const locMap = new Map();
    relevantShipments.forEach((s) => {
      let locName = '';
      let districtName = '';
      let provName = '';

      const targetBranchId = s.destination_branch_id || s.branch_id;
      if (targetBranchId) {
        const b = findBranch ? findBranch(targetBranchId) : (branches || []).find((x) => Number(x.id) === Number(targetBranchId));
        if (b) {
          locName = String(b.name || '')
            .replace(/\s*\([^)]*\)\s*/g, '')
            .replace(/\bBranch\b/gi, '')
            .replace(/\s+/g, ' ')
            .trim();
          districtName = String(b.district || '').trim();
          provName = String(b.province || '').replace(/\s*province$/i, '').trim();
        }
      }

      if (!locName && s.delivery_address) {
        const parts = String(s.delivery_address).split(',').map((p) => p.trim()).filter(Boolean);
        locName = parts[parts.length - 1] || '';
      }
      if (!locName) locName = 'Unassigned Location';

      if (!provName) {
        const probe = `${districtName} ${locName} ${s.delivery_address || ''}`.toLowerCase();
        for (const [prov, dists] of Object.entries(NEPAL_PROVINCES)) {
          if (dists.some((d) => probe.includes(d.toLowerCase()))) {
            provName = prov;
            break;
          }
        }
        if (!provName) provName = 'Unspecified';
      }

      const key = `${locName.toLowerCase()}||${provName.toLowerCase()}`;
      const existing = locMap.get(key) || {
        location: locName,
        district: districtName,
        province: provName,
        total: 0,
        delivered: 0,
        in_progress: 0,
        rto: 0,
        total_cod: 0,
      };

      const st = String(s.status || 'pending').toLowerCase().trim();
      existing.total += 1;
      existing.total_cod += Number(s.cod_amount || 0);
      if (st === 'delivered') {
        existing.delivered += 1;
      } else if (['returned', 'failed', 'rto', 'returned_to_vendor', 'cancelled', 'canceled'].includes(st)) {
        existing.rto += 1;
      } else {
        existing.in_progress += 1;
      }

      locMap.set(key, existing);
    });

    return Array.from(locMap.values())
      .map((item) => ({
        ...item,
        total_cod: Math.round(item.total_cod * 100) / 100,
        successRate: item.total > 0 ? Math.round((item.delivered / item.total) * 100) : 0,
      }))
      .sort((a, b) => {
        if (b.delivered !== a.delivered) return b.delivered - a.delivered;
        if (b.total !== a.total) return b.total - a.total;
        return b.successRate - a.successRate;
      });
  }, [d1Data, isD1Loading, d1Error, shipments, branches, vendorId, branchId, startDate, endDate, findBranch]);

  // Filtered rows by Province, Location & Instant Search
  const filteredRows = useMemo(() => {
    return locationStats.filter((row) => {
      if (selectedProvince && String(row.province || '').toLowerCase() !== selectedProvince.toLowerCase()) {
        return false;
      }
      if (selectedLocation && String(row.location || '').toLowerCase() !== selectedLocation.toLowerCase()) {
        return false;
      }
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase().trim();
        const matchLoc = String(row.location || '').toLowerCase().includes(q);
        const matchDist = String(row.district || '').toLowerCase().includes(q);
        const matchProv = String(row.province || '').toLowerCase().includes(q);
        if (!matchLoc && !matchDist && !matchProv) return false;
      }
      return true;
    });
  }, [locationStats, selectedProvince, selectedLocation, searchTerm]);

  // Sorted rows for Location Performance Table
  const sortedRows = useMemo(() => {
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...filteredRows].sort((a, b) => {
      if (sortKey === 'location' || sortKey === 'province') {
        return String(a[sortKey] || '').localeCompare(String(b[sortKey] || '')) * dir;
      }
      const aVal = Number(a[sortKey] || 0);
      const bVal = Number(b[sortKey] || 0);
      if (aVal !== bVal) return (aVal - bVal) * dir;
      if (b.delivered !== a.delivered) return b.delivered - a.delivered;
      return b.total - a.total;
    });
  }, [filteredRows, sortKey, sortDir]);

  // Top 5 Performing Locations from live D1 data (ranked by delivered count, then successRate, then total)
  const top5Locations = useMemo(() => {
    if (!searchTerm.trim() && d1Data && d1Data.success && Array.isArray(d1Data.top5)) {
      return d1Data.top5;
    }
    return [...filteredRows]
      .filter((r) => Number(r.total || 0) > 0)
      .sort((a, b) => {
        if (b.delivered !== a.delivered) return b.delivered - a.delivered;
        if (b.successRate !== a.successRate) return b.successRate - a.successRate;
        return b.total - a.total;
      })
      .slice(0, 5);
  }, [d1Data, filteredRows, searchTerm]);

  // Live KPI summary computed from active D1 filtered rows
  const summaryStats = useMemo(() => {
    if (!searchTerm.trim() && d1Data && d1Data.success && d1Data.summary) {
      return d1Data.summary;
    }
    const totalOrders = filteredRows.reduce((sum, r) => sum + Number(r.total || 0), 0);
    const totalDelivered = filteredRows.reduce((sum, r) => sum + Number(r.delivered || 0), 0);
    const totalInProgress = filteredRows.reduce((sum, r) => sum + Number(r.in_progress || 0), 0);
    const totalRto = filteredRows.reduce((sum, r) => sum + Number(r.rto || 0), 0);
    const totalCod = filteredRows.reduce((sum, r) => sum + Number(r.total_cod || 0), 0);
    return {
      total_locations: filteredRows.length,
      total_orders: totalOrders,
      total_delivered: totalDelivered,
      total_in_progress: totalInProgress,
      total_rto: totalRto,
      total_cod: Math.round(totalCod * 100) / 100,
      overall_success_rate: totalOrders > 0 ? Math.round((totalDelivered / totalOrders) * 100) : 0,
    };
  }, [d1Data, filteredRows, searchTerm]);

  // Dropdown options backed by D1 available_locations so selecting one location never empties the dropdown
  const locationOptions = useMemo(() => {
    if (d1Data && d1Data.success && Array.isArray(d1Data.available_locations)) {
      return d1Data.available_locations;
    }
    let pool = locationStats;
    if (selectedProvince) {
      pool = pool.filter((r) => String(r.province || '').toLowerCase() === selectedProvince.toLowerCase());
    }
    return Array.from(new Set(pool.map((r) => r.location))).sort();
  }, [d1Data, locationStats, selectedProvince]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'location' || key === 'province' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (key) => {
    if (sortKey !== key) return <ArrowUpDown size={12} color="#94a3b8" />;
    return sortDir === 'asc' ? <ArrowUp size={12} color="#dc2626" /> : <ArrowDown size={12} color="#dc2626" />;
  };

  const handleToggleTopLocation = (locName) => {
    setSelectedLocation((prev) =>
      prev.toLowerCase() === String(locName || '').toLowerCase() ? '' : locName
    );
  };

  const handleApplyFilter = (e) => {
    if (e) e.preventDefault();
    setShowDatePicker(false);
    fetchD1Report();
  };

  const handleClearFilter = () => {
    setSelectedProvince('');
    setSelectedLocation('');
    setSearchTerm('');
    setStartDate('');
    setEndDate('');
    setDateRangePreset('overall');
    setShowDatePicker(false);
    setShowAllRows(false);
  };

  // Export to Excel / CSV format
  const handleExportExcel = () => {
    if (sortedRows.length === 0) {
      alert('No location data available to export.');
      return;
    }

    const headers = [
      'Location',
      'District',
      'Province',
      'Total Orders',
      'Orders Delivered',
      'In Progress',
      'Success Rate',
      'RTO (Returned)',
      'COD Value (NPR)',
    ];
    const rows = sortedRows.map((r) => [
      `"${String(r.location || '').replace(/"/g, '""')}"`,
      `"${String(r.district || '').replace(/"/g, '""')}"`,
      `"${String(r.province || '').replace(/"/g, '""')}"`,
      Number(r.total || 0),
      Number(r.delivered || 0),
      Number(r.in_progress || 0),
      `${Number(r.successRate || 0)}%`,
      Number(r.rto || 0),
      Number(r.total_cod || 0),
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Location_Order_Analysis_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const displayedRows = showAllRows ? sortedRows : sortedRows.slice(0, 50);

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', paddingBottom: '30px' }}>
      {/* ════════ PAGE HEADER ════════ */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '18px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1
              style={{
                margin: '0',
                fontSize: '22px',
                fontWeight: 800,
                color: 'var(--theme-color, #dc2626)',
                letterSpacing: '-0.01em',
              }}
            >
              Location-Order Analysis
            </h1>

            {/* Portal Scope Badge */}
            {portalType === 'admin' && (
              <span
                style={{
                  background: '#fef2f2',
                  color: '#dc2626',
                  border: '1px solid #fecaca',
                  padding: '3px 8px',
                  borderRadius: '12px',
                  fontSize: '11px',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <ShieldCheck size={12} /> Admin (Nationwide)
              </span>
            )}
            {portalType === 'branch' && (
              <span
                style={{
                  background: '#eff6ff',
                  color: '#1d4ed8',
                  border: '1px solid #bfdbfe',
                  padding: '3px 8px',
                  borderRadius: '12px',
                  fontSize: '11px',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <Building2 size={12} /> Branch: {currentBranch?.name || 'Local Hub'}
              </span>
            )}
            {portalType === 'vendor' && (
              <span
                style={{
                  background: '#f0fdf4',
                  color: '#15803d',
                  border: '1px solid #bbf7d0',
                  padding: '3px 8px',
                  borderRadius: '12px',
                  fontSize: '11px',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <Store size={12} /> Vendor Orders Scoped
              </span>
            )}

            {/* Cloudflare D1 Live Badge */}
            <span
              style={{
                background: d1Error ? '#fef2f2' : '#f8fafc',
                color: d1Error ? '#b91c1c' : '#334155',
                border: `1px solid ${d1Error ? '#fecaca' : '#e2e8f0'}`,
                padding: '3px 9px',
                borderRadius: '12px',
                fontSize: '11px',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
              title={
                d1LastSynced
                  ? `Synced from Cloudflare D1 at ${d1LastSynced.toLocaleTimeString()}`
                  : 'Directly connected to Cloudflare D1 SQL database'
              }
            >
              <span
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  background: isD1Loading ? '#eab308' : d1Error ? '#ef4444' : '#22c55e',
                  display: 'inline-block',
                }}
              />
              <Database size={11} color={d1Error ? '#dc2626' : '#0284c7'} />
              <span>
                {isD1Loading
                  ? 'Syncing D1...'
                  : d1Error
                  ? 'D1 Sync Retrying'
                  : d1Data?.source === 'd1'
                  ? `Cloudflare D1 Live${d1LastSynced ? ` · ${d1LastSynced.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}`
                  : 'D1 Connected'}
              </span>
            </span>
          </div>

          <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
            {portalType === 'admin' && 'Live Cloudflare D1 order performance across all delivery locations'}
            {portalType === 'branch' &&
              `Live order delivery performance for ${currentBranch?.name || 'your branch'} network`}
            {portalType === 'vendor' &&
              'Live order trends for your customer shipments across all delivery locations'}
          </p>
        </div>

        {/* Right Actions: Sync D1 + Export Excel */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={fetchD1Report}
            disabled={isD1Loading}
            style={{
              background: '#ffffff',
              border: '1px solid #cbd5e1',
              color: '#334155',
              borderRadius: '6px',
              padding: '8px 14px',
              fontSize: '13px',
              fontWeight: 600,
              cursor: isD1Loading ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
              transition: 'all 0.15s ease',
            }}
            title="Refresh latest order records from Cloudflare D1 database"
          >
            <RefreshCw
              size={14}
              style={{
                animation: isD1Loading ? 'spin 1s linear infinite' : 'none',
              }}
            />
            <span>{isD1Loading ? 'Syncing...' : 'Sync from D1'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            style={{
              background: '#0284c7',
              color: '#ffffff',
              border: 'none',
              borderRadius: '6px',
              padding: '8px 16px',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 1px 3px rgba(2, 132, 199, 0.25)',
            }}
            title="Export report to Excel / CSV spreadsheet"
          >
            <Download size={15} />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {/* D1 Error Notice (only if API call failed) */}
      {d1Error && (
        <div
          style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            borderRadius: '8px',
            padding: '10px 14px',
            marginBottom: '16px',
            fontSize: '12.5px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={15} />
            Could not fetch live D1 analytics ({d1Error}). Showing locally loaded shipments.
          </span>
          <button
            type="button"
            onClick={fetchD1Report}
            style={{
              background: '#dc2626',
              color: '#fff',
              border: 'none',
              borderRadius: '5px',
              padding: '4px 10px',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Retry
          </button>
        </div>
      )}

      {/* ════════ FILTER BAR (DATE RANGE, PROVINCE, LOCATION, APPLY, CLEAR) ════════ */}
      <div
        className="panel"
        style={{
          background: '#ffffff',
          border: '1px solid #eeddd5',
          borderRadius: '10px',
          padding: '16px 20px',
          marginBottom: '18px',
          boxShadow: '0 1px 4px rgba(0,0,0,0.02)',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr)) 100px 100px',
            gap: '14px',
            alignItems: 'flex-end',
          }}
        >
          {/* 1. Date Range Input */}
          <div style={{ position: 'relative' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
              Date Range
            </label>
            <div
              onClick={() => setShowDatePicker(!showDatePicker)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 12px',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                background: '#ffffff',
                cursor: 'pointer',
                fontSize: '13px',
                color: startDate || endDate ? '#0f172a' : '#94a3b8',
              }}
            >
              <span>
                {startDate && endDate
                  ? `${startDate} ~ ${endDate}`
                  : startDate
                  ? `From ${startDate}`
                  : endDate
                  ? `Up to ${endDate}`
                  : dateRangePreset === 'overall'
                  ? 'Select range'
                  : dateRangePreset}
              </span>
              <Calendar size={15} color="#64748b" />
            </div>

            {showDatePicker && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  marginTop: '6px',
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                  padding: '14px',
                  zIndex: 40,
                  minWidth: '280px',
                }}
              >
                <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '8px' }}>
                  Quick Presets
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginBottom: '12px' }}>
                  {['overall', 'today', '7days', '30days'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setDateRangePreset(preset);
                        if (preset === 'overall') {
                          setStartDate('');
                          setEndDate('');
                        } else if (preset === 'today') {
                          const today = new Date().toISOString().slice(0, 10);
                          setStartDate(today);
                          setEndDate(today);
                        } else if (preset === '7days') {
                          const now = new Date();
                          const past = new Date(Date.now() - 7 * 86400000);
                          setStartDate(past.toISOString().slice(0, 10));
                          setEndDate(now.toISOString().slice(0, 10));
                        } else if (preset === '30days') {
                          const now = new Date();
                          const past = new Date(Date.now() - 30 * 86400000);
                          setStartDate(past.toISOString().slice(0, 10));
                          setEndDate(now.toISOString().slice(0, 10));
                        }
                        setShowDatePicker(false);
                      }}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '4px',
                        border: '1px solid #e2e8f0',
                        background: dateRangePreset === preset ? '#fef2f2' : '#f8fafc',
                        color: dateRangePreset === preset ? '#dc2626' : '#334155',
                        fontWeight: dateRangePreset === preset ? 700 : 500,
                        fontSize: '11.5px',
                        cursor: 'pointer',
                        textTransform: 'capitalize',
                      }}
                    >
                      {preset === '7days' ? 'Last 7 Days' : preset === '30days' ? 'Last 30 Days' : preset}
                    </button>
                  ))}
                </div>

                <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '10px' }}>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', marginBottom: '6px' }}>
                    Custom Range
                  </div>
                  <div style={{ display: 'flex', gap: '6px', marginBottom: '8px' }}>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => {
                        setStartDate(e.target.value);
                        setDateRangePreset('custom');
                      }}
                      style={{ padding: '4px 6px', fontSize: '11px', width: '100%', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                    />
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => {
                        setEndDate(e.target.value);
                        setDateRangePreset('custom');
                      }}
                      style={{ padding: '4px 6px', fontSize: '11px', width: '100%', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => setShowDatePicker(false)}
                    style={{ width: '100%', padding: '6px', fontSize: '12px' }}
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 2. Province Dropdown */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
              Province
            </label>
            <select
              value={selectedProvince}
              onChange={(e) => {
                setSelectedProvince(e.target.value);
                setSelectedLocation('');
              }}
              style={{
                width: '100%',
                padding: '8.5px 12px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                fontSize: '13px',
                color: selectedProvince ? '#0f172a' : '#64748b',
              }}
            >
              <option value="">All Provinces</option>
              {Object.keys(NEPAL_PROVINCES).map((prov) => (
                <option key={prov} value={prov}>
                  {prov}
                </option>
              ))}
            </select>
          </div>

          {/* 3. Location Dropdown */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
              Location
            </label>
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              style={{
                width: '100%',
                padding: '8.5px 12px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                fontSize: '13px',
                color: selectedLocation ? '#0f172a' : '#64748b',
              }}
            >
              <option value="">All Locations ({locationOptions.length})</option>
              {locationOptions.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          {/* 4. Apply Button */}
          <div>
            <button
              type="button"
              onClick={handleApplyFilter}
              style={{
                width: '100%',
                background: '#15803d',
                color: '#ffffff',
                border: 'none',
                borderRadius: '6px',
                padding: '9px 12px',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
                boxShadow: '0 1px 3px rgba(21, 128, 61, 0.25)',
              }}
            >
              <Filter size={14} />
              <span>Apply</span>
            </button>
          </div>

          {/* 5. Clear Button */}
          <div>
            <button
              type="button"
              onClick={handleClearFilter}
              style={{
                width: '100%',
                background: 'var(--theme-color, #dc2626)',
                color: '#ffffff',
                border: 'none',
                borderRadius: '6px',
                padding: '9px 12px',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
                boxShadow: '0 1px 3px rgba(220, 38, 38, 0.25)',
              }}
            >
              <RotateCcw size={14} />
              <span>Clear</span>
            </button>
          </div>
        </div>
      </div>

      {/* ════════ LIVE D1 KPI SUMMARY STRIP ════════ */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
          gap: '12px',
          marginBottom: '20px',
        }}
      >
        {[
          {
            label: 'Active Locations',
            value: summaryStats.total_locations,
            sub: selectedProvince ? `${selectedProvince} Province` : 'With D1 Orders',
            icon: <MapPin size={16} color="#dc2626" />,
            iconBg: '#fef2f2',
          },
          {
            label: 'Total Orders',
            value: summaryStats.total_orders,
            sub: formatNpr(summaryStats.total_cod) + ' COD',
            icon: <Package size={16} color="#0284c7" />,
            iconBg: '#eff6ff',
          },
          {
            label: 'Orders Delivered',
            value: summaryStats.total_delivered,
            sub: `${summaryStats.overall_success_rate}% Overall Success`,
            icon: <CheckCircle2 size={16} color="#15803d" />,
            iconBg: '#f0fdf4',
          },
          {
            label: 'In Progress',
            value: summaryStats.total_in_progress,
            sub: 'Active Pipeline',
            icon: <Clock size={16} color="#d97706" />,
            iconBg: '#fffbeb',
          },
          {
            label: 'RTO / Returned',
            value: summaryStats.total_rto,
            sub:
              summaryStats.total_orders > 0
                ? `${Math.round((summaryStats.total_rto / summaryStats.total_orders) * 100)}% Return Rate`
                : '0% Return Rate',
            icon: <AlertTriangle size={16} color="#b91c1c" />,
            iconBg: '#fef2f2',
          },
        ].map((card) => (
          <div
            key={card.label}
            style={{
              background: '#ffffff',
              border: '1px solid #eeddd5',
              borderRadius: '10px',
              padding: '13px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              boxShadow: '0 1px 4px rgba(0,0,0,0.02)',
            }}
          >
            <div>
              <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.02em' }}>
                {card.label}
              </div>
              <div style={{ fontSize: '21px', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>
                {isD1Loading && !d1Data ? '—' : Number(card.value || 0).toLocaleString()}
              </div>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '1px', fontWeight: 500 }}>
                {card.sub}
              </div>
            </div>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '9px',
                background: card.iconBg,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {card.icon}
            </div>
          </div>
        ))}
      </div>

      {/* ════════ TOP 5 PERFORMING LOCATIONS CARD ════════ */}
      <div
        className="panel"
        style={{
          borderRadius: '12px',
          background: '#ffffff',
          border: '1px solid #eeddd5',
          overflow: 'hidden',
          marginBottom: '24px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
        }}
      >
        {/* Banner Header */}
        <div
          style={{
            background: '#15803d',
            padding: '14px 20px',
            color: '#ffffff',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', fontWeight: 800 }}>
              <span>🏆</span>
              <span>Top 5 Performing Locations</span>
            </div>
            <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.88)', marginTop: '2px', fontWeight: 500 }}>
              Live Cloudflare D1 ranking by delivered volume &amp; success rate · Click a location to filter table
            </div>
          </div>
          {selectedLocation && (
            <button
              type="button"
              onClick={() => setSelectedLocation('')}
              style={{
                background: 'rgba(255,255,255,0.18)',
                color: '#ffffff',
                border: '1px solid rgba(255,255,255,0.35)',
                borderRadius: '6px',
                padding: '4px 10px',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Showing: {selectedLocation} ×
            </button>
          )}
        </div>

        {/* Ranked Items (1 to 5) */}
        <div style={{ padding: '6px 0' }}>
          {isD1Loading && !d1Data ? (
            <div style={{ padding: '28px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
              Loading live Top 5 locations from Cloudflare D1...
            </div>
          ) : top5Locations.length === 0 ? (
            <div style={{ padding: '28px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
              No D1 shipment records found matching the selected filters.
            </div>
          ) : (
            top5Locations.map((item, index) => {
              const rank = index + 1;
              const isSelected =
                selectedLocation &&
                selectedLocation.toLowerCase() === String(item.location || '').toLowerCase();
              const badge = getSuccessBadgeColors(item.successRate, item.total);
              return (
                <div
                  key={`${item.location}-${item.province}-${index}`}
                  onClick={() => handleToggleTopLocation(item.location)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleToggleTopLocation(item.location);
                    }
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '13px 22px',
                    borderBottom: index < top5Locations.length - 1 ? '1px solid #f1f5f9' : 'none',
                    background: isSelected ? '#f0fdf4' : '#ffffff',
                    cursor: 'pointer',
                    transition: 'background 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) e.currentTarget.style.background = '#fafaf9';
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) e.currentTarget.style.background = '#ffffff';
                  }}
                  title={isSelected ? 'Click to clear location filter' : `Click to filter table by ${item.location}`}
                >
                  {/* Left: Number circle + Location name + District / Province */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <div
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        background: rank === 1 ? '#15803d' : rank <= 3 ? '#16a34a' : '#22c55e',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '13px',
                        fontWeight: 800,
                        flexShrink: 0,
                      }}
                    >
                      {rank}
                    </div>
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span>{item.location}</span>
                        {isSelected && (
                          <span
                            style={{
                              fontSize: '10.5px',
                              fontWeight: 700,
                              color: '#15803d',
                              background: '#dcfce7',
                              padding: '1px 6px',
                              borderRadius: '9px',
                            }}
                          >
                            Selected
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '1px' }}>
                        {item.district ? `${item.district} · ` : ''}
                        {item.province}
                        {item.province && item.province !== 'Unspecified' ? ' Province' : ''}
                      </div>
                    </div>
                  </div>

                  {/* Right: Success Rate Pill & Live Delivered / Total Orders */}
                  <div style={{ textAlign: 'right' }}>
                    <div
                      style={{
                        display: 'inline-block',
                        background: badge.bg,
                        color: badge.color,
                        padding: '2px 9px',
                        borderRadius: '10px',
                        fontSize: '11.5px',
                        fontWeight: 800,
                        border: `1px solid ${badge.border}`,
                      }}
                    >
                      {item.successRate}%
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '3px', fontWeight: 600 }}>
                      {item.delivered} / {item.total} Delivered
                      {Number(item.rto || 0) > 0 ? (
                        <span style={{ color: '#b91c1c', marginLeft: '6px' }}>· {item.rto} RTO</span>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ════════ LOCATION PERFORMANCE TABLE ════════ */}
      <div
        className="panel"
        style={{
          borderRadius: '12px',
          background: '#ffffff',
          border: '1px solid #eeddd5',
          overflow: 'hidden',
          boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
        }}
      >
        {/* Table Title & Quick Search Bar */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid #f1f5f9',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div>
            <h2 style={{ margin: '0 0 2px', fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
              Location Performance Table
            </h2>
            <div style={{ fontSize: '12px', color: '#64748b' }}>
              Showing {displayedRows.length} of {sortedRows.length} active D1 locations ({summaryStats.total_orders} orders)
            </div>
          </div>

          <div style={{ position: 'relative', minWidth: '250px' }}>
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search location, district, or province..."
              style={{
                width: '100%',
                padding: '7px 12px 7px 32px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '12.5px',
                background: '#ffffff',
              }}
            />
            <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '10px' }} />
          </div>
        </div>

        {/* Responsive Table */}
        <div className="table-responsive">
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1.5px solid #e2e8f0', color: '#475569', fontSize: '12px' }}>
                {[
                  { key: 'location', label: 'Location' },
                  { key: 'province', label: 'Province' },
                  { key: 'total', label: 'Total Orders' },
                  { key: 'delivered', label: 'Orders Delivered' },
                  { key: 'in_progress', label: 'In Progress' },
                  { key: 'successRate', label: 'Success Rate' },
                  { key: 'rto', label: 'RTO' },
                  { key: 'total_cod', label: 'COD Value' },
                ].map((col) => (
                  <th
                    key={col.key}
                    onClick={() => handleSort(col.key)}
                    style={{
                      padding: '12px 16px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      userSelect: 'none',
                      whiteSpace: 'nowrap',
                    }}
                    title={`Sort by ${col.label}`}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      {col.label}
                      {renderSortIcon(col.key)}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isD1Loading && !d1Data ? (
                <tr>
                  <td colSpan="8" style={{ padding: '36px', textAlign: 'center', color: '#64748b' }}>
                    Loading live location performance records from Cloudflare D1...
                  </td>
                </tr>
              ) : displayedRows.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ padding: '36px', textAlign: 'center', color: '#64748b' }}>
                    No matching D1 location performance records found.
                  </td>
                </tr>
              ) : (
                displayedRows.map((row, idx) => {
                  const badge = getSuccessBadgeColors(row.successRate, row.total);
                  return (
                    <tr
                      key={`${row.location}-${row.province}-${idx}`}
                      style={{
                        borderBottom: '1px solid #f1f5f9',
                        transition: 'background 0.15s ease',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = '#fafaf9')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = '#ffffff')}
                    >
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{row.location}</div>
                        {row.district ? (
                          <div style={{ fontSize: '11px', color: '#64748b' }}>{row.district}</div>
                        ) : null}
                      </td>
                      <td style={{ padding: '12px 16px', color: '#475569' }}>
                        {row.province}
                      </td>
                      <td style={{ padding: '12px 16px', fontWeight: 700, color: '#0f172a' }}>
                        {Number(row.total || 0).toLocaleString()}
                      </td>
                      <td style={{ padding: '12px 16px', fontWeight: 700, color: '#15803d' }}>
                        {Number(row.delivered || 0).toLocaleString()}
                      </td>
                      <td style={{ padding: '12px 16px', fontWeight: 600, color: '#b45309' }}>
                        {Number(row.in_progress || 0).toLocaleString()}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span
                            style={{
                              display: 'inline-block',
                              background: badge.bg,
                              color: badge.color,
                              padding: '2px 8px',
                              borderRadius: '10px',
                              fontSize: '11px',
                              fontWeight: 800,
                              border: `1px solid ${badge.border}`,
                              minWidth: '44px',
                              textAlign: 'center',
                            }}
                          >
                            {row.successRate}%
                          </span>
                          <div
                            style={{
                              width: '56px',
                              height: '6px',
                              background: '#e2e8f0',
                              borderRadius: '999px',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                width: `${Math.min(100, Math.max(0, Number(row.successRate || 0)))}%`,
                                height: '100%',
                                background: badge.color,
                                borderRadius: '999px',
                              }}
                            />
                          </div>
                        </div>
                      </td>
                      <td
                        style={{
                          padding: '12px 16px',
                          color: Number(row.rto || 0) > 0 ? '#b91c1c' : '#64748b',
                          fontWeight: Number(row.rto || 0) > 0 ? 700 : 500,
                        }}
                      >
                        {Number(row.rto || 0).toLocaleString()}
                      </td>
                      <td style={{ padding: '12px 16px', fontWeight: 600, color: '#334155', whiteSpace: 'nowrap' }}>
                        {formatNpr(row.total_cod)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {sortedRows.length > 50 && (
          <div
            style={{
              padding: '12px 20px',
              borderTop: '1px solid #f1f5f9',
              fontSize: '12px',
              color: '#64748b',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <span>
              Displaying {displayedRows.length} of {sortedRows.length} locations.
            </span>
            <button
              type="button"
              onClick={() => setShowAllRows((prev) => !prev)}
              style={{
                background: '#f8fafc',
                border: '1px solid #cbd5e1',
                color: '#0f172a',
                borderRadius: '6px',
                padding: '5px 12px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {showAllRows ? 'Show First 50' : `Show All (${sortedRows.length})`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
