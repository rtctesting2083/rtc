import React, { useState, useMemo, useEffect } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import { Download, Wallet } from 'lucide-react';
import { useCompany } from '../../context/CompanyContext';
import { StatStrip } from '../../components/common/StatStrip';
import { StatusPill } from '../../components/common/StatusPill';
import { fmtMoney, fmtDate } from '../../utils/helpers';
import { SearchableSelect } from '../../components/common/SearchableSelect';
import { d1Api } from '../../utils/d1Api';

export function BranchShipmentReportPage() {
  const { currentBranch } = useOutletContext();
  const navigate = useNavigate();
  const { company, shipments, couriers, findCustomer, findCourier } = useCompany();

  const branchId = Number(currentBranch?.id || 0);
  const companyId = Number(company?.id || currentBranch?.company_id || 1);

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [riderFilter, setRiderFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Live D1 Earnings Reconciliation Map (tracking_number / shipment id -> ledger net & expected commission)
  const [earningsByShipId, setEarningsByShipId] = useState({});
  const [earningsByTracking, setEarningsByTracking] = useState({});

  useEffect(() => {
    if (!branchId) return;
    let mounted = true;
    d1Api
      .getBranchEarningsReport(branchId, companyId)
      .then((res) => {
        if (!mounted || !res?.success) return;
        const byId = {};
        const byTrk = {};
        (res.rows || []).forEach((r) => {
          byId[Number(r.id)] = r;
          if (r.tracking_number) byTrk[String(r.tracking_number).trim()] = r;
        });
        setEarningsByShipId(byId);
        setEarningsByTracking(byTrk);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [branchId, companyId]);

  const branchShipments = useMemo(() => {
    return (shipments || []).filter((s) => {
      if (!s || s.deleted_at) return false;
      const isOrigin = Number(s.branch_id) === branchId;
      const isDest = Number(s.destination_branch_id) === branchId;
      const isCurr = Number(s.current_branch_id) === branchId;
      if (!isOrigin && !isDest && !isCurr) return false;

      if (roleFilter) {
        if (roleFilter === 'origin' && !isOrigin) return false;
        if (roleFilter === 'destination' && !isDest) return false;
        if (roleFilter === 'transit' && (isOrigin || isDest || !isCurr)) return false;
      }

      if (dateFrom) {
        const d = String(s.created_at || '').slice(0, 10);
        if (d && d < dateFrom) return false;
      }
      if (dateTo) {
        const d = String(s.created_at || '').slice(0, 10);
        if (d && d > dateTo) return false;
      }

      if (searchQuery && searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const trk = String(s.tracking_number || '').toLowerCase();
        const sId = String(s.id || '').toLowerCase();
        const refId = String(s.vendor_reference_id || '').toLowerCase();
        const recName = String(s.receiver_name || '').toLowerCase();
        const recPhone = String(s.receiver_phone || '').toLowerCase();
        if (!trk.includes(q) && !sId.includes(q) && !refId.includes(q) && !recName.includes(q) && !recPhone.includes(q)) {
          return false;
        }
      }
      if (typeFilter) {
        const isVendor = s.client_type === 'vendor' || !!s.customer_id;
        if (typeFilter === 'vendor' && !isVendor) return false;
        if (typeFilter === 'walk_in' && isVendor) return false;
      }
      if (statusFilter && String(s.status || '').toLowerCase() !== statusFilter) return false;
      if (riderFilter && Number(s.courier_id) !== Number(riderFilter)) return false;
      return true;
    });
  }, [shipments, branchId, roleFilter, dateFrom, dateTo, searchQuery, typeFilter, statusFilter, riderFilter]);

  const deliveredShipments = branchShipments.filter((s) => String(s.status || '').toLowerCase() === 'delivered');
  const delivered = deliveredShipments.length;
  const failed = branchShipments.filter((s) =>
    ['failed', 'returned', 'cancelled', 'rto'].includes(String(s.status || '').toLowerCase())
  ).length;
  const vendorCount = branchShipments.filter((s) => s.client_type === 'vendor' || !!s.customer_id).length;
  const walkInCount = branchShipments.length - vendorCount;
  const revenue = branchShipments.reduce((sum, s) => sum + (Number(s.delivery_fee) || 0), 0);
  const deliveredCod = deliveredShipments.reduce((sum, s) => sum + (Number(s.cod_amount) || 0), 0);
  const branchEarnedTotal = branchShipments.reduce((sum, s) => {
    const rec = earningsByShipId[Number(s.id)] || earningsByTracking[String(s.tracking_number || '').trim()];
    return sum + Number(rec?.ledger_net || 0);
  }, 0);

  const stats = [
    { label: 'Branch Shipments', value: branchShipments.length, accent: true },
    { label: 'Walk-in / Vendor', value: `${walkInCount} / ${vendorCount}` },
    { label: 'Delivered', value: delivered },
    { label: 'Failed / Returned', value: failed, danger: failed > 0 },
    { label: 'Delivered COD', value: fmtMoney(deliveredCod) },
    { label: 'Delivery Fees', value: fmtMoney(revenue) },
    { label: 'Wallet Earnings (D1)', value: fmtMoney(branchEarnedTotal) },
  ];

  const branchRiders = (couriers || []).filter(
    (c) => Number(c.branch_id) === branchId
  );

  const typeFilterOptions = useMemo(() => [
    { value: '', label: 'All Types' },
    { value: 'walk_in', label: 'Walk-in Customers' },
    { value: 'vendor', label: 'Vendors' },
  ], []);

  const roleFilterOptions = useMemo(() => [
    { value: '', label: 'All Roles' },
    { value: 'origin', label: 'Origin / Booked' },
    { value: 'destination', label: 'Destination / Delivery' },
    { value: 'transit', label: 'Transit Only' },
  ], []);

  const statusFilterOptions = useMemo(() => [
    { value: '', label: 'All statuses' },
    { value: 'delivered', label: 'Delivered' },
    { value: 'out_for_delivery', label: 'Out for Delivery' },
    { value: 'in_transit', label: 'In Transit' },
    { value: 'picked_up', label: 'Picked Up' },
    { value: 'assigned', label: 'Assigned' },
    { value: 'pending', label: 'Pending' },
    { value: 'failed', label: 'Failed' },
    { value: 'returned', label: 'Returned' },
    { value: 'cancelled', label: 'Cancelled' },
  ], []);

  const riderFilterOptions = useMemo(() => [
    { value: '', label: 'All riders' },
    ...branchRiders.map((r) => ({
      value: String(r.id),
      label: r.name,
      subtext: r.phone ? `(${r.phone})` : null,
    })),
  ], [branchRiders]);

  const handleExportCsv = () => {
    if (!branchShipments.length) return;
    const headers = [
      'Tracking #',
      'Role',
      'Type',
      'Booked Date',
      'Sender / Vendor',
      'Receiver',
      'Rider',
      'Status',
      'COD (NPR)',
      'Delivery Fee (NPR)',
      'Wallet Earning (NPR)',
    ];
    const rows = branchShipments.map((s) => {
      const cust = findCustomer(s.customer_id);
      const rider = s.courier_id ? findCourier(s.courier_id) : null;
      const isVendor = s.client_type === 'vendor' || !!s.customer_id;
      const isOrigin = Number(s.branch_id) === branchId;
      const isDest = Number(s.destination_branch_id) === branchId;
      const roleLabel = isOrigin && isDest ? 'Origin & Dest' : isOrigin ? 'Origin' : isDest ? 'Destination' : 'Transit';
      const rec = earningsByShipId[Number(s.id)] || earningsByTracking[String(s.tracking_number || '').trim()];
      return [
        `"${String(s.tracking_number || '').replace(/"/g, '""')}"`,
        `"${roleLabel}"`,
        isVendor ? 'Vendor' : 'Walk-in',
        `"${String(s.created_at || '').slice(0, 19)}"`,
        `"${String(cust?.name || s.sender_name || '').replace(/"/g, '""')}"`,
        `"${String(s.receiver_name || '').replace(/"/g, '""')}"`,
        `"${String(rider?.name || '').replace(/"/g, '""')}"`,
        `"${String(s.status || '')}"`,
        Number(s.cod_amount || 0),
        Number(s.delivery_fee || 0),
        Number(rec?.ledger_net || 0),
      ];
    });
    const blob = new Blob(['\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Branch_Shipment_Report_${currentBranch.branch_code || branchId}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div>
      <div className="view-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <h1>{currentBranch.name} — Shipment Report</h1>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => navigate('/branch/commission-wallet')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 12px',
              borderRadius: '7px',
              border: '1px solid #bbf7d0',
              background: '#f0fdf4',
              color: '#15803d',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <Wallet size={14} />
            <span>Wallets &amp; Earnings</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!branchShipments.length}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 12px',
              borderRadius: '7px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#0f172a',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: branchShipments.length ? 'pointer' : 'not-allowed',
            }}
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="filters" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          type="text"
          placeholder="🔍 Waybill / Tracking # / Order ID..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{
            height: '34px',
            padding: '0 10px',
            borderRadius: '6px',
            border: '1px solid #cbd5e1',
            fontSize: '12px',
            minWidth: '210px',
            outline: 'none',
          }}
        />
        <SearchableSelect
          value={roleFilter}
          onChange={(val) => setRoleFilter(val || '')}
          options={roleFilterOptions}
          placeholder="All Roles"
          searchPlaceholder="Search role..."
          height="34px"
          minDropdownWidth="160px"
        />
        <SearchableSelect
          value={typeFilter}
          onChange={(val) => setTypeFilter(val || '')}
          options={typeFilterOptions}
          placeholder="All Types"
          searchPlaceholder="Search type..."
          height="34px"
          minDropdownWidth="150px"
        />
        <SearchableSelect
          value={statusFilter}
          onChange={(val) => setStatusFilter(val || '')}
          options={statusFilterOptions}
          placeholder="All statuses"
          searchPlaceholder="Search status..."
          height="34px"
          minDropdownWidth="160px"
        />
        <SearchableSelect
          value={riderFilter}
          onChange={(val) => setRiderFilter(val || '')}
          options={riderFilterOptions}
          placeholder="All riders"
          searchPlaceholder="Search rider..."
          height="34px"
          minDropdownWidth="165px"
        />
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          aria-label="From date"
          style={{ height: '34px', padding: '0 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px' }}
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          aria-label="To date"
          style={{ height: '34px', padding: '0 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px' }}
        />
      </div>

      <StatStrip stats={stats} />

      <div className="table-responsive">
        <table>
          <thead>
            <tr>
              <th>Tracking #</th>
              <th>Role</th>
              <th>Type</th>
              <th>Booked</th>
              <th>Sender / Vendor</th>
              <th>Receiver</th>
              <th>Rider</th>
              <th>Status</th>
              <th>COD</th>
              <th>Fee</th>
              <th>Branch Earning</th>
            </tr>
          </thead>
          <tbody>
            {branchShipments.map((s) => {
              const cust = findCustomer(s.customer_id);
              const rider = s.courier_id ? findCourier(s.courier_id) : null;
              const isVendor = s.client_type === 'vendor' || !!s.customer_id;
              const isOrigin = Number(s.branch_id) === branchId;
              const isDest = Number(s.destination_branch_id) === branchId;
              const roleLabel = isOrigin && isDest ? 'Origin & Dest' : isOrigin ? 'Origin' : isDest ? 'Destination' : 'Transit';
              const roleBg = isOrigin && isDest ? '#f5f3ff' : isOrigin ? '#eff6ff' : isDest ? '#f0fdf4' : '#fffbeb';
              const roleColor = isOrigin && isDest ? '#6d28d9' : isOrigin ? '#1d4ed8' : isDest ? '#15803d' : '#b45309';
              const rec = earningsByShipId[Number(s.id)] || earningsByTracking[String(s.tracking_number || '').trim()];
              const earnedAmt = Number(rec?.ledger_net || 0);
              const expectedAmt = Number(rec?.expected_commission || 0);

              return (
                <tr key={s.id}>
                  <td className="mono">{s.tracking_number}</td>
                  <td>
                    <span
                      style={{
                        display: 'inline-block',
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '12px',
                        background: roleBg,
                        color: roleColor,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {roleLabel}
                    </span>
                  </td>
                  <td>
                    {isVendor ? (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '11px',
                          fontWeight: '600',
                          padding: '2px 8px',
                          borderRadius: '12px',
                          background: 'rgba(59, 130, 246, 0.12)',
                          color: '#2563eb',
                          border: '1px solid rgba(59, 130, 246, 0.25)',
                        }}
                      >
                        🏢 Vendor
                      </span>
                    ) : (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '11px',
                          fontWeight: '600',
                          padding: '2px 8px',
                          borderRadius: '12px',
                          background: 'rgba(16, 185, 129, 0.12)',
                          color: '#059669',
                          border: '1px solid rgba(16, 185, 129, 0.25)',
                        }}
                      >
                        🚶 Walk-in
                      </span>
                    )}
                  </td>
                  <td>{fmtDate(s.created_at)}</td>
                  <td>{cust?.name || s.sender_name}</td>
                  <td>{s.receiver_name}</td>
                  <td>{rider ? rider.name : '—'}</td>
                  <td><StatusPill status={s.status} liveLabel={s.live_tracking_status} liveHub={s.live_tracking_hub} /></td>
                  <td>{fmtMoney(s.cod_amount)}</td>
                  <td>{fmtMoney(s.delivery_fee)}</td>
                  <td>
                    <div style={{ fontWeight: 700, color: earnedAmt > 0 ? '#15803d' : '#64748b' }}>
                      {fmtMoney(earnedAmt)}
                    </div>
                    {expectedAmt > 0 && earnedAmt === 0 && (
                      <div style={{ fontSize: '10.5px', color: '#b45309', fontWeight: 600 }}>
                        Pending sync ({fmtMoney(expectedAmt)})
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
            {branchShipments.length === 0 && (
              <tr>
                <td colSpan="11" className="table-empty">
                  No shipments found matching criteria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
