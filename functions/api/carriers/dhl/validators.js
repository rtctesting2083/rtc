// =========================================================================
// functions/api/carriers/dhl/validators.js
// MyDHL API v3.4.1 Reference Data & Payload Validators
// Covers Reference Data Guide Sections 1-15 & Pre-Flight Semantic Rules
// =========================================================================

import {
  DHL_COUNTRIES,
  DHL_POSTCODE_FORMATS,
  DHL_NO_POSTAL_CODE_COUNTRIES,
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
  DHL_EXPORT_REASON_TYPES,
  DHL_LINE_ITEM_UOMS,
} from './referenceData.js';

const NO_POSTAL_CODE_SET = new Set(DHL_NO_POSTAL_CODE_COUNTRIES);
const INCOTERM_SET = new Set(DHL_INCOTERMS.map((x) => x.code));
const PACKAGE_TYPE_MAP = new Map(DHL_GLOBAL_PACKAGE_TYPES.map((x) => [x.code, x]));
const DG_MAP = new Map(DHL_DANGEROUS_GOODS.map((x) => [x.contentId, x]));
const LANDED_COST_RATE_SET = new Set(DHL_LANDED_COST_TARIFF_RATE_TYPES.map((x) => x.code));
const BUSINESS_PARTY_MAP = new Map(DHL_BUSINESS_PARTY_TYPES.map((x) => [x.code, x]));
const EXPORT_REASON_SET = new Set(DHL_EXPORT_REASON_TYPES);

/**
 * Compiles a DHL Section 1 postcode mask (e.g. '99999', 'AA9A 9AA', '999-9999', 'A9A 9A9')
 * into a strict regular expression.
 *   '9' -> single digit [0-9]
 *   'A' -> single ASCII letter [A-Za-z]
 *   ' ' -> optional single space (DHL accepts canonical spacing; we normalize trim)
 *   '-' -> literal hyphen '-'
 */
export function compilePostcodePattern(format) {
  let regexStr = '^';
  for (const ch of String(format || '')) {
    if (ch === '9') regexStr += '[0-9]';
    else if (ch === 'A') regexStr += '[A-Za-z]';
    else if (ch === ' ') regexStr += '\\s?';
    else if (ch === '-') regexStr += '-';
    else regexStr += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  regexStr += '$';
  return new RegExp(regexStr);
}

/**
 * Validates an ISO 2-letter country code against Section 1/2 master catalog.
 */
export function validateCountryCode(countryCode, fieldName = 'countryCode') {
  const cc = String(countryCode || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc)) {
    return {
      valid: false,
      code: '420501',
      field: fieldName,
      message: `${fieldName} must be a valid 2-letter ISO country code (e.g., NP, AE, US, GB).`,
    };
  }
  if (!DHL_COUNTRIES[cc] && !NO_POSTAL_CODE_SET.has(cc) && !DHL_POSTCODE_FORMATS[cc]) {
    return {
      valid: false,
      code: '420502',
      field: fieldName,
      message: `Country code "${cc}" is not recognized in DHL Express reference data.`,
    };
  }
  return { valid: true, countryCode: cc, country: DHL_COUNTRIES[cc] || null };
}

/**
 * Section 1 & Section 2 Postal Code Validator.
 * - Countries in Section 2 (including NP — Nepal, AE — UAE, HK, QA, SA, etc.)
 *   have NO postal code: omitting postalCode is valid and preferred.
 * - Countries in Section 1 must match one of their country-specific masks.
 */
export function validatePostalCode(countryCode, postalCode, { fieldName = 'postalCode', required = false } = {}) {
  const ccCheck = validateCountryCode(countryCode, `${fieldName}.countryCode`);
  if (!ccCheck.valid) return ccCheck;
  const cc = ccCheck.countryCode;
  const raw = postalCode === undefined || postalCode === null ? '' : String(postalCode).trim();
  const isNoPostalCountry = NO_POSTAL_CODE_SET.has(cc);
  const formats = DHL_POSTCODE_FORMATS[cc] || [];

  if (isNoPostalCountry) {
    return {
      valid: true,
      noPostalCodeCountry: true,
      normalizedPostalCode: '',
      warning: raw
        ? `Country ${cc} does not use postal codes in DHL Express (Section 2). Supplied postcode "${raw}" will be omitted or ignored.`
        : null,
    };
  }

  if (!raw) {
    if (required && formats.length > 0) {
      return {
        valid: false,
        code: '3008',
        field: fieldName,
        expectedFormats: formats,
        message: `Postal code is required for ${cc}. Expected format(s): ${formats.join(', ')}.`,
      };
    }
    return { valid: true, noPostalCodeCountry: false, normalizedPostalCode: '' };
  }

  if (formats.length > 0) {
    const matched = formats.some((mask) => compilePostcodePattern(mask).test(raw));
    if (!matched) {
      return {
        valid: false,
        code: '420506',
        field: fieldName,
        expectedFormats: formats,
        message: `Invalid postal code "${raw}" for ${cc}. Expected format(s): ${formats.join(', ')}.`,
      };
    }
  }

  return {
    valid: true,
    noPostalCodeCountry: false,
    normalizedPostalCode: raw.toUpperCase(),
  };
}

/**
 * Section 3: Incoterm validation
 */
export function validateIncoterm(incoterm, { required = false } = {}) {
  const code = String(incoterm || '').trim().toUpperCase();
  if (!code) {
    if (required) {
      return {
        valid: false,
        code: '7140',
        field: 'content.incoterm',
        message: 'Incoterm is required for customs declarable shipments (e.g., DAP, DDP, EXW).',
      };
    }
    return { valid: true, code: '' };
  }
  if (!INCOTERM_SET.has(code)) {
    return {
      valid: false,
      code: '7119',
      field: 'content.incoterm',
      message: `Invalid Incoterm "${code}". Allowed values: ${[...INCOTERM_SET].join(', ')}.`,
    };
  }
  return { valid: true, code };
}

/**
 * Section 4: Global Package Type Code + Dimensions check (Error 7160)
 */
export function validatePackage(pkg, index = 0) {
  const errors = [];
  const weight = Number(pkg?.weight);
  if (!Number.isFinite(weight) || weight <= 0) {
    errors.push({
      code: '7022',
      field: `packages[${index}].weight`,
      message: `Package #${index + 1} weight must be greater than 0.`,
    });
  }

  const typeCode = pkg?.typeCode ? String(pkg.typeCode).trim().toUpperCase() : '';
  const dims = pkg?.dimensions;
  const hasDims =
    dims &&
    Number(dims.length) > 0 &&
    Number(dims.width) > 0 &&
    Number(dims.height) > 0;

  if (!typeCode && !hasDims) {
    errors.push({
      code: '7160',
      field: `packages[${index}]`,
      message: `Package #${index + 1} requires either a DHL Global Package typeCode or positive dimensions (length, width, height).`,
    });
  }

  if (typeCode) {
    const pkgMeta = PACKAGE_TYPE_MAP.get(typeCode);
    if (!pkgMeta) {
      errors.push({
        code: '340016',
        field: `packages[${index}].typeCode`,
        message: `Invalid DHL Global Package typeCode "${typeCode}". Allowed: ${[...PACKAGE_TYPE_MAP.keys()].join(', ')}.`,
      });
    } else if (Number.isFinite(weight) && pkgMeta.maxWeight > 0 && weight > pkgMeta.maxWeight) {
      errors.push({
        code: '410106',
        field: `packages[${index}].weight`,
        message: `Package #${index + 1} weight (${weight}) exceeds max weight (${pkgMeta.maxWeight} ${pkgMeta.weightUom}) for package type ${typeCode} (${pkgMeta.name}).`,
      });
    }
  }

  // Section 15: Piece Reference Type Codes
  if (Array.isArray(pkg?.customerReferences)) {
    pkg.customerReferences.forEach((ref, rIdx) => {
      const tc = String(ref?.typeCode || '').trim().toUpperCase();
      if (tc && !DHL_PIECE_REFERENCE_TYPES[tc]) {
        errors.push({
          code: '7021',
          field: `packages[${index}].customerReferences[${rIdx}].typeCode`,
          message: `Invalid piece reference typeCode "${tc}".`,
        });
      }
    });
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Section 5: Dangerous Goods validation (including 901 Dry Ice & E01 UN code rules)
 */
export function validateDangerousGoods(dgList = []) {
  const errors = [];
  let combinedCustomDescLength = 0;

  dgList.forEach((dg, idx) => {
    const contentId = String(dg?.contentId || '').trim().toUpperCase();
    const meta = DG_MAP.get(contentId);
    if (!meta) {
      errors.push({
        code: '100002',
        field: `dangerousGoods[${idx}].contentId`,
        message: `Invalid Dangerous Goods contentId "${contentId}".`,
      });
      return;
    }
    if (contentId === '901' && !(Number(dg.dryIceTotalNetWeight) > 0)) {
      errors.push({
        code: '100002',
        field: `dangerousGoods[${idx}].dryIceTotalNetWeight`,
        message: 'Dry Ice Net Weight (dryIceTotalNetWeight) is required for Dangerous Goods Content ID 901.',
      });
    }
    if (contentId === 'E01' && (!Array.isArray(dg.unCodes) || dg.unCodes.length === 0) && !dg.unCode) {
      errors.push({
        code: '100002',
        field: `dangerousGoods[${idx}].unCodes`,
        message: 'UN code is required for Dangerous Goods Content ID E01.',
      });
    }
    if (dg.customDescription) {
      combinedCustomDescLength += String(dg.customDescription).length;
    }
  });

  if (combinedCustomDescLength > 1000) {
    errors.push({
      code: '7132',
      field: 'dangerousGoods.customDescription',
      message: 'Combined dangerous goods custom description(s) cannot exceed 1000 characters.',
    });
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Section 6: Landed Cost Estimated Rate Type validation
 */
export function validateLandedCostTariffRateType(rateType) {
  if (!rateType) return { valid: true, code: 'default_rate' };
  const code = String(rateType).trim().toLowerCase();
  if (!LANDED_COST_RATE_SET.has(code)) {
    return {
      valid: false,
      code: '200000',
      field: 'tariffRateType',
      message: `Invalid landed cost tariffRateType "${code}". Allowed: ${[...LANDED_COST_RATE_SET].join(', ')}.`,
    };
  }
  return { valid: true, code };
}

/**
 * Section 7: Registration Number Type Code validation (checks code, issuerCountryCode, shipping role & duplicates)
 */
export function validateRegistrationNumbers(regList = [], role = 'shipper') {
  const errors = [];
  const seenTypes = new Set();
  const normalizedRole = String(role || 'shipper').toLowerCase().replace(/details$/i, '');

  regList.forEach((reg, idx) => {
    const typeCode = String(reg?.typeCode || '').trim().toUpperCase();
    const issuerCountry = String(reg?.issuerCountryCode || '').trim().toUpperCase();
    const number = String(reg?.number || '').trim();

    const spec = DHL_REGISTRATION_NUMBER_TYPES[typeCode];
    if (!spec) {
      errors.push({
        code: '997',
        field: `customerDetails.${role}.registrationNumbers[${idx}].typeCode`,
        message: `Invalid registration number typeCode "${typeCode}".`,
      });
      return;
    }
    if (!number) {
      errors.push({
        code: '7101',
        field: `customerDetails.${role}.registrationNumbers[${idx}].number`,
        message: `Registration number value is required for typeCode "${typeCode}".`,
      });
    }
    if (seenTypes.has(typeCode)) {
      errors.push({
        code: '7116',
        field: `customerDetails.${role}.registrationNumbers[${idx}].typeCode`,
        message: `Duplicate registration number typeCode "${typeCode}" for ${role}.`,
      });
    }
    seenTypes.add(typeCode);

    if (issuerCountry) {
      const ccValid = validateCountryCode(issuerCountry, `registrationNumbers[${idx}].issuerCountryCode`);
      if (!ccValid.valid) {
        errors.push({
          code: '7128',
          field: `customerDetails.${role}.registrationNumbers[${idx}].issuerCountryCode`,
          message: `Invalid issuerCountryCode "${issuerCountry}" for registration type "${typeCode}".`,
        });
      } else if (!spec.countries.includes('ALL') && !spec.countries.includes(issuerCountry)) {
        errors.push({
          code: '7128',
          field: `customerDetails.${role}.registrationNumbers[${idx}].issuerCountryCode`,
          message: `Registration type "${typeCode}" (${spec.name}) is not enabled for issuer country "${issuerCountry}".`,
        });
      }
    }

    if (!spec.roles.includes('ALL') && !spec.roles.includes(normalizedRole)) {
      errors.push({
        code: '997',
        field: `customerDetails.${role}.registrationNumbers[${idx}].typeCode`,
        message: `Registration type "${typeCode}" is only applicable to roles: ${spec.roles.join(', ')}.`,
      });
    }
  });

  return { valid: errors.length === 0, errors };
}

const BUSINESS_PARTY_ALIAS = {
  BUSINESS: 'BU',
  DIRECT_CONSUMER: 'DC',
  GOVERNMENT: 'GV',
  OTHER: 'OT',
  PRIVATE: 'PR',
  RESELLER: 'RE',
};

/**
 * Section 8: Business Party Type Code validation
 * Accepts both Section 8 DHL short codes (BU, DC, GV, OT, PR, RE) and
 * MyDHL REST OAS3 enum values (business, direct_consumer, government, other, private, reseller).
 */
export function validateBusinessPartyType(typeCode, originCountry = 'NP', fieldName = 'typeCode') {
  if (!typeCode) return { valid: true };
  const rawUpper = String(typeCode).trim().toUpperCase();
  const code = BUSINESS_PARTY_ALIAS[rawUpper] || rawUpper;
  const spec = BUSINESS_PARTY_MAP.get(code);
  if (!spec) {
    return {
      valid: false,
      code: '7070',
      field: fieldName,
      message: `Invalid business party typeCode "${typeCode}". Allowed: ${[...BUSINESS_PARTY_MAP.keys()].join(', ')} (or business, direct_consumer, government, other, private, reseller).`,
    };
  }
  const orig = String(originCountry || '').trim().toUpperCase();
  if (!spec.countries.includes('ALL') && orig && !spec.countries.includes(orig)) {
    return {
      valid: false,
      code: '7070',
      field: fieldName,
      message: `Business party typeCode "${code}" (${spec.name}) is restricted to ex-${spec.countries.join('/')} shipments.`,
    };
  }
  return { valid: true, code };
}

/**
 * Sections 9-13: Export Declaration, Invoice References, Customs Docs, Line Items & Other Charges
 */
export function validateExportDeclaration(expDecl, { isCustomsDeclarable = true } = {}) {
  const errors = [];
  if (!expDecl) {
    if (isCustomsDeclarable) {
      errors.push({
        code: '7121',
        field: 'content.exportDeclaration',
        message: 'Export declaration (commercial invoice & line items) is mandatory for customs declarable shipments.',
      });
    }
    return { valid: errors.length === 0, errors };
  }

  if (expDecl.exportReasonType && !EXPORT_REASON_SET.has(expDecl.exportReasonType)) {
    errors.push({
      code: '7072',
      field: 'content.exportDeclaration.exportReasonType',
      message: `Invalid exportReasonType "${expDecl.exportReasonType}".`,
    });
  }

  // Section 9: Invoice Reference Type Codes (multiple unique MRN allowed)
  if (Array.isArray(expDecl.invoice?.customerReferences)) {
    const seen = new Set();
    const seenMrnValues = new Set();
    expDecl.invoice.customerReferences.forEach((ref, idx) => {
      const tc = String(ref?.typeCode || '').trim().toUpperCase();
      if (!DHL_INVOICE_REFERENCE_TYPES[tc]) {
        errors.push({
          code: '7074',
          field: `exportDeclaration.invoice.customerReferences[${idx}].typeCode`,
          message: `Invalid invoice reference typeCode "${tc}".`,
        });
      } else if (tc === 'MRN') {
        const val = String(ref?.value || '').trim();
        if (seenMrnValues.has(val)) {
          errors.push({
            code: '7073',
            field: `exportDeclaration.invoice.customerReferences[${idx}].value`,
            message: `Duplicate MRN value "${val}" in invoice customerReferences.`,
          });
        }
        seenMrnValues.add(val);
      } else {
        if (seen.has(tc)) {
          errors.push({
            code: '7073',
            field: `exportDeclaration.invoice.customerReferences[${idx}].typeCode`,
            message: `Duplicate invoice reference typeCode "${tc}". Only MRN allows multiple entries.`,
          });
        }
        seen.add(tc);
      }
    });
  }

  // Section 10: Invoice Customs Document Type Codes
  if (Array.isArray(expDecl.customsDocuments)) {
    expDecl.customsDocuments.forEach((doc, idx) => {
      const tc = String(doc?.typeCode || '').trim().toUpperCase();
      if (!DHL_CUSTOMS_DOCUMENT_TYPES[tc]) {
        errors.push({
          code: '7071',
          field: `exportDeclaration.customsDocuments[${idx}].typeCode`,
          message: `Invalid customs document typeCode "${tc}".`,
        });
      }
    });
  }

  // Section 13: Other Charge Type Codes (no duplicates)
  if (Array.isArray(expDecl.additionalCharges)) {
    const seenCharges = new Set();
    expDecl.additionalCharges.forEach((chg, idx) => {
      const tc = String(chg?.typeCode || '').trim().toUpperCase();
      if (!tc) {
        errors.push({
          code: '7082',
          field: `exportDeclaration.additionalCharges[${idx}].typeCode`,
          message: 'typeCode is required for each additional charge.',
        });
      } else if (!DHL_OTHER_CHARGE_TYPES[tc]) {
        errors.push({
          code: '7076',
          field: `exportDeclaration.additionalCharges[${idx}].typeCode`,
          message: `Invalid additional charge typeCode "${tc}". Allowed: ${Object.keys(DHL_OTHER_CHARGE_TYPES).join(', ')}.`,
        });
      } else if (seenCharges.has(tc)) {
        errors.push({
          code: '7075',
          field: `exportDeclaration.additionalCharges[${idx}].typeCode`,
          message: `Duplicate additional charge typeCode "${tc}".`,
        });
      } else {
        seenCharges.add(tc);
      }
    });
  }

  // Line items (Sections 11 & 12 + Error 7144, 7114, 7136, 7069, 7129)
  const items = Array.isArray(expDecl.lineItems) ? expDecl.lineItems : [];
  if (items.length === 0) {
    errors.push({
      code: '200003',
      field: 'exportDeclaration.lineItems',
      message: 'At least one export line item is required.',
    });
  }

  const seenLineNumbers = new Set();
  items.forEach((item, idx) => {
    const lineNo = Number(item?.number ?? idx + 1);
    if (seenLineNumbers.has(lineNo)) {
      errors.push({
        code: '7136',
        field: `exportDeclaration.lineItems[${idx}].number`,
        message: `Duplicate line item number ${lineNo}.`,
      });
    }
    seenLineNumbers.add(lineNo);

    const desc = String(item?.description || '').trim();
    if (desc.length < 3) {
      errors.push({
        code: '7144',
        field: `exportDeclaration.lineItems[${idx}].description`,
        message: `Line item #${idx + 1} description must contain at least 3 characters.`,
      });
    }

    if (!(Number(item?.price) > 0)) {
      errors.push({
        code: '7034',
        field: `exportDeclaration.lineItems[${idx}].price`,
        message: `Line item #${idx + 1} unit price must be greater than 0.`,
      });
    }

    const uom = String(item?.quantity?.unitOfMeasurement || '').trim().toUpperCase();
    if (uom && !DHL_LINE_ITEM_UOMS[uom]) {
      errors.push({
        code: '7069',
        field: `exportDeclaration.lineItems[${idx}].quantity.unitOfMeasurement`,
        message: `Line item #${idx + 1} has invalid unitOfMeasurement "${uom}".`,
      });
    }

    const netW = Number(item?.weight?.netValue);
    const grossW = Number(item?.weight?.grossValue);
    if (!(netW > 0) || !(grossW > 0)) {
      errors.push({
        code: '7162',
        field: `exportDeclaration.lineItems[${idx}].weight`,
        message: `Line item #${idx + 1} requires positive netValue and grossValue weights.`,
      });
    }

    if (item?.manufacturerCountry) {
      const mcCheck = validateCountryCode(item.manufacturerCountry, `lineItems[${idx}].manufacturerCountry`);
      if (!mcCheck.valid) {
        errors.push({
          code: '7129',
          field: `exportDeclaration.lineItems[${idx}].manufacturerCountry`,
          message: `Line item #${idx + 1} has invalid manufacturerCountry "${item.manufacturerCountry}".`,
        });
      }
    }

    // Section 11: Line Item Reference Type Codes
    if (Array.isArray(item?.customerReferences)) {
      const seenItemRefs = new Set();
      item.customerReferences.forEach((ref, rIdx) => {
        const tc = String(ref?.typeCode || '').trim().toUpperCase();
        if (!DHL_LINE_ITEM_REFERENCE_TYPES[tc]) {
          errors.push({
            code: '7078',
            field: `exportDeclaration.lineItems[${idx}].customerReferences[${rIdx}].typeCode`,
            message: `Invalid line item reference typeCode "${tc}".`,
          });
        } else if (seenItemRefs.has(tc)) {
          errors.push({
            code: '7077',
            field: `exportDeclaration.lineItems[${idx}].customerReferences[${rIdx}].typeCode`,
            message: `Duplicate line item reference typeCode "${tc}" on line #${idx + 1}.`,
          });
        } else {
          seenItemRefs.add(tc);
        }
      });
    }

    // Section 12: Line Item Customs Document Type Codes
    if (Array.isArray(item?.customsDocuments)) {
      item.customsDocuments.forEach((doc, dIdx) => {
        const tc = String(doc?.typeCode || '').trim().toUpperCase();
        if (!DHL_CUSTOMS_DOCUMENT_TYPES[tc]) {
          errors.push({
            code: '7079',
            field: `exportDeclaration.lineItems[${idx}].customsDocuments[${dIdx}].typeCode`,
            message: `Invalid line item customs document typeCode "${tc}".`,
          });
        }
      });
    }
  });

  return { valid: errors.length === 0, errors };
}

/**
 * Full Pre-Flight Shipment Payload Validator before sending POST /shipments to MyDHL API.
 */
export function validateShipmentRequest(payload) {
  const errors = [];
  const warnings = [];

  if (!payload || typeof payload !== 'object') {
    return { valid: false, errors: [{ code: '400', field: 'body', message: 'Shipment payload is required.' }], warnings };
  }

  // Shipper & Receiver addresses
  const shipperAddr = payload.customerDetails?.shipperDetails?.postalAddress;
  const receiverAddr = payload.customerDetails?.receiverDetails?.postalAddress;

  const shipPost = validatePostalCode(shipperAddr?.countryCode, shipperAddr?.postalCode, {
    fieldName: 'shipperDetails.postalAddress.postalCode',
    required: false,
  });
  if (!shipPost.valid) errors.push(shipPost);
  else if (shipPost.warning) warnings.push(shipPost.warning);

  const recvPost = validatePostalCode(receiverAddr?.countryCode, receiverAddr?.postalCode, {
    fieldName: 'receiverDetails.postalAddress.postalCode',
    required: false,
  });
  if (!recvPost.valid) errors.push(recvPost);
  else if (recvPost.warning) warnings.push(recvPost.warning);

  // Business Party Type Codes (Section 8)
  const originCountry = shipperAddr?.countryCode || 'NP';
  ['shipperDetails', 'receiverDetails', 'buyerDetails', 'importerDetails', 'exporterDetails', 'sellerDetails'].forEach(
    (roleKey) => {
      const party = payload.customerDetails?.[roleKey];
      if (!party) return;
      if (party.typeCode) {
        const bp = validateBusinessPartyType(party.typeCode, originCountry, `customerDetails.${roleKey}.typeCode`);
        if (!bp.valid) errors.push(bp);
      }
      if (Array.isArray(party.registrationNumbers) && party.registrationNumbers.length > 0) {
        const regRes = validateRegistrationNumbers(party.registrationNumbers, roleKey);
        if (!regRes.valid) errors.push(...regRes.errors);
      }
    }
  );

  // Description min 3 chars (Error 7143)
  const desc = String(payload.content?.description || '').trim();
  if (desc.length < 3) {
    errors.push({
      code: '7143',
      field: 'content.description',
      message: 'Shipment description must contain at least 3 characters.',
    });
  }

  // Packages (Section 4 & 15)
  const pkgs = Array.isArray(payload.content?.packages) ? payload.content.packages : [];
  if (pkgs.length === 0) {
    errors.push({
      code: '5013',
      field: 'content.packages',
      message: 'At least one package is required.',
    });
  } else {
    pkgs.forEach((p, idx) => {
      const pr = validatePackage(p, idx);
      if (!pr.valid) errors.push(...pr.errors);
    });
  }

  // Section 14: Shipment Reference Type Codes
  if (Array.isArray(payload.customerReferences)) {
    payload.customerReferences.forEach((ref, idx) => {
      const tc = String(ref?.typeCode || '').trim().toUpperCase();
      if (tc && !DHL_SHIPMENT_REFERENCE_TYPES[tc]) {
        errors.push({
          code: '7070',
          field: `customerReferences[${idx}].typeCode`,
          message: `Invalid shipment reference typeCode "${tc}".`,
        });
      }
    });
  }

  // Customs declarable rules (7121, 7139, 7140)
  const isDeclarable = Boolean(payload.content?.isCustomsDeclarable);
  const incotermCheck = validateIncoterm(payload.content?.incoterm, { required: isDeclarable });
  if (!incotermCheck.valid) errors.push(incotermCheck);

  if (isDeclarable) {
    if (!payload.content?.declaredValueCurrency) {
      errors.push({
        code: '7139',
        field: 'content.declaredValueCurrency',
        message: 'declaredValueCurrency is required for customs declarable shipments (e.g., USD, EUR).',
      });
    }
    const expCheck = validateExportDeclaration(payload.content?.exportDeclaration, { isCustomsDeclarable: true });
    if (!expCheck.valid) errors.push(...expCheck.errors);
  }

  // Dangerous Goods (Section 5)
  const dgServices = (payload.valueAddedServices || []).flatMap((s) => s.dangerousGoods || []);
  if (dgServices.length > 0) {
    const dgCheck = validateDangerousGoods(dgServices);
    if (!dgCheck.valid) errors.push(...dgCheck.errors);
  }

  // PLT validation (Error 7007 & 7120)
  const hasPltService = (payload.valueAddedServices || []).some((s) =>
    ['WY', 'PK'].includes(String(s?.serviceCode || '').toUpperCase())
  );
  const hasDocImages = Array.isArray(payload.documentImages) && payload.documentImages.length > 0;
  const hasInvoiceImageOption = (payload.outputImageProperties?.imageOptions || []).some(
    (opt) => opt?.typeCode === 'invoice' && opt?.isRequested === true
  );
  if (hasDocImages && !hasPltService) {
    errors.push({
      code: '7007',
      field: 'valueAddedServices',
      message: 'Paperless Trade (PLT) serviceCode "WY" or "PK" is required when attaching documentImages.',
    });
  }
  if (hasPltService && !hasDocImages && !hasInvoiceImageOption) {
    errors.push({
      code: '7120',
      field: 'outputImageProperties.imageOptions',
      message: 'PLT shipment requires either documentImages or outputImageProperties.imageOptions with typeCode="invoice" & isRequested=true.',
    });
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Validates Add-Piece request (Errors 7160, 7167, 7168)
 */
export function validateAddPieceRequest(payload) {
  const errors = [];
  const pkgs = Array.isArray(payload?.content?.packages) ? payload.content.packages : [];
  if (pkgs.length === 0) {
    errors.push({ code: '5013', field: 'content.packages', message: 'At least one piece must be provided.' });
  } else {
    let lastFlags = [];
    let maxRef = -Infinity;
    pkgs.forEach((p, idx) => {
      const pr = validatePackage(p, idx);
      if (!pr.valid) errors.push(...pr.errors);
      const refNum = Number(p.referenceNumber ?? idx + 1);
      if (refNum > maxRef) maxRef = refNum;
      if (p.isThisTheLastPackageAdded === true) {
        lastFlags.push({ idx, refNum });
      }
    });
    if (lastFlags.length > 1) {
      errors.push({
        code: '7167',
        field: 'content.packages',
        message: 'Only one package can set isThisTheLastPackageAdded=true.',
      });
    } else if (lastFlags.length === 1 && lastFlags[0].refNum < maxRef) {
      errors.push({
        code: '7168',
        field: `content.packages[${lastFlags[0].idx}].isThisTheLastPackageAdded`,
        message: 'isThisTheLastPackageAdded=true can only be set on the package with the largest referenceNumber.',
      });
    }
  }
  return { valid: errors.length === 0, errors };
}
