// =========================================================================
// scripts/test-dhl-module.mjs
// Automated Verification Suite for Isolated DHL Express (MyDHL API v3.4.1)
// Run with: node scripts/test-dhl-module.mjs
// =========================================================================

import assert from 'node:assert/strict';
import { resolveDhlConfig, sanitizeConfigForClient } from '../functions/api/carriers/dhl/config.js';
import {
  DHL_NO_POSTAL_CODE_COUNTRIES,
  DHL_POSTCODE_FORMATS,
  DHL_INCOTERMS,
  DHL_GLOBAL_PACKAGE_TYPES,
  DHL_DANGEROUS_GOODS,
  DHL_LANDED_COST_TARIFF_RATE_TYPES,
  DHL_REGISTRATION_NUMBER_TYPES,
  DHL_BUSINESS_PARTY_TYPES,
  DHL_INVOICE_REFERENCE_TYPES,
  DHL_CUSTOMS_DOCUMENT_TYPES,
  DHL_LINE_ITEM_REFERENCE_TYPES,
  DHL_OTHER_CHARGE_TYPES,
  DHL_SHIPMENT_REFERENCE_TYPES,
  DHL_PIECE_REFERENCE_TYPES,
  DHL_SANDBOX_TEST_WAYBILLS,
} from '../functions/api/carriers/dhl/referenceData.js';
import {
  validateCountryCode,
  validatePostalCode,
  validateIncoterm,
  validatePackage,
  validateDangerousGoods,
  validateLandedCostTariffRateType,
  validateRegistrationNumbers,
  validateBusinessPartyType,
  validateExportDeclaration,
  validateShipmentRequest,
  validateAddPieceRequest,
} from '../functions/api/carriers/dhl/validators.js';
import { normalizeDhlError, normalizeDhlWarnings, DHL_ERROR_CATALOG } from '../functions/api/carriers/dhl/errorMapper.js';
import {
  buildGetRatesQuery,
  buildPostRatesPayload,
  buildLandedCostPayload,
  buildAddressValidateQuery,
  buildServicePointsQuery,
  buildCreateShipmentPayload,
  buildAddPiecePayload,
  buildPickupPayload,
} from '../functions/api/carriers/dhl/builders.js';
import { MyDhlClient, buildMyDhlHeaders } from '../functions/api/carriers/dhl/client.js';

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

console.log('\n=== DHL Express (MyDHL API v3.4.1) Module Verification ===\n');

// 1. Config & Zero-Downtime Secret Rotation
test('Config resolves ENV secrets first and never leaks raw secret in sanitized view', () => {
  const cfg = resolveDhlConfig(
    {
      DHL_ENVIRONMENT: 'UAT',
      DHL_ENABLED: 'true',
      DHL_API_KEY: 'testUserKey123',
      DHL_API_SECRET: 'superSecretPassword!99',
      DHL_ACCOUNT_NUMBER: '123456789',
      DHL_3PV_APPLICATION_NAME: 'PartnerApp',
    },
    null
  );
  assert.equal(cfg.environment, 'UAT');
  assert.equal(cfg.is_enabled, true);
  assert.equal(cfg.base_url, 'https://express.api.dhl.com/mydhlapi/test');
  assert.equal(cfg.active_credential_origin, 'ENV');
  assert.equal(cfg.tpv_headers['3PV-Application-Name'], 'PartnerApp');

  const safe = sanitizeConfigForClient(cfg);
  assert.equal(safe.api_secret, undefined);
  assert.equal(safe.api_key, undefined);
  assert.ok(safe.api_key_masked.includes('•'));
  assert.equal(safe.has_credentials, true);
});

// 2. Reference Data Completeness (R3.4.1)
test('Reference Data includes Section 1-15 R3.4.1 additions (NP, POA, PSR, IUC, IUD, AXO, PRV, PCI, MU)', () => {
  assert.ok(DHL_NO_POSTAL_CODE_COUNTRIES.includes('NP'));
  assert.ok(DHL_NO_POSTAL_CODE_COUNTRIES.includes('AE'));
  assert.ok(DHL_NO_POSTAL_CODE_COUNTRIES.includes('HK'));
  assert.ok(DHL_POSTCODE_FORMATS.US.includes('99999'));
  assert.ok(DHL_POSTCODE_FORMATS.GB.includes('AA9A 9AA'));
  assert.ok(DHL_INCOTERMS.some((x) => x.code === 'DAP') && DHL_INCOTERMS.some((x) => x.code === 'DDP'));
  assert.ok(DHL_GLOBAL_PACKAGE_TYPES.some((x) => x.code === '2BX') && DHL_GLOBAL_PACKAGE_TYPES.some((x) => x.code === 'XPD'));
  assert.ok(DHL_DANGEROUS_GOODS.some((x) => x.contentId === '901') && DHL_DANGEROUS_GOODS.some((x) => x.contentId === '967'));
  assert.equal(DHL_LANDED_COST_TARIFF_RATE_TYPES.length, 6);
  assert.ok(DHL_REGISTRATION_NUMBER_TYPES.EOR.countries.includes('MU'));
  assert.ok(DHL_REGISTRATION_NUMBER_TYPES.FSR.countries.includes('MY'));
  assert.equal(DHL_BUSINESS_PARTY_TYPES.length, 6);
  assert.ok(DHL_INVOICE_REFERENCE_TYPES.MRN && DHL_INVOICE_REFERENCE_TYPES.PTA);
  assert.ok(DHL_CUSTOMS_DOCUMENT_TYPES.POA && DHL_CUSTOMS_DOCUMENT_TYPES.BLI);
  assert.ok(
    DHL_LINE_ITEM_REFERENCE_TYPES.PSR &&
      DHL_LINE_ITEM_REFERENCE_TYPES.IUC &&
      DHL_LINE_ITEM_REFERENCE_TYPES.IUD &&
      DHL_LINE_ITEM_REFERENCE_TYPES.AXO &&
      DHL_LINE_ITEM_REFERENCE_TYPES.PRV &&
      DHL_LINE_ITEM_REFERENCE_TYPES.PCI
  );
  assert.ok(DHL_OTHER_CHARGE_TYPES.FRCST && DHL_OTHER_CHARGE_TYPES.INSCH);
  assert.ok(DHL_SHIPMENT_REFERENCE_TYPES.AKO && DHL_PIECE_REFERENCE_TYPES.ABW);
  assert.ok(DHL_SANDBOX_TEST_WAYBILLS.some((w) => w.trackingNumber === '9356579890'));
});

// 3. Section 1 & Section 2 Postcode Validators
test('Postcode validation handles Section 1 formats and Section 2 no-postal countries (NP, AE)', () => {
  assert.equal(validateCountryCode('NP').valid, true);
  assert.equal(validateCountryCode('ZZZ').valid, false);

  // Section 2: Nepal (NP) and UAE (AE) have NO postal code
  const npEmpty = validatePostalCode('NP', '', { required: true });
  assert.equal(npEmpty.valid, true);
  assert.equal(npEmpty.noPostalCodeCountry, true);

  const npWithCode = validatePostalCode('NP', '44600');
  assert.equal(npWithCode.valid, true);
  assert.equal(npWithCode.normalizedPostalCode, '');
  assert.ok(npWithCode.warning);

  // Section 1: US, GB, JP, IN, CA valid & invalid cases
  assert.equal(validatePostalCode('US', '10001').valid, true);
  assert.equal(validatePostalCode('US', '10001-1234').valid, true);
  assert.equal(validatePostalCode('US', 'ABCDE').valid, false);
  assert.equal(validatePostalCode('US', 'ABCDE').code, '420506');
  assert.equal(validatePostalCode('GB', 'EC1A 1BB').valid, true);
  assert.equal(validatePostalCode('JP', '100-0001').valid, true);
  assert.equal(validatePostalCode('CA', 'M5V 3L9').valid, true);
  assert.equal(validatePostalCode('IN', '110001').valid, true);
  assert.equal(validatePostalCode('IN', '1100').valid, false);
});

// 4. Sections 3-15 Validators
test('Validators enforce Incoterms, Global Package Types, Dangerous Goods, Registration Numbers & Business Party Rules', () => {
  assert.equal(validateIncoterm('DAP', { required: true }).valid, true);
  assert.equal(validateIncoterm('INVALID').code, '7119');

  // Package missing both typeCode and dimensions -> Error 7160
  const badPkg = validatePackage({ weight: 1.5 });
  assert.equal(badPkg.valid, false);
  assert.equal(badPkg.errors[0].code, '7160');

  // Package exceeding max weight for XPD (0.3 kg) -> Error 410106
  const heavyXpd = validatePackage({ typeCode: 'XPD', weight: 2.0 });
  assert.equal(heavyXpd.valid, false);
  assert.equal(heavyXpd.errors[0].code, '410106');

  // Dangerous Goods 901 requires dryIceTotalNetWeight; E01 requires unCodes
  assert.equal(validateDangerousGoods([{ contentId: '901' }]).valid, false);
  assert.equal(validateDangerousGoods([{ contentId: '901', dryIceTotalNetWeight: 2.5 }]).valid, true);
  assert.equal(validateDangerousGoods([{ contentId: 'E01' }]).valid, false);
  assert.equal(validateDangerousGoods([{ contentId: 'E01', unCodes: ['UN1234'] }]).valid, true);

  // Landed cost rate type
  assert.equal(validateLandedCostTariffRateType('derived_rate').valid, true);
  assert.equal(validateLandedCostTariffRateType('bad_rate').valid, false);

  // Registration numbers: SDT only for shipper role; EOR enabled for MU in R3.4.1
  assert.equal(validateRegistrationNumbers([{ typeCode: 'EOR', number: 'MU12345', issuerCountryCode: 'MU' }], 'shipper').valid, true);
  assert.equal(validateRegistrationNumbers([{ typeCode: 'SDT', number: 'IM123', issuerCountryCode: 'DE' }], 'receiver').valid, false);

  // Business party: DC is ex-US only
  assert.equal(validateBusinessPartyType('BU', 'NP').valid, true);
  assert.equal(validateBusinessPartyType('DC', 'NP').valid, false);
  assert.equal(validateBusinessPartyType('DC', 'US').valid, true);
});

test('Export Declaration allows multiple unique MRN references and enforces min 3-char descriptions & unique charges', () => {
  const okDecl = validateExportDeclaration({
    exportReasonType: 'permanent',
    invoice: {
      customerReferences: [
        { typeCode: 'MRN', value: 'MRN-001' },
        { typeCode: 'MRN', value: 'MRN-002' },
        { typeCode: 'PON', value: 'PO-99' },
      ],
    },
    customsDocuments: [{ typeCode: 'POA', value: 'AUTH-1' }],
    additionalCharges: [{ typeCode: 'FRCST', value: 25 }],
    lineItems: [
      {
        number: 1,
        description: 'Pashmina Scarf',
        price: 50,
        quantity: { value: 2, unitOfMeasurement: 'PCS' },
        weight: { netValue: 0.5, grossValue: 0.6 },
        manufacturerCountry: 'NP',
        customerReferences: [{ typeCode: 'PSR', value: 'OK' }],
      },
    ],
  });
  assert.equal(okDecl.valid, true);

  const badDecl = validateExportDeclaration({
    lineItems: [{ number: 1, description: 'AB', price: 10, weight: { netValue: 0, grossValue: 0 } }],
  });
  assert.equal(badDecl.valid, false);
  assert.ok(badDecl.errors.some((e) => e.code === '7144'));
  assert.ok(badDecl.errors.some((e) => e.code === '7162'));
});

test('Pre-flight shipment & add-piece builders + validators pass for valid NP -> US shipment', () => {
  const cfg = resolveDhlConfig({ DHL_ACCOUNT_NUMBER: '123456789' }, null);
  const shipPayload = buildCreateShipmentPayload(
    {
      productCode: 'P',
      isCustomsDeclarable: true,
      incoterm: 'DAP',
      pltEnabled: true,
      generateCommercialInvoice: true,
      description: 'Handwoven Wool Carpet',
      declaredValue: 250,
      declaredValueCurrency: 'USD',
      shipper: { fullName: 'Ram', companyName: 'RTC', phone: '+9779800000001', addressLine1: 'Baneshwor', cityName: 'Kathmandu', countryCode: 'NP', postalCode: '44600' },
      receiver: { fullName: 'Jane', companyName: 'NYC Rugs', phone: '+12125551234', addressLine1: '100 Broadway', cityName: 'New York', countryCode: 'US', postalCode: '10005' },
      packages: [{ weight: 3.5, length: 40, width: 30, height: 20 }],
    },
    cfg
  );
  // NP postcode should be stripped automatically (Section 2)
  assert.equal(shipPayload.customerDetails.shipperDetails.postalAddress.postalCode, undefined);
  assert.equal(shipPayload.customerDetails.receiverDetails.postalAddress.postalCode, '10005');
  assert.equal(validateShipmentRequest(shipPayload).valid, true);

  // Add piece validation (Error 7168 when isThisTheLastPackageAdded is not on largest referenceNumber)
  const badAddPiece = buildAddPiecePayload(
    {
      packages: [
        { referenceNumber: 2, weight: 1, dimensions: { length: 10, width: 10, height: 10 }, isThisTheLastPackageAdded: true },
        { referenceNumber: 3, weight: 1, dimensions: { length: 10, width: 10, height: 10 }, isThisTheLastPackageAdded: false },
      ],
    },
    cfg
  );
  const apRes = validateAddPieceRequest(badAddPiece);
  assert.equal(apRes.valid, false);
  assert.equal(apRes.errors[0].code, '7168');
});

// 5. Error & Warning Mapper (Sections 16-32)
test('Error & Warning mapper covers required DHL codes from Sections 16-32 and network timeouts', () => {
  const requiredCodes = [
    '998', '1001', '1004', '3008', '420506', '7013', '7120', '7121', '7140',
    '7143', '7144', '7160', '8003', '8032', '200000', '200001', '200002', '200003',
    '410101', '410304',
  ];
  for (const c of requiredCodes) {
    assert.ok(DHL_ERROR_CATALOG[c], `Missing catalog entry for DHL code ${c}`);
  }

  const mapped422 = normalizeDhlError({
    httpStatus: 422,
    responseBody: { status: '7121', title: 'Validation Error', detail: '#/content/exportDeclaration is mandatory' },
    operation: 'create_shipment',
  });
  assert.equal(mapped422.dhlErrorCode, '7121');
  assert.equal(mapped422.category, 'CUSTOMS');
  assert.equal(mapped422.retryable, false);

  const mappedTimeout = normalizeDhlError({ networkError: Object.assign(new Error('aborted'), { name: 'AbortError' }) });
  assert.equal(mappedTimeout.httpStatus, 504);
  assert.equal(mappedTimeout.retryable, true);

  const warnings = normalizeDhlWarnings({ warnings: ['7988: Print hardcopy paperwork', '200203: Ballpark estimate'] });
  assert.equal(warnings.length, 2);
  assert.equal(warnings[0].code, '7988');
  assert.ok(warnings[0].hint);
});

// 6. Mocked MyDhlClient End-to-End Request/Header/Path Verification
await testAsync('MyDhlClient sends Basic Auth, Message-Reference, Message-Reference-Date, x-version, 3PV* and routes all 19 endpoints', async () => {
  const calls = [];
  const mockFetch = async (url, opts) => {
    calls.push({ url, method: opts.method, headers: opts.headers, body: opts.body });
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      text: async () => JSON.stringify({ ok: true, warnings: ['3998: Partial match'] }),
    };
  };

  const cfg = resolveDhlConfig(
    {
      DHL_ENVIRONMENT: 'UAT',
      DHL_API_KEY: 'myKey',
      DHL_API_SECRET: 'mySecret',
      DHL_ACCOUNT_NUMBER: '123456789',
      DHL_3PV_APPLICATION_NAME: 'RTC3PV',
    },
    null
  );
  const client = new MyDhlClient(cfg, { fetchImpl: mockFetch });

  await client.getRates(buildGetRatesQuery({ destinationCountryCode: 'US', destinationCityName: 'NYC', destinationPostalCode: '10001' }, cfg));
  await client.postRates(buildPostRatesPayload({ destinationCountryCode: 'AE', destinationCityName: 'Dubai', packages: [{ weight: 2 }] }, cfg));
  await client.calculateLandedCost(buildLandedCostPayload({ destinationCountryCode: 'GB', destinationCityName: 'London', items: [{ name: 'Tea', unitPrice: 20, commodityCode: '090210' }] }, cfg));
  await client.getProducts(buildGetRatesQuery({ destinationCountryCode: 'US', destinationCityName: 'NYC' }, cfg));
  await client.validateAddress(buildAddressValidateQuery({ countryCode: 'NP', cityName: 'Kathmandu' }, cfg));
  await client.findServicePoints(buildServicePointsQuery({ countryCode: 'GB', cityName: 'London', postalCode: 'EC1A 1BB' }, cfg));
  await client.createShipment({ test: 1 });
  await client.trackShipment('9356579890');
  await client.trackMultipleShipments({ shipmentTrackingNumber: '9356579890' });
  await client.getProofOfDelivery('7777777770');
  await client.uploadDocumentImage('9356579890', { documentImages: [] });
  await client.uploadShipmentInvoiceData('9356579890', {});
  await client.uploadStandaloneInvoiceData({});
  await client.getShipmentImage('9356579890', { typeCode: 'label' });
  await client.addPieceToShipment('9356579890', {});
  await client.schedulePickup(buildPickupPayload({ shipper: { fullName: 'A', companyName: 'B', phone: '+9771', cityName: 'Kathmandu', countryCode: 'NP' } }, cfg));
  await client.updatePickup('CBJ240101001', {});
  await client.cancelPickup('CBJ240101001', { requestorName: 'Admin', reason: 'Test' });
  await client.getIdentifiers({ type: 'PID', size: 2 });

  assert.equal(calls.length, 19);
  const expectedEndpoints = [
    ['GET', '/mydhlapi/test/rates'],
    ['POST', '/mydhlapi/test/rates'],
    ['POST', '/mydhlapi/test/landed-cost'],
    ['GET', '/mydhlapi/test/products'],
    ['GET', '/mydhlapi/test/address-validate'],
    ['GET', '/mydhlapi/test/servicepoints'],
    ['POST', '/mydhlapi/test/shipments'],
    ['GET', '/mydhlapi/test/shipments/9356579890/tracking'],
    ['GET', '/mydhlapi/test/tracking'],
    ['GET', '/mydhlapi/test/shipments/7777777770/proof-of-delivery'],
    ['PATCH', '/mydhlapi/test/shipments/9356579890/upload-image'],
    ['PATCH', '/mydhlapi/test/shipments/9356579890/upload-invoice-data'],
    ['POST', '/mydhlapi/test/invoices/upload-invoice-data'],
    ['GET', '/mydhlapi/test/shipments/9356579890/get-image'],
    ['PATCH', '/mydhlapi/test/shipments/9356579890/add-piece'],
    ['POST', '/mydhlapi/test/pickups'],
    ['PATCH', '/mydhlapi/test/pickups/CBJ240101001'],
    ['DELETE', '/mydhlapi/test/pickups/CBJ240101001'],
    ['GET', '/mydhlapi/test/identifiers'],
  ];

  expectedEndpoints.forEach(([expMethod, expPath], i) => {
    assert.equal(calls[i].method, expMethod);
    assert.ok(new URL(calls[i].url).pathname === expPath, `Expected ${expPath}, got ${new URL(calls[i].url).pathname}`);
    assert.ok(calls[i].headers.Authorization.startsWith('Basic '));
    assert.ok(calls[i].headers['Message-Reference'].length >= 28);
    assert.ok(calls[i].headers['Message-Reference-Date']);
    assert.equal(calls[i].headers['x-version'], '3.4.1');
    assert.equal(calls[i].headers['3PV-Application-Name'], 'RTC3PV');
  });

  // Verify graceful handling of missing credentials (never throws)
  const noCredClient = new MyDhlClient(resolveDhlConfig({}, null), { fetchImpl: mockFetch });
  const failRes = await noCredClient.trackShipment('9356579890');
  assert.equal(failRes.success, false);
  assert.equal(failRes.httpStatus, 401);
});

console.log(`\n✅ All ${passed} DHL Express (MyDHL API v3.4.1) verification tests passed!\n`);
