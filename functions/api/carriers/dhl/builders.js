// =========================================================================
// functions/api/carriers/dhl/builders.js
// MyDHL API v3.4.1 Request Builders (Strict OAS3 Schema Conformance)
// Covers: Rates (GET/POST), Landed Cost, Products, Address Validate,
// Service Points, Shipments (Export Declaration / PLT / DG / Pickup),
// Tracking, ePOD, Upload Image, Upload Invoice Data, Get Image, Add Piece,
// Pickups (Create/Update/Cancel), and Identifiers.
// =========================================================================

import { DHL_NO_POSTAL_CODE_COUNTRIES } from './referenceData.js';

const NO_POSTAL_SET = new Set(DHL_NO_POSTAL_CODE_COUNTRIES);

function cleanObj(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(cleanObj).filter((v) => v !== undefined);
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null || v === '') continue;
    const cleaned = typeof v === 'object' ? cleanObj(v) : v;
    if (cleaned !== undefined && cleaned !== null && cleaned !== '') {
      if (Array.isArray(cleaned) && cleaned.length === 0) continue;
      if (typeof cleaned === 'object' && !Array.isArray(cleaned) && Object.keys(cleaned).length === 0) continue;
      out[k] = cleaned;
    }
  }
  return out;
}

/**
 * Formats a date/time into MyDHL API v3.4.1 `plannedShippingDateAndTime`
 * format: `YYYY-MM-DDTHH:mm:ss GMT+05:45` (Nepal default offset) or custom offset.
 */
export function formatDhlDateTime(inputDate, gmtOffset = '+05:45') {
  if (typeof inputDate === 'string' && /GMT[+-]\d{2}:\d{2}/.test(inputDate)) {
    return inputDate.trim();
  }
  const d = inputDate ? new Date(inputDate) : new Date(Date.now() + 2 * 60 * 60 * 1000);
  const safeDate = Number.isNaN(d.getTime()) ? new Date(Date.now() + 2 * 60 * 60 * 1000) : d;
  const pad = (n) => String(n).padStart(2, '0');
  const yyyy = safeDate.getUTCFullYear();
  const mm = pad(safeDate.getUTCMonth() + 1);
  const dd = pad(safeDate.getUTCDate());
  const hh = pad(safeDate.getUTCHours());
  const mi = pad(safeDate.getUTCMinutes());
  const ss = pad(safeDate.getUTCSeconds());
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss} GMT${gmtOffset}`;
}

export function formatDhlDate(inputDate) {
  if (typeof inputDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(inputDate.trim())) {
    return inputDate.trim();
  }
  const d = inputDate ? new Date(inputDate) : new Date(Date.now() + 24 * 60 * 60 * 1000);
  const safeDate = Number.isNaN(d.getTime()) ? new Date() : d;
  return safeDate.toISOString().slice(0, 10);
}

function normalizePostalCodeForCountry(countryCode, postalCode) {
  const cc = String(countryCode || '').trim().toUpperCase();
  if (NO_POSTAL_SET.has(cc)) return undefined;
  const pc = String(postalCode || '').trim();
  return pc || undefined;
}

function buildPostalAddress(addr = {}, fallbackCountry = 'NP', fallbackCity = 'Kathmandu') {
  const countryCode = String(addr.countryCode || addr.country_code || fallbackCountry).trim().toUpperCase();
  return cleanObj({
    postalCode: normalizePostalCodeForCountry(countryCode, addr.postalCode || addr.postal_code),
    cityName: String(addr.cityName || addr.city || fallbackCity).trim(),
    countryCode,
    provinceCode: addr.provinceCode || addr.province_code || undefined,
    addressLine1: String(addr.addressLine1 || addr.address1 || addr.address || '').trim() || undefined,
    addressLine2: addr.addressLine2 || addr.address2 || undefined,
    addressLine3: addr.addressLine3 || addr.address3 || undefined,
    countyName: addr.countyName || undefined,
    provinceName: addr.provinceName || undefined,
    countryName: addr.countryName || undefined,
  });
}

function buildContactInformation(contact = {}) {
  return cleanObj({
    email: contact.email || undefined,
    phone: String(contact.phone || '').trim() || '+9779800000000',
    mobilePhone: contact.mobilePhone || undefined,
    companyName: String(contact.companyName || contact.company || contact.fullName || contact.name || 'Individual').trim(),
    fullName: String(contact.fullName || contact.name || contact.companyName || 'Contact').trim(),
  });
}

function buildPackages(packages = []) {
  const list = Array.isArray(packages) && packages.length > 0 ? packages : [{}];
  return list.map((p, idx) => {
    const pkg = {
      typeCode: p.typeCode ? String(p.typeCode).trim().toUpperCase() : undefined,
      weight: Number(p.weight || 0.5),
      dimensions:
        p.dimensions && (Number(p.dimensions.length) > 0 || Number(p.dimensions.width) > 0 || Number(p.dimensions.height) > 0)
          ? {
              length: Number(p.dimensions.length || 10),
              width: Number(p.dimensions.width || 10),
              height: Number(p.dimensions.height || 10),
            }
          : !p.typeCode
          ? {
              length: Number(p.length || 20),
              width: Number(p.width || 15),
              height: Number(p.height || 10),
            }
          : undefined,
      customerReferences: Array.isArray(p.customerReferences)
        ? p.customerReferences
            .filter((r) => r?.value)
            .map((r) => ({ value: String(r.value).trim(), typeCode: String(r.typeCode || 'CU').trim().toUpperCase() }))
        : undefined,
      description: p.description || undefined,
      labelDescription: p.labelDescription || undefined,
      referenceNumber: p.referenceNumber !== undefined ? Number(p.referenceNumber) : undefined,
      isThisTheLastPackageAdded: p.isThisTheLastPackageAdded === true ? true : undefined,
    };
    if (pkg.referenceNumber === undefined && list.length > 1) {
      pkg.referenceNumber = idx + 1;
    }
    return cleanObj(pkg);
  });
}

/**
 * 1. GET /rates query builder (Single-piece international rate quote)
 */
export function buildGetRatesQuery(input = {}, cfg = {}) {
  const originCountry = String(input.originCountryCode || cfg.default_origin_country || 'NP').trim().toUpperCase();
  const destCountry = String(input.destinationCountryCode || '').trim().toUpperCase();

  return cleanObj({
    accountNumber: String(input.accountNumber || cfg.default_shipper_account || '').trim(),
    originCountryCode: originCountry,
    originPostalCode: normalizePostalCodeForCountry(originCountry, input.originPostalCode ?? cfg.default_origin_postal_code),
    originCityName: String(input.originCityName || cfg.default_origin_city || 'Kathmandu').trim(),
    destinationCountryCode: destCountry,
    destinationPostalCode: normalizePostalCodeForCountry(destCountry, input.destinationPostalCode),
    destinationCityName: String(input.destinationCityName || '').trim(),
    weight: Number(input.weight || 0.5),
    length: Number(input.length || 20),
    width: Number(input.width || 15),
    height: Number(input.height || 10),
    plannedShippingDate: formatDhlDate(input.plannedShippingDate),
    isCustomsDeclarable: input.isCustomsDeclarable === undefined ? true : Boolean(input.isCustomsDeclarable),
    unitOfMeasurement: input.unitOfMeasurement || cfg.default_unit_of_measurement || 'metric',
    nextBusinessDay: input.nextBusinessDay === undefined ? true : Boolean(input.nextBusinessDay),
    strictValidation: input.strictValidation === true ? true : undefined,
    getAllValueAddedServices: input.getAllValueAddedServices === true ? true : undefined,
    requestEstimatedDeliveryDate: input.requestEstimatedDeliveryDate === false ? false : true,
    estimatedDeliveryDateType: input.estimatedDeliveryDateType || 'QDDF',
  });
}

/**
 * 2. POST /rates body builder (Multi-piece international rate & product quotes)
 */
export function buildPostRatesPayload(input = {}, cfg = {}) {
  const accountNumber = String(input.accountNumber || cfg.default_shipper_account || '').trim();
  const originAddr = buildPostalAddress(
    input.shipperDetails || {
      countryCode: input.originCountryCode,
      cityName: input.originCityName,
      postalCode: input.originPostalCode,
    },
    cfg.default_origin_country || 'NP',
    cfg.default_origin_city || 'Kathmandu'
  );
  const receiverAddr = buildPostalAddress(
    input.receiverDetails || {
      countryCode: input.destinationCountryCode,
      cityName: input.destinationCityName,
      postalCode: input.destinationPostalCode,
    },
    input.destinationCountryCode || 'AE',
    input.destinationCityName || ''
  );

  return cleanObj({
    customerDetails: {
      shipperDetails: originAddr,
      receiverDetails: receiverAddr,
    },
    accounts: accountNumber
      ? [
          {
            typeCode: 'shipper',
            number: accountNumber,
          },
        ]
      : undefined,
    productCode: input.productCode || undefined,
    localProductCode: input.localProductCode || undefined,
    valueAddedServices: Array.isArray(input.valueAddedServices) ? input.valueAddedServices : undefined,
    productsAndServices: Array.isArray(input.productsAndServices) ? input.productsAndServices : undefined,
    payerCountryCode: input.payerCountryCode || originAddr.countryCode,
    plannedShippingDateAndTime: formatDhlDateTime(input.plannedShippingDateAndTime, input.gmtOffset || '+05:45'),
    unitOfMeasurement: input.unitOfMeasurement || cfg.default_unit_of_measurement || 'metric',
    isCustomsDeclarable: input.isCustomsDeclarable === undefined ? true : Boolean(input.isCustomsDeclarable),
    monetaryAmount:
      input.declaredValue && input.declaredValueCurrency
        ? [{ typeCode: 'declaredValue', value: Number(input.declaredValue), currency: String(input.declaredValueCurrency).toUpperCase() }]
        : undefined,
    requestAllValueAddedServices: input.requestAllValueAddedServices === true ? true : undefined,
    estimatedDeliveryDate: {
      isRequested: true,
      typeCode: input.estimatedDeliveryDateType || 'QDDF',
    },
    getAdditionalInformation: Array.isArray(input.getAdditionalInformation)
      ? input.getAdditionalInformation
      : [{ typeCode: 'pickupDetails', isRequested: true }],
    returnStandardProductsOnly: input.returnStandardProductsOnly === true ? true : undefined,
    nextBusinessDay: input.nextBusinessDay === undefined ? true : Boolean(input.nextBusinessDay),
    productTypeCode: input.productTypeCode || 'all',
    packages: buildPackages(input.packages),
  });
}

/**
 * 3. POST /landed-cost body builder (Duty, tax & shipping estimate via GTS)
 */
export function buildLandedCostPayload(input = {}, cfg = {}) {
  const accountNumber = String(input.accountNumber || cfg.default_shipper_account || '').trim();
  const originAddr = buildPostalAddress(
    input.shipperDetails || {
      countryCode: input.originCountryCode,
      cityName: input.originCityName,
      postalCode: input.originPostalCode,
    },
    cfg.default_origin_country || 'NP',
    cfg.default_origin_city || 'Kathmandu'
  );
  const receiverAddr = buildPostalAddress(
    input.receiverDetails || {
      countryCode: input.destinationCountryCode,
      cityName: input.destinationCityName,
      postalCode: input.destinationPostalCode,
    },
    input.destinationCountryCode || 'US',
    input.destinationCityName || ''
  );

  const currency = String(input.currencyCode || 'USD').trim().toUpperCase();
  const items = (Array.isArray(input.items) ? input.items : []).map((item, idx) =>
    cleanObj({
      number: Number(item.number || idx + 1),
      name: String(item.name || item.description || `Item ${idx + 1}`).trim(),
      description: String(item.description || item.name || `Export Item ${idx + 1}`).trim(),
      manufacturerCountry: String(item.manufacturerCountry || originAddr.countryCode || 'NP').trim().toUpperCase(),
      partNumber: item.partNumber || undefined,
      quantity: Math.max(1, Math.round(Number(item.quantity || 1))),
      quantityType: String(item.quantityType || 'prt').toLowerCase(), // 'prt' | 'box'
      unitPrice: Number(item.unitPrice || item.price || 10),
      unitPriceCurrencyCode: String(item.unitPriceCurrencyCode || currency).trim().toUpperCase(),
      customsValue: item.customsValue !== undefined ? Number(item.customsValue) : undefined,
      customsValueCurrencyCode: item.customsValueCurrencyCode || undefined,
      commodityCode: String(item.commodityCode || item.hsCode || '').trim() || undefined,
      weight: Number(item.weight || 0.5),
      weightUnitOfMeasurement: String(item.weightUnitOfMeasurement || 'metric').toLowerCase(),
      category: item.category || undefined,
      brand: item.brand || undefined,
      goodsCharacteristics: Array.isArray(item.goodsCharacteristics) ? item.goodsCharacteristics : undefined,
      additionalQuantityDefinitions: Array.isArray(item.additionalQuantityDefinitions)
        ? item.additionalQuantityDefinitions
        : undefined,
      estimatedTariffRateType: item.estimatedTariffRateType || input.tariffRateType || 'default_rate',
    })
  );

  return cleanObj({
    customerDetails: {
      shipperDetails: originAddr,
      receiverDetails: receiverAddr,
    },
    accounts: accountNumber ? [{ typeCode: 'shipper', number: accountNumber }] : undefined,
    productCode: input.productCode || 'P',
    localProductCode: input.localProductCode || undefined,
    unitOfMeasurement: input.unitOfMeasurement || cfg.default_unit_of_measurement || 'metric',
    currencyCode: currency,
    isCustomsDeclarable: true,
    isDTPRequested: input.isDTPRequested === true,
    isInsuranceRequested: input.isInsuranceRequested === true,
    getCostBreakdown: input.getCostBreakdown === false ? false : true,
    charges: Array.isArray(input.charges) ? input.charges : undefined,
    shipmentPurpose: String(input.shipmentPurpose || 'commercial').toLowerCase(), // 'commercial' | 'personal' | 'gift'
    transportationMode: String(input.transportationMode || 'air').toLowerCase(), // 'air' | 'ocean' | 'ground'
    merchantSelectedCarrierName: input.merchantSelectedCarrierName || 'DHL',
    packages: buildPackages(input.packages),
    items,
    getTariffFormula: input.getTariffFormula === true ? true : undefined,
    getQuotationID: input.getQuotationID === true ? true : undefined,
  });
}

/**
 * 4. GET /products query builder
 */
export function buildProductsQuery(input = {}, cfg = {}) {
  return buildGetRatesQuery(input, cfg);
}

/**
 * 5. GET /address-validate query builder
 */
export function buildAddressValidateQuery(input = {}, cfg = {}) {
  const countryCode = String(input.countryCode || cfg.default_origin_country || 'NP').trim().toUpperCase();
  return cleanObj({
    type: String(input.type || 'delivery').toLowerCase(), // 'pickup' | 'delivery'
    countryCode,
    postalCode: normalizePostalCodeForCountry(countryCode, input.postalCode),
    cityName: String(input.cityName || '').trim() || undefined,
    countyName: input.countyName || undefined,
    strictValidation: input.strictValidation === false ? false : true,
  });
}

/**
 * 6. GET /servicepoints query builder
 */
export function buildServicePointsQuery(input = {}, cfg = {}) {
  const countryCode = String(input.countryCode || cfg.default_origin_country || 'NP').trim().toUpperCase();
  return cleanObj({
    address: input.address || undefined,
    placeId: input.placeId || undefined,
    countryCode,
    postalCode: normalizePostalCodeForCountry(countryCode, input.postalCode),
    cityName: input.cityName || undefined,
    latitude: input.latitude !== undefined && input.latitude !== '' ? Number(input.latitude) : undefined,
    longitude: input.longitude !== undefined && input.longitude !== '' ? Number(input.longitude) : undefined,
    servicePointResults: Math.min(50, Math.max(1, Number(input.servicePointResults || 10))),
    capability: input.capability || undefined, // e.g. '81,82'
    weight: input.weight ? Number(input.weight) : undefined,
    weightUom: input.weightUom || 'kg',
    length: input.length ? Number(input.length) : undefined,
    width: input.width ? Number(input.width) : undefined,
    height: input.height ? Number(input.height) : undefined,
    dimensionsUom: input.dimensionsUom || 'cm',
    language: input.language || 'eng',
    b2c: input.b2c === true ? true : undefined,
  });
}

/**
 * 7. POST /shipments body builder (Complete international shipment creation with
 *    Export Declaration, PLT, Dangerous Goods, Registration Numbers, Labels & Pickup)
 */
export function buildCreateShipmentPayload(input = {}, cfg = {}) {
  const shipperAccount = String(input.shipperAccountNumber || input.accountNumber || cfg.default_shipper_account || '').trim();
  const payerAccount = String(input.payerAccountNumber || cfg.default_payer_account || '').trim();
  const dutiesAccount = String(input.dutiesAccountNumber || cfg.default_duties_account || '').trim();

  const accounts = [];
  if (shipperAccount) accounts.push({ typeCode: 'shipper', number: shipperAccount });
  if (payerAccount && payerAccount !== shipperAccount) accounts.push({ typeCode: 'payer', number: payerAccount });
  if (dutiesAccount) accounts.push({ typeCode: 'duties-taxes', number: dutiesAccount });

  const isDeclarable = input.isCustomsDeclarable === undefined ? true : Boolean(input.isCustomsDeclarable);
  const pltEnabled = input.pltEnabled !== undefined ? Boolean(input.pltEnabled) : Boolean(cfg.enable_plt_by_default && isDeclarable);

  const valueAddedServices = Array.isArray(input.valueAddedServices) ? [...input.valueAddedServices] : [];
  if (pltEnabled && !valueAddedServices.some((s) => ['WY', 'PK'].includes(String(s?.serviceCode || '').toUpperCase()))) {
    valueAddedServices.push({ serviceCode: 'WY' });
  }
  if (input.insuranceValue && Number(input.insuranceValue) > 0 && !valueAddedServices.some((s) => s?.serviceCode === 'II')) {
    valueAddedServices.push({
      serviceCode: 'II',
      value: Number(input.insuranceValue),
      currency: String(input.declaredValueCurrency || 'USD').toUpperCase(),
    });
  }
  if (String(input.incoterm || '').toUpperCase() === 'DDP' && !valueAddedServices.some((s) => s?.serviceCode === 'DD')) {
    valueAddedServices.push({ serviceCode: 'DD' });
  }

  const labelFormat = String(input.encodingFormat || cfg.default_label_format || 'PDF').toUpperCase();
  const labelTemplate = input.labelTemplate || cfg.default_label_template || 'ECOM26_84_001';
  const invoiceTemplate = input.invoiceTemplate || cfg.default_invoice_template || 'COMMERCIAL_INVOICE_P_10';

  const imageOptions = [
    {
      typeCode: 'label',
      templateName: labelTemplate,
      isRequested: true,
    },
    {
      typeCode: 'waybillDoc',
      templateName: input.waybillTemplate || 'ARCH_8X4',
      isRequested: input.requestWaybillDoc !== false,
      hideAccountNumber: input.hideAccountNumber === true ? true : undefined,
    },
  ];
  if (isDeclarable && input.generateCommercialInvoice !== false) {
    imageOptions.push({
      typeCode: 'invoice',
      templateName: invoiceTemplate,
      invoiceType: input.invoiceType || 'commercial', // 'commercial' | 'proforma'
      languageCode: input.invoiceLanguageCode || 'eng',
      isRequested: true,
    });
  }

  // Export Declaration (required when isCustomsDeclarable is true)
  let exportDeclaration;
  if (isDeclarable) {
    const rawLineItems =
      Array.isArray(input.lineItems) && input.lineItems.length > 0
        ? input.lineItems
        : [
            {
              number: 1,
              description: input.description || 'General Merchandise',
              price: Number(input.declaredValue || 10),
              quantity: { value: 1, unitOfMeasurement: 'PCS' },
              commodityCodes: input.hsCode ? [{ typeCode: 'outbound', value: String(input.hsCode).trim() }] : undefined,
              exportReasonType: input.exportReasonType || 'permanent',
              manufacturerCountry: input.shipper?.countryCode || cfg.default_origin_country || 'NP',
              weight: {
                netValue: Number(input.packages?.[0]?.weight || 0.5),
                grossValue: Number(input.packages?.[0]?.weight || 0.5),
              },
            },
          ];

    exportDeclaration = cleanObj({
      lineItems: rawLineItems.map((li, idx) =>
        cleanObj({
          number: Number(li.number || idx + 1),
          description: String(li.description || '').trim(),
          price: Number(li.price || 1),
          quantity: {
            value: Math.max(1, Number(li.quantity?.value ?? li.quantity ?? 1)),
            unitOfMeasurement: String(li.quantity?.unitOfMeasurement || li.unitOfMeasurement || 'PCS').toUpperCase(),
          },
          commodityCodes:
            Array.isArray(li.commodityCodes) && li.commodityCodes.length > 0
              ? li.commodityCodes
              : li.hsCode
              ? [{ typeCode: 'outbound', value: String(li.hsCode).trim() }]
              : undefined,
          exportReasonType: li.exportReasonType || input.exportReasonType || 'permanent',
          manufacturerCountry: String(li.manufacturerCountry || input.shipper?.countryCode || cfg.default_origin_country || 'NP')
            .trim()
            .toUpperCase(),
          weight: {
            netValue: Number(li.weight?.netValue ?? li.netWeight ?? 0.5),
            grossValue: Number(li.weight?.grossValue ?? li.grossWeight ?? li.weight?.netValue ?? li.netWeight ?? 0.5),
          },
          isTaxesPaid: li.isTaxesPaid === true ? true : undefined,
          customerReferences: Array.isArray(li.customerReferences) ? li.customerReferences : undefined,
          customsDocuments: Array.isArray(li.customsDocuments) ? li.customsDocuments : undefined,
        })
      ),
      invoice: cleanObj({
        number: String(input.invoiceNumber || `INV-${Date.now().toString().slice(-8)}`).trim(),
        date: formatDhlDate(input.invoiceDate || new Date()),
        instructions: Array.isArray(input.invoiceInstructions) ? input.invoiceInstructions : undefined,
        totalNetWeight: input.totalNetWeight ? Number(input.totalNetWeight) : undefined,
        totalGrossWeight: input.totalGrossWeight ? Number(input.totalGrossWeight) : undefined,
        customerReferences: Array.isArray(input.invoiceCustomerReferences) ? input.invoiceCustomerReferences : undefined,
        signatureName: input.signatureName || input.shipper?.fullName || undefined,
        signatureTitle: input.signatureTitle || 'Authorized Signatory',
        signatureImage: input.signatureImage || undefined,
      }),
      remarks: input.customsRemarks ? [{ value: String(input.customsRemarks).trim() }] : undefined,
      additionalCharges: Array.isArray(input.additionalCharges) ? input.additionalCharges : undefined,
      placeOfIncoterm:
        String(input.placeOfIncoterm || input.receiver?.cityName || input.shipper?.cityName || cfg.default_origin_city || 'Kathmandu').trim(),
      exportReason: input.exportReason || 'Commercial Export',
      exportReasonType: input.exportReasonType || 'permanent',
      shipmentType: input.shipmentType || 'commercial',
      customsDocuments: Array.isArray(input.customsDocuments) ? input.customsDocuments : undefined,
    });
  }

  const shipperDetails = cleanObj({
    postalAddress: buildPostalAddress(input.shipper || input.customerDetails?.shipperDetails?.postalAddress, cfg.default_origin_country || 'NP', cfg.default_origin_city || 'Kathmandu'),
    contactInformation: buildContactInformation(input.shipper || input.customerDetails?.shipperDetails?.contactInformation),
    registrationNumbers: Array.isArray(input.shipperRegistrationNumbers || input.customerDetails?.shipperDetails?.registrationNumbers)
      ? input.shipperRegistrationNumbers || input.customerDetails?.shipperDetails?.registrationNumbers
      : undefined,
    typeCode: input.shipperTypeCode || input.customerDetails?.shipperDetails?.typeCode || 'business',
  });

  const receiverDetails = cleanObj({
    postalAddress: buildPostalAddress(input.receiver || input.customerDetails?.receiverDetails?.postalAddress, input.receiver?.countryCode || 'AE', input.receiver?.cityName || ''),
    contactInformation: buildContactInformation(input.receiver || input.customerDetails?.receiverDetails?.contactInformation),
    registrationNumbers: Array.isArray(input.receiverRegistrationNumbers || input.customerDetails?.receiverDetails?.registrationNumbers)
      ? input.receiverRegistrationNumbers || input.customerDetails?.receiverDetails?.registrationNumbers
      : undefined,
    typeCode: input.receiverTypeCode || input.customerDetails?.receiverDetails?.typeCode || 'business',
  });

  // Normalize business party typeCode if user passed short codes BU/PR/GV/DC/OT/RE
  const mapPartyType = (v) => {
    const map = { BU: 'business', PR: 'private', GV: 'government', DC: 'direct_consumer', OT: 'other', RE: 'reseller' };
    return map[String(v || '').toUpperCase()] || v;
  };
  if (shipperDetails.typeCode) shipperDetails.typeCode = mapPartyType(shipperDetails.typeCode);
  if (receiverDetails.typeCode) receiverDetails.typeCode = mapPartyType(receiverDetails.typeCode);

  const pickupSection = input.pickup?.isRequested
    ? cleanObj({
        isRequested: true,
        closeTime: input.pickup.closeTime || '17:30',
        location: input.pickup.location || 'Reception',
        specialInstructions: input.pickup.specialInstructions
          ? [{ value: String(input.pickup.specialInstructions) }]
          : undefined,
      })
    : { isRequested: false };

  return cleanObj({
    plannedShippingDateAndTime: formatDhlDateTime(input.plannedShippingDateAndTime, input.gmtOffset || '+05:45'),
    pickup: pickupSection,
    productCode: String(input.productCode || (isDeclarable ? 'P' : 'D')).trim().toUpperCase(),
    localProductCode: input.localProductCode || undefined,
    getRateEstimates: input.getRateEstimates !== false,
    accounts,
    valueAddedServices: valueAddedServices.length > 0 ? valueAddedServices : undefined,
    outputImageProperties: cleanObj({
      printerDPI: Number(input.printerDPI || 300),
      encodingFormat: labelFormat,
      imageOptions,
      splitTransportAndWaybillDocLabels: input.splitTransportAndWaybillDocLabels === true ? true : undefined,
      allDocumentsInOneImage: labelFormat === 'PDF' && input.allDocumentsInOneImage === true ? true : undefined,
      splitDocumentsByPages: input.splitDocumentsByPages === true ? true : undefined,
      splitInvoiceAndReceipt: input.splitInvoiceAndReceipt === true ? true : undefined,
    }),
    customerDetails: cleanObj({
      shipperDetails,
      receiverDetails,
      buyerDetails: input.customerDetails?.buyerDetails,
      importerDetails: input.customerDetails?.importerDetails,
      exporterDetails: input.customerDetails?.exporterDetails,
      sellerDetails: input.customerDetails?.sellerDetails,
    }),
    content: cleanObj({
      packages: buildPackages(input.packages),
      isCustomsDeclarable: isDeclarable,
      declaredValue: isDeclarable ? Number(input.declaredValue || 10) : undefined,
      declaredValueCurrency: isDeclarable ? String(input.declaredValueCurrency || 'USD').toUpperCase() : undefined,
      exportDeclaration,
      description: String(input.description || '').trim(),
      incoterm: isDeclarable ? String(input.incoterm || cfg.default_incoterm || 'DAP').toUpperCase() : undefined,
      unitOfMeasurement: input.unitOfMeasurement || cfg.default_unit_of_measurement || 'metric',
    }),
    documentImages: Array.isArray(input.documentImages) && input.documentImages.length > 0 ? input.documentImages : undefined,
    customerReferences: Array.isArray(input.customerReferences) && input.customerReferences.length > 0 ? input.customerReferences : undefined,
    identifiers: Array.isArray(input.identifiers) && input.identifiers.length > 0 ? input.identifiers : undefined,
    shipmentNotification: input.notifyEmail
      ? [{ typeCode: 'email', receiverId: String(input.notifyEmail).trim(), languageCode: 'eng', bespokeMessage: input.notifyMessage || undefined }]
      : undefined,
    getTransliteratedResponse: input.getTransliteratedResponse === true ? true : undefined,
    estimatedDeliveryDate: { isRequested: true, typeCode: 'QDDF' },
  });
}

/**
 * 8. PATCH /shipments/{awb}/upload-image builder (PLT customs docs)
 */
export function buildUploadImagePayload(input = {}, cfg = {}) {
  return cleanObj({
    shipmentTrackingNumber: String(input.shipmentTrackingNumber || '').trim(),
    originalPlannedShippingDate: formatDhlDate(input.originalPlannedShippingDate || new Date()),
    accounts: [
      {
        typeCode: 'shipper',
        number: String(input.accountNumber || cfg.default_shipper_account || '').trim(),
      },
    ],
    productCode: String(input.productCode || 'P').trim().toUpperCase(),
    documentImages: (Array.isArray(input.documentImages) ? input.documentImages : []).map((doc) =>
      cleanObj({
        typeCode: String(doc.typeCode || 'INV').trim().toUpperCase(),
        imageFormat: String(doc.imageFormat || 'PDF').trim().toUpperCase(),
        content: String(doc.content || '').replace(/^data:[^;]+;base64,/, '').trim(),
      })
    ),
  });
}

/**
 * 9. PATCH /shipments/{awb}/upload-invoice-data & POST /invoices/upload-invoice-data builder
 */
export function buildUploadInvoiceDataPayload(input = {}, cfg = {}) {
  const accountNumber = String(input.accountNumber || cfg.default_shipper_account || '').trim();
  return cleanObj({
    plannedShipDate: formatDhlDate(input.plannedShipDate || new Date()),
    accounts: accountNumber ? [{ typeCode: 'shipper', number: accountNumber }] : undefined,
    content: {
      exportDeclaration: Array.isArray(input.exportDeclaration) ? input.exportDeclaration : [input.exportDeclaration].filter(Boolean),
      currency: String(input.currency || 'USD').toUpperCase(),
      unitOfMeasurement: input.unitOfMeasurement || cfg.default_unit_of_measurement || 'metric',
    },
    outputImageProperties: input.outputImageProperties || {
      imageOptions: [
        {
          typeCode: 'invoice',
          templateName: input.invoiceTemplate || cfg.default_invoice_template || 'COMMERCIAL_INVOICE_P_10',
          isRequested: true,
        },
      ],
    },
    customerDetails: input.customerDetails || undefined,
  });
}

/**
 * 10. PATCH /shipments/{awb}/add-piece builder (Pre-pickup piece addition)
 */
export function buildAddPiecePayload(input = {}, cfg = {}) {
  return cleanObj({
    plannedShippingDateAndTime: formatDhlDateTime(input.plannedShippingDateAndTime, input.gmtOffset || '+05:45'),
    productCode: String(input.productCode || 'P').trim().toUpperCase(),
    accounts: [
      {
        typeCode: 'shipper',
        number: String(input.accountNumber || cfg.default_shipper_account || '').trim(),
      },
    ],
    outputImageProperties: cleanObj({
      printerDPI: Number(input.printerDPI || 300),
      encodingFormat: String(input.encodingFormat || cfg.default_label_format || 'PDF').toUpperCase(),
      imageOptions: [
        {
          typeCode: 'label',
          templateName: input.labelTemplate || cfg.default_label_template || 'ECOM26_84_001',
          isRequested: true,
        },
      ],
    }),
    content: {
      packages: buildPackages(input.packages),
      unitOfMeasurement: input.unitOfMeasurement || cfg.default_unit_of_measurement || 'metric',
    },
  });
}

/**
 * 11. POST /pickups & PATCH /pickups/{dispatchConfirmationNumber} builder
 */
export function buildPickupPayload(input = {}, cfg = {}, { isUpdate = false } = {}) {
  const shipperAccount = String(input.shipperAccountNumber || input.accountNumber || cfg.default_shipper_account || '').trim();
  const payload = {
    dispatchConfirmationNumber: isUpdate ? input.dispatchConfirmationNumber : undefined,
    originalShipperAccountNumber: isUpdate ? String(input.originalShipperAccountNumber || shipperAccount) : undefined,
    plannedPickupDateAndTime: formatDhlDateTime(input.plannedPickupDateAndTime, input.gmtOffset || '+05:45'),
    closeTime: String(input.closeTime || '17:30').trim(),
    location: String(input.location || 'Reception').trim(),
    locationType: String(input.locationType || 'business').toLowerCase(), // 'business' | 'residence'
    accounts: shipperAccount ? [{ typeCode: 'shipper', number: shipperAccount }] : undefined,
    specialInstructions: input.specialInstructions
      ? [{ value: String(input.specialInstructions).trim() }]
      : undefined,
    remark: input.remark || undefined,
    customerDetails: cleanObj({
      shipperDetails: {
        postalAddress: buildPostalAddress(input.shipper, cfg.default_origin_country || 'NP', cfg.default_origin_city || 'Kathmandu'),
        contactInformation: buildContactInformation(input.shipper),
      },
      receiverDetails: input.receiver
        ? {
            postalAddress: buildPostalAddress(input.receiver, input.receiver.countryCode || 'AE', input.receiver.cityName || ''),
            contactInformation: buildContactInformation(input.receiver),
          }
        : undefined,
      pickupDetails: input.pickupDetails
        ? {
            postalAddress: buildPostalAddress(input.pickupDetails, cfg.default_origin_country || 'NP', cfg.default_origin_city || 'Kathmandu'),
            contactInformation: buildContactInformation(input.pickupDetails),
          }
        : undefined,
    }),
    shipmentDetails: [
      cleanObj({
        productCode: String(input.productCode || 'P').trim().toUpperCase(),
        localProductCode: input.localProductCode || undefined,
        accounts: shipperAccount ? [{ typeCode: 'shipper', number: shipperAccount }] : undefined,
        valueAddedServices: Array.isArray(input.valueAddedServices) ? input.valueAddedServices : undefined,
        isCustomsDeclarable: input.isCustomsDeclarable === undefined ? true : Boolean(input.isCustomsDeclarable),
        declaredValue: input.declaredValue ? Number(input.declaredValue) : undefined,
        declaredValueCurrency: input.declaredValueCurrency ? String(input.declaredValueCurrency).toUpperCase() : undefined,
        unitOfMeasurement: input.unitOfMeasurement || cfg.default_unit_of_measurement || 'metric',
        shipmentTrackingNumber: input.shipmentTrackingNumber || undefined,
        packages: buildPackages(input.packages),
      }),
    ],
  };

  return cleanObj(payload);
}
