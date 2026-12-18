import assert from 'node:assert/strict';
import * as ncm from '../functions/api/ncmService.js';
import { NCM_ENVIRONMENTS, NCM_DELIVERY_TYPES, NCM_ORDER_TYPES, getNcmStatusMeta } from '../src/integrations/ncm/types.js';

let passed = 0;
function test(name, fn) {
  fn();
  console.log(`✓ ${name}`);
  passed++;
}

test('Default NCM branch catalog has 50+ Nepal hubs across provinces', () => {
  assert.ok(ncm.DEFAULT_NCM_BRANCHES.length >= 50);
  const names = new Set(ncm.DEFAULT_NCM_BRANCHES.map((b) => b.branch_name));
  for (const required of ['TINKUNE', 'BUTWAL', 'POKHARA', 'BIRATNAGAR', 'NARAYANGARH', 'NEPALGUNJ', 'DHANGADHI']) {
    assert.ok(names.has(required), `Missing ${required}`);
  }
});

test('NCM status normalization & internal status mapping (v1.4 compliant)', () => {
  assert.equal(ncm.normalizeNcmStatus('delivery_completed'), 'delivered');
  assert.equal(ncm.normalizeNcmStatus('sent_for_delivery'), 'sent-for-delivery');
  assert.equal(ncm.normalizeNcmStatus('order_dispatched'), 'dispatched');
  assert.equal(ncm.normalizeNcmStatus('returned_to_warehouse'), 'returned-to-warehouse');
  assert.equal(ncm.normalizeNcmStatus('order_marked_rtv'), 'marked-for-rtv');
  assert.equal(ncm.normalizeNcmStatus('rtv_delivery'), 'rtv-delivered');
  assert.equal(ncm.mapNcmStatusToInternal('delivery_completed'), 'delivered');
  assert.equal(ncm.mapNcmStatusToInternal('sent_for_delivery'), 'out_for_delivery');
  assert.equal(ncm.mapNcmStatusToInternal('order_dispatched'), 'in_transit');
  // Per v1.4 Page 2: returned_to_warehouse is NOT terminal RTV return
  assert.equal(ncm.mapNcmStatusToInternal('returned_to_warehouse'), 'received_at_branch');
  assert.equal(ncm.isNcmFinalStatus('returned_to_warehouse'), false);
  assert.equal(ncm.mapNcmStatusToInternal('rtv_delivery'), 'returned');
  assert.equal(ncm.isNcmFinalStatus('delivered'), true);
  assert.equal(ncm.isNcmFinalStatus('rtv_delivery'), true);
});

test('v1.4 Single Order Webhook: delivery_completed (numeric & null cod_charge)', () => {
  const p1 = ncm.parseNcmWebhookPayload('DELIVERY', {
    order_id: '123456',
    status: 'Delivered',
    cod_charge: '1500.00',
    delivery_charge: '150.00',
    timestamp: '2026-09-13T05:51:35.006775+00:00',
    event: 'delivery_completed',
  });
  assert.deepEqual(p1.orderIds, ['123456']);
  assert.equal(p1.codCharge, 1500);
  assert.equal(p1.deliveryCharge, 150);
  assert.equal(p1.isTest, false);
  assert.equal(p1.isKnownEvent, true);

  const p2 = ncm.parseNcmWebhookPayload('DELIVERY', {
    order_id: '123457',
    status: 'Delivered',
    cod_charge: null,
    delivery_charge: '100.00',
    timestamp: '2026-09-13T05:51:35.006775+00:00',
    event: 'delivery_completed',
  });
  assert.equal(p2.codCharge, null);
  assert.equal(p2.deliveryCharge, 100);
});

test('v1.4 Bulk Webhooks: order_dispatched, order_marked_rtv (returnReason), rtv_delivery (orders[])', () => {
  const disp = ncm.parseNcmWebhookPayload('DELIVERY', {
    order_ids: ['123456', '123457', '123458'],
    status: 'Dispatched',
    timestamp: '2026-09-13T05:51:35.006775+00:00',
    event: 'order_dispatched',
  });
  assert.deepEqual(disp.orderIds, ['123456', '123457', '123458']);
  assert.equal(disp.isKnownEvent, true);

  const rtvMark = ncm.parseNcmWebhookPayload('DELIVERY', {
    order_ids: ['123456'],
    status: 'Order Marked Return',
    timestamp: '2026-09-13T05:50:12.418302+00:00',
    event: 'order_marked_rtv',
    returnReason: 'Customer refused the parcel',
  });
  assert.equal(rtvMark.returnReason, 'Customer refused the parcel');

  const rtvDel = ncm.parseNcmWebhookPayload('DELIVERY', {
    order_ids: ['123455', '123456'],
    status: 'RTV Delivered',
    timestamp: '2026-09-13T05:52:04.093191+00:00',
    event: 'rtv_delivery',
    orders: [
      { order_id: '123455', delivery_charge: '127.50' },
      { order_id: '123456', delivery_charge: '85.00' },
    ],
  });
  assert.equal(rtvDel.rtvOrders.length, 2);
  assert.equal(rtvDel.rtvOrders[0].delivery_charge, 127.5);
  assert.equal(rtvDel.rtvOrders[1].delivery_charge, 85);
});

test('v1.4 Refund & Exchange Webhooks (Delivery + Comment URLs)', () => {
  const ref = ncm.parseNcmWebhookPayload('DELIVERY', {
    order_id: '123456',
    status: 'Refund Initiated',
    customer_order: { order_id: '123500', cod_charge: '-1500.00', delivery_charge: '150.00' },
    refund_order: { order_id: '123501', cod_charge: '1500.00', delivery_charge: '0.00' },
    timestamp: '2026-09-14T11:47:01.123456+00:00',
    event: 'refund_initiated',
  });
  assert.equal(ref.customerOrder.cod_charge, -1500);
  assert.equal(ref.secondaryOrder.relation_type, 'REFUND_ORDER');
  assert.equal(ref.secondaryOrder.order_id, '123501');

  const exchDel = ncm.parseNcmWebhookPayload('DELIVERY', {
    order_id: '123456',
    status: 'Exchange Initiated',
    customer_order: { order_id: '123500', cod_charge: '0.00', delivery_charge: '150.00' },
    exchange_order: { order_id: '123501', cod_charge: '0.00', delivery_charge: '0.00' },
    timestamp: '2026-11-04T05:30:15.123456+00:00',
    event: 'exchange_initiated',
  });
  assert.equal(exchDel.secondaryOrder.relation_type, 'EXCHANGE_ORDER');

  const exchCom = ncm.parseNcmWebhookPayload('COMMENT', {
    order_id: '123456',
    status: 'Exchange Initiated',
    comment: 'Exchange orders is created: #123500 for Customer & #123501 for Old Item return',
    timestamp: '2026-11-04T05:30:15.123456+00:00',
    event: 'exchange_initiated',
  });
  assert.equal(exchCom.commentFollowup, 'None');
  assert.ok(exchCom.commentText.includes('#123500'));
  assert.equal(exchCom.isKnownEvent, true);
});

test('v1.4 Comment Webhook: comment_added uses comment_type & status as follow-up', () => {
  const cAction = ncm.parseNcmWebhookPayload('COMMENT', {
    order_id: '123456',
    comment_id: '789000',
    comment: 'Customer not answering the phone',
    comment_type: 'Action',
    display: 'External',
    status: 'Pending',
    timestamp: '2026-09-14T08:12:44.512077+00:00',
    event: 'comment_added',
  });
  assert.equal(cAction.commentId, '789000');
  assert.equal(cAction.commentType, 'Action');
  assert.equal(cAction.commentFollowup, 'Pending');
  assert.equal(cAction.display, 'External');
});

test('v1.4 Test Ping & Unknown Future Event handling', () => {
  const ping = ncm.parseNcmWebhookPayload('DELIVERY', {
    event: 'order.status.changed',
    order_id: 'TEST-123456',
    status: 'In Transit',
    timestamp: '2026-09-15T15:30:00.000000+05:45',
    test: true,
  });
  assert.equal(ping.isTest, true);

  const futureEv = ncm.parseNcmWebhookPayload('DELIVERY', {
    event: 'custom_future_ncm_event',
    order_id: '999999',
    status: 'Future Status',
    timestamp: '2027-01-01T00:00:00+00:00',
  });
  assert.equal(futureEv.isTest, false);
  assert.equal(futureEv.isKnownEvent, false);
});

test('NCM error formatter & create-order payload use official branch field and never produce [object Object]', () => {
  const errStr = ncm.formatNcmApiError({ Message: {}, Error: { branch: 'Invalid/Empty Branch' } }, 400);
  assert.equal(errStr, 'branch: Invalid/Empty Branch');
  assert.ok(!errStr.includes('[object Object]'));

  const multiErr = ncm.formatNcmApiError({ Error: { phone: ['Invalid phone'], fbranch: 'Required' } }, 400);
  assert.ok(multiErr.includes('phone: Invalid phone'));
  assert.ok(multiErr.includes('fbranch: Required'));

  const payload = ncm.buildNcmCreateOrderPayload({
    internal_shipment_id: '53',
    order_reference_id: 'RTC-20261219-53',
    from_branch: 'BUTWAL',
    to_branch: 'TINKUNE',
    receiver_name: 'Jafar Ali',
    receiver_phone: '+977-9847060846',
    delivery_address: 'Tinkune Kathmandu',
    cod_amount: 1000,
    weight: 1,
    package_description: 'Clothing and Apparels',
    delivery_type: 'Door2Door',
  });
  assert.equal(payload.fbranch, 'BUTWAL');
  assert.equal(payload.branch, 'TINKUNE');
  assert.equal(payload.tbranch, undefined);
  assert.equal(payload.phone, '9847060846');
  assert.equal(payload.cod_charge, '1000');
  assert.equal(payload.vref_id, 'RTC-20261219-53');
});

test('NCM live status formatter, Nepal timestamp normalizer & vendor-safe tracking events', () => {
  assert.equal(ncm.formatNcmStatusLabel('pickup-order-created'), 'Pickup Order Created');
  assert.equal(ncm.formatNcmStatusLabel('sent_for_delivery'), 'Sent For Delivery');
  assert.equal(ncm.formatNcmStatusLabel('delivery_completed'), 'Delivered');
  assert.equal(ncm.normalizeNcmTimestampToNepalISO('2026-12-19 10:15:30'), '2026-12-19T10:15:30+05:45');

  const events = ncm.buildSanitizedNcmEvents(
    {
      fromBranch: 'BUTWAL',
      toBranch: 'TINKUNE',
      trackingHistory: [
        { status: 'Sent for Delivery', createdAt: '2026-12-19 11:00:00', hubName: 'TINKUNE', actionRemarks: 'NCM rider assigned' },
        { status: 'Pickup Order Created', createdAt: '2026-12-19 09:00:00', hubName: 'BUTWAL', actionRemarks: 'Ready at hub' },
      ],
    },
    'sent-for-delivery',
    '2026-12-19 11:00:00',
    [{ status: 'pending', notes: 'Order created via Vendor portal.', at: '2026-12-19T08:00:00+05:45' }]
  );

  assert.equal(events.length, 3);
  assert.equal(events[0].status, 'pending');
  assert.equal(events[1].title, 'Pickup Order Created');
  assert.equal(events[1].source, 'carrier_tracking');
  assert.equal(events[2].title, 'Sent For Delivery');
  assert.equal(events[2].status, 'out_for_delivery');
  assert.equal(events[2].location, 'TINKUNE');
  assert.ok(!/ncm/i.test(events[2].notes), 'Sanitized notes must not contain raw 3PL name');
});

test('Frontend NCM types & status metadata complete', () => {
  assert.ok(NCM_ENVIRONMENTS.STAGING.baseUrl.includes('demo.nepalcanmove.com'));
  assert.ok(NCM_ENVIRONMENTS.PRODUCTION.baseUrl.includes('portal.nepalcanmove.com'));
  assert.equal(NCM_DELIVERY_TYPES.length, 4);
  assert.equal(NCM_ORDER_TYPES.length, 3);
  assert.equal(getNcmStatusMeta('delivered').isFinal, true);
  assert.equal(getNcmStatusMeta('sent-for-delivery').label, 'Sent For Delivery');
});

console.log(`\nAll ${passed} NCM 3PL & Webhook v1.4 verification checks passed!`);
