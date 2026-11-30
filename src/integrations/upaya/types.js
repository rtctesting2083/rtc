// =========================================================================
// src/integrations/upaya/types.js
// Type definitions, constants, and status maps for Upaya Client API v1
// R.T.C. Courier Pvt. Ltd.
// =========================================================================

export const UPAYA_ENVIRONMENTS = {
  STAGING: {
    key: 'STAGING',
    label: 'Staging (Sandbox / Testing)',
    baseUrl: 'https://staging-api.upaya.com.np/api/v1/client',
    badgeColor: '#e0f2fe',
    textColor: '#0369a1',
  },
  PRODUCTION: {
    key: 'PRODUCTION',
    label: 'Production (Live Orders)',
    baseUrl: 'https://portal-api.upaya.com.np/api/v1/client',
    badgeColor: '#fee2e2',
    textColor: '#b91c1c',
  },
};

export const UPAYA_SERVICE_TYPES = [
  { id: 3, title: 'Door To Door Delivery', slug: 'door-to-door-delivery', desc: 'Standard door-to-door courier dispatch' },
  { id: 9, title: 'Door To Branch Delivery', slug: 'door-to-branch-delivery', desc: 'Handover from door to destination branch hub' },
  { id: 5, title: 'Branch To Branch Delivery', slug: 'branch-to-branch-delivery', desc: 'Transit directly between hubs/branches' },
  { id: 6, title: 'Activation Delivery', slug: 'activation-delivery', desc: 'SIM / Document / Verification delivery' },
  { id: 7, title: 'Bulk Delivery', slug: 'bulk-delivery', desc: 'High-volume cargo batch delivery' },
];

export const UPAYA_ORDER_TYPES = [
  { id: 'delivery_order', title: 'Delivery Order', desc: 'Standard parcel delivery with optional COD' },
  { id: 'return_order', title: 'Return Order (Reverse)', desc: 'Collect parcel from customer and return (COD must be 0)' },
  { id: 'exchange_order', title: 'Exchange Order', desc: 'Deliver new item and retrieve old item in one visit' },
];

/**
 * Full Upaya status lifecycle dictionary with stages, labels, and badges
 */
export const UPAYA_STATUSES = {
  'unassigned-pickup': {
    slug: 'unassigned-pickup',
    stage: 'Pickup',
    label: 'Unassigned Pickup',
    desc: 'Order created. Waiting for a pickup rider.',
    badgeBg: '#fef3c7',
    badgeColor: '#b45309',
    isFinal: false,
  },
  'assigned-pickup': {
    slug: 'assigned-pickup',
    stage: 'Pickup',
    label: 'Assigned Pickup',
    desc: 'Pickup rider assigned.',
    badgeBg: '#e0f2fe',
    badgeColor: '#0284c7',
    isFinal: false,
  },
  'picked-up-by-rider': {
    slug: 'picked-up-by-rider',
    stage: 'Pickup',
    label: 'Picked Up By Rider',
    desc: 'Rider has collected the parcel from you.',
    badgeBg: '#ede9fe',
    badgeColor: '#7c3aed',
    isFinal: false,
  },
  'failed-pickup': {
    slug: 'failed-pickup',
    stage: 'Pickup',
    label: 'Failed Pickup',
    desc: 'Rider could not collect the parcel. Will be retried.',
    badgeBg: '#fee2e2',
    badgeColor: '#dc2626',
    isFinal: false,
  },
  'inbound-at-warehouse': {
    slug: 'inbound-at-warehouse',
    stage: 'Hub',
    label: 'Inbound At Warehouse',
    desc: 'Parcel received at the origin hub.',
    badgeBg: '#e0e7ff',
    badgeColor: '#4338ca',
    isFinal: false,
  },
  'midmile-sortation': {
    slug: 'midmile-sortation',
    stage: 'Hub',
    label: 'Midmile Sortation',
    desc: 'Sorted for another city (intercity only).',
    badgeBg: '#f1f5f9',
    badgeColor: '#475569',
    isFinal: false,
  },
  'prepared-for-transit': {
    slug: 'prepared-for-transit',
    stage: 'Hub',
    label: 'Prepared For Transit',
    desc: 'Packed for the vehicle to the destination city.',
    badgeBg: '#e0f2fe',
    badgeColor: '#0369a1',
    isFinal: false,
  },
  'in-transit-to-hub': {
    slug: 'in-transit-to-hub',
    stage: 'Transit',
    label: 'In Transit To Hub',
    desc: 'On the way to the destination hub.',
    badgeBg: '#e0f2fe',
    badgeColor: '#0284c7',
    isFinal: false,
  },
  'in-transit': {
    slug: 'in-transit',
    stage: 'Transit',
    label: 'In Transit',
    desc: 'Moving between hubs.',
    badgeBg: '#e0f2fe',
    badgeColor: '#0284c7',
    isFinal: false,
  },
  'received-at-hub': {
    slug: 'received-at-hub',
    stage: 'Hub',
    label: 'Received At Hub',
    desc: 'Arrived at the destination hub.',
    badgeBg: '#ecfdf5',
    badgeColor: '#059669',
    isFinal: false,
  },
  'ready-for-dispatch': {
    slug: 'ready-for-dispatch',
    stage: 'Hub',
    label: 'Ready For Dispatch',
    desc: 'Ready to be given to a delivery rider.',
    badgeBg: '#fef9c3',
    badgeColor: '#a16207',
    isFinal: false,
  },
  'dispatched-with-rider': {
    slug: 'dispatched-with-rider',
    stage: 'Delivery',
    label: 'Dispatched With Rider',
    desc: 'Out for delivery with a rider today.',
    badgeBg: '#dbeafe',
    badgeColor: '#1d4ed8',
    isFinal: false,
  },
  'delivered': {
    slug: 'delivered',
    stage: 'Final',
    label: 'Delivered',
    desc: 'Delivered to the receiver. COD collected if any.',
    badgeBg: '#dcfce7',
    badgeColor: '#15803d',
    isFinal: true,
  },
  'on-field-failed-delivery': {
    slug: 'on-field-failed-delivery',
    stage: 'Delivery',
    label: 'On Field Failed Delivery',
    desc: 'Delivery attempt failed (unreachable/refused/wrong address). Max 3 attempts.',
    badgeBg: '#fee2e2',
    badgeColor: '#b91c1c',
    isFinal: false,
  },
  'hold': {
    slug: 'hold',
    stage: 'Exception',
    label: 'On Hold',
    desc: 'Paused, for example at your or receiver request.',
    badgeBg: '#ffedd5',
    badgeColor: '#c2410c',
    isFinal: false,
  },
  'redirected': {
    slug: 'redirected',
    stage: 'Exception',
    label: 'Redirected',
    desc: 'Delivery address changed after dispatch.',
    badgeBg: '#f1f5f9',
    badgeColor: '#334155',
    isFinal: false,
  },
  'followup-for-return': {
    slug: 'followup-for-return',
    stage: 'Return',
    label: 'Followup For Return',
    desc: 'Marked for return after failed attempts.',
    badgeBg: '#fee2e2',
    badgeColor: '#dc2626',
    isFinal: false,
  },
  'confirmed-for-return': {
    slug: 'confirmed-for-return',
    stage: 'Return',
    label: 'Confirmed For Return',
    desc: 'Return to you confirmed.',
    badgeBg: '#fee2e2',
    badgeColor: '#b91c1c',
    isFinal: false,
  },
  'return-processed-from-hub': {
    slug: 'return-processed-from-hub',
    stage: 'Return',
    label: 'Return Processed From Hub',
    desc: 'Return sent out from the hub.',
    badgeBg: '#fee2e2',
    badgeColor: '#991b1b',
    isFinal: false,
  },
  'return-received-at-central-facility': {
    slug: 'return-received-at-central-facility',
    stage: 'Return',
    label: 'Return Received At Central Facility',
    desc: 'Return parcel arrived at the central facility.',
    badgeBg: '#fee2e2',
    badgeColor: '#991b1b',
    isFinal: false,
  },
  'out-for-return': {
    slug: 'out-for-return',
    stage: 'Return',
    label: 'Out For Return',
    desc: 'With a rider on the way back to you.',
    badgeBg: '#fed7aa',
    badgeColor: '#ea580c',
    isFinal: false,
  },
  'on-field-failed-return': {
    slug: 'on-field-failed-return',
    stage: 'Return',
    label: 'On Field Failed Return',
    desc: 'Return attempt to you failed.',
    badgeBg: '#fecaca',
    badgeColor: '#b91c1c',
    isFinal: false,
  },
  'returned-to-vendor': {
    slug: 'returned-to-vendor',
    stage: 'Final',
    label: 'Returned To Vendor',
    desc: 'Returned to you.',
    badgeBg: '#f1f5f9',
    badgeColor: '#64748b',
    isFinal: true,
  },
  'loss-and-damage': {
    slug: 'loss-and-damage',
    stage: 'Final',
    label: 'Loss And Damage',
    desc: 'Parcel lost or damaged. Claim process applies.',
    badgeBg: '#fee2e2',
    badgeColor: '#991b1b',
    isFinal: true,
  },
  'dispose': {
    slug: 'dispose',
    stage: 'Final',
    label: 'Disposed',
    desc: 'Disposed with your approval.',
    badgeBg: '#f1f5f9',
    badgeColor: '#475569',
    isFinal: true,
  },
  'cancelled': {
    slug: 'cancelled',
    stage: 'Final',
    label: 'Cancelled',
    desc: 'Cancelled before pickup.',
    badgeBg: '#f1f5f9',
    badgeColor: '#64748b',
    isFinal: true,
  },
};

/**
 * Format status slug into human readable status descriptor
 */
export function getUpayaStatusMeta(statusSlug) {
  if (!statusSlug) {
    return {
      slug: 'unknown',
      stage: 'Unknown',
      label: 'Unknown',
      desc: 'Status unknown or pending initialization',
      badgeBg: '#f1f5f9',
      badgeColor: '#64748b',
      isFinal: false,
    };
  }

  const clean = String(statusSlug).toLowerCase().replace(/\s+/g, '-');
  if (UPAYA_STATUSES[clean]) {
    return UPAYA_STATUSES[clean];
  }

  // Fallback for unrecognized status
  const title = clean
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  return {
    slug: clean,
    stage: 'In Progress',
    label: title,
    desc: 'In transit / processing',
    badgeBg: '#f1f5f9',
    badgeColor: '#334155',
    isFinal: false,
  };
}
