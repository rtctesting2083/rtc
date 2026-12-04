import React, { useState, useEffect, useMemo } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import {
  Package,
  CheckCircle2,
  Truck,
  Building2,
  Clock,
  Banknote,
  Plus,
  Bike,
  Users,
  Inbox,
  Search,
  Bell,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Wallet,
} from 'lucide-react';
import { useCompany } from '../../context/CompanyContext';
import { useModal } from '../../context/ModalContext';
import { StatusPill } from '../../components/common/StatusPill';
import { ShipmentDetailModal } from '../../components/common/ShipmentDetailModal';
import { NoticeDetailModal } from '../../components/common/NoticeDetailModal';
import { AssignRiderModal } from '../../components/company/AssignRiderModal';
import { NewShipmentModal } from '../../components/company/NewShipmentModal';
import { RiderFormModal } from '../../components/company/RiderFormModal';
import { VendorFormModal } from '../../components/company/VendorFormModal';
import { isToday, awaitingReceiptConfirmation, fmtDate } from '../../utils/helpers';
import { ADVANCE_TO } from '../../utils/constants';
import { d1Api } from '../../utils/d1Api';

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export function BranchOverviewPage() {
  const { currentBranch, staffUser } = useOutletContext();
  const { company, shipments = [], couriers = [], updateShipmentStatus } = useCompany();
  const { openModal, closeModal } = useModal();
  const navigate = useNavigate();

  const [period, setPeriod] = useState('Today');
  const [branchNotices, setBranchNotices] = useState([]);
  const [noticeIdx, setNoticeIdx] = useState(0);
  const [walletBalance, setWalletBalance] = useState(null);

  // Fetch live Branch Operational Wallet Balance from Cloudflare D1
  useEffect(() => {
    if (!currentBranch?.id) return;
    let mounted = true;
    const companyId = Number(company?.id || currentBranch?.company_id || 1);
    d1Api
      .getBranchThreeBucketWallet(currentBranch.id, companyId)
      .then((res) => {
        if (!mounted) return;
        const bal = Number(res?.wallet?.operational_wallet_balance ?? 0);
        setWalletBalance(Number.isFinite(bal) ? bal : 0);
      })
      .catch(() => {
        if (mounted) setWalletBalance(0);
      });
    return () => {
      mounted = false;
    };
  }, [currentBranch?.id, currentBranch?.company_id, company?.id]);

  // Fetch published admin notices targeted to branches (or 'all') from Cloudflare D1
  useEffect(() => {
    let mounted = true;
    const companyId = Number(company?.id || currentBranch?.company_id || 1);
    d1Api
      .getNotices(companyId, 'branch', 'published')
      .then((rows) => {
        if (!mounted) return;
        const list = Array.isArray(rows) ? rows : [];
        const nowMs = Date.now();
        const active = list
          .filter((n) => {
            if (!n || (n.status && String(n.status).toLowerCase() !== 'published')) return false;
            if (n.valid_until) {
              const raw = String(n.valid_until).trim();
              const exp = /^\d{4}-\d{2}-\d{2}$/.test(raw)
                ? new Date(`${raw}T23:59:59+05:45`)
                : new Date(raw);
              if (!isNaN(exp.getTime()) && exp.getTime() < nowMs) return false;
            }
            return true;
          })
          .sort((a, b) => {
            const rank = (p) => (p === 'urgent' ? 0 : p === 'important' ? 1 : 2);
            const rDiff = rank(a.priority) - rank(b.priority);
            if (rDiff !== 0) return rDiff;
            return Number(b.id || 0) - Number(a.id || 0);
          });
        setBranchNotices(active);
        setNoticeIdx(0);
      })
      .catch(() => {
        if (mounted) setBranchNotices([]);
      });
    return () => {
      mounted = false;
    };
  }, [company?.id, currentBranch?.company_id]);

  const activeNotice = useMemo(() => {
    if (!branchNotices.length) return null;
    return branchNotices[noticeIdx % branchNotices.length] || branchNotices[0];
  }, [branchNotices, noticeIdx]);

  const handleOpenNoticeModal = (notice) => {
    if (!notice) return;
    openModal(
      `Announcement #${notice.id}`,
      <NoticeDetailModal notice={notice} onClose={closeModal} />,
      'wide'
    );
  };

  const greeting = getTimeGreeting();
  const managerName = staffUser ? staffUser.name : `${currentBranch.name} Manager`;

  // Filter branch shipments
  const branchShipments = shipments.filter(
    (s) => s.branch_id === currentBranch.id || s.current_branch_id === currentBranch.id
  );

  const totalActive = branchShipments.filter(
    (s) => !['delivered', 'cancelled', 'returned'].includes(s.status)
  ).length;

  const deliveredTotal = branchShipments.filter((s) => s.status === 'delivered').length;
  const deliveredToday = branchShipments.filter(
    (s) => s.status === 'delivered' && isToday(s.delivered_at)
  ).length;

  const outForDelivery = branchShipments.filter((s) => s.status === 'out_for_delivery').length;
  const inHub = branchShipments.filter(
    (s) => s.current_branch_id === currentBranch.id && s.status !== 'delivered'
  ).length;
  const pendingAssign = branchShipments.filter(
    (s) => s.current_branch_id === currentBranch.id && s.status === 'pending'
  ).length;

  const branchRiders = couriers.filter(
    (c) => c.branch_id === currentBranch.id || !c.branch_id
  );

  const attentionList = branchShipments.filter(
    (s) =>
      (s.current_branch_id === currentBranch.id && s.status === 'pending') ||
      awaitingReceiptConfirmation(s) ||
      (s.current_branch_id === currentBranch.id && s.status === 'failed')
  );

  // Revenue / COD collected
  const codCollected = branchShipments
    .filter((s) => s.status === 'delivered')
    .reduce((sum, s) => sum + (Number(s.cod_amount) || 0), 0);

  const handleOpenDetail = (shipment) => {
    openModal(
      `Shipment ${shipment.tracking_number}`,
      <ShipmentDetailModal shipment={shipment} onClose={closeModal} />,
      'xxwide',
      { hideHeader: true }
    );
  };

  const handleAssignRider = (shipment) => {
    openModal('Assign Rider', <AssignRiderModal shipmentIds={[shipment.id]} branchId={currentBranch.id} />);
  };

  const handleAdvance = (shipment) => {
    const next = ADVANCE_TO[shipment.status];
    if (next) {
      updateShipmentStatus(shipment.id, next, `Advanced to ${next.replace(/_/g, ' ')}`);
    }
  };

  const handleOpenAddRider = () => {
    openModal(
      `Register New Rider — ${currentBranch.name}`,
      <RiderFormModal defaultBranchId={currentBranch.id} lockedBranch={true} />
    );
  };

  const handleOpenAddVendor = () => {
    openModal(
      `Register Vendor (${currentBranch.name})`,
      <VendorFormModal defaultBranchId={currentBranch.id} lockedBranch={true} />,
      'wide'
    );
  };

  return (
    <div>
      {/* ── 1. Greeting Hero Banner (or Admin Notice when published for Branch) & Branch Card ── */}
      <div className="admin-hero-row">
        {activeNotice ? (
          <div
            className="admin-greeting-banner"
            onClick={() => handleOpenNoticeModal(activeNotice)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleOpenNoticeModal(activeNotice);
              }
            }}
            style={{ cursor: 'pointer' }}
            title="Click to read full notice"
          >
            <div className="admin-greeting-left" style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '3px 9px',
                    borderRadius: '999px',
                    fontSize: '11px',
                    fontWeight: 800,
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                    background:
                      activeNotice.priority === 'urgent'
                        ? '#fef08a'
                        : activeNotice.priority === 'important'
                          ? '#fed7aa'
                          : 'rgba(255, 255, 255, 0.2)',
                    color:
                      activeNotice.priority === 'urgent' || activeNotice.priority === 'important'
                        ? '#7c2d12'
                        : '#ffffff',
                  }}
                >
                  {activeNotice.priority === 'urgent' ? <AlertTriangle size={12} /> : <Bell size={12} />}
                  {activeNotice.priority === 'urgent'
                    ? 'Urgent Notice'
                    : activeNotice.priority === 'important'
                      ? 'Important Notice'
                      : 'Admin Notice'}
                </span>
                <span style={{ fontSize: '11.5px', opacity: 0.9, fontWeight: 600 }}>
                  {fmtDate(activeNotice.created_at)}
                  {activeNotice.created_by ? ` · ${activeNotice.created_by}` : ''}
                </span>
              </div>

              <h2
                style={{
                  margin: '0 0 4px 0',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  display: '-webkit-box',
                  WebkitLineClamp: 1,
                  WebkitBoxOrient: 'vertical',
                }}
              >
                {activeNotice.title}
              </h2>
              <p
                style={{
                  margin: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  lineHeight: 1.45,
                }}
              >
                {activeNotice.content}
              </p>
            </div>

            <div
              className="admin-greeting-right"
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-end',
                justifyContent: 'center',
                gap: '8px',
                fontStyle: 'normal',
                flexShrink: 0,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => handleOpenNoticeModal(activeNotice)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 13px',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.35)',
                  background: 'rgba(255, 255, 255, 0.16)',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                <Eye size={13} />
                <span>Read Notice</span>
              </button>

              {branchNotices.length > 1 && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    type="button"
                    aria-label="Previous notice"
                    onClick={() => setNoticeIdx((i) => (i - 1 + branchNotices.length) % branchNotices.length)}
                    style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: '6px',
                      border: '1px solid rgba(255, 255, 255, 0.3)',
                      background: 'rgba(0, 0, 0, 0.2)',
                      color: '#ffffff',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#ffffff' }}>
                    {(noticeIdx % branchNotices.length) + 1} / {branchNotices.length}
                  </span>
                  <button
                    type="button"
                    aria-label="Next notice"
                    onClick={() => setNoticeIdx((i) => (i + 1) % branchNotices.length)}
                    style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: '6px',
                      border: '1px solid rgba(255, 255, 255, 0.3)',
                      background: 'rgba(0, 0, 0, 0.2)',
                      color: '#ffffff',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="admin-greeting-banner">
            <div className="admin-greeting-left">
              <h2>{greeting}, {managerName}! 👋</h2>
              <p>Welcome to {currentBranch.name} Hub · Managing local dispatches & final-mile deliveries.</p>
            </div>
            <div className="admin-greeting-right">
              "Every package delivered with speed and care."
              <br />
              <span style={{ fontWeight: 600 }}>— {currentBranch.name}</span>
            </div>
          </div>
        )}

        <div
          onClick={() => navigate('/branch/commission-wallet')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              navigate('/branch/commission-wallet');
            }
          }}
          style={{
            background: 'linear-gradient(135deg, #0f172a 0%, #18181b 56%, #991b1b 100%)',
            border: '1px solid rgba(220, 38, 38, 0.45)',
            borderRadius: 'var(--admin-radius-lg, 14px)',
            padding: '16px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            boxShadow: '0 6px 18px rgba(17, 24, 39, 0.22)',
            cursor: 'pointer',
            transition: 'transform 0.15s ease, box-shadow 0.15s ease',
          }}
          title="Click to open Wallets & Earnings"
        >
          <div
            style={{
              width: '46px',
              height: '46px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
              border: '1px solid rgba(254, 202, 202, 0.28)',
              boxShadow: '0 4px 12px rgba(220, 38, 38, 0.42)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Wallet size={22} color="#ffffff" strokeWidth={2.2} />
          </div>
          <div style={{ minWidth: 0 }}>
            <p
              style={{
                margin: 0,
                fontSize: '11px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: '#fca5a5',
              }}
            >
              Wallet Balance
            </p>
            <h4
              style={{
                margin: '3px 0 4px',
                fontSize: '21px',
                fontWeight: 800,
                color: '#ffffff',
                letterSpacing: '-0.02em',
                fontVariantNumeric: 'tabular-nums',
                whiteSpace: 'nowrap',
              }}
            >
              {walletBalance === null
                ? 'Loading...'
                : `NPR ${walletBalance.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`}
            </h4>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '2px 9px',
                borderRadius: '999px',
                background: 'rgba(220, 38, 38, 0.28)',
                border: '1px solid rgba(248, 113, 113, 0.4)',
                fontSize: '11px',
                fontWeight: 700,
                color: '#ffffff',
              }}
            >
              Manage &amp; Load Wallet →
            </span>
          </div>
        </div>
      </div>

      {/* ── 2. Top Metric Cards ── */}
      <div className="admin-metrics-grid">
        <div className="admin-metric-card mint">
          <div className="admin-metric-top">
            <span className="admin-metric-icon"><Package size={18} strokeWidth={2.2} /></span>
          </div>
          <div>
            <div className="admin-metric-value">{branchShipments.length}</div>
            <div className="admin-metric-label">Total Branch Shipments</div>
            <div className="admin-metric-sub green">{deliveredTotal} delivered</div>
          </div>
        </div>

        <div className="admin-metric-card mint">
          <div className="admin-metric-top">
            <span className="admin-metric-icon"><CheckCircle2 size={18} strokeWidth={2.2} /></span>
          </div>
          <div>
            <div className="admin-metric-value">{deliveredToday}</div>
            <div className="admin-metric-label">Delivered Today</div>
            <div className="admin-metric-sub green">Today's deliveries</div>
          </div>
        </div>

        <div className="admin-metric-card amber">
          <div className="admin-metric-top">
            <span className="admin-metric-icon"><Truck size={18} strokeWidth={2.2} /></span>
          </div>
          <div>
            <div className="admin-metric-value">{outForDelivery}</div>
            <div className="admin-metric-label">Out for Delivery</div>
            <div className="admin-metric-sub amber">Riders on delivery</div>
          </div>
        </div>

        <div className="admin-metric-card yellow">
          <div className="admin-metric-top">
            <span className="admin-metric-icon"><Building2 size={18} strokeWidth={2.2} /></span>
          </div>
          <div>
            <div className="admin-metric-value">{inHub}</div>
            <div className="admin-metric-label">Parcels In Hub</div>
            <div className="admin-metric-sub gray">Ready at branch</div>
          </div>
        </div>

        <div className="admin-metric-card rose">
          <div className="admin-metric-top">
            <span className="admin-metric-icon"><Clock size={18} strokeWidth={2.2} /></span>
          </div>
          <div>
            <div className="admin-metric-value">{pendingAssign}</div>
            <div className="admin-metric-label">Pending Assign</div>
            <div className="admin-metric-sub red">Needs rider</div>
          </div>
        </div>

        <div className="admin-metric-card sky">
          <div className="admin-metric-top">
            <span className="admin-metric-icon"><Banknote size={18} strokeWidth={2.2} /></span>
          </div>
          <div>
            <div className="admin-metric-value" style={{ fontSize: '18px' }}>
              NPR {codCollected.toFixed(2)}
            </div>
            <div className="admin-metric-label">COD Collected</div>
            <div className="admin-metric-sub green">Ready for settlement</div>
          </div>
        </div>
      </div>

      {/* ── 3. Quick Actions & Status ── */}
      <div className="admin-two-col-row">
        {/* Quick Actions */}
        <div className="admin-card">
          <div className="admin-card-head">
            <h3 className="admin-card-title">Hub Quick Actions</h3>
          </div>

          <div className="admin-quick-actions-grid">
            <div
              className="admin-action-btn"
              onClick={() => navigate('/branch/orders/create')}
            >
              <span className="admin-action-icon"><Plus size={18} strokeWidth={2.5} /></span>
              <span>Create New Order</span>
            </div>
            <div
              className="admin-action-btn"
              onClick={handleOpenAddRider}
            >
              <span className="admin-action-icon"><Bike size={18} strokeWidth={2.2} /></span>
              <span>Register Rider</span>
            </div>
            <div
              className="admin-action-btn"
              onClick={handleOpenAddVendor}
            >
              <span className="admin-action-icon"><Users size={18} strokeWidth={2.2} /></span>
              <span>Register Vendor</span>
            </div>
            <div
              className="admin-action-btn"
              onClick={() => navigate('/branch/received-shipments')}
            >
              <span className="admin-action-icon"><Inbox size={18} strokeWidth={2.2} /></span>
              <span>Receive Incoming</span>
            </div>
            <div
              className="admin-action-btn"
              onClick={() => navigate('/branch/cod-settlement')}
            >
              <span className="admin-action-icon"><Banknote size={18} strokeWidth={2.2} /></span>
              <span>COD Settlement</span>
            </div>
            <div
              className="admin-action-btn"
              onClick={() => navigate('/branch/track')}
            >
              <span className="admin-action-icon"><Search size={18} strokeWidth={2.2} /></span>
              <span>Scan / Track</span>
            </div>
          </div>
        </div>

        {/* Branch Team & Hub Summary */}
        <div className="admin-card">
          <div className="admin-card-head">
            <h3 className="admin-card-title">Branch Team & Riders</h3>
            <span
              className="admin-card-link"
              onClick={() => navigate('/branch/riders')}
            >
              Manage Riders →
            </span>
          </div>

          <div className="admin-network-stats-row" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            <div className="admin-network-stat-box">
              <div className="admin-network-icon"><Bike size={18} strokeWidth={2.2} /></div>
              <div className="admin-network-val">{branchRiders.length}</div>
              <div className="admin-network-lbl">Riders</div>
            </div>
            <div className="admin-network-stat-box">
              <div className="admin-network-icon"><Package size={18} strokeWidth={2.2} /></div>
              <div className="admin-network-val">{totalActive}</div>
              <div className="admin-network-lbl">Active Parcels</div>
            </div>
            <div className="admin-network-stat-box">
              <div className="admin-network-icon"><CheckCircle2 size={18} strokeWidth={2.2} /></div>
              <div className="admin-network-val">{deliveredToday}</div>
              <div className="admin-network-lbl">Delivered Today</div>
            </div>
          </div>

          <div style={{ marginTop: '14px', fontSize: '12px', color: '#6b7280' }}>
            Hub Address: <b>{currentBranch.province || ''}, {currentBranch.district || ''}</b>
            <br />
            Phone: <b>{currentBranch.phone || '071-000000'}</b>
          </div>
        </div>
      </div>

      {/* ── 4. Shipments Needing Attention Table ── */}
      <div className="admin-card" style={{ marginTop: '20px' }}>
        <div className="admin-card-head">
          <h3 className="admin-card-title">
            Shipments needing attention ({attentionList.length})
          </h3>
          <span
            className="admin-card-link"
            onClick={() => navigate('/branch/shipments')}
          >
            View all →
          </span>
        </div>

        {attentionList.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px 0', color: '#6b7280', fontSize: '13px' }}>
            All clear — no shipments currently need immediate action in this hub.
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-attention-table">
              <thead>
                <tr>
                  <th>TRACKING #</th>
                  <th>RECEIVER</th>
                  <th>STATUS</th>
                  <th>FLAG / NOTICE</th>
                  <th>BOOKED</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {attentionList.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <span
                        className="admin-tracking-link"
                        onClick={() => handleOpenDetail(s)}
                      >
                        {s.tracking_number}
                      </span>
                    </td>
                    <td>
                      <div><b>{s.receiver_name}</b></div>
                      <div style={{ fontSize: '11px', color: '#6b7280' }}>{s.receiver_phone}</div>
                    </td>
                    <td>
                      <StatusPill status={s.status} />
                    </td>
                    <td>
                      {awaitingReceiptConfirmation(s) ? (
                        <span style={{ color: '#d97706', fontWeight: 600, fontSize: '11px' }}>
                          Awaiting destination receipt
                        </span>
                      ) : s.status === 'failed' ? (
                        <span style={{ color: 'var(--theme-color, #dc2626)', fontWeight: 600, fontSize: '11px' }}>
                          Delivery failed
                        </span>
                      ) : s.status === 'pending' ? (
                        <span style={{ color: '#ca8a04', fontWeight: 600, fontSize: '11px' }}>
                          Unassigned
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td style={{ color: '#6b7280' }}>{fmtDate(s.created_at)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        {s.status === 'pending' && (
                          <button
                            type="button"
                            className="btn-primary"
                            style={{ padding: '4px 10px', fontSize: '11.5px' }}
                            onClick={() => handleAssignRider(s)}
                          >
                            Assign Rider
                          </button>
                        )}
                        {ADVANCE_TO[s.status] && (
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ padding: '4px 10px', fontSize: '11.5px' }}
                            onClick={() => handleAdvance(s)}
                          >
                            Advance
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ padding: '4px 8px', fontSize: '11.5px' }}
                          onClick={() => handleOpenDetail(s)}
                        >
                          Details
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
