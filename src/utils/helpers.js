import { CURRENCY, NEPAL_PROVINCES } from './constants.js';

export function pad(n, size = 2) {
  return n.toString().padStart(size, '0');
}

export function getTodayADString(date = new Date()) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

export function trackingNumber(existingList = [], baseDate = new Date()) {
  // Format: RTC-YYYYMMDD-COUNT
  // Short form of Real Time Courier - RTC
  // Current AD Date - YYYYMMDD
  // Shipment count start from - 1 to continue always
  // Note: Counter (Sequential count) has no relation with Current AD Date, so 1 to continue always
  const dateStr = getTodayADString(baseDate);

  let maxCount = 0;
  if (Array.isArray(existingList)) {
    for (const item of existingList) {
      const trk = (item?.tracking_number || item?.trackingNumber || '').trim();
      const match = trk.match(/^RTC-\d{8}-(\d+)$/i);
      if (match) {
        const countPart = parseInt(match[1], 10);
        if (!isNaN(countPart) && countPart > maxCount) {
          maxCount = countPart;
        }
      }
    }
  }

  return `RTC-${dateStr}-${maxCount + 1}`;
}

export function invoiceNumber() {
  const d = new Date();
  return `INV-${d.getFullYear()}${pad(d.getMonth() + 1, 2)}-${pad(Math.floor(Math.random() * 100000), 5)}`;
}

export function slugify(name) {
  return (name || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'company';
}

export function slugifyStatusLabel(label) {
  return 'custom_' + (label || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

export function initialsFor(name) {
  if (!name) return 'CO';
  const words = name.replace(/[^A-Za-z0-9 ]/g, '').split(' ').filter(Boolean);
  const letters = words.slice(0, 3).map((w) => w[0].toUpperCase()).join('');
  return letters || 'CO';
}

export function isValidMobile(v) {
  return /^9\d{9}$/.test((v || '').trim());
}

export function isValidEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((v || '').trim());
}

export function emptyAddress() {
  return { province: '', district: '', municipality: '', ward: '', tole: '' };
}

export function addressSummary(address) {
  if (!address) return '—';
  const parts = [address.tole, address.ward ? `Ward ${address.ward}` : '', address.municipality, address.district, address.province].filter(Boolean);
  return parts.length ? parts.join(', ') : '—';
}

export function fmtMoney(n) {
  return `${CURRENCY} ${Number(n || 0).toFixed(2)}`;
}

export function fmtDate(d) {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleString();
  } catch (e) {
    return String(d);
  }
}

export function formatDateTimeAMPM(dateInput = new Date()) {
  if (!dateInput) return '';
  const d = typeof dateInput === 'string' || typeof dateInput === 'number' ? new Date(dateInput) : dateInput;
  if (isNaN(d.getTime())) return String(dateInput);

  const day = String(d.getDate()).padStart(2, '0');
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = monthNames[d.getMonth()];
  const year = d.getFullYear();

  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  const formattedHours = String(hours).padStart(2, '0');

  return `${day} ${month} ${year}, ${formattedHours}:${minutes} ${ampm}`;
}

export function detectShippingZone(branchNameOrAddress, settings, origin = '') {
  const str = (branchNameOrAddress || '').toLowerCase();
  const origStr = (origin || '').toLowerCase();
  const pricing = settings?.pricing || settings || {};
  const zones = (pricing.zones && pricing.zones.length > 0) ? pricing.zones : [
    { id: 'A', name: 'Local & Nearby Terai', base: 100, extra_per_kg: 50, districts: ['Rupandehi'] },
    { id: 'B', name: 'Major Inter-City Hubs', base: 150, extra_per_kg: 70, districts: ['Kathmandu', 'Lalitpur', 'Bhaktapur', 'Kaski', 'Chitwan', 'Banke'] },
    { id: 'C', name: 'Other Terai & Inner Terai', base: 180, extra_per_kg: 70, districts: ['Dang', 'Kapilvastu', 'Morang', 'Jhapa'] },
    { id: 'D', name: 'Hill Districts', base: 220, extra_per_kg: 80, districts: ['Gulmi', 'Palpa', 'Arghakhanchi', 'Syangja'] },
    { id: 'E', name: 'Remote Mountain & High-Hill', base: 350, extra_per_kg: 100, districts: ['Humla', 'Jumla', 'Dolpa'] },
  ];

  // 0. Check intra-district / local delivery: if origin district matches destination district
  if (origStr && str) {
    const districtsList = [
      'rupandehi', 'kathmandu', 'lalitpur', 'bhaktapur', 'kaski', 'chitwan', 'banke',
      'dang', 'kapilvastu', 'nawalparasi', 'nawalpur', 'parasi', 'morang', 'sunsari',
      'jhapa', 'palpa', 'gulmi', 'arghakhanchi', 'syangja', 'baglung', 'kailali'
    ];
    for (const d of districtsList) {
      if (origStr.includes(d) && str.includes(d)) {
        const zA = zones.find((z) => z.id === 'A' || z.zone_code === 'A' || /local/i.test(z.name || ''));
        if (zA) return {
          id: zA.id || zA.zone_code,
          name: zA.name,
          color: zA.color || 'green',
          base: Number(zA.base ?? zA.base_rate) || 100,
          extra_per_kg: Number(zA.extra_per_kg ?? zA.extra_kg_rate) || 50,
          districts: zA.districts || [],
          is_default: Boolean(zA.is_default),
        };
      }
    }
  }

  // 1. Direct match on district name inside zone.districts
  for (const z of zones) {
    const districts = z.districts || [];
    for (const d of districts) {
      if (typeof d === 'string' && d.length > 2 && str.includes(d.toLowerCase())) {
        return {
          id: z.id || z.zone_code,
          name: z.name,
          color: z.color || 'gray',
          base: Number(z.base ?? z.base_rate) || 120,
          extra_per_kg: Number(z.extra_per_kg ?? z.extra_kg_rate) || 60,
          districts: z.districts || [],
          is_default: Boolean(z.is_default),
        };
      }
    }
  }

  // 2. Keyword heuristic for common hubs / municipalities / areas
  if (/butwal|tilottama|bhairahawa|siddharthanagar|yogikuti|manigram|devdaha|rupandehi/i.test(str)) {
    const zA = zones.find((z) => (z.id === 'A' || z.id === 'zone_a'));
    if (zA) return zA;
  }
  if (/kathmandu|lalitpur|bhaktapur|pokhara|kaski|chitwan|narayangarh|bharatpur|nepalgunj|banke/i.test(str)) {
    const zB = zones.find((z) => (z.id === 'B' || z.id === 'zone_b'));
    if (zB) return zB;
  }
  if (/dang|kapilvastu|nawalparasi|nawalpur|parasi|biratnagar|morang|itahari|sunsari|birtamod|jhapa|janakpur|birgunj/i.test(str)) {
    const zC = zones.find((z) => (z.id === 'C' || z.id === 'zone_c'));
    if (zC) return zC;
  }
  if (/gulmi|arghakhanchi|palpa|tansen|syangja|baglung|pyuthan|rolpa|gorkha|parbat|tanahun|lamjung/i.test(str)) {
    const zD = zones.find((z) => (z.id === 'D' || z.id === 'zone_d'));
    if (zD) return zD;
  }
  if (/humla|jumla|mugu|dolpa|bajura|kalikot|darchula|karnali|mustang|manang/i.test(str)) {
    const zE = zones.find((z) => (z.id === 'E' || z.id === 'zone_e'));
    if (zE) return zE;
  }

  // 3. Fallback to default designated zone (e.g. Zone B or C)
  const defaultZoneId = pricing.default_zone || 'B';
  const defaultZ = zones.find((z) => z.id === defaultZoneId || z.zone_code === defaultZoneId || z.is_default) || zones[1] || zones[0];
  return defaultZ ? {
    id: defaultZ.id || defaultZ.zone_code,
    name: defaultZ.name,
    color: defaultZ.color || 'gray',
    base: Number(defaultZ.base ?? defaultZ.base_rate) || 150,
    extra_per_kg: Number(defaultZ.extra_per_kg ?? defaultZ.extra_kg_rate) || 70,
    districts: defaultZ.districts || [],
    is_default: Boolean(defaultZ.is_default),
  } : null;
}

export function calcVolumetricWeight(lengthCm, widthCm, heightCm, divisor = 5000) {
  const l = parseFloat(lengthCm) || 0;
  const w = parseFloat(widthCm) || 0;
  const h = parseFloat(heightCm) || 0;
  if (!l || !w || !h) return 0;
  const div = parseFloat(divisor) || 5000;
  return Math.round(((l * w * h) / div) * 100) / 100;
}

export function calculateDeliveryCharge({
  destination = '',
  origin = '',
  weightKg = 1,
  lengthCm = 0,
  widthCm = 0,
  heightCm = 0,
  serviceType = 'Door to Door Delivery',
  productCategory = '',
  category = '',
  codAmount = 0,
  declaredValue = 0,
  isFragile = false,
  monthlyShipments = 0,
  zoneId = null,
  settings = {},
}) {
  const p = settings?.pricing || settings || {};
  const zones = p.zones || [
    { id: 'A', name: 'Local & Nearby Terai', base: 100, extra_per_kg: 50 },
    { id: 'B', name: 'Major Inter-City Hubs', base: 150, extra_per_kg: 70 },
    { id: 'C', name: 'Other Terai & Inner Terai', base: 180, extra_per_kg: 70 },
    { id: 'D', name: 'Hill Districts', base: 220, extra_per_kg: 80 },
    { id: 'E', name: 'Remote Mountain & High-Hill', base: 350, extra_per_kg: 100 },
  ];

  const inputWeight = Number(weightKg);
  // If weight is not provided or zero, fee is 0
  if (isNaN(inputWeight) || inputWeight <= 0) {
    return {
      matchedZone: null,
      billableKg: 0,
      actualKg: 0,
      volumetricKg: 0,
      firstKg: 1,
      extraKg: 0,
      baseFee: 0,
      extraWeightFee: 0,
      speedFee: 0,
      speedPercent: 0,
      serviceAdjustment: 0,
      categoryFee: 0,
      categorySurchargePercent: 0,
      categoryHandlingFee: 0,
      categoryName: '',
      codFee: 0,
      fragileFee: 0,
      insuranceFee: 0,
      discountAmount: 0,
      discountPercent: 0,
      zoneSubtotal: 0,
      deliveryFee: 0,
      taxPercent: Number(p.tax_percent !== undefined ? p.tax_percent : 13),
      taxAmount: 0,
      totalWithTax: 0,
    };
  }

  // 1. Matched Zone
  let matchedZone = null;
  if (zoneId) {
    matchedZone = zones.find((z) => z.id === zoneId || z.zone_code === zoneId);
  }
  if (!matchedZone && destination) {
    matchedZone = detectShippingZone(destination, p, origin);
  }
  if (!matchedZone) {
    const defaultZoneId = p.default_zone || 'B';
    matchedZone = zones.find((z) => z.id === defaultZoneId || z.zone_code === defaultZoneId || z.is_default) || zones[1] || zones[0];
  }

  // 2. Weight & Parcel Size
  const actualKg = Math.max(0.01, inputWeight);
  const volDiv = p.volumetric?.enabled !== false && Number(p.volumetric?.divisor) > 0 ? Number(p.volumetric.divisor) : 5000;
  const l = Number(lengthCm) || 0;
  const w = Number(widthCm) || 0;
  const h = Number(heightCm) || 0;
  const volumetricKg = p.volumetric?.enabled !== false && l > 0 && w > 0 && h > 0
    ? Math.round(((l * w * h) / volDiv) * 100) / 100
    : 0;

  const billableKg = Math.max(actualKg, volumetricKg);
  // Default first weight covers 1 KG (standard express courier benchmark)
  const firstKg = Number(p.first_weight_kg) || 1;
  const extraKg = billableKg > firstKg ? Math.ceil(billableKg - firstKg) : 0;

  const baseRate = Number(matchedZone?.base ?? matchedZone?.base_rate) || 150;
  const extraPerKg = Number(matchedZone?.extra_per_kg ?? matchedZone?.extra_kg_rate) || 70;
  const extraWeightFee = extraKg * extraPerKg;
  const zoneSubtotal = baseRate + extraWeightFee;

  // 3. Service Type Surcharges & Adjustments
  const sTypeNorm = (serviceType || '').toLowerCase().trim();
  const services = p.services || [];
  const matchedService = services.find((s) => s.name?.toLowerCase().trim() === sTypeNorm);

  let speedPercent = 0;
  let serviceAdjustment = 0;

  if (matchedService && matchedService.surcharge_percent !== undefined) {
    speedPercent = Number(matchedService.surcharge_percent) || 0;
    serviceAdjustment = Math.round(zoneSubtotal * (speedPercent / 100));
  } else {
    // Dynamic RTC Courier standard service type pricing adjustments
    if (sTypeNorm.includes('door to door')) {
      serviceAdjustment = 30; // +Rs. 30 door delivery & pickup
      speedPercent = 20;
    } else if (sTypeNorm.includes('door to branch')) {
      serviceAdjustment = 15; // +Rs. 15 pickup
      speedPercent = 10;
    } else if (sTypeNorm.includes('branch to branch') || sTypeNorm.includes('counter to counter')) {
      serviceAdjustment = -25; // Rs. 25 discount
      speedPercent = -15;
    } else if (sTypeNorm.includes('same day')) {
      speedPercent = 50;
      serviceAdjustment = Math.round(zoneSubtotal * 0.5);
    } else if (sTypeNorm.includes('express')) {
      speedPercent = 30;
      serviceAdjustment = Math.round(zoneSubtotal * 0.3);
    } else {
      serviceAdjustment = 0;
      speedPercent = 0;
    }
  }

  const speedFee = serviceAdjustment;

  // 3b. Product Category Extra Delivery Surcharges (from D1 delivery_charge_settings)
  const catIdentifier = String(productCategory || category || '').trim().toLowerCase();
  const configuredCategories = Array.isArray(p.categories) ? p.categories : (Array.isArray(settings?.categories) ? settings.categories : []);
  const matchedCategory = catIdentifier
    ? configuredCategories.find((c) => {
        const cName = String(c.name_en || c.name || '').trim().toLowerCase();
        const cCode = String(c.code || '').trim().toLowerCase();
        const cId = String(c.id || '').trim().toLowerCase();
        return cName === catIdentifier || cCode === catIdentifier || cId === catIdentifier;
      })
    : null;

  let categorySurchargePercent = 0;
  let categoryHandlingFee = 0;
  let categoryFee = 0;
  const isCategoryFragile = Boolean(matchedCategory?.requires_fragile_handling || /fragile|glass/i.test(catIdentifier));

  if (matchedCategory) {
    categorySurchargePercent = Number(matchedCategory.surcharge_percent) || 0;
    categoryHandlingFee = Number(matchedCategory.handling_fee_npr) || 0;

    if (categorySurchargePercent > 0) {
      categoryFee += Math.round(zoneSubtotal * (categorySurchargePercent / 100));
    }
    if (categoryHandlingFee > 0) {
      categoryFee += categoryHandlingFee;
    }
  }

  // 4. Extra Services
  // COD fee
  let codFee = 0;
  const codCfg = p.cod || { enabled: false, percent: 1.5, minimum: 30 };
  const codVal = Number(codAmount) || 0;
  if (codCfg.enabled && codVal > 0) {
    const rawCod = (codVal * (Number(codCfg.percent) || 1.5)) / 100;
    codFee = Math.round(Math.max(Number(codCfg.minimum) || 30, rawCod));
  }

  // Fragile fee (applicable if isFragile is true OR product category requires fragile handling)
  let fragileFee = 0;
  const fragileCfg = p.fragile || { enabled: false, fee: 50 };
  const effectiveFragile = Boolean(isFragile || isCategoryFragile);
  if (fragileCfg.enabled && effectiveFragile) {
    fragileFee = Number(fragileCfg.fee) || 50;
  }

  // High-value Insurance fee
  let insuranceFee = 0;
  const insCfg = p.insurance || { enabled: false, threshold: 20000, percent: 0.5 };
  const itemVal = Number(declaredValue) || 0;
  if (insCfg.enabled && itemVal >= (Number(insCfg.threshold) || 20000)) {
    insuranceFee = Math.round((itemVal * (Number(insCfg.percent) || 0.5)) / 100);
  }

  // 5. Merchant Volume Discount
  let discountAmount = 0;
  let discountPercent = 0;
  const discCfg = p.volume_discounts || { enabled: true, tiers: [{ min_shipments: 200, percent: 10 }] };
  const monthCount = Number(monthlyShipments) || 0;
  if (discCfg.enabled && discCfg.tiers?.length && monthCount > 0) {
    const sortedTiers = [...discCfg.tiers].sort((a, b) => Number(b.min_shipments) - Number(a.min_shipments));
    const matchedTier = sortedTiers.find((t) => monthCount >= Number(t.min_shipments));
    if (matchedTier && Number(matchedTier.percent) > 0) {
      discountPercent = Number(matchedTier.percent);
      discountAmount = Math.round((zoneSubtotal + speedFee) * (discountPercent / 100));
    }
  }

  // Final Total Delivery Charge
  const baseDeliveryCharge = Math.max(0, zoneSubtotal + speedFee - discountAmount);
  const deliveryFee = Math.max(0, baseDeliveryCharge + categoryFee + codFee + fragileFee + insuranceFee);

  // 6. Tax (Added when invoices are generated or computed with rates)
  const isTaxEnabled = p.tax?.enabled !== undefined
    ? Boolean(p.tax.enabled)
    : (p.tax_enabled !== undefined ? Boolean(p.tax_enabled) : true);
  const taxPct = isTaxEnabled
    ? Number(p.tax?.percent !== undefined ? p.tax.percent : (p.tax_percent !== undefined ? p.tax_percent : 13))
    : 0;
  const taxAmount = isTaxEnabled ? Math.round(deliveryFee * (taxPct / 100) * 100) / 100 : 0;

  return {
    matchedZone,
    billableKg,
    actualKg,
    volumetricKg,
    firstKg,
    extraKg,
    baseFee: baseRate,
    extraWeightFee,
    speedFee,
    speedPercent,
    serviceAdjustment,
    categoryFee,
    categorySurchargePercent,
    categoryHandlingFee,
    categoryName: matchedCategory ? (matchedCategory.name_en || matchedCategory.name) : (productCategory || category || ''),
    requiresFragile: effectiveFragile,
    codFee,
    fragileFee,
    insuranceFee,
    discountAmount,
    discountPercent,
    zoneSubtotal,
    deliveryFee,
    taxEnabled: isTaxEnabled,
    taxPercent: taxPct,
    taxAmount,
    totalWithTax: Math.round((deliveryFee + taxAmount) * 100) / 100,
  };
}

export function calcFee(distanceKm, priority, settings) {
  const s = settings || { base_fee: 100, per_km_fee: 15, express_multiplier: 1.4 };
  let fee = (s.base_fee || 0) + (s.per_km_fee || 0) * (Number(distanceKm) || 0);
  if (priority === 'express') fee *= (s.express_multiplier || 1.4);
  return Math.round(fee * 100) / 100;
}

export function calcFeeByWeight(weightKg, serviceTypeName, settings, options = {}) {
  const result = calculateDeliveryCharge({
    destination: options?.destination || options?.address || options?.branchName,
    weightKg,
    serviceType: serviceTypeName,
    codAmount: options?.codAmount,
    declaredValue: options?.declaredValue,
    isFragile: options?.isFragile,
    monthlyShipments: options?.monthlyShipments,
    lengthCm: options?.lengthCm || options?.l,
    widthCm: options?.widthCm || options?.w,
    heightCm: options?.heightCm || options?.h,
    zoneId: options?.zoneId,
    settings,
  });
  return result.deliveryFee;
}

export function readImageAsDataUrl(file, maxDim = 800, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
          else { w = Math.round((w * maxDim) / h); h = maxDim; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Could not load that image.'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.readAsDataURL(file);
  });
}

export function readFileSmart(file, maxDim = 800, quality = 0.82) {
  if (file.type && file.type.startsWith('image/')) {
    return readImageAsDataUrl(file, maxDim, quality).then((dataUrl) => ({ dataUrl, name: file.name, isImage: true }));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ dataUrl: reader.result, name: file.name, isImage: false });
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.readAsDataURL(file);
  });
}

export function toDatetimeLocalValue(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const p2 = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

export function fromDatetimeLocalValue(value) {
  if (!value) return null;
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

export function needsBranchTransfer(shipment) {
  return Boolean(
    shipment &&
    shipment.destination_branch_id &&
    shipment.current_branch_id &&
    Number(shipment.destination_branch_id) !== Number(shipment.current_branch_id)
  );
}

export function awaitingReceiptConfirmation(shipment) {
  return Boolean(
    shipment &&
    shipment.current_branch_id &&
    Number(shipment.current_branch_id) !== Number(shipment.branch_id) &&
    !shipment.received_by_destination
  );
}

/**
 * Whether an incoming inter-branch shipment has been confirmed as received at `branchId`.
 * Shipments originated by `branchId` return true (they are outbound/local, not incoming transfers).
 * Shipments from another branch return true ONLY after being explicitly marked received
 * (`received_by_destination` or `received_branch_id === branchId`) or already locally processed.
 */
export function isIncomingShipmentReceivedAtBranch(shipment, branchId) {
  if (!shipment || !branchId) return false;
  const bId = Number(branchId);
  if (Number(shipment.branch_id) === bId) return true;

  const isAtThisBranch = Number(shipment.current_branch_id) === bId;
  const explicitlyReceivedHere =
    Number(shipment.received_branch_id) === bId ||
    (isAtThisBranch && (shipment.received_by_destination === true || Number(shipment.received_by_destination) === 1));

  if (explicitlyReceivedHere) return true;

  // Preserve ONLY terminal historical deliveries already completed at this branch
  const st = String(shipment.status || '').toLowerCase();
  if (isAtThisBranch && ['delivered', 'returned'].includes(st)) {
    return true;
  }

  return false;
}

/**
 * Whether a shipment should appear on `branchId`'s Shipments page & dashboard metrics:
 * - Always visible to the origin branch (`branch_id === branchId`).
 * - For a receiver branch (`branch_id !== branchId`), ONLY visible once marked as received
 *   via the Received Shipment scan/receive workflow.
 */
export function isShipmentVisibleToBranch(shipment, branchId) {
  if (!shipment || !branchId) return false;
  const bId = Number(branchId);
  if (Number(shipment.branch_id) === bId) return true;
  return isIncomingShipmentReceivedAtBranch(shipment, bId);
}

/**
 * Extracts the latest Order Tracking Status summary (label/location/time) from a shipment
 * so Branch Shipments and Received Shipments display live tracking progress clearly.
 */
export function getLatestTrackingSummary(shipment) {
  if (!shipment) return null;
  let events = Array.isArray(shipment.tracking_events) ? shipment.tracking_events : [];
  if (events.length === 0 && shipment.tracking_events_json) {
    try {
      const parsed = JSON.parse(shipment.tracking_events_json);
      if (Array.isArray(parsed)) events = parsed;
    } catch (_) {}
  }
  const latest = events.length > 0 ? events[events.length - 1] : null;
  const location = latest?.location || shipment.live_tracking_hub || '';
  const notes = latest?.notes || shipment.live_tracking_status || '';
  const at = latest?.at || latest?.time || shipment.status_updated_at || shipment.updated_at || '';
  if (!location && !notes && !at) return null;
  return { location, notes, at };
}

export function canForwardShipment(shipment, branchId) {
  if (!shipment || !branchId) return false;
  if (!shipment.destination_branch_id) return false;
  if (Number(shipment.destination_branch_id) === Number(branchId)) return false;
  return (
    Number(shipment.current_branch_id) === Number(branchId) &&
    ['pending', 'in_transit', 'failed', 'received_at_branch', 'at_branch', 'arrived_at_destination'].includes(shipment.status)
  );
}

export function isToday(iso) {
  if (!iso) return false;
  const d = new Date(iso);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() &&
         d.getMonth() === now.getMonth() &&
         d.getDate() === now.getDate();
}

export function getProvinceForDistrict(district) {
  if (!district || typeof district !== 'string') return '';
  const dNorm = district.trim().toLowerCase();
  if (NEPAL_PROVINCES && typeof NEPAL_PROVINCES === 'object') {
    for (const [prov, distList] of Object.entries(NEPAL_PROVINCES)) {
      if (Array.isArray(distList) && distList.some((d) => d.toLowerCase() === dNorm)) {
        return prov;
      }
    }
  }
  return '';
}

export function formatAddressWithDistrictProvince(address, branch) {
  const rawAddr = (address || '').trim();
  if (!rawAddr || rawAddr === '—' || rawAddr === '-') {
    return '—';
  }

  // 1. Resolve district from branch or address
  let district = branch?.district || branch?.address?.district || '';
  if (!district && branch?.name) {
    const match = branch.name.match(/\(\s*([^)]+?)\s*\)/);
    if (match && match[1]) {
      district = match[1].trim();
    }
  }

  // 2. Resolve province
  let province = branch?.province || branch?.address?.province || '';
  if (!province && district) {
    province = getProvinceForDistrict(district);
  }

  if (!district && !province) {
    return rawAddr;
  }

  // 3. Clean trailing repetitive mentions from rawAddr
  let base = rawAddr;
  if (district) {
    const distRegex = new RegExp(`[,\\s]+${district}\\s*$`, 'i');
    if (distRegex.test(base)) {
      base = base.replace(distRegex, '').trim();
    }
  }
  if (province) {
    const provRegex = new RegExp(`[,\\s]+${province}\\s*$`, 'i');
    if (provRegex.test(base)) {
      base = base.replace(provRegex, '').trim();
    }
  }

  const parts = [district, province].filter(Boolean);
  if (parts.length === 0) return rawAddr;

  const cleanBase = base.replace(/[,/-\s]+$/, '').trim();
  if (!cleanBase) {
    return parts.join(', ');
  }

  return `${cleanBase}, ${parts.join(', ')}`;
}

/**
 * Check if a vendor / merchant is verified.
 * Returns true only if verified flag is active and verification_status is 'verified'.
 * Unverified vendors are restricted from creating orders, pickups, and balance requests.
 */
export function isVendorVerified(vendor) {
  if (!vendor || typeof vendor !== 'object') return false;
  if (vendor.verified === true || vendor.verified === 1 || vendor.verified === '1' || vendor.verified === 'true') {
    return true;
  }
  if (vendor.verification_status === 'verified') {
    return true;
  }
  return false;
}

/**
 * Check if a courier / rider is verified.
 * Returns true only if verified flag is active and verification_status is 'verified' (not rejected or pending).
 */
export function isRiderVerified(rider) {
  if (!rider || typeof rider !== 'object') return false;
  if (rider.verification_status === 'rejected') return false;
  if (rider.verification_status === 'pending') return false;
  if (rider.verified === true || rider.verified === 1 || rider.verified === '1' || rider.verified === 'true') {
    return true;
  }
  if (rider.verification_status === 'verified') {
    return true;
  }
  return false;
}

