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

test('NCM status normalization & internal status mapping', () => {
  assert.equal(ncm.normalizeNcmStatus('delivery_completed'), 'delivered');
  assert.equal(ncm.normalizeNcmStatus('sent_for_delivery'), 'sent-for-delivery');
  assert.equal(ncm.normalizeNcmStatus('order_dispatched'), 'dispatched');
  assert.equal(ncm.normalizeNcmStatus('order_marked_rtv'), 'marked-for-rtv');
  assert.equal(ncm.normalizeNcmStatus('rtv_delivery'), 'rtv-delivered');
  assert.equal(ncm.mapNcmStatusToInternal('delivery_completed'), 'delivered');
  assert.equal(ncm.mapNcmStatusToInternal('sent_for_delivery'), 'out_for_delivery');
  assert.equal(ncm.mapNcmStatusToInternal('order_dispatched'), 'in_transit');
  assert.equal(ncm.mapNcmStatusToInternal('rtv_delivery'), 'returned');
  assert.equal(ncm.isNcmFinalStatus('delivered'), true);
  assert.equal(ncm.isNcmFinalStatus('dispatched'), false);
});

test('All required NCM backend service functions exported', () => {
  const fns = [
    'ensureNcmTables',
    'getNcmSettings',
    'updateNcmSettings',
    'regenerateNcmWebhookToken',
    'listNcmSenderAccounts',
    'upsertNcmSenderAccount',
    'deleteNcmSenderAccount',
    'detectDefaultNcmOrigin',
    'syncNcmBranches',
    'listNcmBranches',
    'estimateNcmRate',
    'dispatchOrdersToNcm',
    'trackNcmOrder',
    'addNcmOrderComment',
    'initiateNcmReturn',
    'unlinkNcmOrderForRedispatch',
    'reconcileNcmStaleOrders',
    'registerNcmWebhookOnRemote',
    'getNcmLogs',
    'getNcmCodDashboard',
    'createNcmCodRequest',
    'updateNcmCodRequest',
    'syncNcmCodStatuses',
    'syncSingleNcmCodRequest',
    'pushCommentsForNcmCodRequest',
    'listNcmCodBankProfiles',
    'saveNcmCodBankProfile',
    'deleteNcmCodBankProfile',
  ];
  for (const fn of fns) {
    assert.equal(typeof ncm[fn], 'function', `Missing export: ${fn}`);
  }
});

test('Frontend NCM types & status metadata complete', () => {
  assert.ok(NCM_ENVIRONMENTS.STAGING.baseUrl.includes('demo.nepalcanmove.com'));
  assert.ok(NCM_ENVIRONMENTS.PRODUCTION.baseUrl.includes('portal.nepalcanmove.com'));
  assert.equal(NCM_DELIVERY_TYPES.length, 4);
  assert.equal(NCM_ORDER_TYPES.length, 3);
  assert.equal(getNcmStatusMeta('delivered').isFinal, true);
  assert.equal(getNcmStatusMeta('sent-for-delivery').label, 'Sent For Delivery');
});

console.log(`\nAll ${passed} NCM 3PL suite verification checks passed!`);
