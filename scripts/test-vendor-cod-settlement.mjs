// =========================================================================
// scripts/test-vendor-cod-settlement.mjs
// Automated Verification Suite for Vendor COD Payment Settlement Engine
// Run with: node scripts/test-vendor-cod-settlement.mjs
// =========================================================================

import assert from 'node:assert/strict';
import {
  calculateSettlementPreviewMath,
  deriveVendorQueueStatus,
  assertAuthorizedAdminActor,
  round2,
} from '../functions/api/services/VendorCodSettlementService.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  [PASS] ${name}`);
}
async function testAsync(name, fn) {
  await fn();
  passed++;
  console.log(`  [PASS] ${name}`);
}

console.log('\n=== Vendor COD Payment Settlement Engine Verification ===\n');

const sampleShipments = [
  { id: 101, tracking_number: 'RTC-20261216-01', cod_amount: 2500, delivery_fee: 150, receiver_name: 'A' },
  { id: 102, tracking_number: 'RTC-20261216-02', cod_amount: 1500, delivery_fee: 120, receiver_name: 'B' },
];

test('Server-side math computes exact gross COD, delivery fee, COD % fee, deductions, adjustments & net payout', () => {
  const res = calculateSettlementPreviewMath({
    shipments: sampleShipments,
    defaultCodFeePct: 2, // 2% COD handling fee: 50 + 30 = 80
    adjustmentsByShipmentId: {
      101: { other_deduction: 50, adjustment_amount: -20, adjustment_reason: 'Packaging damage deduction' },
      102: { adjustment_amount: 30, adjustment_reason: 'Fee rebate' },
    },
    batchAdjustmentAmount: -100,
    batchAdjustmentReason: 'Prior RTO freight recovery',
  });

  assert.equal(res.valid, true);
  assert.equal(res.totals.shipments_count, 2);
  assert.equal(res.totals.gross_cod_total, 4000);
  assert.equal(res.totals.delivery_fee_total, 270);
  assert.equal(res.totals.cod_handling_fee_total, 80);
  assert.equal(res.totals.other_deductions_total, 50);
  assert.equal(res.totals.total_fees_and_deductions, 400);
  assert.equal(res.totals.adjustments_total, -90); // -20 + 30 - 100
  assert.equal(res.totals.net_payable_total, 3510); // 4000 - 400 - 90
  assert.equal(res.lineItems[0].net_payout_amount, 2230); // 2500 - 150 - 50 - 50 - 20
  assert.equal(res.lineItems[1].net_payout_amount, 1380); // 1500 - 120 - 30 + 30
});

test('Mandatory reason is enforced on per-shipment deductions/adjustments and batch adjustments', () => {
  const missingShipReason = calculateSettlementPreviewMath({
    shipments: [sampleShipments[0]],
    adjustmentsByShipmentId: { 101: { other_deduction: 100 } },
  });
  assert.equal(missingShipReason.valid, false);
  assert.ok(missingShipReason.errors.some((e) => e.includes('requires a reason')));

  const missingBatchReason = calculateSettlementPreviewMath({
    shipments: [sampleShipments[0]],
    batchAdjustmentAmount: -50,
    batchAdjustmentReason: '   ',
  });
  assert.equal(missingBatchReason.valid, false);
  assert.ok(missingBatchReason.errors.some((e) => e.includes('batch-level')));
});

test('Negative net payable total and empty selection are rejected', () => {
  const neg = calculateSettlementPreviewMath({
    shipments: [sampleShipments[1]],
    batchAdjustmentAmount: -5000,
    batchAdjustmentReason: 'Excess deduction test',
  });
  assert.equal(neg.valid, false);
  assert.ok(neg.errors.some((e) => e.includes('cannot be negative')));

  const empty = calculateSettlementPreviewMath({ shipments: [] });
  assert.equal(empty.valid, false);
});

test('Vendor Queue status badges derive accurately across all lifecycle states', () => {
  assert.equal(deriveVendorQueueStatus({ eligibleCount: 0, heldCount: 2 }), 'ON_HOLD');
  assert.equal(deriveVendorQueueStatus({ eligibleCount: 0, heldCount: 0, settledCount: 5 }), 'SETTLED');
  assert.equal(deriveVendorQueueStatus({ eligibleCount: 3, heldCount: 0, settledCount: 2 }), 'PARTIALLY_SETTLED');
  assert.equal(deriveVendorQueueStatus({ eligibleCount: 4, heldCount: 0, settledCount: 0 }), 'READY');
  assert.equal(deriveVendorQueueStatus({ eligibleCount: 2, heldCount: 1, settledCount: 0 }), 'PENDING');
});

await testAsync('Role & permission guard blocks non-admin portals and unauthorized staff roles', async () => {
  // Vendor portal session rejected
  await assert.rejects(
    () => assertAuthorizedAdminActor(null, { sessionType: 'customer', role: 'Vendor' }),
    /Forbidden/
  );

  // Unauthorized staff role rejected
  await assert.rejects(
    () => assertAuthorizedAdminActor(null, { sessionType: 'company', role: 'Dispatch Viewer' }),
    /Forbidden/
  );

  // Authorized Admin & Accountant allowed
  const adminActor = await assertAuthorizedAdminActor(null, {
    sessionType: 'company',
    name: 'Jafar Ali',
    role: 'Super Administrator',
  });
  assert.equal(adminActor.name, 'Jafar Ali');

  // Mock DB role check for company_users with permissions_json
  const mockDb = {
    prepare: (sql) => ({
      bind: (id) => ({
        first: async () => {
          if (sql.includes('company_users')) {
            return id === 10
              ? { id: 10, name: 'Accounts Staff', role_id: 2, active: 1 }
              : { id: 11, name: 'Support Staff', role_id: 3, active: 1 };
          }
          if (sql.includes('company_roles')) {
            return id === 2
              ? { name: 'Accountant', permissions_json: JSON.stringify(['overview', 'cod-settlement']) }
              : { name: 'Support', permissions_json: JSON.stringify(['overview', 'shipments']) };
          }
          return null;
        },
      }),
    }),
  };

  const okStaff = await assertAuthorizedAdminActor(mockDb, { sessionType: 'company', userId: 10 });
  assert.equal(okStaff.role, 'Accountant');

  await assert.rejects(
    () => assertAuthorizedAdminActor(mockDb, { sessionType: 'company', userId: 11 }),
    /does not have 'cod-settlement' permission/
  );
});

test('round2 avoids floating-point drift on NPR paise math', () => {
  assert.equal(round2(0.1 + 0.2), 0.3);
  assert.equal(round2(100.005), 100.01);
});

console.log(`\n✅ All ${passed} Vendor COD Settlement verification tests passed!\n`);
