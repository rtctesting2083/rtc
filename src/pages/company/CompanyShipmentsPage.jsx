import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import {
  Printer,
  Download,
  Calendar,
  MessageSquare,
  Eye,
  ChevronsRight,
  RotateCcw,
  RefreshCw,
  Check,
  Search,
  Filter,
  Plus,
  Database,
  Loader2,
  Edit2,
  FileText,
  X,
  Truck,
  Package,
  Repeat,
  UserCheck,
  Bike,
  CheckCircle2,
  CheckCircle,
  Hash,
  MapPin,
  ExternalLink,
  Copy,
  Trash2,
  Ban,
} from 'lucide-react';
import { useCompany } from '../../context/CompanyContext';
import { useModal } from '../../context/ModalContext';
import { StatusPill } from '../../components/common/StatusPill';
import { ShipmentDetailModal } from '../../components/common/ShipmentDetailModal';
import { CreateOrderModal } from '../../components/customer/CreateOrderModal';
import { OrderCommentsModal } from '../../components/common/OrderCommentsSection';
import { AdminShipmentInspectionView } from '../../components/company/AdminShipmentInspectionView';
import { NewShipmentModal } from '../../components/company/NewShipmentModal';
import { AssignRiderModal } from '../../components/company/AssignRiderModal';
import { ForwardShipmentModal } from '../../components/company/ForwardShipmentModal';
import { PickupRequestWorkflowModal } from '../../components/common/PickupRequestWorkflowModal';
import { ConfirmSoftDeleteModal } from '../../components/common/ConfirmSoftDeleteModal';
import { CancelOrderModal } from '../../components/company/CancelOrderModal';
import { RestoreDeletedOrdersModal } from '../../components/company/RestoreDeletedOrdersModal';
import { UpayaHandoverModal } from '../../components/company/UpayaHandoverModal';
import { NcmHandoverModal } from '../../components/company/NcmHandoverModal';
import { SearchableSelect } from '../../components/common/SearchableSelect';
import { SearchableBranchFilter } from '../../components/common/SearchableBranchFilter';
import { printShipmentLabel } from '../../utils/print';
import {
  fmtMoney,
  fmtDate,
  formatDateTimeAMPM,
  formatAddressWithDistrictProvince,
  getProvinceForDistrict,
  needsBranchTransfer,
  awaitingReceiptConfirmation,
  canForwardShipment,
} from '../../utils/helpers';
import { ADVANCE_TO, NEXT_STATUSES } from '../../utils/constants';
import { d1Api } from '../../utils/d1Api';
import '../customer/VendorDashboard.css';

// Helper to normalize branch and district strings for robust matching
const cleanBranchStr = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[\(\)\[\],.-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// Helper to format a vendor's profile address
const formatVendorProfileAddress = (v) => {
  if (!v) return '';
  const addr = typeof v.address === 'object' && v.address !== null ? v.address : {};
  const tole = addr.tole || v.tole || '';
  const ward = addr.ward || v.ward ? `Ward ${addr.ward || v.ward}` : '';
  const municipality = addr.municipality || v.municipality || '';
  const district = addr.district || v.district || '';
  const province = addr.province || v.province || '';

  const parts = [tole, ward, municipality, district, province].filter(Boolean);
  if (parts.length > 0) {
    return parts.join(', ');
  }
  if (typeof v.address === 'string' && v.address.trim() && v.address !== '—') {
    return v.address.trim();
  }
  if (v.pickup_address && typeof v.pickup_address === 'string' && v.pickup_address.trim()) {
    return v.pickup_address.trim();
  }
  return '';
};

export function CompanyShipmentsPage({ view }) {
  const {
    company,
    shipments = [],
    branches = [],
    couriers = [],
    customers = [],
    customShipmentStatuses = [],
    orderTypes = [],
    findCustomer,
    findCourier,
    findBranch,
    updateShipmentStatus,
    updateShipment,
    updateVendorOrder,
    setCustomStatus,
    chargeSettings,
    softDeleteShipment,
    refreshData,
  } = useCompany();

  const { openModal, closeModal } = useModal();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  // Active order types
  const activeOrderTypes = useMemo(() => {
    return (orderTypes || []).filter(
      (ot) => ot && ot.status !== 'inactive' && ot.status !== 'disabled' && ot.active !== false
    );
  }, [orderTypes]);

  const currentTab = useMemo(() => {
    if (view) return view;
    if (location.pathname.includes('/pickup-requests')) return 'pickup_requests';
    if (location.pathname.includes('/exchange-orders')) return 'exchange';
    if (location.pathname.includes('/returns')) return 'returns';
    if (location.pathname.includes('/status-comments')) return 'comments';
    return searchParams.get('tab') || 'shipments';
  }, [view, location.pathname, searchParams]);

  const [activeTab, setActiveTab] = useState(currentTab);

  useEffect(() => {
    setActiveTab(currentTab);
  }, [currentTab]);

  const switchTab = (newTab) => {
    setActiveTab(newTab);
    if (newTab === 'shipments') navigate('/company/shipments');
    else if (newTab === 'pickup_requests') navigate('/company/pickup-requests');
    else if (newTab === 'exchange') navigate('/company/exchange-orders');
    else if (newTab === 'returns') navigate('/company/returns');
    else if (newTab === 'comments') navigate('/company/status-comments');
    else if (newTab === 'trash') navigate('/company/shipments?tab=trash');
  };

  // Direct sync with Cloudflare D1
  const [directShipments, setDirectShipments] = useState([]);
  const [directBranches, setDirectBranches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [trashCount, setTrashCount] = useState(0);

  const loadTrashCount = async () => {
    try {
      const res = await d1Api.getTrashRecords('shipments', { limit: 1, companyId: company?.id || 1 });
      if (res && res.total !== undefined) {
        setTrashCount(res.total);
      }
    } catch (e) {}
  };

  const loadDirectData = async () => {
    setLoading(true);
    try {
      const [sRes, bRes] = await Promise.all([
        d1Api.getShipments(company?.id || 1).catch(() => []),
        d1Api.getBranches(company?.id || 1).catch(() => []),
      ]);
      if (Array.isArray(sRes) && sRes.length > 0) setDirectShipments(sRes);
      if (Array.isArray(bRes) && bRes.length > 0) setDirectBranches(bRes);
      loadTrashCount();
    } catch (e) {
      console.warn('Direct D1 sync notice:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDirectData();
  }, [company?.id]);

  // Combined branches
  const allKnownBranches = useMemo(() => {
    const map = new Map();
    (branches || []).forEach((b) => {
      if (b && b.id) map.set(String(b.id), b);
    });
    (directBranches || []).forEach((b) => {
      if (b && b.id) {
        const existing = map.get(String(b.id)) || {};
        map.set(String(b.id), { ...b, ...existing });
      }
    });
    return Array.from(map.values());
  }, [branches, directBranches]);

  // Filter vendor branches (hide internal province/district main hubs and disabled branches)
  const vendorBranches = useMemo(() => {
    const sourceList = allKnownBranches.length > 0 ? allKnownBranches : ((branches && branches.length > 0) ? branches : directBranches);
    return (sourceList || []).filter((b) => {
      if (!b) return false;
      if (b.status === 'inactive' || b.status === 'disabled') return false;
      if (b.tier === 1 || b.tier === 2) return false;
      const bType = (b.branch_type || '').toLowerCase();
      if (bType === 'province_hub' || bType === 'district_hub' || bType === 'province' || bType === 'district') {
        return false;
      }
      const name = (b.name || '').toLowerCase();
      if (name.includes('province hub') || name.includes('district hub') || name.includes('district sub-hub')) {
        return false;
      }
      return true;
    });
  }, [allKnownBranches, branches, directBranches]);

  // Filters state matching exact screenshot
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [datePreset, setDatePreset] = useState('');
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const datePickerRef = useRef(null);

  const [searchOrderId, setSearchOrderId] = useState('');
  const [selectedOrderType, setSelectedOrderType] = useState('all');
  const [selectedCourierFilter, setSelectedCourierFilter] = useState('all');
  const [selectedHub, setSelectedHub] = useState('all');
  const [selectedVendor, setSelectedVendor] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');

  const orderStatusOptions = useMemo(() => [
    { value: 'all', label: 'All Statuses' },
    { value: 'Pending', label: 'Pending' },
    { value: 'Pickup Requested', label: 'Pickup Requested' },
    { value: 'Pickup Assigned', label: 'Pickup Assigned' },
    { value: 'Picked Up by Rider', label: 'Picked Up by Rider' },
    { value: 'Received At Hub', label: 'Received At Hub' },
    { value: 'Dispatched (In Transit)', label: 'Dispatched (In Transit)' },
    { value: 'Out for Delivery', label: 'Out for Delivery' },
    { value: 'Delivered', label: 'Delivered' },
    { value: 'Follow Up for Return', label: 'Follow Up for Return' },
    { value: 'Cancelled', label: 'Cancelled' },
  ], []);

  const orderTypeOptions = useMemo(() => [
    { value: 'all', label: 'All Order Types' },
    { value: 'Delivery Order', label: 'Delivery Order' },
    { value: 'Return Order', label: 'Return Order' },
    { value: 'Exchange Order', label: 'Exchange Order' },
    ...activeOrderTypes
      .filter((ot) => {
        const n = (ot?.name || '').toLowerCase();
        return n && !n.includes('delivery') && !n.includes('reverse') && !n.includes('exchange') && !n.includes('return');
      })
      .map((ot) => ({ value: ot.name, label: ot.name })),
  ], [activeOrderTypes]);

  const timePeriodOptions = useMemo(() => [
    { value: 'all_time', label: 'All Time' },
    { value: 'today', label: 'Today' },
    { value: 'yesterday', label: 'Yesterday' },
    { value: 'this_week', label: 'This Week' },
    { value: 'last_7_days', label: 'Last 7 Days' },
    { value: 'this_month', label: 'This Month' },
    { value: 'last_30_days', label: 'Last 30 Days' },
  ], []);
  const courierFilterOptions = useMemo(() => [
    { value: 'all', label: 'All Channels (Internal & 3PL)' },
    { value: 'internal', label: 'Internal Fleet Only' },
    { value: 'third_party', label: 'Third-Party Handover (3PL)' },
  ], []);

  const [appliedFilters, setAppliedFilters] = useState({
    startDate: '',
    endDate: '',
    dateLabel: '',
    orderId: '',
    orderType: 'all',
    courierFilter: 'all',
    hub: 'all',
    vendor: 'all',
    status: 'all',
  });

  const [selectedOrderIds, setSelectedOrderIds] = useState([]);

  // Pickup Requests state from D1
  const [pickupRequests, setPickupRequests] = useState([]);
  const [loadingPickups, setLoadingPickups] = useState(false);

  const loadPickupRequests = async () => {
    setLoadingPickups(true);
    try {
      const data = await d1Api.getPickupRequests(company?.id || 1, {
        branch_id: appliedFilters.hub !== 'all' && Number(appliedFilters.hub) ? Number(appliedFilters.hub) : undefined,
      });
      setPickupRequests(data);
    } catch (e) {
      console.warn('Failed to load pickup requests:', e);
    } finally {
      setLoadingPickups(false);
    }
  };

  const [seqStatus, setSeqStatus] = useState(null);
  const [checkingSeq, setCheckingSeq] = useState(false);

  const checkSequence = async () => {
    try {
      const res = await d1Api.checkOrderSequence(company?.id || 1);
      if (res && res.success) {
        setSeqStatus(res);
      }
    } catch (e) {}
  };

  const handleCheckOrResequence = async () => {
    setCheckingSeq(true);
    try {
      const res = await d1Api.checkOrderSequence(company?.id || 1);
      setSeqStatus(res);
      if (res?.is_sequential) {
        alert(`✓ Sequential Order IDs Verified!\n\nAll ${res.total_unique_counts || res.total_shipments} orders in D1 are sequential (#1 to #${res.max_counter}).\nNext new order will be #${(res.max_counter || 0) + 1}.`);
      } else if (res?.gaps_count > 0) {
        alert(
          `ℹ️ Order ID Sequence Audit\n\n` +
          `• Active Orders: ${res.total_unique_counts || res.total_shipments}\n` +
          `• Deleted / Skipped Numbers: #${res.missing_counters.join(', #')}\n` +
          `• Highest Counter in DB: #${res.max_counter}\n` +
          `• Next New Order ID: #${(res.max_counter || 0) + 1}\n\n` +
          `Note: Existing Order IDs are permanently locked and never renumbered so printed labels, customer records, wallet transactions, and 3PL/Upaya links always stay matched.`
        );
      } else {
        alert('Order IDs checked. Current sequence is active.');
      }
    } catch (err) {
      alert(`Error checking order ID sequence: ${err.message}`);
    } finally {
      setCheckingSeq(false);
    }
  };

  useEffect(() => {
    loadPickupRequests();
    checkSequence();
  }, [appliedFilters.hub, company?.id]);

  // Click outside to close date picker
  useEffect(() => {
    function handleClickOutside(event) {
      if (datePickerRef.current && !datePickerRef.current.contains(event.target)) {
        setDatePickerOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleBranchChange = (branchNameOrId, branchObj = null) => {
    const val = branchNameOrId || 'all';
    setSelectedHub(val);
    setAppliedFilters((prev) => ({
      ...prev,
      hub: val,
    }));
  };

  const handleVendorChange = (vendorVal) => {
    const val = vendorVal || 'all';
    setSelectedVendor(val);
    setAppliedFilters((prev) => ({
      ...prev,
      vendor: val,
    }));
  };

  const applyPreset = (presetKey, shouldApply = false) => {
    const now = new Date();
    const fmt = (d) => d.toISOString().slice(0, 10);
    let start = '';
    let end = '';
    let label = '';

    if (presetKey === 'today') {
      start = fmt(now);
      end = fmt(now);
      label = 'Today';
    } else if (presetKey === 'yesterday') {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      start = fmt(y);
      end = fmt(y);
      label = 'Yesterday';
    } else if (presetKey === 'last_7_days') {
      const d = new Date(now);
      d.setDate(d.getDate() - 6);
      start = fmt(d);
      end = fmt(now);
      label = 'Last 7 Days';
    } else if (presetKey === 'this_week') {
      const d = new Date(now);
      const day = d.getDay();
      const diff = d.getDate() - day + (day === 0 ? -6 : 1);
      d.setDate(diff);
      start = fmt(d);
      end = fmt(now);
      label = 'This Week';
    } else if (presetKey === 'this_month') {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      start = fmt(first);
      end = fmt(now);
      label = 'This Month';
    } else if (presetKey === 'last_30_days') {
      const d = new Date(now);
      d.setDate(d.getDate() - 29);
      start = fmt(d);
      end = fmt(now);
      label = 'Last 30 Days';
    }

    setStartDate(start);
    setEndDate(end);
    setDatePreset(presetKey);

    if (shouldApply) {
      setAppliedFilters((prev) => ({
        ...prev,
        startDate: start,
        endDate: end,
        dateLabel: label,
      }));
      setDatePickerOpen(false);
    }
  };

  const handleApplyFilters = () => {
    let dateLabel = '';
    if (startDate && endDate) {
      if (startDate === endDate) dateLabel = startDate;
      else dateLabel = `${startDate} to ${endDate}`;
    } else if (startDate) {
      dateLabel = `From ${startDate}`;
    } else if (endDate) {
      dateLabel = `Until ${endDate}`;
    }

    setAppliedFilters({
      startDate,
      endDate,
      dateLabel,
      orderId: searchOrderId.trim(),
      orderType: selectedOrderType,
      courierFilter: selectedCourierFilter,
      hub: selectedHub,
      vendor: selectedVendor,
      status: selectedStatus,
    });
    setDatePickerOpen(false);
  };

  const handleClearFilters = () => {
    setStartDate('');
    setEndDate('');
    setDatePreset('');
    setSearchOrderId('');
    setSelectedOrderType('all');
    setSelectedCourierFilter('all');
    setSelectedHub('all');
    setSelectedVendor('all');
    setSelectedStatus('all');
    setAppliedFilters({
      startDate: '',
      endDate: '',
      dateLabel: '',
      orderId: '',
      orderType: 'all',
      courierFilter: 'all',
      hub: 'all',
      vendor: 'all',
      status: 'all',
    });
    setDatePickerOpen(false);
  };

  const dateRangeDisplay = useMemo(() => {
    if (appliedFilters.dateLabel) return appliedFilters.dateLabel;
    if (appliedFilters.startDate && appliedFilters.endDate) {
      return appliedFilters.startDate === appliedFilters.endDate
        ? appliedFilters.startDate
        : `${appliedFilters.startDate} to ${appliedFilters.endDate}`;
    }
    if (appliedFilters.startDate) return `From ${appliedFilters.startDate}`;
    if (appliedFilters.endDate) return `Until ${appliedFilters.endDate}`;
    return '';
  }, [appliedFilters]);

  // Merge Context Shipments and D1 Shipments
  const allOrders = useMemo(() => {
    const map = new Map();
    (shipments || []).forEach((s) => {
      if (s) {
        const k = (s.tracking_number || '').trim() || (s.id ? `id_${s.id}` : null);
        if (k) map.set(k, s);
      }
    });
    (directShipments || []).forEach((s) => {
      if (s) {
        const k = (s.tracking_number || '').trim() || (s.id ? `id_${s.id}` : null);
        if (k) {
          const existing = map.get(k) || {};
          map.set(k, { ...existing, ...s });
        }
      }
    });

    const list = Array.from(map.values());

    return list.map((s) => {
      let createdDisplay = '—';
      let createdTime = '';
      if (s.created_at) {
        try {
          let cat = String(s.created_at).trim();
          if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}/.test(cat) && !cat.includes('Z')) {
            cat = cat.replace(' ', 'T') + 'Z';
          }
          const d = new Date(cat);
          if (!isNaN(d.getTime())) {
            createdDisplay = d.toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });
            createdTime = d.toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: true,
            });
          }
        } catch (e) {}
      }

      const stLower = String(s.status || '').toLowerCase();
      const eventsArr = Array.isArray(s.tracking_events) ? s.tracking_events : [];
      const latestEv = eventsArr.length > 0 ? eventsArr[eventsArr.length - 1] : null;
      const rawStatusDate =
        (latestEv && (latestEv.at || latestEv.time)) ||
        s.status_updated_at ||
        (stLower === 'delivered' && s.delivered_at) ||
        s.updated_at ||
        s.created_at;
      let statusDate = createdDisplay;
      let statusTime = createdTime;
      if (rawStatusDate) {
        try {
          let sat = String(rawStatusDate).trim();
          // Only append 'Z' if it's a bare SQLite UTC timestamp without offset AND not from a carrier local-time field
          if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}/.test(sat) && !sat.includes('Z') && !/[+-]\d{2}:?\d{2}$/.test(sat)) {
            sat = sat.replace(' ', 'T') + (s.live_tracking_status ? '+05:45' : 'Z');
          }
          const ud = new Date(sat);
          if (!isNaN(ud.getTime())) {
            statusDate = ud.toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });
            statusTime = ud.toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: true,
            });
          }
        } catch (e) {}
      }

      const st = String(s.status || 'pending').toLowerCase();
      let statusLabel = 'Pending';
      let statusType = 'pending';

      if (st === 'delivered') {
        statusLabel = 'Delivered';
        statusType = 'delivered';
      } else if (st === 'arrived_at_destination') {
        statusLabel = 'Arrived At Destination Hub';
        statusType = 'received_at_hub';
      } else if (st === 'received_at_branch' || st === 'received_at_hub' || st === 'at_branch') {
        statusLabel = 'Received At Hub';
        statusType = 'received_at_hub';
      } else if (st === 'out_for_delivery') {
        statusLabel = 'Out for Delivery';
        statusType = 'out_for_delivery';
      } else if (st === 'in_transit' || st === 'dispatched') {
        statusLabel = 'Dispatched (In Transit)';
        statusType = 'dispatched';
      } else if (st === 'picked_up') {
        statusLabel = 'Picked Up by Rider';
        statusType = 'picked_up';
      } else if (st === 'pickup_assigned' || st === 'assigned') {
        statusLabel = 'Pickup Assigned';
        statusType = 'pickup_assigned';
      } else if (st === 'pickup_requested') {
        statusLabel = 'Pickup Requested';
        statusType = 'pickup_requested';
      } else if (st === 'follow_up' || st === 'follow_up_for_return') {
        statusLabel = 'Follow Up for Return';
        statusType = 'follow_up';
      } else if (st === 'cancelled') {
        statusLabel = 'Cancelled';
        statusType = 'cancelled';
      } else if (st === 'returned' || st === 'return_to_origin' || st === 'failed') {
        statusLabel = 'Returned';
        statusType = 'returned';
      }

      const canonicalStatusLabel = statusLabel;
      if (s.live_tracking_status && String(s.live_tracking_status).trim()) {
        statusLabel = String(s.live_tracking_status).trim();
      }
      const liveTrackingHub = String(s.live_tracking_hub || latestEv?.location || '').trim();

      let destBranch =
        (s.destination_branch_id && findBranch(s.destination_branch_id)) ||
        null;
      if (!destBranch && (s.destination_hub || s.destination_branch_name)) {
        const rawDName = (s.destination_hub || s.destination_branch_name).toLowerCase();
        const cleanDName = rawDName.replace(/\s*\([^)]*\)/g, '').trim();
        destBranch = (branches || []).find((b) => {
          if (!b.name) return false;
          const bName = b.name.toLowerCase();
          const cleanBName = bName.replace(/\s*\([^)]*\)/g, '').trim();
          return bName.includes(rawDName) || rawDName.includes(bName) || cleanBName === cleanDName;
        }) || null;
      }
      if (!destBranch && s.branch_id) {
        destBranch = findBranch(s.branch_id);
      }
      const isDestFranchise = Boolean(
        (destBranch?.model_type && String(destBranch.model_type).toUpperCase() === 'FRANCHISE') ||
        destBranch?.is_franchise ||
        (s.destination_branch_model_type && String(s.destination_branch_model_type).toUpperCase() === 'FRANCHISE') ||
        (s.destination_model_type && String(s.destination_model_type).toUpperCase() === 'FRANCHISE')
      );

      const destDist = s.receiver_district || s.destination_district || destBranch?.district || destBranch?.address?.district || '';
      const destProv = s.receiver_province || s.destination_province || destBranch?.province || destBranch?.address?.province || getProvinceForDistrict(destDist) || '';

      const destBranchName = s.destination_hub || s.destination_branch_name || (destBranch ? destBranch.name : '—');
      const formattedDest = destBranchName !== '—' && !destBranchName.includes('(') && destDist
        ? `${destBranchName}${destDist ? ` ( ${destDist} )` : ''}`
        : destBranchName;
      const destBranchPhone = destBranch?.phone || destBranch?.contact_number || s.destination_branch_phone || '—';

      const formattedAddress = formatAddressWithDistrictProvince(
        s.delivery_address || s.receiver_address,
        destDist,
        destProv
      );

      const cust =
        (s.customer_id && findCustomer(s.customer_id)) ||
        (s.vendor_id && findCustomer(s.vendor_id)) ||
        (s.sender_phone && (customers || []).find((c) => c.phone === s.sender_phone || c.phone2 === s.sender_phone)) ||
        (s.sender_name && (customers || []).find((c) => c.name && c.name.toLowerCase() === s.sender_name.toLowerCase())) ||
        null;
      const senderName = s.sender_name || cust?.name || cust?.business_name || s.vendor_name || '—';
      const senderPhone = s.sender_phone || cust?.phone || s.vendor_phone || '—';

      let origBranch =
        (s.origin_branch_id && findBranch(s.origin_branch_id)) ||
        (s.branch_id && findBranch(s.branch_id)) ||
        (cust?.branch_id && findBranch(cust.branch_id)) ||
        null;
      if (!origBranch && (s.origin_branch_name || s.sender_branch_name)) {
        const rawOName = (s.origin_branch_name || s.sender_branch_name).toLowerCase();
        const cleanOName = rawOName.replace(/\s*\([^)]*\)/g, '').trim();
        origBranch = (branches || []).find((b) => {
          if (!b.name) return false;
          const bName = b.name.toLowerCase();
          const cleanBName = bName.replace(/\s*\([^)]*\)/g, '').trim();
          return bName.includes(rawOName) || rawOName.includes(bName) || cleanBName === cleanOName;
        }) || null;
      }
      const isSenderFranchise = Boolean(
        (origBranch?.model_type && String(origBranch.model_type).toUpperCase() === 'FRANCHISE') ||
        origBranch?.is_franchise ||
        (s.origin_branch_model_type && String(s.origin_branch_model_type).toUpperCase() === 'FRANCHISE') ||
        (s.sender_branch_model_type && String(s.sender_branch_model_type).toUpperCase() === 'FRANCHISE') ||
        (s.origin_model_type && String(s.origin_model_type).toUpperCase() === 'FRANCHISE') ||
        (s.sender_model_type && String(s.sender_model_type).toUpperCase() === 'FRANCHISE')
      );
      const senderDist = origBranch?.district || origBranch?.address?.district || '';
      const rawSenderBranchName = s.origin_branch_name || s.sender_branch_name || origBranch?.name || '—';
      const senderBranchName = rawSenderBranchName !== '—' && !rawSenderBranchName.includes('(') && senderDist
        ? `${rawSenderBranchName}${senderDist ? ` ( ${senderDist} )` : ''}`
        : rawSenderBranchName;
      const senderBranchPhone = origBranch?.phone || origBranch?.contact_number || s.origin_branch_phone || s.sender_branch_phone || '—';

      // Vendor Contact Person & Display Name
      const vendorContactPerson = cust?.contact_person || cust?.contact_name || s.sender_contact_person || s.contact_person || '';
      const senderNameDisplay = (senderName !== '—' && vendorContactPerson && !senderName.includes(vendorContactPerson))
        ? `${senderName} ( ${vendorContactPerson} )`
        : senderName;

      // Branch Contact Person & Display Contact
      const branchContactPerson = origBranch?.contact_person || origBranch?.manager_name || s.origin_branch_contact_person || '';
      let senderBranchContactDisplay = senderBranchPhone;
      if (branchContactPerson && !senderBranchPhone.includes(branchContactPerson)) {
        if (senderBranchPhone && senderBranchPhone !== '—') {
          senderBranchContactDisplay = `${senderBranchPhone} ( ${branchContactPerson} )`;
        } else {
          senderBranchContactDisplay = `( ${branchContactPerson} )`;
        }
      }

      // Vendor Profile Address resolution
      const vendorProfileAddress = formatVendorProfileAddress(cust);
      const isVendorSender = Boolean(
        cust ||
        s.client_type === 'vendor' ||
        s.customer_id ||
        s.vendor_id ||
        (s.sender_type && s.sender_type.toLowerCase() === 'vendor')
      );

      let senderAddress = '—';
      if (isVendorSender && vendorProfileAddress) {
        senderAddress = vendorProfileAddress;
      } else if (s.pickup_address && !s.pickup_address.toLowerCase().includes('branch') && !s.pickup_address.toLowerCase().includes('hub')) {
        senderAddress = s.pickup_address;
      } else if (vendorProfileAddress) {
        senderAddress = vendorProfileAddress;
      } else if (s.pickup_address || s.sender_address) {
        senderAddress = s.pickup_address || s.sender_address;
      } else if (origBranch?.name) {
        senderAddress = origBranch.name;
      }

      const orderTypeVal = s.order_type || (s.delivery_service_type?.toLowerCase().includes('exchange') ? 'Exchange Order' : 'Delivery Order');
      const isReturn = orderTypeVal.toLowerCase().includes('return') || orderTypeVal.toLowerCase().includes('reverse') || s.status === 'returned';
      const isExchange = orderTypeVal.toLowerCase().includes('exchange') || s.is_exchange == 1;
      const orderTypeKind = isExchange ? 'exchange' : (isReturn ? 'return' : 'forward');

      return {
        id: s.id,
        tracking_number: s.tracking_number,
        vendor_reference_id: s.vendor_reference_id || s.reference_id || s.ref_id || '',
        created_at: s.created_at,
        created_display: createdDisplay,
        created_time: createdTime,
        status: s.status,
        status_label: statusLabel,
        canonical_status_label: canonicalStatusLabel,
        live_tracking_hub: liveTrackingHub,
        status_type: statusType,
        status_date: statusDate,
        status_time: statusTime,
        receiver_name: s.receiver_name || '—',
        receiver_phone: s.receiver_phone || '—',
        delivery_address: s.delivery_address || s.receiver_address || '—',
        formatted_address: formattedAddress,
        sender_name: senderName,
        sender_name_display: senderNameDisplay,
        sender_phone: senderPhone,
        sender_address: senderAddress,
        sender_branch: senderBranchName,
        sender_branch_phone: senderBranchPhone,
        sender_branch_contact_display: senderBranchContactDisplay,
        is_sender_franchise: isSenderFranchise,
        order_type: orderTypeVal,
        order_type_kind: orderTypeKind,
        service_type: s.service_type || s.delivery_service_type || 'Door to Door Delivery',
        actual_weight: s.weight_kg !== undefined && s.weight_kg !== null && s.weight_kg !== '' ? s.weight_kg : (s.weight || 0),
        product_category: s.product_category || 'Clothing and Apparels',
        item_value: Number(s.item_value) || 0,
        product_description: s.package_description || s.product_description || s.product_title || '—',
        destination_hub: formattedDest,
        destination_branch_phone: destBranchPhone,
        is_destination_franchise: isDestFranchise,
        cod_amount: Number(s.cod_amount) || 0,
        delivery_fee: Number(s.delivery_fee) || Number(s.service_charge) || 0,
        last_comment: s.notes && s.notes !== '-' ? s.notes : '',
        rawShipment: s,
        branch_id: s.branch_id,
        destination_branch_id: s.destination_branch_id,
        current_branch_id: s.current_branch_id,
        customer_id: s.customer_id,
        vendor_id: s.vendor_id,
        resolved_vendor_id: cust?.id ?? s.vendor_id ?? s.customer_id ?? null,
        resolved_vendor_name: cust?.name || cust?.business_name || s.vendor_name || s.sender_name || '',
        resolved_vendor_phone: cust?.phone || s.vendor_phone || s.sender_phone || '',
      };
    });
  }, [shipments, directShipments, findBranch, findCustomer, branches, customers]);

  // Build searchable Vendor filter options (all registered vendors + any sender on orders, with live order counts)
  const vendorOptions = useMemo(() => {
    const orderCountById = new Map();
    const orderCountByName = new Map();
    const extraSenders = new Map();

    (allOrders || []).forEach((o) => {
      const vid = o.resolved_vendor_id ? String(o.resolved_vendor_id) : null;
      if (vid) {
        orderCountById.set(vid, (orderCountById.get(vid) || 0) + 1);
      } else {
        const sName = String(o.sender_name || '').trim();
        if (sName && sName !== '—') {
          const key = sName.toLowerCase();
          orderCountByName.set(key, (orderCountByName.get(key) || 0) + 1);
          if (!extraSenders.has(key)) {
            extraSenders.set(key, {
              name: sName,
              phone: o.sender_phone && o.sender_phone !== '—' ? o.sender_phone : '',
            });
          }
        }
      }
    });

    const items = [];
    const seenIds = new Set();
    const seenNames = new Set();

    (customers || []).forEach((c) => {
      if (!c || !c.id) return;
      const idStr = String(c.id);
      if (seenIds.has(idStr)) return;
      seenIds.add(idStr);
      const displayName = (c.name || c.business_name || `Vendor #${c.id}`).trim();
      seenNames.add(displayName.toLowerCase());
      const contactPart = c.contact_person && !displayName.toLowerCase().includes(c.contact_person.toLowerCase())
        ? c.contact_person
        : '';
      const subParts = [c.phone, contactPart].filter(Boolean);
      const cnt = orderCountById.get(idStr) || 0;
      items.push({
        value: `id:${idStr}`,
        label: displayName,
        subtext: subParts.length > 0 ? subParts.join(' · ') : undefined,
        code: c.vendor_code || c.code || undefined,
        badge: cnt > 0 ? `${cnt}` : undefined,
        _orderCount: cnt,
      });
    });

    extraSenders.forEach((info, key) => {
      if (seenNames.has(key)) return;
      const cnt = orderCountByName.get(key) || 0;
      items.push({
        value: `name:${key}`,
        label: info.name,
        subtext: info.phone || undefined,
        badge: cnt > 0 ? `${cnt}` : undefined,
        _orderCount: cnt,
      });
    });

    items.sort((a, b) => {
      if (b._orderCount !== a._orderCount) return b._orderCount - a._orderCount;
      return a.label.localeCompare(b.label);
    });

    return [{ value: 'all', label: 'All Vendors' }, ...items];
  }, [customers, allOrders]);

  // Tab counts
  const exchangeCount = useMemo(() => {
    return allOrders.filter(
      (o) => o.order_type?.toLowerCase().includes('exchange') || o.rawShipment?.is_exchange == 1
    ).length;
  }, [allOrders]);

  const returnsCount = useMemo(() => {
    return allOrders.filter(
      (o) => o.status === 'returned' || o.status === 'return_to_origin' || o.status === 'failed' || o.order_type?.toLowerCase().includes('return') || o.order_type?.toLowerCase().includes('reverse')
    ).length;
  }, [allOrders]);

  // Filtered orders for display
  const displayOrders = useMemo(() => {
    return allOrders.filter((o) => {
      // Tab filter
      if (activeTab === 'exchange') {
        const isEx = o.order_type?.toLowerCase().includes('exchange') || o.rawShipment?.is_exchange == 1;
        if (!isEx) return false;
      } else if (activeTab === 'returns') {
        const isRet = o.status === 'returned' || o.status === 'return_to_origin' || o.status === 'failed' || o.order_type?.toLowerCase().includes('return') || o.order_type?.toLowerCase().includes('reverse');
        if (!isRet) return false;
      }

      // Dual-ID Search (Internal Tracking ID, Ref ID, or External 3PL Order ID)
      if (appliedFilters.orderId) {
        const q = appliedFilters.orderId.toLowerCase().trim();
        const trk = (o.tracking_number || '').toLowerCase();
        const ref = (o.vendor_reference_id || '').toLowerCase();
        const tpId = (o.third_party_order_id || o.rawShipment?.third_party_order_id || '').toLowerCase();
        const tpCourier = (o.third_party_courier_name || o.rawShipment?.third_party_courier_name || '').toLowerCase();
        const recName = (o.receiver_name || '').toLowerCase();
        const recPhone = (o.receiver_phone || '').toLowerCase();
        const senderName = (o.sender_name_display || o.sender_name || '').toLowerCase();
        const senderPhone = (o.sender_phone || '').toLowerCase();
        const senderAddress = (o.sender_address || '').toLowerCase();
        const destHub = (o.destination_hub || '').toLowerCase();
        const destPhone = (o.destination_branch_phone || '').toLowerCase();
        const senderBranch = (o.sender_branch || '').toLowerCase();
        const senderBranchPhone = (o.sender_branch_contact_display || o.sender_branch_phone || '').toLowerCase();
        if (
          !trk.includes(q) &&
          !ref.includes(q) &&
          !tpId.includes(q) &&
          !tpCourier.includes(q) &&
          !recName.includes(q) &&
          !recPhone.includes(q) &&
          !senderName.includes(q) &&
          !senderPhone.includes(q) &&
          !senderAddress.includes(q) &&
          !destHub.includes(q) &&
          !destPhone.includes(q) &&
          !senderBranch.includes(q) &&
          !senderBranchPhone.includes(q)
        ) {
          return false;
        }
      }

      // Courier Channel Filter (Internal Fleet vs Third-Party Handover)
      if (appliedFilters.courierFilter && appliedFilters.courierFilter !== 'all') {
        const hasThirdParty = Boolean(
          (o.third_party_order_id && o.third_party_order_id.trim()) ||
          (o.rawShipment?.third_party_order_id && o.rawShipment.third_party_order_id.trim()) ||
          (o.third_party_courier_name && o.third_party_courier_name.trim()) ||
          (o.rawShipment?.third_party_courier_name && o.rawShipment.third_party_courier_name.trim())
        );
        if (appliedFilters.courierFilter === 'third_party' && !hasThirdParty) return false;
        if (appliedFilters.courierFilter === 'internal' && hasThirdParty) return false;
      }

      // Date Range Filter
      if (appliedFilters.startDate || appliedFilters.endDate) {
        if (!o.created_at) return false;
        const dStr = o.created_at.slice(0, 10);
        if (appliedFilters.startDate && dStr < appliedFilters.startDate) return false;
        if (appliedFilters.endDate && dStr > appliedFilters.endDate) return false;
      }

      // Order Type Filter
      if (appliedFilters.orderType && appliedFilters.orderType !== 'all') {
        const sel = appliedFilters.orderType.toLowerCase();
        const oType = (o.order_type || '').toLowerCase();
        if (!oType.includes(sel) && !sel.includes(oType)) return false;
      }

      // Branch Filter
      if (appliedFilters.hub && appliedFilters.hub !== 'all') {
        const cleanHubQuery = cleanBranchStr(appliedFilters.hub);
        const bId = Number(appliedFilters.hub);
        const s = o.rawShipment;
        const matchId = !isNaN(bId) && bId > 0 && (s.destination_branch_id === bId || s.branch_id === bId || s.current_branch_id === bId);
        const matchName = cleanBranchStr(o.destination_hub).includes(cleanHubQuery);
        if (!matchId && !matchName) return false;
      }

      // Vendor Filter
      if (appliedFilters.vendor && appliedFilters.vendor !== 'all') {
        const vSel = String(appliedFilters.vendor);
        if (vSel.startsWith('id:')) {
          const targetId = Number(vSel.slice(3));
          const s = o.rawShipment || {};
          const directIdMatch =
            Number(o.resolved_vendor_id) === targetId ||
            Number(o.customer_id) === targetId ||
            Number(o.vendor_id) === targetId ||
            Number(s.customer_id) === targetId ||
            Number(s.vendor_id) === targetId;

          if (!directIdMatch) {
            const targetVendor = findCustomer ? findCustomer(targetId) : (customers || []).find((c) => Number(c.id) === targetId);
            if (!targetVendor) return false;
            const targetPhone = String(targetVendor.phone || '').trim();
            const targetName = String(targetVendor.name || targetVendor.business_name || '').trim().toLowerCase();
            const orderPhone = String(o.resolved_vendor_phone || o.sender_phone || '').trim();
            const orderName = String(o.resolved_vendor_name || o.sender_name || '').trim().toLowerCase();
            const phoneMatch = Boolean(targetPhone && orderPhone && orderPhone === targetPhone);
            const nameMatch = Boolean(targetName && orderName && orderName === targetName);
            if (!phoneMatch && !nameMatch) return false;
          }
        } else if (vSel.startsWith('name:')) {
          const targetName = vSel.slice(5);
          const orderName = String(o.resolved_vendor_name || o.sender_name || '').trim().toLowerCase();
          if (orderName !== targetName) return false;
        }
      }

      // Current Status Filter
      if (appliedFilters.status && appliedFilters.status !== 'all') {
        const selSt = appliedFilters.status.toLowerCase();
        const curSt = (o.status_label || '').toLowerCase();
        const canSt = (o.canonical_status_label || '').toLowerCase();
        const rawSt = (o.status || '').toLowerCase();
        if (
          !curSt.includes(selSt) &&
          !selSt.includes(curSt) &&
          !canSt.includes(selSt) &&
          !selSt.includes(canSt) &&
          !rawSt.includes(selSt) &&
          !selSt.includes(rawSt)
        ) {
          return false;
        }
      }

      // URL search param
      const urlSearch = searchParams.get('search');
      if (urlSearch) {
        const q = urlSearch.toLowerCase();
        const trk = (o.tracking_number || '').toLowerCase();
        const ref = (o.vendor_reference_id || '').toLowerCase();
        const rec = (o.receiver_name || '').toLowerCase();
        const ph = (o.receiver_phone || '').toLowerCase();
        if (!trk.includes(q) && !ref.includes(q) && !rec.includes(q) && !ph.includes(q)) return false;
      }

      return true;
    });
  }, [allOrders, activeTab, appliedFilters, searchParams, findCustomer, customers]);

  // Multi-selection
  const isAllSelected = displayOrders.length > 0 && displayOrders.every((o) => selectedOrderIds.includes(o.id));

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedOrderIds([]);
    } else {
      setSelectedOrderIds(displayOrders.map((o) => o.id));
    }
  };

  const handleToggleRow = (id) => {
    setSelectedOrderIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Modals & Action Handlers
  const handleOpenEditOrder = (order) => {
    const s = order.rawShipment || order;
    const vendorCustomer = findCustomer(s.customer_id || s.vendor_id) || {
      id: s.customer_id || s.vendor_id || 1,
      name: s.sender_name || s.vendor_name || 'Vendor',
      phone: s.sender_phone || s.vendor_phone || '',
      branch_id: s.branch_id || s.origin_branch_id,
    };
    openModal(
      `Edit Order — ${s.tracking_number || s.id}`,
      <CreateOrderModal
        currentCustomer={vendorCustomer}
        orderToEdit={s}
        onClose={closeModal}
        onOrderUpdated={async () => {
          closeModal();
          if (refreshData) refreshData();
          await loadDirectData();
        }}
      />,
      'xxwide',
      { hideHeader: true }
    );
  };

  const handleOpenDetail = (order) => {
    const s = order.rawShipment || order;
    openModal(
      `Shipment ${s.tracking_number}`,
      <ShipmentDetailModal
        shipment={s}
        isAdmin={true}
        portalType="company"
        onClose={closeModal}
        onEditOrder={(ship) => handleOpenEditOrder(ship)}
      />,
      'xxwide',
      { hideHeader: true }
    );
  };

  const handleOpenComments = (order) => {
    const s = order.rawShipment || order;
    openModal(
      `Comments & Operational Notes — ${s.tracking_number}`,
      <AdminShipmentInspectionView
        shipmentId={s.id || s.tracking_number}
        initialTab="comments"
        onClose={closeModal}
        onDataChanged={() => {
          if (refreshData) refreshData();
          loadDirectData();
        }}
      />,
      'xxwide',
      { hideHeader: true }
    );
  };

  const handleOpenTrackingView = (order) => {
    const s = order.rawShipment || order;
    openModal(
      `Tracking View — ${s.tracking_number}`,
      <AdminShipmentInspectionView
        shipmentId={s.id || s.tracking_number}
        initialTab="tracking"
        onClose={closeModal}
        onDataChanged={() => {
          if (refreshData) refreshData();
          loadDirectData();
        }}
      />,
      'xxwide',
      { hideHeader: true }
    );
  };

  const handleOpenUpdateStatus = (order) => {
    const s = order.rawShipment || order;
    openModal(
      `Update Shipment Status — ${s.tracking_number}`,
      <UpdateShipmentStatusModal
        shipment={s}
        onClose={closeModal}
        onUpdated={() => {
          if (refreshData) refreshData();
          loadDirectData();
        }}
      />
    );
  };

  const handleOpenCancelOrder = (order) => {
    const s = order.rawShipment || order;
    openModal(
      `Cancel Unwanted Order — ${s.tracking_number || `Order #${order.id}`}`,
      <CancelOrderModal
        order={order}
        onClose={closeModal}
        onCancelled={async (reason) => {
          alert(`Order ${s.tracking_number || order.id} has been cancelled successfully.`);
          if (typeof refreshData === 'function') refreshData();
          await loadDirectData();
        }}
      />
    );
  };

  const handleOpenRestoreModal = () => {
    openModal(
      'Restore Deleted Orders from Trash (Cloudflare D1)',
      <RestoreDeletedOrdersModal
        companyId={company?.id || 1}
        onClose={closeModal}
        onRestored={async (restoredRow) => {
          if (typeof refreshData === 'function') refreshData();
          await loadDirectData();
          await loadTrashCount();
        }}
      />,
      'wide'
    );
  };

  const handleBulkCancel = () => {
    if (selectedOrderIds.length === 0) return;
    let customReason = 'Bulk cancelled unwanted orders';
    openModal(
      `Bulk Cancel Unwanted Orders (${selectedOrderIds.length})`,
      <div style={{ padding: '6px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px',
            background: '#fff1f2',
            borderLeft: '4px solid #e11d48',
            borderRadius: '6px',
            marginBottom: '14px',
          }}
        >
          <Ban size={20} color="#be123c" />
          <div style={{ fontSize: '13px', color: '#9f1239', fontWeight: 600 }}>
            Are you sure you want to cancel {selectedOrderIds.length} selected orders?
          </div>
        </div>
        <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
          Cancellation Reason:
        </label>
        <input
          type="text"
          defaultValue="Bulk cancelled unwanted orders"
          onChange={(e) => { customReason = e.target.value; }}
          style={{
            width: '100%',
            boxSizing: 'border-box',
            padding: '8px 12px',
            fontSize: '12.5px',
            borderRadius: '6px',
            border: '1px solid #cbd5e1',
            marginBottom: '16px',
            outline: 'none',
          }}
        />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button
            type="button"
            onClick={closeModal}
            style={{
              padding: '7px 14px',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              background: '#fff',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Dismiss
          </button>
          <button
            type="button"
            onClick={async () => {
              const r = customReason.trim() || 'Bulk cancelled unwanted orders';
              closeModal();
              for (const id of selectedOrderIds) {
                await d1Api.updateShipmentStatus(id, 'cancelled', r, 'Admin Bulk Operations').catch(() => {});
              }
              const count = selectedOrderIds.length;
              setSelectedOrderIds([]);
              alert(`${count} orders have been cancelled successfully.`);
              if (typeof refreshData === 'function') refreshData();
              await loadDirectData();
            }}
            style={{
              padding: '7px 16px',
              borderRadius: '6px',
              border: 'none',
              background: '#e11d48',
              color: '#fff',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Confirm Cancel Orders
          </button>
        </div>
      </div>
    );
  };

  const handleOpenSoftDelete = (order) => {
    const s = order.rawShipment || order;
    openModal(
      `Move Order to Trash — ${s.tracking_number}`,
      <ConfirmSoftDeleteModal
        entity="shipments"
        entityLabel="Order / Shipment"
        itemId={s.id}
        itemTitle={s.tracking_number}
        itemSubtitle={`Receiver: ${s.receiver_name} (${s.receiver_phone}) · Route: ${s.sender_name || 'Sender'} ➔ ${s.delivery_address || 'Destination'}`}
        onConfirm={async ({ reason, force }) => {
          const res = await softDeleteShipment(s.id, reason, force);
          if (res && res.success) {
            if (typeof refreshData === 'function') refreshData();
            loadDirectData();
          }
          return res;
        }}
        onClose={closeModal}
      />
    );
  };

  const handleOpenQuickThirdParty = (order) => {
    const s = order.rawShipment || order;
    openModal(
      `3PL Handover & External ID — ${s.tracking_number}`,
      <QuickThirdPartyModal
        shipment={s}
        onClose={closeModal}
        onUpdated={async () => {
          closeModal();
          if (refreshData) refreshData();
          await loadDirectData();
        }}
      />
    );
  };

  const handleBulkUpdateStatus = () => {
    openModal(
      `Bulk Update Status (${selectedOrderIds.length} Shipments)`,
      <BulkUpdateStatusModal
        shipmentIds={selectedOrderIds}
        shipments={shipments}
        onClose={closeModal}
        onUpdated={() => {
          setSelectedOrderIds([]);
          if (refreshData) refreshData();
          loadDirectData();
        }}
      />
    );
  };

  const handleOpenAssignSingle = (order) => {
    const s = order.rawShipment || order;
    openModal(
      'Assign Rider',
      <AssignRiderModal
        shipmentIds={[s.id]}
        branchId={s.current_branch_id || s.branch_id}
        onDone={() => {
          if (refreshData) refreshData();
          loadDirectData();
        }}
      />
    );
  };

  const handleAssignDeliverySingle = (order) => {
    const s = order.rawShipment || order;
    openModal(
      'Send Out for Delivery',
      <AssignRiderModal
        shipmentIds={[s.id]}
        branchId={s.current_branch_id || s.branch_id}
        taskType="delivery"
        onDone={() => {
          if (refreshData) refreshData();
          loadDirectData();
        }}
      />
    );
  };

  const handleBulkAssign = () => {
    openModal(
      'Bulk Send Out for Delivery',
      <AssignRiderModal
        shipmentIds={selectedOrderIds}
        taskType="delivery"
        onDone={() => {
          setSelectedOrderIds([]);
          if (refreshData) refreshData();
          loadDirectData();
        }}
      />
    );
  };

  const handleBulkForward = () => {
    openModal(
      'Bulk Send to Branch',
      <ForwardShipmentModal
        shipmentIds={selectedOrderIds}
        onDone={() => {
          setSelectedOrderIds([]);
          if (refreshData) refreshData();
          loadDirectData();
        }}
      />
    );
  };

  const handleOpenForwardSingle = (order) => {
    const s = order.rawShipment || order;
    openModal(
      'Send to Branch',
      <ForwardShipmentModal
        shipmentIds={[s.id]}
        currentBranchId={s.current_branch_id}
        onDone={() => {
          if (refreshData) refreshData();
          loadDirectData();
        }}
      />
    );
  };

  // ─── 5-Stage Pickup Request Lifecycle Handlers ───
  const handleAcceptPickupRequest = async (req) => {
    try {
      const res = await d1Api.acceptPickupRequest(req.id, req.branch_name || 'Admin');
      if (res && res.success) {
        loadPickupRequests();
        if (refreshData) refreshData();
      }
    } catch (e) {
      alert(`Error accepting pickup request: ${e.message}`);
    }
  };

  const handleAssignPickupRider = (req) => {
    openModal(
      `Assign Pickup Rider · Req #${req.id}`,
      <AssignRiderModal
        pickupRequestId={req.id}
        branchId={req.branch_id}
        taskType="pickup"
        onDone={() => {
          loadPickupRequests();
          if (refreshData) refreshData();
          closeModal();
        }}
      />
    );
  };

  const handleConfirmPickupCollected = async (req) => {
    if (!window.confirm(`Confirm rider collected parcels for pickup request #${req.id}?`)) return;
    try {
      const res = await d1Api.confirmPickupCollected(req.id, req.assigned_courier_name || 'Rider');
      if (res && res.success) {
        loadPickupRequests();
        if (refreshData) refreshData();
      }
    } catch (e) {
      alert(`Error confirming collection: ${e.message}`);
    }
  };

  const handleReceivePickupAtBranch = async (req) => {
    if (!window.confirm(`Confirm arrival of pickup #${req.id} at ${req.branch_name || 'branch'}?`)) return;
    try {
      const res = await d1Api.receivePickupAtBranch(req.id, req.branch_id, req.branch_name);
      if (res && res.success) {
        loadPickupRequests();
        if (refreshData) refreshData();
      }
    } catch (e) {
      alert(`Error receiving pickup at branch: ${e.message}`);
    }
  };

  const handleOpenWorkflowDetails = (req) => {
    openModal(
      `Pickup Request #${req.id} · 5-Stage Lifecycle`,
      <PickupRequestWorkflowModal
        request={req}
        isAdminOrBranch={true}
        onClose={closeModal}
        onUpdated={() => {
          loadPickupRequests();
          if (refreshData) refreshData();
        }}
        onAssignRider={handleAssignPickupRider}
        onOpenShipment={(trk) => {
          const s = shipments.find((item) => item.tracking_number === trk);
          if (s) handleOpenDetail(s);
        }}
      />,
      'wide',
      { hideHeader: true }
    );
  };

  const handlePrint = (order) => {
    const s = order.rawShipment || order;
    const cust = findCustomer(s.customer_id);
    const origB = s.branch_id ? findBranch(s.branch_id) : null;
    const destB = s.destination_branch_id ? findBranch(s.destination_branch_id) : null;
    printShipmentLabel(s, company, cust, origB, destB, {
      chargeSettings: chargeSettings ? chargeSettings() : null,
    });
  };

  const handlePrintSelected = () => {
    const targetOrders = selectedOrderIds.length > 0
      ? displayOrders.filter((o) => selectedOrderIds.includes(o.id))
      : displayOrders.slice(0, 1);

    if (targetOrders.length === 0) {
      alert('Please select at least one order to print shipping label.');
      return;
    }

    targetOrders.forEach((o, i) => {
      setTimeout(() => {
        handlePrint(o);
      }, i * 300);
    });
  };

  const handleRefreshOrders = () => {
    if (refreshData) refreshData();
    loadDirectData();
    loadPickupRequests();
    checkSequence();
  };

  const handleExport = () => {
    if (displayOrders.length === 0) {
      alert('No orders available to export.');
      return;
    }

    const headers = [
      'Order ID',
      'Ref ID',
      'Status',
      'Customer Name',
      'Customer Phone',
      'Delivery Address',
      'Destination Branch',
      'Destination Branch Contact',
      'Sender Name',
      'Sender Phone',
      'Sender Address',
      'Sender Branch',
      'Sender Branch Contact',
      'Product Description',
      'Order Type',
      'COD Amount (NPR)',
      'Service Charge (NPR)',
      'Last Comment',
      'Booked Date',
    ];

    const rows = displayOrders.map((o) => [
      o.tracking_number,
      o.vendor_reference_id,
      o.status_label,
      o.receiver_name,
      o.receiver_phone,
      o.formatted_address || o.delivery_address,
      o.destination_hub,
      o.destination_branch_phone,
      o.sender_name,
      o.sender_phone,
      o.sender_address,
      o.sender_branch,
      o.sender_branch_phone,
      o.product_description,
      o.order_type,
      o.cod_amount,
      o.delivery_fee,
      o.last_comment,
      o.created_display,
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map((row) =>
        row.map((field) => `"${String(field || '').replace(/"/g, '""')}"`).join(',')
      ),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Admin_Order_List_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrintReport = () => {
    if (displayOrders.length === 0) {
      alert('No orders available to generate report.');
      return;
    }

    const win = window.open('', '_blank');
    if (!win) {
      alert('Please allow popups to view and print the Order List Report.');
      return;
    }

    const totalCod = displayOrders.reduce((sum, o) => sum + (Number(o.cod_amount) || 0), 0);
    const totalFee = displayOrders.reduce((sum, o) => sum + (Number(o.delivery_fee) || 0), 0);
    const reportDate = new Date().toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    const rowsHtml = displayOrders
      .map(
        (o, idx) => `
      <tr>
        <td style="text-align: center;">${idx + 1}</td>
        <td>
          <strong style="color: #dc2626;">${o.tracking_number}</strong><br/>
          ${o.vendor_reference_id ? `<span style="font-size: 10px; color: #64748b;">Ref: ${o.vendor_reference_id}</span>` : ''}
        </td>
        <td>
          <span style="display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 600; text-transform: uppercase; background: #e0f2fe; color: #0369a1;">
            ${o.status_label || 'Pending'}
          </span>
        </td>
        <td>
          <strong>${o.receiver_name}</strong><br/>
          <span style="font-size: 10.5px; color: #475569;">${o.receiver_phone || ''}</span><br/>
          <span style="font-size: 10px; color: #64748b;">${o.formatted_address || o.delivery_address || '—'}</span>
        </td>
        <td style="max-width: 180px;">
          <strong style="color: #0f172a;">${o.product_description || '—'}</strong>
        </td>
        <td>${o.order_type || 'Delivery Order'}</td>
        <td>${o.destination_hub || '—'}</td>
        <td style="text-align: right; font-weight: 600;">Rs. ${Number(o.cod_amount).toLocaleString()}</td>
        <td style="text-align: right; color: #475569;">Rs. ${Number(o.delivery_fee).toLocaleString()}</td>
        <td style="text-align: center; font-size: 10.5px;">${o.created_display || '—'}</td>
      </tr>
    `
      )
      .join('');

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Order List Report — R.T.C. Courier</title>
          <meta charset="utf-8" />
          <style>
            @page {
              size: A4 landscape;
              margin: 8mm;
            }
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
              color: #1e293b;
              margin: 0;
              padding: 16px;
              font-size: 11px;
            }
            .report-header {
              display: flex;
              justify-content: space-between;
              align-items: center;
              border-bottom: 2px solid #dc2626;
              padding-bottom: 12px;
              margin-bottom: 14px;
            }
            .brand-title {
              font-size: 18px;
              font-weight: 700;
              color: #dc2626;
              letter-spacing: -0.5px;
            }
            .report-title {
              font-size: 14px;
              font-weight: 600;
              color: #0f172a;
            }
            .meta-box {
              font-size: 11px;
              color: #475569;
              text-align: right;
              line-height: 1.4;
            }
            .report-table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 10px;
            }
            .report-table th {
              background: #f8fafc;
              border-bottom: 2px solid #cbd5e1;
              color: #475569;
              font-size: 10px;
              font-weight: 700;
              text-transform: uppercase;
              padding: 6px 8px;
              text-align: left;
            }
            .report-table td {
              border-bottom: 1px solid #f1f5f9;
              padding: 6px 8px;
              vertical-align: top;
            }
            .report-summary-strip {
              display: flex;
              justify-content: space-between;
              margin-top: 14px;
              padding: 10px 14px;
              background: #f8fafc;
              border-radius: 6px;
              border: 1px solid #e2e8f0;
              font-weight: 600;
              font-size: 12px;
            }
            .signature-row {
              display: flex;
              justify-content: space-between;
              margin-top: 40px;
              padding-top: 20px;
            }
            .sig-line {
              border-top: 1px dashed #94a3b8;
              width: 180px;
              text-align: center;
              font-size: 11px;
              color: #64748b;
              padding-top: 4px;
            }
          </style>
        </head>
        <body>
          <div class="report-header">
            <div>
              <div class="brand-title">R.T.C. COURIER PVT. LTD.</div>
              <div class="report-title">Central Order List Report</div>
              <div style="color: #64748b; font-size: 11px; margin-top: 2px;">
                Branch / Operations Portal • Verified Cloudflare D1 Records
              </div>
            </div>
            <div class="meta-box">
              <div><strong>Generated:</strong> ${reportDate}</div>
              <div><strong>Total Orders:</strong> ${displayOrders.length}</div>
              <div><strong>Active Filter:</strong> ${appliedFilters.status !== 'all' ? appliedFilters.status : 'All Statuses'}</div>
            </div>
          </div>

          <table class="report-table">
            <thead>
              <tr>
                <th style="width: 25px; text-align: center;">#</th>
                <th>Order ID</th>
                <th>Status</th>
                <th>Customer / Receiver</th>
                <th>Product Description</th>
                <th>Order Type</th>
                <th>Destination</th>
                <th style="text-align: right;">COD Amount</th>
                <th style="text-align: right;">Delivery Fee</th>
                <th style="text-align: center;">Booked Date</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>

          <div class="report-summary-strip">
            <div>Total Orders: <span style="color: #dc2626;">${displayOrders.length}</span></div>
            <div>Total COD Amount: <span style="color: #059669;">Rs. ${totalCod.toLocaleString()}</span></div>
            <div>Total Delivery Charges: <span>Rs. ${totalFee.toLocaleString()}</span></div>
          </div>

          <div class="signature-row">
            <div class="sig-line">Prepared By (Dispatcher)</div>
            <div class="sig-line">Branch Supervisor</div>
            <div class="sig-line">Authorized Signature</div>
          </div>

          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const pendingPickupCount = useMemo(() => {
    return pickupRequests.filter((r) => r.status === 'pending').length;
  }, [pickupRequests]);

    // ── Compute 4 Metric Summary Cards matching Riders Page ──
  const orderMetrics = useMemo(() => {
    const list = allOrders || [];
    const total = list.length;
    let delivered = 0;
    let inTransit = 0;
    let pending = 0;
    let returned = 0;
    let totalCod = 0;

    list.forEach((o) => {
      totalCod += Number(o.cod_amount) || 0;
      const st = String(o.status || '').toLowerCase();
      if (st === 'delivered') {
        delivered++;
      } else if (['dispatched', 'in_transit', 'out_for_delivery', 'picked_up', 'received_at_hub'].includes(st)) {
        inTransit++;
      } else if (['return_received', 'returned_to_vendor', 'follow_up_for_return', 'return', 'cancelled', 'cancelled_and_returned'].includes(st)) {
        returned++;
      } else {
        pending++;
      }
    });

    return {
      total,
      delivered,
      inTransit,
      pending,
      returned,
      pendingOrReturn: pending + returned,
      totalCod,
    };
  }, [allOrders]);

  return (
    <div className="order-list-page-container">
      {/* Top Operations Header Bar */}
      <div className="view-head" style={{ marginBottom: '14px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 700, color: '#0f172a' }}>
            Operations & Orders
          </h1>
          <p className="view-subtitle" style={{ margin: '2px 0 0', fontSize: '12.5px', color: 'var(--text-muted)' }}>
            Cloudflare D1 Central Dispatch: Real-time orders, lifecycle management & branch routing.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              if (typeof refreshData === 'function') refreshData({ forceLive: true });
            }}
            title="Fetch latest live shipment statuses from Cloudflare D1 and 3PL carriers"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <RefreshCw size={14} />
            <span>Sync Live Status</span>
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={handleCheckOrResequence}
            disabled={checkingSeq}
            title="Verify that Order IDs are sequential without missing numbers in D1"
            style={{
              borderColor: seqStatus?.gaps_count > 0 ? '#ef4444' : '#bbf7d0',
              color: seqStatus?.gaps_count > 0 ? '#b91c1c' : '#15803d',
              background: seqStatus?.gaps_count > 0 ? '#fef2f2' : '#f0fdf4',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Hash size={14} />
            <span>
              {checkingSeq
                ? 'Checking...'
                : seqStatus?.gaps_count > 0
                ? `Fix Sequence (${seqStatus.gaps_count} missing)`
                : `Sequential IDs (1-${seqStatus?.max_counter || allOrders.length || '10'})`}
            </span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', borderBottom: '1px solid var(--border)', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => switchTab('shipments')}
          style={{
            padding: '9px 15px',
            fontSize: '13px',
            fontWeight: 600,
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'shipments' ? '3px solid #dc2626' : '3px solid transparent',
            color: activeTab === 'shipments' ? '#dc2626' : 'var(--text-muted)',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
          }}
        >
          <Package size={15} />
          <span>All Orders / Shipments ({allOrders.length})</span>
        </button>

        <button
          type="button"
          onClick={() => switchTab('pickup_requests')}
          style={{
            padding: '9px 15px',
            fontSize: '13px',
            fontWeight: 600,
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'pickup_requests' ? '3px solid #dc2626' : '3px solid transparent',
            color: activeTab === 'pickup_requests' ? '#dc2626' : 'var(--text-muted)',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
          }}
        >
          <Truck size={15} />
          <span>Vendor Pickup Requests ({pickupRequests.length})</span>
          {pendingPickupCount > 0 && (
            <span
              style={{
                background: '#dc2626',
                color: '#fff',
                padding: '1px 7px',
                borderRadius: '10px',
                fontSize: '11px',
                fontWeight: 700,
              }}
            >
              {pendingPickupCount} pending
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => switchTab('exchange')}
          style={{
            padding: '9px 15px',
            fontSize: '13px',
            fontWeight: 600,
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'exchange' ? '3px solid #dc2626' : '3px solid transparent',
            color: activeTab === 'exchange' ? '#dc2626' : 'var(--text-muted)',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
          }}
        >
          <Repeat size={15} />
          <span>Exchange Orders ({exchangeCount})</span>
        </button>

        <button
          type="button"
          onClick={() => switchTab('returns')}
          style={{
            padding: '9px 15px',
            fontSize: '13px',
            fontWeight: 600,
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'returns' ? '3px solid #dc2626' : '3px solid transparent',
            color: activeTab === 'returns' ? '#dc2626' : 'var(--text-muted)',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
          }}
        >
          <RotateCcw size={15} />
          <span>Returns ({returnsCount})</span>
        </button>

        <button
          type="button"
          onClick={() => switchTab('comments')}
          style={{
            padding: '9px 15px',
            fontSize: '13px',
            fontWeight: 600,
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'comments' ? '3px solid #dc2626' : '3px solid transparent',
            color: activeTab === 'comments' ? '#dc2626' : 'var(--text-muted)',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
          }}
        >
          <MessageSquare size={15} />
          <span>Comments &amp; Notes</span>
        </button>

        <button
          type="button"
          onClick={() => switchTab('trash')}
          style={{
            padding: '9px 15px',
            fontSize: '13px',
            fontWeight: 600,
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'trash' ? '3px solid #dc2626' : '3px solid transparent',
            color: activeTab === 'trash' ? '#dc2626' : 'var(--text-muted)',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
          }}
        >
          <RotateCcw size={15} />
          <span>Deleted Orders / Trash ({trashCount})</span>
        </button>
      </div>

      {/* ─── TAB 1: PICKUP REQUESTS VIEW ─── */}
      {activeTab === 'pickup_requests' && (
        <div>
          <div
            className="panel"
            style={{
              padding: '12px 16px',
              marginBottom: '14px',
              background: '#f0fdf4',
              borderLeft: '4px solid #16a34a',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#166534' }}>
                📦 Vendor Pickup Requests (D1 Database)
              </div>
              <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
                Review incoming bulk pickup requests from registered vendors, assign pickup riders, and confirm parcels upon arrival at the branch hub.
              </div>
            </div>
            <button
              type="button"
              className="btn-secondary"
              onClick={loadPickupRequests}
              style={{ fontSize: '12px', padding: '5px 10px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <RotateCcw size={13} className={loadingPickups ? 'spin' : ''} />
              <span>Refresh Pickups</span>
            </button>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Req #</th>
                  <th>Vendor</th>
                  <th>Pickup Address & Contact</th>
                  <th>Branch Hub</th>
                  <th>Packages & Weight</th>
                  <th>Order IDs</th>
                  <th>Status & Timestamps</th>
                  <th>Assigned Rider</th>
                  <th style={{ textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pickupRequests.map((req) => {
                  const trkCount = req.tracking_numbers?.length || req.package_count || 1;
                  const isPending = !req.status || req.status === 'pending';
                  const isAccepted = req.status === 'accepted';
                  const isAssigned = req.status === 'assigned';
                  const isPickedUp = req.status === 'picked_up';
                  const isReceived = req.status === 'received_at_branch';

                  return (
                    <tr key={req.id}>
                      {/* 1. Request ID */}
                      <td className="mono" style={{ fontWeight: 800 }}>
                        <button
                          type="button"
                          onClick={() => handleOpenWorkflowDetails(req)}
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            font: 'inherit',
                            fontWeight: 800,
                            color: '#dc2626',
                            cursor: 'pointer',
                            textDecoration: 'underline',
                          }}
                          title="Click to view 5-stage workflow details"
                        >
                          #{req.id}
                        </button>
                      </td>

                      {/* 2. Vendor */}
                      <td>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>{req.vendor_name || `Vendor #${req.vendor_id}`}</div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          Pref: {req.preferred_date || 'Today'} · {req.preferred_time || 'Morning'}
                        </div>
                      </td>

                      {/* 3. Pickup Address & Contact */}
                      <td>
                        <div style={{ fontSize: '12.5px', color: '#0f172a', fontWeight: 500 }}>{req.pickup_address}</div>
                        <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                          {req.contact_person && <span>{req.contact_person} · </span>}
                          <a href={`tel:${req.contact_phone}`} style={{ color: '#0284c7', textDecoration: 'none', fontWeight: 600 }}>
                            {req.contact_phone}
                          </a>
                        </div>
                        {req.notes && (
                          <div style={{ fontSize: '11px', color: '#b45309', marginTop: '2px', fontStyle: 'italic' }}>
                            Note: {req.notes}
                          </div>
                        )}
                      </td>

                      {/* 4. Branch Hub */}
                      <td>
                        <span style={{ fontWeight: 600, color: '#334155' }}>{req.branch_name || `Branch #${req.branch_id}`}</span>
                      </td>

                      {/* 5. Packages & Weight */}
                      <td>
                        <span
                          style={{
                            background: '#e0f2fe',
                            color: '#0369a1',
                            padding: '3px 8px',
                            borderRadius: '12px',
                            fontSize: '11px',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {trkCount} parcel{trkCount > 1 ? 's' : ''} (~{req.total_weight_kg || 1} kg)
                        </span>
                      </td>

                      {/* 6. Order IDs */}
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', maxWidth: '190px' }}>
                          {(req.tracking_numbers || []).slice(0, 3).map((trk, i) => {
                            const matchedShipment = shipments.find((s) => s.tracking_number === trk);
                            return (
                              <button
                                key={i}
                                type="button"
                                onClick={() => {
                                  if (matchedShipment) handleOpenDetail(matchedShipment);
                                }}
                                className="mono"
                                style={{
                                  fontSize: '10.5px',
                                  background: '#f1f5f9',
                                  color: '#334155',
                                  padding: '1px 5px',
                                  borderRadius: '4px',
                                  border: '1px solid #e2e8f0',
                                  cursor: matchedShipment ? 'pointer' : 'default',
                                  fontWeight: 600,
                                }}
                                title={matchedShipment ? 'View Shipment Details' : trk}
                              >
                                {trk}
                              </button>
                            );
                          })}
                          {(req.tracking_numbers?.length || 0) > 3 && (
                            <button
                              type="button"
                              onClick={() => handleOpenWorkflowDetails(req)}
                              style={{
                                fontSize: '10.5px',
                                color: '#dc2626',
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                fontWeight: 600,
                              }}
                            >
                              +{req.tracking_numbers.length - 3} more
                            </button>
                          )}
                        </div>
                      </td>

                      {/* 7. 5-Stage Status & Timestamps */}
                      <td>
                        <div
                          onClick={() => handleOpenWorkflowDetails(req)}
                          style={{ cursor: 'pointer', display: 'inline-block' }}
                          title="Click to view 5-stage lifecycle audit trail"
                        >
                          {isReceived && (
                            <span className="order-status-pill at-destination-hub" style={{ background: '#e0f2fe', color: '#0369a1', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <CheckCircle2 size={12} />
                              <span>5/5 Received at Hub</span>
                            </span>
                          )}
                          {isPickedUp && (
                            <span className="order-status-pill delivered" style={{ background: '#dcfce7', color: '#166534', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <Truck size={12} />
                              <span>4/5 Picked Up</span>
                            </span>
                          )}
                          {isAssigned && (
                            <span className="order-status-pill at-destination-hub" style={{ background: '#eff6ff', color: '#1e40af', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <Bike size={12} />
                              <span>3/5 Rider Assigned</span>
                            </span>
                          )}
                          {isAccepted && (
                            <span className="order-status-pill at-destination-hub" style={{ background: '#f3e8ff', color: '#6b21a8', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <CheckCircle2 size={12} />
                              <span>2/5 Request Accepted</span>
                            </span>
                          )}
                          {isPending && (
                            <span className="order-status-pill pickup-process" style={{ background: '#fef3c7', color: '#92400e', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <Calendar size={12} />
                              <span>1/5 Pickup Requested</span>
                            </span>
                          )}
                        </div>

                        <div style={{ fontSize: '10.5px', marginTop: '4px', lineHeight: 1.3 }}>
                          {req.received_at_branch_at ? (
                            <div style={{ color: '#0369a1', fontWeight: 600 }}>Arrived: {formatDateTimeAMPM(req.received_at_branch_at)}</div>
                          ) : req.picked_up_at ? (
                            <div style={{ color: '#166534', fontWeight: 600 }}>Collected: {formatDateTimeAMPM(req.picked_up_at)}</div>
                          ) : req.assigned_at ? (
                            <div style={{ color: '#1e40af', fontWeight: 600 }}>Assigned: {formatDateTimeAMPM(req.assigned_at)}</div>
                          ) : req.accepted_at ? (
                            <div style={{ color: '#6b21a8', fontWeight: 600 }}>Accepted: {formatDateTimeAMPM(req.accepted_at)}</div>
                          ) : (
                            <div style={{ color: '#64748b' }}>Submitted: {req.created_at ? formatDateTimeAMPM(req.created_at) : 'Today'}</div>
                          )}
                        </div>
                      </td>

                      {/* 8. Assigned Rider */}
                      <td>
                        {req.assigned_courier_name ? (
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '12px', color: '#0f172a' }}>{req.assigned_courier_name}</div>
                            {req.assigned_courier_phone && (
                              <div style={{ fontSize: '11px', color: '#64748b' }}>
                                <a href={`tel:${req.assigned_courier_phone}`} style={{ color: '#0284c7', textDecoration: 'none' }}>
                                  {req.assigned_courier_phone}
                                </a>
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="muted" style={{ fontSize: '12px' }}>Unassigned</span>
                        )}
                      </td>

                      {/* 9. Actions */}
                      <td style={{ textAlign: 'center' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          {isPending && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleAcceptPickupRequest(req)}
                                style={{
                                  background: '#f3e8ff',
                                  color: '#6b21a8',
                                  border: '1px solid #d8b4fe',
                                  borderRadius: '4px',
                                  padding: '3px 8px',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '3px',
                                }}
                                title="Step 2: Accept Vendor Request"
                              >
                                <Check size={11} />
                                <span>Accept</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleAssignPickupRider(req)}
                                style={{
                                  background: '#eff6ff',
                                  color: '#1d4ed8',
                                  border: '1px solid #bfdbfe',
                                  borderRadius: '4px',
                                  padding: '3px 8px',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '3px',
                                }}
                                title="Step 3: Assign Rider"
                              >
                                <Bike size={11} />
                                <span>Assign</span>
                              </button>
                            </>
                          )}

                          {isAccepted && (
                            <button
                              type="button"
                              onClick={() => handleAssignPickupRider(req)}
                              style={{
                                background: '#eff6ff',
                                color: '#1d4ed8',
                                border: '1px solid #bfdbfe',
                                borderRadius: '4px',
                                padding: '3px 8px',
                                fontSize: '11px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                              }}
                              title="Step 3: Assign Rider"
                            >
                              <Bike size={11} />
                              <span>Assign Rider</span>
                            </button>
                          )}

                          {isAssigned && (
                            <button
                              type="button"
                              onClick={() => handleConfirmPickupCollected(req)}
                              style={{
                                background: '#ecfdf5',
                                color: '#047857',
                                border: '1px solid #a7f3d0',
                                borderRadius: '4px',
                                padding: '3px 8px',
                                fontSize: '11px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                              }}
                              title="Step 4: Confirm rider collected parcel(s) from vendor"
                            >
                              <Truck size={11} />
                              <span>Mark Collected</span>
                            </button>
                          )}

                          {isPickedUp && (
                            <button
                              type="button"
                              onClick={() => handleReceivePickupAtBranch(req)}
                              style={{
                                background: '#f0f9ff',
                                color: '#0369a1',
                                border: '1px solid #bae6fd',
                                borderRadius: '4px',
                                padding: '3px 8px',
                                fontSize: '11px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                              }}
                              title="Step 5: Confirm arrival and receive at branch hub"
                            >
                              <CheckCircle2 size={11} />
                              <span>Receive at Hub</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleOpenWorkflowDetails(req)}
                            className="btn-icon"
                            style={{
                              padding: '4px 6px',
                              border: '1px solid #e2e8f0',
                              borderRadius: '4px',
                              background: '#fff',
                              cursor: 'pointer',
                              color: '#475569',
                            }}
                            title="View 5-Stage Lifecycle Stepper & Details"
                          >
                            <Eye size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {pickupRequests.length === 0 && (
                  <tr>
                    <td colSpan={9} className="table-empty">
                      No pickup requests recorded in D1 database.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── TAB: DELETED ORDERS / TRASH RESTORE VIEW ─── */}
      {activeTab === 'trash' && (
        <div style={{ background: '#ffffff', borderRadius: '10px', border: '1px solid #e2e8f0', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  Deleted Orders & Trash Restore
                </h2>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '11px',
                    fontWeight: 600,
                    color: '#dc2626',
                    background: '#fef2f2',
                    padding: '2px 8px',
                    borderRadius: '12px',
                    border: '1px solid #fecaca',
                  }}
                >
                  D1 Trash Backups
                </span>
                <span style={{ fontSize: '12.5px', color: '#64748b' }}>
                  ({trashCount} deleted {trashCount === 1 ? 'order' : 'orders'})
                </span>
              </div>
              <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#64748b' }}>
                Deleted orders are preserved in Cloudflare D1. Click <strong>Restore Order</strong> to instantly recover any order back to the active Order List.
              </p>
            </div>
            <button
              type="button"
              onClick={() => switchTab('shipments')}
              className="btn-secondary"
              style={{ padding: '6px 14px', fontSize: '12.5px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <span>Back to Active Orders</span>
            </button>
          </div>

          <RestoreDeletedOrdersModal
            companyId={company?.id || 1}
            onClose={() => switchTab('shipments')}
            onRestored={async () => {
              if (typeof refreshData === 'function') refreshData();
              await loadDirectData();
              await loadTrashCount();
            }}
          />
        </div>
      )}

      {/* ─── TAB 2: MAIN ORDER LIST VIEW (Matches User Screenshot Exactly) ─── */}
      {activeTab !== 'pickup_requests' && activeTab !== 'trash' && (
        <div>
          {/* Informative banners for Exchange / Returns / Comments */}
          {activeTab === 'exchange' && (
            <div
              className="panel"
              style={{
                padding: '10px 14px',
                marginBottom: '12px',
                background: '#eff6ff',
                borderLeft: '4px solid #2563eb',
                fontSize: '12.5px',
                color: '#1e40af',
                fontWeight: 500,
              }}
            >
              🔄 Exchange Orders: Showing orders marked as product swap / replacement.
            </div>
          )}

          {activeTab === 'returns' && (
            <div
              className="panel"
              style={{
                padding: '10px 14px',
                marginBottom: '12px',
                background: '#fef2f2',
                borderLeft: '4px solid #dc2626',
                fontSize: '12.5px',
                color: '#991b1b',
                fontWeight: 500,
              }}
            >
              🔄 Returns (RTV): Showing failed deliveries, returned items, and parcels pending Return to Vendor.
            </div>
          )}

          {/* ─── 1. Top View Head (Title + Subtitle + Action Buttons matching Riders Page) ─── */}
          <div
            className="view-head"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '16px',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <h1 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  Order List
                </h1>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '11px',
                    fontWeight: 600,
                    color: '#059669',
                    background: '#ecfdf5',
                    padding: '2px 8px',
                    borderRadius: '12px',
                    border: '1px solid #a7f3d0',
                  }}
                  title="Connected to Cloudflare D1 Database"
                >
                  <Database size={11} />
                  D1 Database
                </span>
                <span style={{ fontSize: '12.5px', color: '#6b7280', fontWeight: 500 }}>
                  ({displayOrders.length} {displayOrders.length === 1 ? 'Order' : 'Orders'}{displayOrders.length !== allOrders.length ? ` of ${allOrders.length}` : ''})
                </span>
              </div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>
                Central operations: Real-time orders, parcel dispatch, branch transfers & status monitoring.
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleCheckOrResequence}
                disabled={checkingSeq}
                title="Verify sequential order numbering in D1"
                style={{
                  padding: '7px 12px',
                  borderRadius: '6px',
                  border: seqStatus?.gaps_count > 0 ? '1px solid #fecaca' : '1px solid #bbf7d0',
                  background: seqStatus?.gaps_count > 0 ? '#fef2f2' : '#f0fdf4',
                  color: seqStatus?.gaps_count > 0 ? '#b91c1c' : '#15803d',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <Hash size={13} />
                <span>
                  {checkingSeq
                    ? 'Checking...'
                    : seqStatus?.gaps_count > 0
                    ? `Fix Sequence (${seqStatus.gaps_count} missing)`
                    : `Sequential IDs (1-${seqStatus?.max_counter || allOrders.length || '10'})`}
                </span>
              </button>

              <button
                type="button"
                onClick={handleRefreshOrders}
                disabled={loading}
                style={{
                  padding: '7px 14px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
                }}
                title="Refresh Orders from Cloudflare D1"
              >
                <RotateCcw size={14} className={loading ? 'spin' : ''} />
                <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
              </button>

              <button
                type="button"
                onClick={handlePrintSelected}
                style={{
                  padding: '7px 14px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
                }}
                title="Print shipping label with QR and barcode"
              >
                <Printer size={14} />
                <span>Print Label</span>
              </button>

              <button
                type="button"
                onClick={handleExport}
                style={{
                  padding: '7px 14px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
                }}
                title="Export orders to CSV"
              >
                <Download size={14} />
                <span>Export CSV</span>
              </button>

              <button
                type="button"
                onClick={handlePrintReport}
                style={{
                  padding: '7px 14px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
                }}
                title="Print or Save Order List Report as PDF"
              >
                <FileText size={14} />
                <span>Print Report</span>
              </button>

              <button
                type="button"
                onClick={handleOpenRestoreModal}
                style={{
                  padding: '7px 14px',
                  borderRadius: '6px',
                  border: '1px solid #bbf7d0',
                  background: '#f0fdf4',
                  color: '#15803d',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
                }}
                title="View and restore deleted orders from Cloudflare D1 trash"
              >
                <RotateCcw size={14} />
                <span>Restore Deleted ({trashCount})</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/company/orders/create')}
                style={{
                  padding: '7px 16px',
                  borderRadius: '6px',
                  border: 'none',
                  background: '#dc2626',
                  color: '#ffffff',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 1px 2px rgba(220, 38, 38, 0.25)',
                }}
              >
                <Plus size={15} />
                <span>+ Create Order</span>
              </button>
            </div>
          </div>

          {/* ─── 2. Metric Summary Cards (4 Cards matching Riders Page) ─── */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '12px',
              marginBottom: '16px',
            }}
          >
            {/* Card 1: Total Orders */}
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '14px 16px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
              }}
            >
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                Total Orders
              </div>
              <div style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
                {orderMetrics.total}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                Total COD: <strong style={{ color: '#0f172a' }}>Rs. {Number(orderMetrics.totalCod || 0).toLocaleString()}</strong>
              </div>
            </div>

            {/* Card 2: Delivered Orders */}
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '14px 16px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
              }}
            >
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#16a34a', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                Delivered Orders
              </div>
              <div style={{ fontSize: '22px', fontWeight: 800, color: '#15803d', marginTop: '4px' }}>
                {orderMetrics.delivered}
              </div>
              <div style={{ fontSize: '11.5px', color: '#16a34a', marginTop: '2px', fontWeight: 600 }}>
                {orderMetrics.total > 0 ? Math.round((orderMetrics.delivered / orderMetrics.total) * 100) : 0}% delivery success rate
              </div>
            </div>

            {/* Card 3: In Transit / Out for Delivery */}
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '14px 16px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
              }}
            >
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                In Transit / Out for Delivery
              </div>
              <div style={{ fontSize: '22px', fontWeight: 800, color: '#1d4ed8', marginTop: '4px' }}>
                {orderMetrics.inTransit}
              </div>
              <div style={{ fontSize: '11.5px', color: '#2563eb', marginTop: '2px', fontWeight: 600 }}>
                Dispatched or out with rider
              </div>
            </div>

            {/* Card 4: Pending & Returns */}
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '14px 16px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
              }}
            >
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#d97706', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                Pending & Returns
              </div>
              <div style={{ fontSize: '22px', fontWeight: 800, color: '#b45309', marginTop: '4px' }}>
                {orderMetrics.pendingOrReturn}
              </div>
              <div style={{ fontSize: '11.5px', color: '#b45309', marginTop: '2px', fontWeight: 600 }}>
                {orderMetrics.pending} pending, {orderMetrics.returned} returns
              </div>
            </div>
          </div>

          {/* ─── 3. Advanced Filter Bar (Matches Riders Page Structure) ─── */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '16px',
              marginBottom: '16px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
            }}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleApplyFilters();
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  flexWrap: 'wrap',
                  gap: '12px',
                }}
              >
                {/* 1. Branch / Hub Dropdown */}
                <div style={{ flex: '1.2', minWidth: '160px' }}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: '#475569',
                      textTransform: 'uppercase',
                      letterSpacing: '0.4px',
                      marginBottom: '4px',
                    }}
                  >
                    Branch / Hub
                  </label>
                  <SearchableBranchFilter
                    value={selectedHub}
                    onChange={handleBranchChange}
                    branches={vendorBranches}
                    placeholder="Select Branch"
                  />
                </div>

                {/* 1b. Vendor Dropdown */}
                <div style={{ flex: '1.2', minWidth: '165px' }}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: '#475569',
                      textTransform: 'uppercase',
                      letterSpacing: '0.4px',
                      marginBottom: '4px',
                    }}
                  >
                    Vendor
                  </label>
                  <SearchableSelect
                    value={selectedVendor}
                    onChange={handleVendorChange}
                    options={vendorOptions}
                    placeholder="All Vendors"
                    searchPlaceholder="Search vendor name or phone..."
                    height="38px"
                    minDropdownWidth="260px"
                  />
                </div>

                {/* 2. Order Status Dropdown */}
                <div style={{ flex: '1.1', minWidth: '140px' }}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: '#475569',
                      textTransform: 'uppercase',
                      letterSpacing: '0.4px',
                      marginBottom: '4px',
                    }}
                  >
                    Order Status
                  </label>
                  <SearchableSelect
                    value={selectedStatus}
                    onChange={(val) => setSelectedStatus(val || 'all')}
                    options={orderStatusOptions}
                    placeholder="All Statuses"
                    searchPlaceholder="Search order status..."
                    height="38px"
                  />
                </div>

                {/* 3. Order Type Dropdown */}
                <div style={{ flex: '1.1', minWidth: '130px' }}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: '#475569',
                      textTransform: 'uppercase',
                      letterSpacing: '0.4px',
                      marginBottom: '4px',
                    }}
                  >
                    Order Type
                  </label>
                  <SearchableSelect
                    value={selectedOrderType}
                    onChange={(val) => setSelectedOrderType(val || 'all')}
                    options={orderTypeOptions}
                    placeholder="All Order Types"
                    searchPlaceholder="Search order type..."
                    height="38px"
                  />
                </div>

                {/* 3b. Channel / Courier Filter (Internal Fleet vs 3PL) */}
                <div style={{ flex: '1.1', minWidth: '140px' }}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: '#475569',
                      textTransform: 'uppercase',
                      letterSpacing: '0.4px',
                      marginBottom: '4px',
                    }}
                  >
                    Channel / 3PL
                  </label>
                  <SearchableSelect
                    value={selectedCourierFilter}
                    onChange={(val) => setSelectedCourierFilter(val || 'all')}
                    options={courierFilterOptions}
                    placeholder="All Channels"
                    searchPlaceholder="Filter delivery channel..."
                    height="38px"
                  />
                </div>

                {/* 4. Time Period / Date Preset */}
                <div style={{ flex: '1.1', minWidth: '130px' }}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: '#475569',
                      textTransform: 'uppercase',
                      letterSpacing: '0.4px',
                      marginBottom: '4px',
                    }}
                  >
                    Time Period
                  </label>
                  <SearchableSelect
                    value={datePreset || 'all_time'}
                    onChange={(val) => {
                      setDatePreset(val);
                      if (val === 'all_time' || !val) {
                        setStartDate('');
                        setEndDate('');
                      } else {
                        applyPreset(val, false);
                      }
                    }}
                    options={timePeriodOptions}
                    placeholder="All Time"
                    searchPlaceholder="Search period..."
                    height="38px"
                  />
                </div>

                {/* 5. Search Keyword Input (Dual-ID: Internal or 3PL ID) */}
                <div style={{ flex: '1.6', minWidth: '220px' }}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: '#475569',
                      textTransform: 'uppercase',
                      letterSpacing: '0.4px',
                      marginBottom: '4px',
                    }}
                  >
                    Search Order (Dual-ID)
                  </label>
                  <div
                    style={{
                      position: 'relative',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <Search
                      size={15}
                      style={{
                        position: 'absolute',
                        left: '10px',
                        color: '#94a3b8',
                        pointerEvents: 'none',
                      }}
                    />
                    <input
                      type="text"
                      placeholder="Search by RTC Order ID or Third-Party Order ID..."
                      value={searchOrderId}
                      onChange={(e) => setSearchOrderId(e.target.value)}
                      style={{
                        width: '100%',
                        height: '38px',
                        padding: '0 32px 0 34px',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        fontSize: '12.5px',
                        color: '#1e293b',
                        background: '#ffffff',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                    {searchOrderId && (
                      <button
                        type="button"
                        onClick={() => setSearchOrderId('')}
                        style={{
                          position: 'absolute',
                          right: '8px',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          padding: '2px',
                          color: '#94a3b8',
                        }}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {/* 6. Filter Action Buttons */}
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button
                    type="submit"
                    style={{
                      height: '38px',
                      padding: '0 18px',
                      borderRadius: '6px',
                      border: 'none',
                      background: '#16a34a',
                      color: '#ffffff',
                      fontSize: '13px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      boxShadow: '0 1px 2px rgba(22, 163, 74, 0.25)',
                      transition: 'background 0.15s ease',
                    }}
                  >
                    <Filter size={14} />
                    <span>Filter</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleClearFilters}
                    style={{
                      height: '38px',
                      padding: '0 14px',
                      borderRadius: '6px',
                      border: '1px solid #f87171',
                      background: '#ffffff',
                      color: '#dc2626',
                      fontSize: '13px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <X size={14} />
                    <span>Clear</span>
                  </button>
                </div>
              </div>
            </form>

            {/* ── Active Filter Badges ── */}
            {(appliedFilters.orderId || appliedFilters.startDate || appliedFilters.endDate || appliedFilters.orderType !== 'all' || appliedFilters.hub !== 'all' || appliedFilters.status !== 'all') && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '6px',
                  marginTop: '12px',
                  paddingTop: '10px',
                  borderTop: '1px solid #f1f5f9',
                }}
              >
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                  Active Filters:
                </span>

                {appliedFilters.hub !== 'all' && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '3px 8px',
                      borderRadius: '12px',
                      background: '#e0e7ff',
                      color: '#3730a3',
                      fontSize: '11.5px',
                      fontWeight: 600,
                    }}
                  >
                    Branch: {(branches || []).find((b) => String(b.id) === String(appliedFilters.hub))?.name || appliedFilters.hub}
                    <X
                      size={12}
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        setSelectedHub('all');
                        setAppliedFilters((prev) => ({ ...prev, hub: 'all' }));
                      }}
                    />
                  </span>
                )}

                {appliedFilters.status !== 'all' && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '3px 8px',
                      borderRadius: '12px',
                      background: '#fef3c7',
                      color: '#92400e',
                      fontSize: '11.5px',
                      fontWeight: 600,
                    }}
                  >
                    Status: {appliedFilters.status}
                    <X
                      size={12}
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        setSelectedStatus('all');
                        setAppliedFilters((prev) => ({ ...prev, status: 'all' }));
                      }}
                    />
                  </span>
                )}

                {appliedFilters.orderType !== 'all' && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '3px 8px',
                      borderRadius: '12px',
                      background: '#eff6ff',
                      color: '#1e40af',
                      fontSize: '11.5px',
                      fontWeight: 600,
                    }}
                  >
                    Type: {appliedFilters.orderType}
                    <X
                      size={12}
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        setSelectedOrderType('all');
                        setAppliedFilters((prev) => ({ ...prev, orderType: 'all' }));
                      }}
                    />
                  </span>
                )}

                {(appliedFilters.startDate || appliedFilters.endDate) && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '3px 8px',
                      borderRadius: '12px',
                      background: '#ecfdf5',
                      color: '#166534',
                      fontSize: '11.5px',
                      fontWeight: 600,
                    }}
                  >
                    Period: {appliedFilters.dateLabel || `${appliedFilters.startDate} to ${appliedFilters.endDate}`}
                    <X
                      size={12}
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        setStartDate('');
                        setEndDate('');
                        setDatePreset('');
                        setAppliedFilters((prev) => ({ ...prev, startDate: '', endDate: '', dateLabel: '' }));
                      }}
                    />
                  </span>
                )}

                {appliedFilters.orderId && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '3px 8px',
                      borderRadius: '12px',
                      background: '#fef2f2',
                      color: '#991b1b',
                      fontSize: '11.5px',
                      fontWeight: 600,
                    }}
                  >
                    Search: {appliedFilters.orderId}
                    <X
                      size={12}
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        setSearchOrderId('');
                        setAppliedFilters((prev) => ({ ...prev, orderId: '' }));
                      }}
                    />
                  </span>
                )}

                <button
                  type="button"
                  onClick={handleClearFilters}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#dc2626',
                    cursor: 'pointer',
                    fontSize: '11px',
                    fontWeight: 700,
                    marginLeft: '6px',
                    padding: '2px 4px',
                  }}
                >
                  Reset All
                </button>
              </div>
            )}
          </div>

          {/* Bulk Selection Actions Strip */}
          {selectedOrderIds.length > 0 && (
            <div
              className="panel"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '10px 16px',
                marginBottom: '14px',
                background: '#f8fafc',
                borderLeft: '4px solid #dc2626',
                borderRadius: '6px',
                flexWrap: 'wrap',
              }}
            >
              <span style={{ fontWeight: 700, fontSize: '13px', color: '#1e293b' }}>
                {selectedOrderIds.length} order{selectedOrderIds.length > 1 ? 's' : ''} selected:
              </span>
              <button
                type="button"
                className="btn-primary"
                onClick={handleBulkUpdateStatus}
                style={{
                  background: '#0284c7',
                  borderColor: '#0284c7',
                  fontSize: '12px',
                  padding: '5px 11px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <CheckCircle2 size={13} />
                <span>Update Status ({selectedOrderIds.length})</span>
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={handleBulkAssign}
                style={{
                  background: '#16a34a',
                  borderColor: '#16a34a',
                  fontSize: '12px',
                  padding: '5px 11px',
                }}
              >
                Send Out for Delivery
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={handleBulkForward}
                style={{ fontSize: '12px', padding: '5px 11px' }}
              >
                Send to Branch
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={handlePrintSelected}
                style={{ fontSize: '12px', padding: '5px 11px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              >
                <Printer size={13} />
                <span>Print Labels</span>
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={handleBulkCancel}
                style={{
                  fontSize: '12px',
                  padding: '5px 11px',
                  color: '#e11d48',
                  background: '#fff1f2',
                  borderColor: '#fecdd3',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <Ban size={13} />
                <span>Cancel Selected ({selectedOrderIds.length})</span>
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setSelectedOrderIds([])}
                style={{ fontSize: '12px', padding: '5px 11px', color: '#dc2626' }}
              >
                Deselect All
              </button>
            </div>
          )}

          {/* ─── 3. Order Table Card (Matches Screenshot Exactly) ─── */}
          <div className="order-table-card">
            <table className="order-table">
              <thead>
                <tr>
                  <th style={{ width: '40px', textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      onChange={handleToggleSelectAll}
                      style={{ cursor: 'pointer' }}
                    />
                  </th>
                  <th style={{ minWidth: '175px' }}>ORDER ID</th>
                  <th>STATUS</th>
                  <th style={{ minWidth: '220px', maxWidth: '280px' }}>CUSTOMERS</th>
                  <th style={{ minWidth: '240px', maxWidth: '300px' }}>SENDER</th>
                  <th style={{ minWidth: '220px', maxWidth: '280px' }}>ORDER TYPE</th>
                  <th style={{ textAlign: 'center', minWidth: '140px' }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {displayOrders.map((order) => {
                  const isSelected = selectedOrderIds.includes(order.id);
                  const raw = order.rawShipment || {};
                  return (
                    <tr key={order.id} className={isSelected ? 'selected-row' : ''}>
                      {/* 1. Checkbox */}
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleRow(order.id)}
                          style={{ cursor: 'pointer' }}
                        />
                      </td>

                      {/* 2. Order ID */}
                      <td>
                        <div className="amount-line">
                          <span className="amount-label">Order ID:</span>{' '}
                          <button
                            type="button"
                            className="order-id-link"
                            onClick={() => handleOpenDetail(order)}
                            style={{
                              display: 'inline',
                              fontWeight: 700,
                              color: 'var(--theme-color, #dc2626)',
                              padding: 0,
                              margin: 0,
                              border: 'none',
                              background: 'none',
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {order.tracking_number}
                          </button>
                        </div>
                        {Boolean(order.vendor_reference_id && order.vendor_reference_id.trim()) && (
                          <div className="amount-line">
                            <span className="amount-label">Ref ID:</span>{' '}
                            <span className="amount-val" style={{ fontWeight: 600, color: '#475569' }}>
                              {order.vendor_reference_id}
                            </span>
                          </div>
                        )}
                        {/* 3PL External Courier Handover Badge */}
                        {(() => {
                          const tpCourier = order.third_party_courier_name || raw.third_party_courier_name;
                          const tpId = order.third_party_order_id || raw.third_party_order_id;
                          if (tpId || tpCourier) {
                            return (
                              <div
                                style={{
                                  marginTop: '3px',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  background: '#f0f9ff',
                                  border: '1px solid #bae6fd',
                                  borderRadius: '4px',
                                  padding: '1.5px 5px',
                                  fontSize: '11px',
                                  maxWidth: '100%',
                                }}
                              >
                                <span style={{ fontWeight: 700, color: '#0369a1' }}>
                                  3PL: {tpCourier || 'External'}
                                </span>
                                {tpId && (
                                  <span style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0f172a' }}>
                                    #{tpId}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenQuickThirdParty(order);
                                  }}
                                  title="Edit 3PL tracking details"
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    padding: '0 2px',
                                    cursor: 'pointer',
                                    color: '#0284c7',
                                    display: 'flex',
                                    alignItems: 'center',
                                  }}
                                >
                                  <Edit2 size={10} />
                                </button>
                              </div>
                            );
                          }
                          return (
                            <div style={{ marginTop: '2px' }}>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenQuickThirdParty(order);
                                }}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: '#94a3b8',
                                  fontSize: '10px',
                                  cursor: 'pointer',
                                  padding: 0,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '2px',
                                }}
                                title="Assign manual Third-Party Courier Order ID"
                              >
                                <span>+ Link 3PL ID</span>
                              </button>
                            </div>
                          );
                        })()}
                        <div className="amount-line wrap-line" style={{ whiteSpace: 'normal', lineHeight: 1.35 }}>
                          <span className="amount-label">Date:</span>{' '}
                          <span className="amount-val" style={{ fontWeight: 500, color: '#64748b' }}>
                            {order.created_display || '—'}{order.created_time ? ` ${order.created_time}` : ''}
                          </span>
                        </div>
                      </td>

                      {/* 3. Status (Clickable pill opens status update modal) */}
                      <td>
                        <div
                          onClick={() => handleOpenUpdateStatus(order)}
                          style={{ cursor: 'pointer', display: 'inline-block' }}
                          title="Click to update status in Cloudflare D1"
                        >
                          <span className={`order-status-pill ${order.status_type}`}>
                            {order.status_label}
                          </span>
                        </div>
                        <div className="order-status-date">
                          {order.live_tracking_hub && (
                            <div style={{ fontSize: '11px', fontWeight: 600, color: '#0369a1', marginBottom: '2px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                              <MapPin size={10} />
                              <span>{order.live_tracking_hub}</span>
                            </div>
                          )}
                          <div>{order.status_date}</div>
                          {order.status_time && (
                            <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '1px' }}>
                              {order.status_time}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* 4. Customers */}
                      <td style={{ minWidth: '220px', maxWidth: '280px' }}>
                        <div className="amount-line">
                          <span className="amount-label">Name:</span>{' '}
                          <span className="amount-val" style={{ color: '#0f172a', fontWeight: 700 }}>
                            {order.receiver_name || '—'}
                          </span>
                        </div>
                        <div className="amount-line">
                          <span className="amount-label">Phone:</span>{' '}
                          <span className="amount-val" style={{ fontWeight: 600, color: '#334155' }}>
                            {order.receiver_phone || '—'}
                          </span>
                        </div>
                        <div className="amount-line wrap-line" style={{ whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: 1.35 }}>
                          <span className="amount-label" style={{ flexShrink: 0 }}>Address:</span>{' '}
                          <span
                            className="amount-val"
                            style={{ fontWeight: 500, color: '#475569' }}
                            title={order.formatted_address || order.delivery_address}
                          >
                            {order.formatted_address || order.delivery_address || '—'}
                          </span>
                        </div>
                        <div className="amount-line wrap-line" style={{ whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: 1.35 }}>
                          <span className="amount-label" style={{ flexShrink: 0 }}>Branch:</span>{' '}
                          <span
                            className="amount-val"
                            style={{ fontWeight: 600, color: '#1e293b' }}
                            title={order.destination_hub}
                          >
                            {order.destination_hub || '—'}
                          </span>
                          {order.is_destination_franchise && (
                            <span
                              style={{
                                display: 'inline-block',
                                fontSize: '10px',
                                padding: '1px 6px',
                                borderRadius: '4px',
                                background: '#fef3c7',
                                color: '#92400e',
                                border: '1px solid #fde68a',
                                fontWeight: 700,
                                marginLeft: '6px',
                                verticalAlign: 'middle',
                                lineHeight: 1.2,
                              }}
                            >
                              Franchise
                            </span>
                          )}
                        </div>
                        <div className="amount-line">
                          <span className="amount-label">Contact:</span>{' '}
                          <span className="amount-val" style={{ fontWeight: 600, color: '#334155' }}>
                            {order.destination_branch_phone || '—'}
                          </span>
                        </div>
                        <div className="amount-line">
                          <span className="amount-label">Cod Amount:</span>{' '}
                          <span className="amount-val">NPR. {Number(order.cod_amount).toLocaleString()}</span>
                        </div>
                      </td>

                      {/* 4b. Sender */}
                      <td style={{ minWidth: '240px', maxWidth: '300px' }}>
                        <div className="amount-line wrap-line" style={{ whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: 1.35 }}>
                          <span className="amount-label" style={{ flexShrink: 0 }}>Name:</span>{' '}
                          <span className="amount-val" style={{ color: '#0f172a', fontWeight: 700 }}>
                            {order.sender_name_display || order.sender_name || '—'}
                          </span>
                        </div>
                        <div className="amount-line">
                          <span className="amount-label">Phone:</span>{' '}
                          <span className="amount-val" style={{ fontWeight: 600, color: '#334155' }}>
                            {order.sender_phone || '—'}
                          </span>
                        </div>
                        <div className="amount-line wrap-line" style={{ whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: 1.35 }}>
                          <span className="amount-label" style={{ flexShrink: 0 }}>Address:</span>{' '}
                          <span
                            className="amount-val"
                            style={{ fontWeight: 500, color: '#475569' }}
                            title={order.sender_address}
                          >
                            {order.sender_address || '—'}
                          </span>
                        </div>
                        <div className="amount-line wrap-line" style={{ whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: 1.35 }}>
                          <span className="amount-label" style={{ flexShrink: 0 }}>Branch:</span>{' '}
                          <span
                            className="amount-val"
                            style={{ fontWeight: 600, color: '#1e293b' }}
                            title={order.sender_branch}
                          >
                            {order.sender_branch || '—'}
                          </span>
                          {order.is_sender_franchise && (
                            <span
                              style={{
                                display: 'inline-block',
                                fontSize: '10px',
                                padding: '1px 6px',
                                borderRadius: '4px',
                                background: '#fef3c7',
                                color: '#92400e',
                                border: '1px solid #fde68a',
                                fontWeight: 700,
                                marginLeft: '6px',
                                verticalAlign: 'middle',
                                lineHeight: 1.2,
                              }}
                            >
                              Franchise
                            </span>
                          )}
                        </div>
                        <div className="amount-line wrap-line" style={{ whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: 1.35 }}>
                          <span className="amount-label" style={{ flexShrink: 0 }}>Contact:</span>{' '}
                          <span className="amount-val" style={{ fontWeight: 600, color: '#334155' }}>
                            {order.sender_branch_contact_display || order.sender_branch_phone || '—'}
                          </span>
                        </div>
                        <div className="amount-line">
                          <span className="amount-label">Service Charge:</span>{' '}
                          <span className="amount-val">NPR. {Number(order.delivery_fee).toLocaleString()}</span>
                        </div>
                      </td>

                      {/* 5. Order Type Details (6 lines) */}
                      <td style={{ minWidth: '220px', maxWidth: '280px' }}>
                        <div className="amount-line">
                          <span className="amount-label">Order Type:</span>{' '}
                          <span className="amount-val" style={{ color: '#0f172a', fontWeight: 700 }}>
                            {order.order_type || 'Delivery Order'}
                          </span>
                        </div>
                        <div className="amount-line wrap-line" style={{ whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: 1.35 }}>
                          <span className="amount-label">Service Type:</span>{' '}
                          <span className="amount-val" style={{ fontWeight: 600, color: '#334155' }}>
                            {order.service_type || 'Door to Door Delivery'}
                          </span>
                        </div>
                        <div className="amount-line">
                          <span className="amount-label">Actual Weight (KG):</span>{' '}
                          <span className="amount-val" style={{ fontWeight: 600, color: '#334155' }}>
                            {order.actual_weight !== undefined && order.actual_weight !== null && order.actual_weight !== ''
                              ? order.actual_weight
                              : '0'}
                          </span>
                        </div>
                        <div className="amount-line wrap-line" style={{ whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: 1.35 }}>
                          <span className="amount-label" style={{ flexShrink: 0 }}>Product Category:</span>{' '}
                          <span
                            className="amount-val"
                            style={{ fontWeight: 600, color: '#1e293b' }}
                            title={order.product_category}
                          >
                            {order.product_category || '—'}
                          </span>
                        </div>
                        <div className="amount-line">
                          <span className="amount-label">Item Value (NPR):</span>{' '}
                          <span className="amount-val" style={{ fontWeight: 600, color: '#334155' }}>
                            {order.item_value !== undefined && order.item_value !== null && order.item_value !== ''
                              ? Number(order.item_value).toLocaleString()
                              : '0'}
                          </span>
                        </div>
                        <div className="amount-line wrap-line" style={{ whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: 1.35 }}>
                          <span className="amount-label" style={{ flexShrink: 0 }}>Product Description:</span>{' '}
                          <span
                            className="amount-val"
                            style={{ fontWeight: 500, color: '#475569' }}
                            title={order.product_description}
                          >
                            {order.product_description && order.product_description !== '-' ? order.product_description : '—'}
                          </span>
                        </div>
                      </td>

                      {/* 6. Actions (Admin operations: Organized 2-row toolbar) */}
                      <td style={{ textAlign: 'center', verticalAlign: 'middle' }}>
                        <div
                          style={{
                            display: 'inline-flex',
                            flexDirection: 'column',
                            gap: '4px',
                            alignItems: 'center',
                            background: '#f8fafc',
                            padding: '4px 6px',
                            borderRadius: '8px',
                            border: '1px solid #e2e8f0',
                          }}
                        >
                          {/* Row 1: Workflow Operations (Status, Rider, Branch, Comments) */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                            <button
                              type="button"
                              className="action-icon-btn"
                              onClick={() => handleOpenUpdateStatus(order)}
                              title="Update Status"
                              style={{
                                width: '27px',
                                height: '27px',
                                padding: 0,
                                color: '#0284c7',
                                background: '#e0f2fe',
                                borderColor: '#bae6fd',
                                borderRadius: '6px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <CheckCircle2 size={13} />
                            </button>

                            <button
                              type="button"
                              className="action-icon-btn"
                              onClick={() => handleOpenAssignSingle(order)}
                              title="Assign Rider"
                              style={{
                                width: '27px',
                                height: '27px',
                                padding: 0,
                                color: '#16a34a',
                                background: '#dcfce7',
                                borderColor: '#bbf7d0',
                                borderRadius: '6px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Bike size={13} />
                            </button>

                            <button
                              type="button"
                              className="action-icon-btn"
                              onClick={() => handleOpenForwardSingle(order)}
                              title="Send to Branch"
                              style={{
                                width: '27px',
                                height: '27px',
                                padding: 0,
                                color: '#4f46e5',
                                background: '#e0e7ff',
                                borderColor: '#c7d2fe',
                                borderRadius: '6px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Truck size={13} />
                            </button>

                            <button
                              type="button"
                              className="action-icon-btn"
                              onClick={() => handleOpenComments(order)}
                              title="Comments thread"
                              style={{
                                width: '27px',
                                height: '27px',
                                padding: 0,
                                color: '#d97706',
                                background: '#fef3c7',
                                borderColor: '#fde68a',
                                borderRadius: '6px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <MessageSquare size={13} />
                            </button>
                          </div>

                          {/* Row 2: Management Operations (View Details, Edit, Move to Trash) */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                            <button
                              type="button"
                              className="action-icon-btn"
                              onClick={() => handleOpenDetail(order)}
                              title="View Details"
                              style={{
                                width: '27px',
                                height: '27px',
                                padding: 0,
                                color: '#475569',
                                background: '#f1f5f9',
                                borderColor: '#cbd5e1',
                                borderRadius: '6px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Eye size={13} />
                            </button>

                            <button
                              type="button"
                              className="action-icon-btn"
                              onClick={() => handleOpenTrackingView(order)}
                              title="Tracking Timeline & Inspection View"
                              style={{
                                width: '27px',
                                height: '27px',
                                padding: 0,
                                color: '#0284c7',
                                background: '#e0f2fe',
                                borderColor: '#bae6fd',
                                borderRadius: '6px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <MapPin size={13} />
                            </button>

                            {['pending', 'pickup_requested'].includes(String(order.status || '').toLowerCase()) && (
                              <button
                                type="button"
                                className="action-icon-btn"
                                onClick={() => handleOpenEditOrder(order)}
                                title="Edit Order"
                                style={{
                                  width: '27px',
                                  height: '27px',
                                  padding: 0,
                                  color: '#b45309',
                                  background: '#fff7ed',
                                  borderColor: '#fed7aa',
                                  borderRadius: '6px',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                <Edit2 size={13} />
                              </button>
                            )}

                            <button
                              type="button"
                              className="action-icon-btn"
                              onClick={() => handleOpenCancelOrder(order)}
                              disabled={String(order.status || '').toLowerCase() === 'cancelled'}
                              title={String(order.status || '').toLowerCase() === 'cancelled' ? 'Order is already cancelled' : 'Cancel Unwanted Order'}
                              style={{
                                width: '27px',
                                height: '27px',
                                padding: 0,
                                color: String(order.status || '').toLowerCase() === 'cancelled' ? '#94a3b8' : '#e11d48',
                                background: String(order.status || '').toLowerCase() === 'cancelled' ? '#f1f5f9' : '#ffe4e6',
                                borderColor: String(order.status || '').toLowerCase() === 'cancelled' ? '#e2e8f0' : '#fecdd3',
                                borderRadius: '6px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: String(order.status || '').toLowerCase() === 'cancelled' ? 'not-allowed' : 'pointer',
                                opacity: String(order.status || '').toLowerCase() === 'cancelled' ? 0.6 : 1,
                              }}
                            >
                              <Ban size={13} />
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {displayOrders.length === 0 && (
                  <tr>
                    <td colSpan={7} className="table-empty">
                      No orders found matching the filter criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function SetTagModal({ shipment, onSet, customStatuses = [] }) {
  const { closeModal } = useModal();
  const [selectedTag, setSelectedTag] = useState(shipment.custom_status || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    onSet(shipment.id, selectedTag);
    closeModal();
  };

  return (
    <form onSubmit={handleSubmit}>
      <label>
        Select custom status tag
        <select value={selectedTag} onChange={(e) => setSelectedTag(e.target.value)}>
          <option value="">(No tag)</option>
          {customStatuses.map((cs) => (
            <option key={cs.id} value={cs.name}>
              {cs.name}
            </option>
          ))}
        </select>
      </label>
      <div className="row-actions" style={{ marginTop: '14px' }}>
        <button type="submit" className="btn-primary">
          Save tag
        </button>
        <button type="button" className="btn-secondary" onClick={closeModal}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function QuickThirdPartyModal({ shipment, onClose, onUpdated }) {
  const { refreshData } = useCompany();
  const [showUpayaDirect, setShowUpayaDirect] = useState(false);
  const [showNcmDirect, setShowNcmDirect] = useState(false);
  const [courierName, setCourierName] = useState(shipment?.third_party_courier_name || '');
  const [orderId, setOrderId] = useState(shipment?.third_party_order_id || '');
  const [isCustomCourier, setIsCustomCourier] = useState(() => {
    const val = shipment?.third_party_courier_name || '';
    if (!val) return false;
    const presets = ['NCM', 'Upaya City Cargo', 'Nepal Post', 'Aramex', 'Delivery Tiger', 'Pathao Courier', 'Sundar Courier'];
    return !presets.includes(val);
  });
  const [selectedStatus, setSelectedStatus] = useState(shipment?.status || 'in_transit');
  const [shouldUpdateStatus, setShouldUpdateStatus] = useState(false);
  const [notes, setNotes] = useState('');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const courierPresets = [
    { value: '', label: 'Select Courier Partner...' },
    { value: 'NCM', label: 'NCM (Nepal Can Move)' },
    { value: 'Upaya City Cargo', label: 'Upaya City Cargo' },
    { value: 'Nepal Post', label: 'Nepal Post (Hulak)' },
    { value: 'Aramex', label: 'Aramex' },
    { value: 'Delivery Tiger', label: 'Delivery Tiger' },
    { value: 'Pathao Courier', label: 'Pathao Courier' },
    { value: 'Sundar Courier', label: 'Sundar Courier' },
    { value: '__custom__', label: '✎ Custom / Other Courier Partner...' },
  ];

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    if (!shipment?.id) return;
    setSaving(true);
    setError('');

    try {
      const payload = {
        third_party_courier_name: courierName.trim() || null,
        third_party_order_id: orderId.trim() || null,
      };
      if (shouldUpdateStatus && selectedStatus) {
        payload.status = selectedStatus;
      }
      if (notes.trim()) {
        payload.notes = notes.trim();
      }

      const res = await d1Api.updateThirdPartyLink(shipment.id, payload);
      if (res && (res.success || res.status === 'success' || res.shipment)) {
        if (typeof onUpdated === 'function') onUpdated();
        if (typeof refreshData === 'function') refreshData();
        if (typeof onClose === 'function') onClose();
      } else {
        setError(res?.error || 'Failed to update third-party courier details.');
      }
    } catch (err) {
      setError(err?.message || 'Network error updating Cloudflare D1 record.');
    } finally {
      setSaving(false);
    }
  };

  const handleUnlink = async () => {
    if (!window.confirm(`Unlink external 3PL courier tracking for ${shipment?.tracking_number}?`)) return;
    setSaving(true);
    setError('');

    try {
      const res = await d1Api.updateThirdPartyLink(shipment.id, {
        third_party_courier_name: null,
        third_party_order_id: null,
        notes: 'External third-party courier link removed manually by Admin.',
      });
      if (res && (res.success || res.status === 'success' || res.shipment)) {
        if (typeof onUpdated === 'function') onUpdated();
        if (typeof refreshData === 'function') refreshData();
        if (typeof onClose === 'function') onClose();
      } else {
        setError(res?.error || 'Failed to remove third-party courier link.');
      }
    } catch (err) {
      setError(err?.message || 'Error communicating with API.');
    } finally {
      setSaving(false);
    }
  };

  if (showUpayaDirect) {
    return (
      <UpayaHandoverModal
        shipment={shipment}
        onClose={() => setShowUpayaDirect(false)}
        onSuccess={() => {
          setShowUpayaDirect(false);
          if (typeof onUpdated === 'function') onUpdated();
          if (typeof refreshData === 'function') refreshData();
          if (typeof onClose === 'function') onClose();
        }}
      />
    );
  }

  if (showNcmDirect) {
    return (
      <NcmHandoverModal
        shipment={shipment}
        onClose={() => setShowNcmDirect(false)}
        onSuccess={() => {
          setShowNcmDirect(false);
          if (typeof onUpdated === 'function') onUpdated();
          if (typeof refreshData === 'function') refreshData();
          if (typeof onClose === 'function') onClose();
        }}
      />
    );
  }

  return (
    <div style={{ padding: '4px 0' }}>
      <form onSubmit={handleSave}>
        {error && (
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', padding: '8px 12px', color: '#991b1b', fontSize: '12px', marginBottom: '14px' }}>
            {error}
          </div>
        )}

        {/* Parcel Info Banner */}
        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px 14px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>RTC TRACKING NUMBER</span>
              <div style={{ fontSize: '15px', fontWeight: 700, color: '#dc2626', fontFamily: 'monospace' }}>
                {shipment.tracking_number}
              </div>
            </div>
            <div>
              <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>CURRENT STATUS</span>
              <div style={{ fontSize: '12px', fontWeight: 600, color: '#0f172a' }}>
                {shipment.status || 'Pending'}
              </div>
            </div>
            <div>
              <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>RECEIVER</span>
              <div style={{ fontSize: '12px', fontWeight: 600, color: '#0f172a' }}>
                {shipment.receiver_name} ({shipment.destination_branch_name || shipment.destination_city || 'Nepal'})
              </div>
            </div>
          </div>
        </div>

        {/* 1. Courier Partner Select */}
        <div style={{ marginBottom: '14px' }}>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
            Third-Party Courier Partner <span style={{ color: '#dc2626' }}>*</span>
          </label>
          <select
            value={isCustomCourier ? '__custom__' : courierName}
            onChange={(e) => {
              const val = e.target.value;
              if (val === '__custom__') {
                setIsCustomCourier(true);
                setCourierName('');
              } else {
                setIsCustomCourier(false);
                setCourierName(val);
              }
            }}
            style={{
              width: '100%',
              height: '38px',
              padding: '0 10px',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              fontSize: '13px',
              background: '#ffffff',
              color: '#0f172a',
            }}
          >
            {courierPresets.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>

          {isCustomCourier && (
            <input
              type="text"
              placeholder="Type custom courier name (e.g. DTDC, Sundar Courier, Blue Dart)..."
              value={courierName}
              onChange={(e) => setCourierName(e.target.value)}
              style={{
                width: '100%',
                height: '36px',
                marginTop: '6px',
                padding: '0 10px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '12.5px',
                boxSizing: 'border-box',
              }}
              required={isCustomCourier}
            />
          )}

          {courierName === 'Upaya City Cargo' && (
            <div style={{ marginTop: '8px', padding: '10px 12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <strong style={{ fontSize: '12px', color: '#dc2626' }}>Upaya Client API v1 Integrated</strong>
                <div style={{ fontSize: '11px', color: '#64748b' }}>Automated API dispatch with area search, rate estimation &amp; duplicate protection.</div>
              </div>
              <button
                type="button"
                onClick={() => setShowUpayaDirect(true)}
                style={{ padding: '6px 12px', background: '#dc2626', color: '#ffffff', border: 'none', borderRadius: '4px', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              >
                <Truck size={13} /> Open API Dispatch
              </button>
            </div>
          )}

          {courierName === 'NCM' && (
            <div style={{ marginTop: '8px', padding: '10px 12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <strong style={{ fontSize: '12px', color: '#dc2626' }}>NCM (Nepal Can Move) API Integrated</strong>
                <div style={{ fontSize: '11px', color: '#64748b' }}>Automated API dispatch with NCM branch lookup, rate estimation &amp; duplicate protection.</div>
              </div>
              <button
                type="button"
                onClick={() => setShowNcmDirect(true)}
                style={{ padding: '6px 12px', background: '#dc2626', color: '#ffffff', border: 'none', borderRadius: '4px', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              >
                <Truck size={13} /> Open API Dispatch
              </button>
            </div>
          )}
        </div>

        {/* 2. External Order / Tracking ID */}
        <div style={{ marginBottom: '14px' }}>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
            External Order ID / Waybill Number <span style={{ color: '#dc2626' }}>*</span>
          </label>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <input
              type="text"
              placeholder="e.g. NCM-8839201, UP-482104, Hulak-902..."
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              style={{
                width: '100%',
                height: '38px',
                padding: '0 80px 0 10px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '13px',
                fontFamily: 'monospace',
                fontWeight: 600,
                color: '#0f172a',
                boxSizing: 'border-box',
              }}
            />
            {Boolean(orderId && orderId.trim()) && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(orderId.trim());
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                style={{
                  position: 'absolute',
                  right: '6px',
                  background: copied ? '#dcfce7' : '#f1f5f9',
                  color: copied ? '#15803d' : '#475569',
                  border: '1px solid ' + (copied ? '#86efac' : '#cbd5e1'),
                  borderRadius: '4px',
                  padding: '4px 8px',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px',
                }}
              >
                <Copy size={11} />
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            )}
          </div>
          <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'block' }}>
            Admins can search for this shipment directly using either this external ID or internal RTC ID.
          </span>
        </div>

        {/* 3. Optional Status Update */}
        <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '6px', border: '1px solid #e2e8f0', marginBottom: '14px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12.5px', fontWeight: 600, color: '#1e293b' }}>
            <input
              type="checkbox"
              checked={shouldUpdateStatus}
              onChange={(e) => setShouldUpdateStatus(e.target.checked)}
              style={{ width: 'auto', cursor: 'pointer' }}
            />
            <span>Also update shipment status now</span>
          </label>

          {shouldUpdateStatus && (
            <div style={{ marginTop: '10px' }}>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                style={{
                  width: '100%',
                  height: '36px',
                  padding: '0 8px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '12px',
                  background: '#ffffff',
                }}
              >
                <option value="in_transit">Dispatched (In Transit) — On the way with 3PL</option>
                <option value="out_for_delivery">Out for Delivery (Rider / 3PL Final Mile)</option>
                <option value="delivered">Delivered (Handover completed)</option>
                <option value="returned">Returned / Return to Vendor (RTV)</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          )}
        </div>

        {/* 4. Audit Note */}
        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
            Audit / Milestone Note (Optional)
          </label>
          <input
            type="text"
            placeholder="e.g. Handed over at NCM Butwal hub manifest #9921..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            style={{
              width: '100%',
              height: '36px',
              padding: '0 10px',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              fontSize: '12.5px',
              boxSizing: 'border-box',
            }}
          />
        </div>

        {/* Modal Actions */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
          {Boolean(shipment.third_party_order_id || shipment.third_party_courier_name) ? (
            <button
              type="button"
              onClick={handleUnlink}
              disabled={saving}
              style={{
                background: 'none',
                border: 'none',
                color: '#dc2626',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                padding: '6px 0',
              }}
            >
              Unlink 3PL Tracking
            </button>
          ) : <div />}

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={saving}
              style={{
                background: '#0284c7',
                borderColor: '#0284c7',
                padding: '7px 18px',
                fontWeight: 600,
              }}
            >
              {saving ? 'Saving...' : 'Save 3PL Details'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export function UpdateShipmentStatusModal({ shipment, onClose, onUpdated }) {
  const { company, branches = [], customShipmentStatuses = [], updateShipmentStatus, updateShipment, updateVendorOrder, refreshData } = useCompany();
  const [selectedStatus, setSelectedStatus] = useState(shipment?.status || 'pending');
  const [selectedBranchId, setSelectedBranchId] = useState(shipment?.current_branch_id || shipment?.branch_id || '');
  const [notes, setNotes] = useState('');
  const [postAsComment, setPostAsComment] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const statusOptions = [
    { value: 'pending', label: 'Pending (अर्डर दर्ता भएको)' },
    { value: 'pickup_requested', label: 'Pickup Requested (पिकअप अनुरोध)' },
    { value: 'assigned', label: 'Pickup Assigned (पिकअप खटाइयो)' },
    { value: 'picked_up', label: 'Picked Up by Rider (राइडरले पिकअप गर्‍यो)' },
    { value: 'received_at_branch', label: 'Received at Branch / Hub (हबमा प्राप्त भयो)' },
    { value: 'in_transit', label: 'Dispatched (In Transit) (मार्गमा छ)' },
    { value: 'out_for_delivery', label: 'Out for Delivery (डेलिभरीमा खटाइयो)' },
    { value: 'delivered', label: 'Delivered (डेलिभर सम्पन्न भयो)' },
    { value: 'failed', label: 'Delivery Failed (डेलिभरी असफल / पुनः प्रयास)' },
    { value: 'returned', label: 'Returned / RTV (फिर्ता गरियो)' },
    { value: 'cancelled', label: 'Cancelled (अर्डर रद्द गरियो)' },
  ];

  (customShipmentStatuses || []).forEach((cs) => {
    if (!statusOptions.some((s) => s.value === cs.name)) {
      statusOptions.push({
        value: cs.name,
        label: `${cs.name} (Custom Status)`,
      });
    }
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!shipment?.id) return;
    setSaving(true);
    setError('');

    const bObj = branches.find((b) => String(b.id) === String(selectedBranchId));
    const locName = bObj ? bObj.name : '';
    const noteText = notes.trim() || `Status updated to ${selectedStatus.replace(/_/g, ' ')}.`;

    try {
      // 1. Update in Cloudflare D1
      await d1Api.updateShipmentStatus(shipment.id, selectedStatus, noteText, locName);

      if (selectedBranchId && Number(selectedBranchId) !== Number(shipment.current_branch_id)) {
        await d1Api.updateShipment(shipment.id, { current_branch_id: Number(selectedBranchId) });
      }

      // 2. Post as Order Comment in D1 if checked
      if (postAsComment && noteText) {
        await d1Api.addOrderComment({
          shipment_id: shipment.id,
          tracking_number: shipment.tracking_number,
          company_id: company?.id || 1,
          author_type: 'admin',
          author_name: `${company?.name || 'RTC'} Admin`,
          comment: `[Status Update: ${selectedStatus.toUpperCase().replace(/_/g, ' ')}] ${noteText}`,
        }).catch(() => {});
      }

      // 3. Update React Context state
      if (typeof updateShipmentStatus === 'function') {
        updateShipmentStatus(shipment.id, selectedStatus, noteText);
      }
      if (typeof updateShipment === 'function') {
        updateShipment(shipment.id, {
          status: selectedStatus,
          notes: noteText,
          current_branch_id: selectedBranchId ? Number(selectedBranchId) : shipment.current_branch_id,
        });
      }
      if (typeof updateVendorOrder === 'function') {
        updateVendorOrder(shipment.id, { status: selectedStatus, notes: noteText });
      }

      setSuccess(true);
      setTimeout(() => {
        if (refreshData) refreshData();
        if (onUpdated) onUpdated(selectedStatus, noteText);
        onClose();
      }, 500);
    } catch (err) {
      setError(err.message || 'Failed to update status in D1 database');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ padding: '4px' }}>
      {/* Shipment Summary Box */}
      <div
        style={{
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '8px',
          padding: '12px 14px',
          marginBottom: '16px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
          <div>
            <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Tracking Number</span>
            <div className="mono" style={{ fontSize: '15px', fontWeight: 700, color: '#dc2626' }}>
              {shipment.tracking_number}
            </div>
          </div>
          <div>
            <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, display: 'block', textAlign: 'right', marginBottom: '2px' }}>Current Status</span>
            <StatusPill status={shipment.status} liveLabel={shipment.live_tracking_status} liveHub={shipment.live_tracking_hub} />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '12px', borderTop: '1px dashed #e2e8f0', paddingTop: '8px', color: '#334155' }}>
          <div>
            <span style={{ color: '#64748b', fontSize: '11px' }}>Sender:</span> <b>{shipment.sender_name || 'Vendor'}</b>
          </div>
          <div>
            <span style={{ color: '#64748b', fontSize: '11px' }}>Receiver:</span> <b>{shipment.receiver_name}</b> ({shipment.receiver_phone})
          </div>
          <div style={{ gridColumn: 'span 2' }}>
            <span style={{ color: '#64748b', fontSize: '11px' }}>Delivery Address:</span> {shipment.delivery_address}
          </div>
        </div>
      </div>

      {error && (
        <div
          style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            padding: '8px 12px',
            borderRadius: '6px',
            fontSize: '12px',
            marginBottom: '14px',
          }}
        >
          ⚠️ {error}
        </div>
      )}

      {success && (
        <div
          style={{
            background: '#f0fdf4',
            border: '1px solid #bbf7d0',
            color: '#15803d',
            padding: '8px 12px',
            borderRadius: '6px',
            fontSize: '12px',
            marginBottom: '14px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          ✓ Status updated and saved to Cloudflare D1 successfully!
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* New Status Selection */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#1e293b', marginBottom: '6px' }}>
              Select New Status <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 10px',
                fontSize: '13px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                outline: 'none',
                fontWeight: 600,
                color: '#0f172a',
                background: '#ffffff',
              }}
              required
            >
              {statusOptions.map((st) => (
                <option key={st.value} value={st.value}>
                  {st.label}
                </option>
              ))}
            </select>
          </div>

          {/* Current Branch Location */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#1e293b', marginBottom: '6px' }}>
              Current Branch / Location
            </label>
            <SearchableBranchFilter
              value={selectedBranchId}
              onChange={(val) => setSelectedBranchId(val)}
              branches={branches}
              allLabel="Select Location"
              allValue=""
              placeholder="Search current branch/location..."
              height="38px"
            />
          </div>

          {/* Status Note / Reason */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#1e293b', marginBottom: '6px' }}>
              Status Note / Remark / Update Reason
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Received at hub, scanned by staff, out for delivery with rider, customer requested postpone..."
              style={{
                width: '100%',
                padding: '8px 10px',
                fontSize: '12.5px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                outline: 'none',
                boxSizing: 'border-box',
                fontFamily: 'inherit',
              }}
            />
          </div>

          {/* Post as comment checkbox */}
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12px', color: '#475569' }}>
            <input
              type="checkbox"
              checked={postAsComment}
              onChange={(e) => setPostAsComment(e.target.checked)}
              style={{ width: 'auto', cursor: 'pointer' }}
            />
            <span>Also post note to <b>Order Comments thread</b> (Cloudflare D1)</span>
          </label>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '20px', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
          <button
            type="button"
            className="btn-secondary"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-primary"
            disabled={saving}
            style={{
              background: '#0284c7',
              borderColor: '#0284c7',
              padding: '7px 18px',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            {saving ? 'Updating D1...' : 'Save & Update Status'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function BulkUpdateStatusModal({ shipmentIds = [], shipments = [], onClose, onUpdated }) {
  const { company, branches = [], customShipmentStatuses = [], updateShipmentStatus, updateShipment, updateVendorOrder, refreshData } = useCompany();
  const [selectedStatus, setSelectedStatus] = useState('received_at_branch');
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [notes, setNotes] = useState('');
  const [postAsComment, setPostAsComment] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const statusOptions = [
    { value: 'received_at_branch', label: 'Received at Branch / Hub (हबमा प्राप्त भयो)' },
    { value: 'in_transit', label: 'Dispatched (In Transit) (मार्गमा छ)' },
    { value: 'out_for_delivery', label: 'Out for Delivery (डेलिभरीमा खटाइयो)' },
    { value: 'delivered', label: 'Delivered (डेलिभर सम्पन्न भयो)' },
    { value: 'failed', label: 'Delivery Failed (डेलिभरी असफल / पुनः प्रयास)' },
    { value: 'returned', label: 'Returned / RTV (फिर्ता गरियो)' },
    { value: 'cancelled', label: 'Cancelled (अर्डर रद्द गरियो)' },
    { value: 'pending', label: 'Pending (अर्डर दर्ता)' },
    { value: 'pickup_requested', label: 'Pickup Requested (पिकअप अनुरोध)' },
    { value: 'picked_up', label: 'Picked Up by Rider (राइडरले पिकअप गर्‍यो)' },
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!shipmentIds.length) return;
    setSaving(true);
    setError('');

    const bObj = branches.find((b) => String(b.id) === String(selectedBranchId));
    const locName = bObj ? bObj.name : '';
    const noteText = notes.trim() || `Bulk status updated to ${selectedStatus.replace(/_/g, ' ')}.`;

    try {
      for (const id of shipmentIds) {
        const targetShipment = (shipments || []).find((s) => s.id === id);
        await d1Api.updateShipmentStatus(id, selectedStatus, noteText, locName);

        if (selectedBranchId) {
          await d1Api.updateShipment(id, { current_branch_id: Number(selectedBranchId) });
        }

        if (postAsComment && targetShipment?.tracking_number) {
          await d1Api.addOrderComment({
            shipment_id: id,
            tracking_number: targetShipment.tracking_number,
            company_id: company?.id || 1,
            author_type: 'admin',
            author_name: `${company?.name || 'RTC'} Admin`,
            comment: `[Bulk Status Update: ${selectedStatus.toUpperCase().replace(/_/g, ' ')}] ${noteText}`,
          }).catch(() => {});
        }

        if (typeof updateShipmentStatus === 'function') {
          updateShipmentStatus(id, selectedStatus, noteText);
        }
        if (typeof updateShipment === 'function') {
          updateShipment(id, {
            status: selectedStatus,
            notes: noteText,
            current_branch_id: selectedBranchId ? Number(selectedBranchId) : targetShipment?.current_branch_id,
          });
        }
        if (typeof updateVendorOrder === 'function') {
          updateVendorOrder(id, { status: selectedStatus, notes: noteText });
        }
      }

      setSuccess(true);
      setTimeout(() => {
        if (refreshData) refreshData();
        if (onUpdated) onUpdated();
        onClose();
      }, 500);
    } catch (err) {
      setError(err.message || 'Failed to update statuses in D1 database');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ padding: '4px' }}>
      <div
        style={{
          background: '#eff6ff',
          border: '1px solid #bfdbfe',
          borderRadius: '8px',
          padding: '12px 14px',
          marginBottom: '16px',
        }}
      >
        <div style={{ fontWeight: 700, fontSize: '13px', color: '#1e40af' }}>
          Bulk Status Update for {shipmentIds.length} Shipments
        </div>
        <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>
          This will update the tracking status for all {shipmentIds.length} selected shipments in Cloudflare D1.
        </div>
      </div>

      {error && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '8px 12px', borderRadius: '6px', fontSize: '12px', marginBottom: '14px' }}>
          ⚠️ {error}
        </div>
      )}

      {success && (
        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#15803d', padding: '8px 12px', borderRadius: '6px', fontSize: '12px', marginBottom: '14px' }}>
          ✓ All {shipmentIds.length} shipments updated in Cloudflare D1 successfully!
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#1e293b', marginBottom: '6px' }}>
              Select New Status <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 10px',
                fontSize: '13px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontWeight: 600,
                color: '#0f172a',
                background: '#ffffff',
              }}
              required
            >
              {statusOptions.map((st) => (
                <option key={st.value} value={st.value}>
                  {st.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#1e293b', marginBottom: '6px' }}>
              Set Current Branch (Optional)
            </label>
            <SearchableBranchFilter
              value={selectedBranchId}
              onChange={(val) => setSelectedBranchId(val)}
              branches={branches}
              allLabel="(Keep each shipment's current branch)"
              allValue=""
              placeholder="Search branch hub..."
              height="38px"
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#1e293b', marginBottom: '6px' }}>
              Status Note / Remark (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Scanned at Hub inventory, dispatched on line haul truck..."
              style={{ width: '100%', padding: '8px 10px', fontSize: '12.5px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12px', color: '#475569' }}>
            <input
              type="checkbox"
              checked={postAsComment}
              onChange={(e) => setPostAsComment(e.target.checked)}
              style={{ width: 'auto', cursor: 'pointer' }}
            />
            <span>Also post note to <b>Order Comments thread</b> for each parcel</span>
          </label>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '20px', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button
            type="submit"
            className="btn-primary"
            disabled={saving}
            style={{
              background: '#0284c7',
              borderColor: '#0284c7',
              padding: '7px 18px',
              fontWeight: 600,
            }}
          >
            {saving ? `Updating ${shipmentIds.length} Shipments...` : `Update All ${shipmentIds.length} Shipments`}
          </button>
        </div>
      </form>
    </div>
  );
}
