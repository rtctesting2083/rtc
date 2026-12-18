// =========================================================================
// src/integrations/ncm/types.js
// Type definitions, constants, and status maps for NCM (Nepal Can Move) 3PL
// Parity architecture with Upaya Client API v1
// R.T.C. Courier Pvt. Ltd.
// =========================================================================

export const NCM_ENVIRONMENTS = {
  STAGING: {
    key: 'STAGING',
    label: 'Staging (Demo / Sandbox)',
    baseUrl: 'https://demo.nepalcanmove.com/api',
    portalUrl: 'https://demo.nepalcanmove.com',
    badgeColor: '#e0f2fe',
    textColor: '#0369a1',
  },
  PRODUCTION: {
    key: 'PRODUCTION',
    label: 'Production (Live Orders)',
    baseUrl: 'https://portal.nepalcanmove.com/api',
    portalUrl: 'https://portal.nepalcanmove.com',
    badgeColor: '#fee2e2',
    textColor: '#b91c1c',
  },
};

export const NCM_DELIVERY_TYPES = [
  { id: 'Door2Door', title: 'Door To Door (Door2Door)', desc: 'Pickup from sender and deliver directly to customer doorstep' },
  { id: 'Door2Branch', title: 'Door To Branch (Door2Branch)', desc: 'Pickup from sender and hold at destination NCM branch' },
  { id: 'Branch2Door', title: 'Branch To Door (Branch2Door)', desc: 'Drop-off at origin NCM branch and deliver to doorstep' },
  { id: 'Branch2Branch', title: 'Branch To Branch (Branch2Branch)', desc: 'Drop-off at origin branch for recipient branch pickup' },
];

export const NCM_ORDER_TYPES = [
  { id: 'delivery_order', title: 'Delivery Order', desc: 'Standard parcel delivery with optional COD collection' },
  { id: 'return_order', title: 'Return Order (RTO)', desc: 'Reverse return pickup back to vendor (COD = 0)' },
  { id: 'exchange_order', title: 'Exchange Order', desc: 'Deliver replacement item and collect returned parcel' },
];

export const NCM_STATUSES = {
  'pickup-order-created': {
    slug: 'pickup-order-created',
    stage: 'Pickup',
    label: 'Pickup Order Created',
    desc: 'Order created on NCM. Waiting for pickup rider or branch drop-off.',
    badgeBg: '#fef3c7',
    badgeColor: '#b45309',
    bg: '#fef3c7',
    color: '#b45309',
    isFinal: false,
  },
  'pickup-completed': {
    slug: 'pickup-completed',
    stage: 'Pickup',
    label: 'Pickup Completed',
    desc: 'Parcel collected by NCM pickup team or dropped off at branch.',
    badgeBg: '#ede9fe',
    badgeColor: '#7c3aed',
    bg: '#ede9fe',
    color: '#7c3aed',
    isFinal: false,
  },
  dispatched: {
    slug: 'dispatched',
    stage: 'Transit',
    label: 'Dispatched / In Transit',
    desc: 'Parcel dispatched on inter-branch linehaul towards destination.',
    badgeBg: '#e0f2fe',
    badgeColor: '#0284c7',
    bg: '#e0f2fe',
    color: '#0284c7',
    isFinal: false,
  },
  'arrived-at-destination': {
    slug: 'arrived-at-destination',
    stage: 'Hub',
    label: 'Arrived at Destination',
    desc: 'Parcel received at destination NCM hub.',
    badgeBg: '#ecfdf5',
    badgeColor: '#059669',
    bg: '#ecfdf5',
    color: '#059669',
    isFinal: false,
  },
  'sent-for-delivery': {
    slug: 'sent-for-delivery',
    stage: 'Delivery',
    label: 'Sent For Delivery',
    desc: 'Out for delivery with NCM field rider.',
    badgeBg: '#dbeafe',
    badgeColor: '#1d4ed8',
    bg: '#dbeafe',
    color: '#1d4ed8',
    isFinal: false,
  },
  delivered: {
    slug: 'delivered',
    stage: 'Final',
    label: 'Delivered',
    desc: 'Delivered to customer. COD collected if applicable.',
    badgeBg: '#dcfce7',
    badgeColor: '#15803d',
    bg: '#dcfce7',
    color: '#15803d',
    isFinal: true,
  },
  'returned-to-warehouse': {
    slug: 'returned-to-warehouse',
    stage: 'Exception',
    label: 'Returned to Warehouse',
    desc: 'Delivery attempt unsuccessful; parcel returned to destination hub.',
    badgeBg: '#ffedd5',
    badgeColor: '#c2410c',
    bg: '#ffedd5',
    color: '#c2410c',
    isFinal: false,
  },
  'marked-for-rtv': {
    slug: 'marked-for-rtv',
    stage: 'Return',
    label: 'Marked for RTV',
    desc: 'Marked for return to vendor.',
    badgeBg: '#fee2e2',
    badgeColor: '#dc2626',
    bg: '#fee2e2',
    color: '#dc2626',
    isFinal: false,
  },
  'send-to-vendor': {
    slug: 'send-to-vendor',
    stage: 'Return',
    label: 'Sending to Vendor',
    desc: 'Return parcel in transit back to origin branch/vendor.',
    badgeBg: '#fed7aa',
    badgeColor: '#ea580c',
    bg: '#fed7aa',
    color: '#ea580c',
    isFinal: false,
  },
  'rtv-delivered': {
    slug: 'rtv-delivered',
    stage: 'Final',
    label: 'RTV Delivered',
    desc: 'Returned parcel handed back to vendor.',
    badgeBg: '#f1f5f9',
    badgeColor: '#64748b',
    bg: '#f1f5f9',
    color: '#64748b',
    isFinal: true,
  },
  'returned-to-vendor': {
    slug: 'returned-to-vendor',
    stage: 'Final',
    label: 'Returned To Vendor',
    desc: 'Parcel returned to vendor.',
    badgeBg: '#f1f5f9',
    badgeColor: '#64748b',
    bg: '#f1f5f9',
    color: '#64748b',
    isFinal: true,
  },
  'exchange-initiated': {
    slug: 'exchange-initiated',
    stage: 'Exchange',
    label: 'Exchange Initiated',
    desc: 'Exchange order created on NCM.',
    badgeBg: '#e0e7ff',
    badgeColor: '#4338ca',
    bg: '#e0e7ff',
    color: '#4338ca',
    isFinal: false,
  },
  refunded: {
    slug: 'refunded',
    stage: 'Final',
    label: 'Refunded',
    desc: 'Refund initiated/completed on NCM.',
    badgeBg: '#f1f5f9',
    badgeColor: '#475569',
    bg: '#f1f5f9',
    color: '#475569',
    isFinal: true,
  },
  'on-hold': {
    slug: 'on-hold',
    stage: 'Exception',
    label: 'On Hold',
    desc: 'Shipment temporarily paused at hub.',
    badgeBg: '#ffedd5',
    badgeColor: '#c2410c',
    bg: '#ffedd5',
    color: '#c2410c',
    isFinal: false,
  },
  cancelled: {
    slug: 'cancelled',
    stage: 'Final',
    label: 'Cancelled',
    desc: 'Order cancelled.',
    badgeBg: '#f1f5f9',
    badgeColor: '#64748b',
    bg: '#f1f5f9',
    color: '#64748b',
    isFinal: true,
  },
};

export function getNcmStatusMeta(statusSlug) {
  if (!statusSlug) {
    return {
      slug: 'unknown',
      stage: 'Unknown',
      label: 'Unknown',
      desc: 'Pending status',
      badgeBg: '#f1f5f9',
      badgeColor: '#64748b',
      bg: '#f1f5f9',
      color: '#64748b',
      isFinal: false,
    };
  }

  const clean = String(statusSlug).toLowerCase().replace(/[\s_]+/g, '-');
  if (NCM_STATUSES[clean]) return NCM_STATUSES[clean];

  const title = clean
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  return {
    slug: clean,
    stage: 'In Progress',
    label: title || 'Processing',
    desc: 'In transit / processing',
    badgeBg: '#f1f5f9',
    badgeColor: '#334155',
    bg: '#f1f5f9',
    color: '#334155',
    isFinal: false,
  };
}
