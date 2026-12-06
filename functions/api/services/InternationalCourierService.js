/**
 * Isolated International Courier Service — Cloudflare Workers + Cloudflare D1
 * R.T.C. Courier Pvt. Ltd.
 *
 * Strictly isolated under `intl_*` tables with atomic `db.batch()` transactions.
 * Zero impact on domestic shipments, Nepal 4-tier address logic, NCM, or Upaya.
 */

export const INTL_STATUSES = [
  'BOOKED',
  'RECEIVED_AT_HUB',
  'CUSTOMS_CLEARANCE',
  'DISPATCHED_INTERNATIONAL',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'ON_HOLD',
  'RETURNED',
  'CANCELLED',
];

export const INTL_SERVICE_TIERS = ['EXPRESS_AIR', 'STANDARD_AIR', 'CARGO'];

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function round3(n) {
  return Math.round((Number(n) || 0) * 1000) / 1000;
}

const DEFAULT_COUNTRIES = [
  ['IN', 'India', 'ZONE_1', 'STANDARD_AIR', '3-5 business days'],
  ['BD', 'Bangladesh', 'ZONE_1', 'STANDARD_AIR', '4-6 business days'],
  ['AE', 'United Arab Emirates (UAE)', 'ZONE_2', 'EXPRESS_AIR', '4-6 business days'],
  ['QA', 'Qatar', 'ZONE_2', 'EXPRESS_AIR', '4-6 business days'],
  ['SA', 'Saudi Arabia', 'ZONE_2', 'STANDARD_AIR', '5-7 business days'],
  ['KW', 'Kuwait', 'ZONE_2', 'STANDARD_AIR', '5-7 business days'],
  ['MY', 'Malaysia', 'ZONE_2', 'STANDARD_AIR', '5-7 business days'],
  ['SG', 'Singapore', 'ZONE_2', 'EXPRESS_AIR', '4-6 business days'],
  ['JP', 'Japan', 'ZONE_3', 'EXPRESS_AIR', '5-8 business days'],
  ['KR', 'South Korea', 'ZONE_3', 'STANDARD_AIR', '5-8 business days'],
  ['GB', 'United Kingdom', 'ZONE_3', 'EXPRESS_AIR', '5-8 business days'],
  ['DE', 'Germany', 'ZONE_3', 'STANDARD_AIR', '6-9 business days'],
  ['FR', 'France', 'ZONE_3', 'STANDARD_AIR', '6-9 business days'],
  ['AU', 'Australia', 'ZONE_4', 'EXPRESS_AIR', '6-9 business days'],
  ['US', 'United States', 'ZONE_4', 'EXPRESS_AIR', '6-10 business days'],
  ['CA', 'Canada', 'ZONE_4', 'STANDARD_AIR', '7-10 business days'],
];

const DEFAULT_RATE_CARDS = [
  ['ZONE_1', 'EXPRESS_AIR', 0.5, 1800, 0.5, 450, 5000, 8],
  ['ZONE_1', 'STANDARD_AIR', 0.5, 1350, 0.5, 350, 5000, 5],
  ['ZONE_1', 'CARGO', 5.0, 4200, 1.0, 550, 5000, 5],
  ['ZONE_2', 'EXPRESS_AIR', 0.5, 3200, 0.5, 850, 5000, 10],
  ['ZONE_2', 'STANDARD_AIR', 0.5, 2500, 0.5, 680, 5000, 8],
  ['ZONE_2', 'CARGO', 5.0, 8500, 1.0, 1250, 5000, 8],
  ['ZONE_3', 'EXPRESS_AIR', 0.5, 4500, 0.5, 1150, 5000, 12],
  ['ZONE_3', 'STANDARD_AIR', 0.5, 3600, 0.5, 920, 5000, 10],
  ['ZONE_3', 'CARGO', 5.0, 12800, 1.0, 1850, 5000, 10],
  ['ZONE_4', 'EXPRESS_AIR', 0.5, 5200, 0.5, 1350, 5000, 12],
  ['ZONE_4', 'STANDARD_AIR', 0.5, 4200, 0.5, 1080, 5000, 10],
  ['ZONE_4', 'CARGO', 5.0, 15200, 1.0, 2150, 5000, 10],
];

export async function ensureIntlSchema(db) {
  try {
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS intl_countries_and_zones (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          company_id INTEGER NOT NULL DEFAULT 1,
          country_code TEXT NOT NULL UNIQUE,
          country_name TEXT NOT NULL,
          zone_code TEXT NOT NULL,
          service_tier TEXT NOT NULL DEFAULT 'STANDARD_AIR',
          estimated_transit_days TEXT,
          is_active INTEGER NOT NULL DEFAULT 1,
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`
      )
      .run();

    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS intl_rate_cards (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          company_id INTEGER NOT NULL DEFAULT 1,
          zone_code TEXT NOT NULL,
          service_tier TEXT NOT NULL,
          base_weight_kg REAL NOT NULL DEFAULT 0.5,
          base_rate_npr REAL NOT NULL,
          extra_slab_kg REAL NOT NULL DEFAULT 0.5,
          extra_slab_rate_npr REAL NOT NULL,
          volumetric_divisor REAL NOT NULL DEFAULT 5000,
          fuel_surcharge_pct REAL NOT NULL DEFAULT 0,
          is_active INTEGER NOT NULL DEFAULT 1,
          updated_at TEXT NOT NULL DEFAULT (datetime('now')),
          UNIQUE(company_id, zone_code, service_tier)
        )`
      )
      .run();

    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS intl_shipments (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          company_id INTEGER NOT NULL DEFAULT 1,
          intl_awb_number TEXT NOT NULL UNIQUE,
          shipment_mode TEXT NOT NULL DEFAULT 'INTERNATIONAL',
          source_portal TEXT NOT NULL DEFAULT 'ADMIN',
          origin_branch_id INTEGER,
          vendor_id INTEGER,
          shipper_name TEXT NOT NULL,
          shipper_phone TEXT NOT NULL,
          shipper_address TEXT NOT NULL,
          receiver_name TEXT NOT NULL,
          receiver_phone TEXT NOT NULL,
          receiver_email TEXT,
          destination_country_code TEXT NOT NULL,
          receiver_city TEXT NOT NULL,
          receiver_postal_code TEXT,
          receiver_address TEXT NOT NULL,
          service_tier TEXT NOT NULL DEFAULT 'STANDARD_AIR',
          content_description TEXT NOT NULL,
          hs_code TEXT,
          declared_value_npr REAL NOT NULL DEFAULT 0,
          currency_code TEXT NOT NULL DEFAULT 'NPR',
          actual_weight_kg REAL NOT NULL,
          length_cm REAL,
          width_cm REAL,
          height_cm REAL,
          volumetric_weight_kg REAL NOT NULL DEFAULT 0,
          chargeable_weight_kg REAL NOT NULL,
          base_charge_npr REAL NOT NULL DEFAULT 0,
          extra_weight_charge_npr REAL NOT NULL DEFAULT 0,
          fuel_surcharge_npr REAL NOT NULL DEFAULT 0,
          calculated_charge_npr REAL NOT NULL,
          carrier_partner TEXT,
          external_awb TEXT,
          status TEXT NOT NULL DEFAULT 'BOOKED',
          wallet_deducted INTEGER NOT NULL DEFAULT 0,
          created_by TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`
      )
      .run();

    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS intl_shipment_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          intl_shipment_id INTEGER NOT NULL,
          status TEXT NOT NULL,
          location_label TEXT NOT NULL,
          remarks TEXT,
          created_by TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`
      )
      .run();

    // Auto-seed defaults if tables are empty
    const cCount = await db
      .prepare('SELECT COUNT(*) AS cnt FROM intl_countries_and_zones')
      .first()
      .catch(() => ({ cnt: 0 }));
    if (Number(cCount?.cnt || 0) === 0) {
      const stmts = DEFAULT_COUNTRIES.map(([code, name, zone, tier, transit]) =>
        db
          .prepare(
            `INSERT OR IGNORE INTO intl_countries_and_zones
              (company_id, country_code, country_name, zone_code, service_tier, estimated_transit_days, is_active)
             VALUES (1, ?, ?, ?, ?, ?, 1)`
          )
          .bind(code, name, zone, tier, transit)
      );
      await db.batch(stmts);
    }

    const rCount = await db
      .prepare('SELECT COUNT(*) AS cnt FROM intl_rate_cards')
      .first()
      .catch(() => ({ cnt: 0 }));
    if (Number(rCount?.cnt || 0) === 0) {
      const stmts = DEFAULT_RATE_CARDS.map(([zone, tier, baseW, baseR, extraW, extraR, div, fuel]) =>
        db
          .prepare(
            `INSERT OR IGNORE INTO intl_rate_cards
              (company_id, zone_code, service_tier, base_weight_kg, base_rate_npr, extra_slab_kg, extra_slab_rate_npr, volumetric_divisor, fuel_surcharge_pct, is_active)
             VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
          )
          .bind(zone, tier, baseW, baseR, extraW, extraR, div, fuel)
      );
      await db.batch(stmts);
    }
  } catch (e) {
    console.warn('ensureIntlSchema notice:', e?.message || e);
  }
}

/**
 * 1. Countries & Zones
 */
export async function listIntlCountries(db, companyId = 1, { includeInactive = false } = {}) {
  await ensureIntlSchema(db);
  const cid = Number(companyId || 1);
  const sql = includeInactive
    ? 'SELECT * FROM intl_countries_and_zones WHERE company_id = ? ORDER BY zone_code ASC, country_name ASC'
    : 'SELECT * FROM intl_countries_and_zones WHERE company_id = ? AND is_active = 1 ORDER BY country_name ASC';
  const { results } = await db.prepare(sql).bind(cid).all();
  return {
    success: true,
    countries: (results || []).map((c) => ({
      ...c,
      is_active: Number(c.is_active) === 1,
    })),
  };
}

export async function upsertIntlCountry(db, companyId = 1, body = {}) {
  await ensureIntlSchema(db);
  const cid = Number(companyId || 1);
  const id = body.id ? Number(body.id) : null;
  const countryCode = String(body.country_code || '')
    .trim()
    .toUpperCase()
    .slice(0, 3);
  const countryName = String(body.country_name || '').trim();
  const zoneCode = String(body.zone_code || 'ZONE_1')
    .trim()
    .toUpperCase();
  const serviceTier = String(body.service_tier || 'STANDARD_AIR')
    .trim()
    .toUpperCase();
  const estimatedTransitDays = String(body.estimated_transit_days || '').trim() || '5-8 business days';
  const isActive = body.is_active === undefined ? 1 : body.is_active ? 1 : 0;

  if (!countryCode || countryCode.length < 2) {
    throw new Error('Valid 2-letter ISO country_code is required (e.g., AE, US, GB, AU).');
  }
  if (!countryName) {
    throw new Error('country_name is required.');
  }

  if (id) {
    await db
      .prepare(
        `UPDATE intl_countries_and_zones
         SET country_code = ?, country_name = ?, zone_code = ?, service_tier = ?,
             estimated_transit_days = ?, is_active = ?, updated_at = datetime('now')
         WHERE id = ? AND company_id = ?`
      )
      .bind(countryCode, countryName, zoneCode, serviceTier, estimatedTransitDays, isActive, id, cid)
      .run();
  } else {
    await db
      .prepare(
        `INSERT INTO intl_countries_and_zones
          (company_id, country_code, country_name, zone_code, service_tier, estimated_transit_days, is_active, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
         ON CONFLICT(country_code) DO UPDATE SET
           country_name = excluded.country_name,
           zone_code = excluded.zone_code,
           service_tier = excluded.service_tier,
           estimated_transit_days = excluded.estimated_transit_days,
           is_active = excluded.is_active,
           updated_at = datetime('now')`
      )
      .bind(cid, countryCode, countryName, zoneCode, serviceTier, estimatedTransitDays, isActive)
      .run();
  }

  const saved = await db
    .prepare('SELECT * FROM intl_countries_and_zones WHERE country_code = ?')
    .bind(countryCode)
    .first();
  return {
    success: true,
    country: saved ? { ...saved, is_active: Number(saved.is_active) === 1 } : null,
  };
}

/**
 * 2. Rate Cards
 */
export async function listIntlRates(db, companyId = 1, { includeInactive = false } = {}) {
  await ensureIntlSchema(db);
  const cid = Number(companyId || 1);
  const sql = includeInactive
    ? 'SELECT * FROM intl_rate_cards WHERE company_id = ? ORDER BY zone_code ASC, service_tier ASC'
    : 'SELECT * FROM intl_rate_cards WHERE company_id = ? AND is_active = 1 ORDER BY zone_code ASC, service_tier ASC';
  const { results } = await db.prepare(sql).bind(cid).all();
  return {
    success: true,
    rates: (results || []).map((r) => ({
      ...r,
      is_active: Number(r.is_active) === 1,
    })),
  };
}

export async function upsertIntlRateCard(db, companyId = 1, body = {}) {
  await ensureIntlSchema(db);
  const cid = Number(companyId || 1);
  const id = body.id ? Number(body.id) : null;
  const zoneCode = String(body.zone_code || 'ZONE_1')
    .trim()
    .toUpperCase();
  const serviceTier = String(body.service_tier || 'STANDARD_AIR')
    .trim()
    .toUpperCase();
  const baseWeightKg = Math.max(0.1, Number(body.base_weight_kg || 0.5));
  const baseRateNpr = Math.max(0, Number(body.base_rate_npr || 0));
  const extraSlabKg = Math.max(0.1, Number(body.extra_slab_kg || 0.5));
  const extraSlabRateNpr = Math.max(0, Number(body.extra_slab_rate_npr || 0));
  const volumetricDivisor = Math.max(1000, Number(body.volumetric_divisor || 5000));
  const fuelSurchargePct = Math.max(0, Math.min(100, Number(body.fuel_surcharge_pct || 0)));
  const isActive = body.is_active === undefined ? 1 : body.is_active ? 1 : 0;

  if (baseRateNpr <= 0) {
    throw new Error('base_rate_npr must be greater than 0.');
  }

  if (id) {
    await db
      .prepare(
        `UPDATE intl_rate_cards
         SET zone_code = ?, service_tier = ?, base_weight_kg = ?, base_rate_npr = ?,
             extra_slab_kg = ?, extra_slab_rate_npr = ?, volumetric_divisor = ?,
             fuel_surcharge_pct = ?, is_active = ?, updated_at = datetime('now')
         WHERE id = ? AND company_id = ?`
      )
      .bind(
        zoneCode,
        serviceTier,
        baseWeightKg,
        baseRateNpr,
        extraSlabKg,
        extraSlabRateNpr,
        volumetricDivisor,
        fuelSurchargePct,
        isActive,
        id,
        cid
      )
      .run();
  } else {
    await db
      .prepare(
        `INSERT INTO intl_rate_cards
          (company_id, zone_code, service_tier, base_weight_kg, base_rate_npr, extra_slab_kg, extra_slab_rate_npr, volumetric_divisor, fuel_surcharge_pct, is_active, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
         ON CONFLICT(company_id, zone_code, service_tier) DO UPDATE SET
           base_weight_kg = excluded.base_weight_kg,
           base_rate_npr = excluded.base_rate_npr,
           extra_slab_kg = excluded.extra_slab_kg,
           extra_slab_rate_npr = excluded.extra_slab_rate_npr,
           volumetric_divisor = excluded.volumetric_divisor,
           fuel_surcharge_pct = excluded.fuel_surcharge_pct,
           is_active = excluded.is_active,
           updated_at = datetime('now')`
      )
      .bind(
        cid,
        zoneCode,
        serviceTier,
        baseWeightKg,
        baseRateNpr,
        extraSlabKg,
        extraSlabRateNpr,
        volumetricDivisor,
        fuelSurchargePct,
        isActive
      )
      .run();
  }

  const saved = await db
    .prepare('SELECT * FROM intl_rate_cards WHERE company_id = ? AND zone_code = ? AND service_tier = ?')
    .bind(cid, zoneCode, serviceTier)
    .first();
  return {
    success: true,
    rate: saved ? { ...saved, is_active: Number(saved.is_active) === 1 } : null,
  };
}

/**
 * 3. Chargeable Weight & Rate Calculator (Actual vs. Volumetric Weight)
 */
export async function calculateInternationalRate(db, companyId = 1, body = {}) {
  await ensureIntlSchema(db);
  const cid = Number(companyId || 1);
  const countryCode = String(body.destination_country_code || body.country_code || '')
    .trim()
    .toUpperCase();
  const actualWeightKg = Number(body.actual_weight_kg ?? body.weight_kg ?? 0);
  const lengthCm = body.length_cm !== undefined && body.length_cm !== '' && body.length_cm !== null ? Number(body.length_cm) : 0;
  const widthCm = body.width_cm !== undefined && body.width_cm !== '' && body.width_cm !== null ? Number(body.width_cm) : 0;
  const heightCm = body.height_cm !== undefined && body.height_cm !== '' && body.height_cm !== null ? Number(body.height_cm) : 0;

  if (!countryCode) {
    throw new Error('destination_country_code is required.');
  }
  if (!Number.isFinite(actualWeightKg) || actualWeightKg <= 0) {
    throw new Error('actual_weight_kg must be greater than 0.');
  }

  const country = await db
    .prepare('SELECT * FROM intl_countries_and_zones WHERE company_id = ? AND country_code = ? AND is_active = 1')
    .bind(cid, countryCode)
    .first();
  if (!country) {
    throw new Error(`Destination country "${countryCode}" is not active or not configured.`);
  }

  const requestedTier = String(body.service_tier || country.service_tier || 'STANDARD_AIR')
    .trim()
    .toUpperCase();

  let rateCard = await db
    .prepare(
      'SELECT * FROM intl_rate_cards WHERE company_id = ? AND zone_code = ? AND service_tier = ? AND is_active = 1'
    )
    .bind(cid, country.zone_code, requestedTier)
    .first();

  if (!rateCard) {
    rateCard = await db
      .prepare('SELECT * FROM intl_rate_cards WHERE company_id = ? AND zone_code = ? AND is_active = 1 ORDER BY id ASC LIMIT 1')
      .bind(cid, country.zone_code)
      .first();
  }

  if (!rateCard) {
    throw new Error(`No active rate card configured for ${country.zone_code} (${requestedTier}).`);
  }

  const divisor = Math.max(1000, Number(rateCard.volumetric_divisor || 5000));
  const hasDimensions = lengthCm > 0 && widthCm > 0 && heightCm > 0;
  const volumetricWeightKg = hasDimensions ? round3((lengthCm * widthCm * heightCm) / divisor) : 0;
  const chargeableWeightKg = round3(Math.max(actualWeightKg, volumetricWeightKg));
  const billingBasis = volumetricWeightKg > actualWeightKg ? 'VOLUMETRIC' : 'ACTUAL';

  const baseWeightKg = Math.max(0.1, Number(rateCard.base_weight_kg || 0.5));
  const baseRateNpr = round2(Number(rateCard.base_rate_npr || 0));
  const extraSlabKg = Math.max(0.1, Number(rateCard.extra_slab_kg || 0.5));
  const extraSlabRateNpr = round2(Number(rateCard.extra_slab_rate_npr || 0));
  const fuelSurchargePct = Math.max(0, Number(rateCard.fuel_surcharge_pct || 0));

  const excessWeightKg = Math.max(0, round3(chargeableWeightKg - baseWeightKg));
  const extraSlabsCount = excessWeightKg > 0 ? Math.ceil(excessWeightKg / extraSlabKg) : 0;
  const extraWeightChargeNpr = round2(extraSlabsCount * extraSlabRateNpr);
  const subtotalNpr = round2(baseRateNpr + extraWeightChargeNpr);
  const fuelSurchargeNpr = round2(subtotalNpr * (fuelSurchargePct / 100));
  const totalChargeNpr = round2(subtotalNpr + fuelSurchargeNpr);

  return {
    success: true,
    country: {
      country_code: country.country_code,
      country_name: country.country_name,
      zone_code: country.zone_code,
      estimated_transit_days: country.estimated_transit_days,
    },
    service_tier: rateCard.service_tier,
    weights: {
      actual_weight_kg: round3(actualWeightKg),
      length_cm: hasDimensions ? round2(lengthCm) : null,
      width_cm: hasDimensions ? round2(widthCm) : null,
      height_cm: hasDimensions ? round2(heightCm) : null,
      volumetric_divisor: divisor,
      volumetric_weight_kg: volumetricWeightKg,
      chargeable_weight_kg: chargeableWeightKg,
      billing_basis: billingBasis,
    },
    breakdown: {
      currency: 'NPR',
      base_weight_kg: baseWeightKg,
      base_rate_npr: baseRateNpr,
      excess_weight_kg: excessWeightKg,
      extra_slab_kg: extraSlabKg,
      extra_slabs_count: extraSlabsCount,
      extra_slab_rate_npr: extraSlabRateNpr,
      extra_weight_charge_npr: extraWeightChargeNpr,
      subtotal_npr: subtotalNpr,
      fuel_surcharge_pct: fuelSurchargePct,
      fuel_surcharge_npr: fuelSurchargeNpr,
      total_charge_npr: totalChargeNpr,
    },
  };
}

/**
 * Generate sequential unique International AWB: RTC-INTL-YYYY-00001
 */
async function generateNextIntlAwb(db) {
  const year = new Date().getUTCFullYear();
  const prefix = `RTC-INTL-${year}-`;
  const last = await db
    .prepare('SELECT intl_awb_number FROM intl_shipments WHERE intl_awb_number LIKE ? ORDER BY id DESC LIMIT 1')
    .bind(`${prefix}%`)
    .first()
    .catch(() => null);

  let nextSeq = 1;
  if (last?.intl_awb_number) {
    const tail = String(last.intl_awb_number).slice(prefix.length);
    const num = parseInt(tail, 10);
    if (Number.isFinite(num) && num >= 1) nextSeq = num + 1;
  }
  return `${prefix}${String(nextSeq).padStart(5, '0')}`;
}

/**
 * 4. Book International Shipment + Initial BOOKED Event (Atomic db.batch())
 */
export async function createIntlShipment(db, companyId = 1, body = {}) {
  await ensureIntlSchema(db);
  const cid = Number(companyId || 1);

  const sourcePortal = ['ADMIN', 'BRANCH', 'VENDOR'].includes(String(body.source_portal || '').toUpperCase())
    ? String(body.source_portal).toUpperCase()
    : 'ADMIN';
  const originBranchId = body.origin_branch_id ? Number(body.origin_branch_id) : null;
  const vendorId = body.vendor_id ? Number(body.vendor_id) : null;

  const shipperName = String(body.shipper_name || '').trim();
  const shipperPhone = String(body.shipper_phone || '').trim();
  const shipperAddress = String(body.shipper_address || '').trim();
  const receiverName = String(body.receiver_name || '').trim();
  const receiverPhone = String(body.receiver_phone || '').trim();
  const receiverEmail = String(body.receiver_email || '').trim() || null;
  const destCountryCode = String(body.destination_country_code || '')
    .trim()
    .toUpperCase();
  const receiverCity = String(body.receiver_city || '').trim();
  const receiverPostalCode = String(body.receiver_postal_code || '').trim() || null;
  const receiverAddress = String(body.receiver_address || '').trim();
  const contentDescription = String(body.content_description || '').trim();
  const hsCode = String(body.hs_code || '').trim() || null;
  const declaredValueNpr = Math.max(0, round2(Number(body.declared_value_npr || 0)));
  const carrierPartner = String(body.carrier_partner || '').trim() || null;
  const externalAwb = String(body.external_awb || '').trim() || null;
  const createdBy = String(body.created_by || sourcePortal).trim();

  if (!shipperName || !shipperPhone || !shipperAddress) {
    throw new Error('Shipper name, phone, and address are required.');
  }
  if (!receiverName || !receiverPhone || !destCountryCode || !receiverCity || !receiverAddress) {
    throw new Error('Receiver name, phone, destination country, city, and address are required.');
  }
  if (!contentDescription) {
    throw new Error('Detailed item content_description is required for customs declaration.');
  }

  // Authoritative server-side chargeable weight & rate calculation
  const pricing = await calculateInternationalRate(db, cid, {
    destination_country_code: destCountryCode,
    service_tier: body.service_tier,
    actual_weight_kg: body.actual_weight_kg,
    length_cm: body.length_cm,
    width_cm: body.width_cm,
    height_cm: body.height_cm,
  });

  const awb = await generateNextIntlAwb(db);

  // Resolve origin location label for initial tracking event
  let originLocationLabel = 'KTM International Hub';
  if (originBranchId) {
    const bRow = await db
      .prepare('SELECT name FROM branches WHERE id = ?')
      .bind(originBranchId)
      .first()
      .catch(() => null);
    if (bRow?.name) originLocationLabel = bRow.name;
  }

  // Atomic insertion of shipment + initial BOOKED timeline event
  const insertShipStmt = db
    .prepare(
      `INSERT INTO intl_shipments (
        company_id, intl_awb_number, shipment_mode, source_portal, origin_branch_id, vendor_id,
        shipper_name, shipper_phone, shipper_address,
        receiver_name, receiver_phone, receiver_email,
        destination_country_code, receiver_city, receiver_postal_code, receiver_address,
        service_tier, content_description, hs_code, declared_value_npr, currency_code,
        actual_weight_kg, length_cm, width_cm, height_cm, volumetric_weight_kg, chargeable_weight_kg,
        base_charge_npr, extra_weight_charge_npr, fuel_surcharge_npr, calculated_charge_npr,
        carrier_partner, external_awb, status, wallet_deducted, created_by, created_at, updated_at
      ) VALUES (
        ?, ?, 'INTERNATIONAL', ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?, 'NPR',
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, 'BOOKED', 0, ?, datetime('now'), datetime('now')
      )`
    )
    .bind(
      cid,
      awb,
      sourcePortal,
      originBranchId,
      vendorId,
      shipperName,
      shipperPhone,
      shipperAddress,
      receiverName,
      receiverPhone,
      receiverEmail,
      pricing.country.country_code,
      receiverCity,
      receiverPostalCode,
      receiverAddress,
      pricing.service_tier,
      contentDescription,
      hsCode,
      declaredValueNpr,
      pricing.weights.actual_weight_kg,
      pricing.weights.length_cm,
      pricing.weights.width_cm,
      pricing.weights.height_cm,
      pricing.weights.volumetric_weight_kg,
      pricing.weights.chargeable_weight_kg,
      pricing.breakdown.base_rate_npr,
      pricing.breakdown.extra_weight_charge_npr,
      pricing.breakdown.fuel_surcharge_npr,
      pricing.breakdown.total_charge_npr,
      carrierPartner,
      externalAwb,
      createdBy
    );

  const insertEventStmt = db
    .prepare(
      `INSERT INTO intl_shipment_events (intl_shipment_id, status, location_label, remarks, created_by, created_at)
       VALUES ((SELECT id FROM intl_shipments WHERE intl_awb_number = ?), 'BOOKED', ?, ?, ?, datetime('now'))`
    )
    .bind(
      awb,
      originLocationLabel,
      `International shipment booked via ${sourcePortal} portal for ${pricing.country.country_name} (${pricing.service_tier}, ${pricing.weights.chargeable_weight_kg} kg chargeable).`,
      createdBy
    );

  await db.batch([insertShipStmt, insertEventStmt]);

  const detail = await getIntlShipmentByAwb(db, cid, awb);
  return {
    success: true,
    awb,
    shipment: detail.shipment,
    events: detail.events,
    pricing,
  };
}

/**
 * 5. List International Shipments (with portal scoping & summary stats)
 */
export async function listIntlShipments(db, companyId = 1, filters = {}) {
  await ensureIntlSchema(db);
  const cid = Number(companyId || 1);

  let sql = `
    SELECT
      s.*,
      c.country_name AS destination_country_name,
      c.zone_code,
      c.estimated_transit_days,
      b.name AS origin_branch_name
    FROM intl_shipments s
    LEFT JOIN intl_countries_and_zones c ON c.country_code = s.destination_country_code
    LEFT JOIN branches b ON b.id = s.origin_branch_id
    WHERE s.company_id = ?
  `;
  const params = [cid];

  if (filters.source_portal && filters.source_portal !== 'ALL') {
    sql += ' AND s.source_portal = ?';
    params.push(String(filters.source_portal).toUpperCase());
  }
  if (filters.origin_branch_id) {
    sql += ' AND s.origin_branch_id = ?';
    params.push(Number(filters.origin_branch_id));
  }
  if (filters.vendor_id) {
    sql += ' AND s.vendor_id = ?';
    params.push(Number(filters.vendor_id));
  }
  if (filters.status && filters.status !== 'ALL') {
    sql += ' AND s.status = ?';
    params.push(String(filters.status).toUpperCase());
  }
  if (filters.country_code && filters.country_code !== 'ALL') {
    sql += ' AND s.destination_country_code = ?';
    params.push(String(filters.country_code).toUpperCase());
  }
  if (filters.search && String(filters.search).trim()) {
    const q = `%${String(filters.search).trim().toLowerCase()}%`;
    sql += ` AND (
      LOWER(s.intl_awb_number) LIKE ? OR
      LOWER(s.shipper_name) LIKE ? OR
      LOWER(s.receiver_name) LIKE ? OR
      LOWER(s.receiver_phone) LIKE ? OR
      LOWER(s.receiver_city) LIKE ? OR
      LOWER(COALESCE(s.external_awb, '')) LIKE ? OR
      LOWER(COALESCE(c.country_name, '')) LIKE ?
    )`;
    params.push(q, q, q, q, q, q, q);
  }

  const limit = Math.min(300, Math.max(10, Number(filters.limit || 150)));
  sql += ` ORDER BY s.id DESC LIMIT ${limit}`;

  const { results } = await db.prepare(sql).bind(...params).all();
  const list = results || [];

  const summary = {
    total: list.length,
    booked: list.filter((x) => x.status === 'BOOKED' || x.status === 'RECEIVED_AT_HUB').length,
    in_customs_or_transit: list.filter((x) =>
      ['CUSTOMS_CLEARANCE', 'DISPATCHED_INTERNATIONAL', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(x.status)
    ).length,
    delivered: list.filter((x) => x.status === 'DELIVERED').length,
    on_hold_or_returned: list.filter((x) => ['ON_HOLD', 'RETURNED', 'CANCELLED'].includes(x.status)).length,
    total_charge_npr: round2(list.reduce((sum, x) => sum + Number(x.calculated_charge_npr || 0), 0)),
  };

  return { success: true, shipments: list, summary };
}

/**
 * 6. Inspect Single International Shipment + Timeline Events
 */
export async function getIntlShipmentByAwb(db, companyId = 1, awbOrId) {
  await ensureIntlSchema(db);
  const cid = Number(companyId || 1);
  const key = String(awbOrId || '').trim();
  if (!key) throw new Error('AWB number or shipment ID is required.');

  const isNumeric = /^\d+$/.test(key);
  const shipment = await db
    .prepare(
      `SELECT
        s.*,
        c.country_name AS destination_country_name,
        c.zone_code,
        c.estimated_transit_days,
        b.name AS origin_branch_name
       FROM intl_shipments s
       LEFT JOIN intl_countries_and_zones c ON c.country_code = s.destination_country_code
       LEFT JOIN branches b ON b.id = s.origin_branch_id
       WHERE s.company_id = ? AND (${isNumeric ? 's.id = ?' : 'LOWER(s.intl_awb_number) = LOWER(?)'})
       LIMIT 1`
    )
    .bind(cid, isNumeric ? Number(key) : key)
    .first();

  if (!shipment) {
    return { success: false, found: false, error: `International shipment "${key}" not found.` };
  }

  const { results: events } = await db
    .prepare('SELECT * FROM intl_shipment_events WHERE intl_shipment_id = ? ORDER BY id ASC')
    .bind(shipment.id)
    .all();

  return {
    success: true,
    found: true,
    shipment,
    events: events || [],
  };
}

/**
 * 7. Update International Shipment Status & Append Timeline Event (Atomic db.batch())
 */
export async function updateIntlShipmentStatus(db, companyId = 1, awbOrId, body = {}) {
  await ensureIntlSchema(db);
  const cid = Number(companyId || 1);
  const existing = await getIntlShipmentByAwb(db, cid, awbOrId);
  if (!existing.found || !existing.shipment) {
    throw new Error(`International shipment "${awbOrId}" not found.`);
  }

  const s = existing.shipment;
  const nextStatus = String(body.status || s.status)
    .trim()
    .toUpperCase();
  if (!INTL_STATUSES.includes(nextStatus)) {
    throw new Error(`Invalid international status "${nextStatus}". Allowed: ${INTL_STATUSES.join(', ')}`);
  }

  const carrierPartner =
    body.carrier_partner !== undefined ? String(body.carrier_partner || '').trim() || null : s.carrier_partner;
  const externalAwb =
    body.external_awb !== undefined ? String(body.external_awb || '').trim() || null : s.external_awb;
  const locationLabel =
    String(body.location_label || '').trim() ||
    (nextStatus === 'RECEIVED_AT_HUB'
      ? 'KTM International Hub'
      : nextStatus === 'CUSTOMS_CLEARANCE'
      ? 'TIA Customs Clearance'
      : nextStatus === 'DELIVERED'
      ? `${s.receiver_city}, ${s.destination_country_name || s.destination_country_code}`
      : 'International Transit Gateway');
  const remarks =
    String(body.remarks || '').trim() ||
    `Status updated to ${nextStatus.replace(/_/g, ' ')}${carrierPartner ? ` via ${carrierPartner}` : ''}${externalAwb ? ` (Partner AWB: ${externalAwb})` : ''}.`;
  const createdBy = String(body.created_by || 'Super Administrator').trim();

  await db.batch([
    db
      .prepare(
        `UPDATE intl_shipments
         SET status = ?, carrier_partner = ?, external_awb = ?, updated_at = datetime('now')
         WHERE id = ?`
      )
      .bind(nextStatus, carrierPartner, externalAwb, s.id),
    db
      .prepare(
        `INSERT INTO intl_shipment_events (intl_shipment_id, status, location_label, remarks, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, datetime('now'))`
      )
      .bind(s.id, nextStatus, locationLabel, remarks, createdBy),
  ]);

  return await getIntlShipmentByAwb(db, cid, s.intl_awb_number);
}
