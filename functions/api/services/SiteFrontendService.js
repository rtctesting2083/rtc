/**
 * SiteFrontendService.js
 * Admin-Controlled Public Website & Login Page Settings + Safe Public Order Tracking
 * R.T.C. Courier Pvt. Ltd. — Cloudflare Workers + Cloudflare D1 (SQLite)
 */

export const DEFAULT_FRONTEND_SETTINGS = {
  id: 1,
  brand_name: 'R.T.C. Courier Pvt. Ltd.',
  brand_tagline: 'Fast, Reliable & Nationwide Courier & Cargo Network',
  logo_url: null,
  primary_color: '#DC2626',
  secondary_color: '#B91C1C',
  accent_color: '#991B1B',
  surface_bg_color: '#FFFBFB',
  hero_title: 'Track Your Shipment & Manage Deliveries Effortlessly',
  hero_subtitle: 'Real-time parcel tracking across Nepal and international destinations.',
  show_tracking_menu: true,
  show_login_menu: true,
  show_service_highlights: true,
  support_phone: '071-540123 / 9857036839',
  support_email: 'support@rtccourier.com.np',
  office_address: 'Butwal-6, Palpa Road, Rupandehi, Nepal',
  announcement_banner: '',
  updated_by: 'SYSTEM',
  updated_at: null,
};

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

const PUBLIC_STATUS_LABELS = {
  pending: 'Order Booked',
  booked: 'Order Booked',
  pickup_requested: 'Pickup Requested',
  assigned: 'Pickup Assigned',
  pickup_assigned: 'Pickup Assigned',
  picked_up: 'Picked Up',
  received_at_branch: 'Received at Origin Hub',
  received_at_hub: 'Received at Origin Hub',
  at_branch: 'Received at Hub',
  customs_clearance: 'Customs Clearance',
  dispatched_international: 'Dispatched Internationally',
  in_transit: 'In Transit',
  dispatched: 'In Transit',
  arrived_at_destination: 'Arrived at Destination Hub',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  on_hold: 'On Hold',
  failed: 'Delivery Attempted',
  returned: 'Returned to Sender',
  cancelled: 'Cancelled',
};

let _frontendSchemaReady = false;

export async function ensureFrontendSettingsSchema(db) {
  if (_frontendSchemaReady) return;
  try {
    await db.batch([
      db.prepare(
        `CREATE TABLE IF NOT EXISTS site_frontend_settings (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          brand_name TEXT NOT NULL DEFAULT 'R.T.C. Courier Pvt. Ltd.',
          brand_tagline TEXT NOT NULL DEFAULT 'Fast, Reliable & Nationwide Courier & Cargo Network',
          logo_url TEXT,
          primary_color TEXT NOT NULL DEFAULT '#DC2626',
          secondary_color TEXT NOT NULL DEFAULT '#B91C1C',
          accent_color TEXT NOT NULL DEFAULT '#991B1B',
          surface_bg_color TEXT NOT NULL DEFAULT '#FFFBFB',
          hero_title TEXT NOT NULL DEFAULT 'Track Your Shipment & Manage Deliveries Effortlessly',
          hero_subtitle TEXT NOT NULL DEFAULT 'Real-time parcel tracking across Nepal and international destinations.',
          show_tracking_menu INTEGER NOT NULL DEFAULT 1,
          show_login_menu INTEGER NOT NULL DEFAULT 1,
          show_service_highlights INTEGER NOT NULL DEFAULT 1,
          support_phone TEXT DEFAULT '071-540123 / 9857036839',
          support_email TEXT DEFAULT 'support@rtccourier.com.np',
          office_address TEXT DEFAULT 'Butwal-6, Palpa Road, Rupandehi, Nepal',
          announcement_banner TEXT,
          updated_by TEXT DEFAULT 'SYSTEM',
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`
      ),
      db.prepare(
        `INSERT OR IGNORE INTO site_frontend_settings (id, updated_by, updated_at)
         VALUES (1, 'SYSTEM', datetime('now'))`
      ),
    ]);
    _frontendSchemaReady = true;
  } catch (e) {
    console.warn('ensureFrontendSettingsSchema notice:', e?.message || e);
  }
}

function normalizeSettingsRow(row) {
  if (!row) return { ...DEFAULT_FRONTEND_SETTINGS };
  return {
    id: 1,
    brand_name: row.brand_name || DEFAULT_FRONTEND_SETTINGS.brand_name,
    brand_tagline: row.brand_tagline || DEFAULT_FRONTEND_SETTINGS.brand_tagline,
    logo_url: row.logo_url || null,
    primary_color: HEX_COLOR_RE.test(String(row.primary_color || '')) ? row.primary_color : DEFAULT_FRONTEND_SETTINGS.primary_color,
    secondary_color: HEX_COLOR_RE.test(String(row.secondary_color || '')) ? row.secondary_color : DEFAULT_FRONTEND_SETTINGS.secondary_color,
    accent_color: HEX_COLOR_RE.test(String(row.accent_color || '')) ? row.accent_color : DEFAULT_FRONTEND_SETTINGS.accent_color,
    surface_bg_color: HEX_COLOR_RE.test(String(row.surface_bg_color || '')) ? row.surface_bg_color : DEFAULT_FRONTEND_SETTINGS.surface_bg_color,
    hero_title: row.hero_title || DEFAULT_FRONTEND_SETTINGS.hero_title,
    hero_subtitle: row.hero_subtitle || DEFAULT_FRONTEND_SETTINGS.hero_subtitle,
    show_tracking_menu: Number(row.show_tracking_menu ?? 1) === 1,
    show_login_menu: Number(row.show_login_menu ?? 1) === 1,
    show_service_highlights: Number(row.show_service_highlights ?? 1) === 1,
    support_phone: row.support_phone || '',
    support_email: row.support_email || '',
    office_address: row.office_address || '',
    announcement_banner: row.announcement_banner || '',
    updated_by: row.updated_by || 'SYSTEM',
    updated_at: row.updated_at || null,
  };
}

export async function getFrontendSettings(db) {
  await ensureFrontendSettingsSchema(db);
  const row = await db
    .prepare('SELECT * FROM site_frontend_settings WHERE id = 1')
    .first()
    .catch(() => null);
  return normalizeSettingsRow(row);
}

export async function updateFrontendSettings(db, body = {}) {
  await ensureFrontendSettingsSchema(db);
  const current = await getFrontendSettings(db);

  const validateColor = (val, fallback, fieldLabel) => {
    if (val === undefined || val === null || val === '') return fallback;
    const clean = String(val).trim();
    if (!HEX_COLOR_RE.test(clean)) {
      throw new Error(`${fieldLabel} must be a valid 6-digit hex color (e.g., #0F2A5E).`);
    }
    return clean.toUpperCase();
  };

  const clampStr = (val, fallback, maxLen = 250) => {
    if (val === undefined) return fallback;
    if (val === null) return '';
    return String(val).trim().substring(0, maxLen);
  };

  const primaryColor = validateColor(body.primary_color, current.primary_color, 'Primary color');
  const secondaryColor = validateColor(body.secondary_color, current.secondary_color, 'Secondary color');
  const accentColor = validateColor(body.accent_color, current.accent_color, 'Accent color');
  const surfaceBgColor = validateColor(body.surface_bg_color, current.surface_bg_color, 'Surface background color');

  const brandName = clampStr(body.brand_name, current.brand_name, 120) || DEFAULT_FRONTEND_SETTINGS.brand_name;
  const brandTagline = clampStr(body.brand_tagline, current.brand_tagline, 200) || DEFAULT_FRONTEND_SETTINGS.brand_tagline;
  const logoUrl = body.logo_url !== undefined ? (String(body.logo_url || '').trim().substring(0, 500) || null) : current.logo_url;
  const heroTitle = clampStr(body.hero_title, current.hero_title, 180) || DEFAULT_FRONTEND_SETTINGS.hero_title;
  const heroSubtitle = clampStr(body.hero_subtitle, current.hero_subtitle, 320) || DEFAULT_FRONTEND_SETTINGS.hero_subtitle;

  const showTrackingMenu = body.show_tracking_menu !== undefined ? (body.show_tracking_menu ? 1 : 0) : (current.show_tracking_menu ? 1 : 0);
  const showLoginMenu = body.show_login_menu !== undefined ? (body.show_login_menu ? 1 : 0) : (current.show_login_menu ? 1 : 0);
  const showServiceHighlights =
    body.show_service_highlights !== undefined ? (body.show_service_highlights ? 1 : 0) : (current.show_service_highlights ? 1 : 0);

  const supportPhone = clampStr(body.support_phone, current.support_phone, 100);
  const supportEmail = clampStr(body.support_email, current.support_email, 120);
  const officeAddress = clampStr(body.office_address, current.office_address, 220);
  const announcementBanner =
    body.announcement_banner !== undefined
      ? (String(body.announcement_banner || '').trim().substring(0, 260) || null)
      : (current.announcement_banner || null);
  const updatedBy = clampStr(body.updated_by || body.actor, 'Super Administrator', 100) || 'Super Administrator';

  await db
    .prepare(
      `INSERT INTO site_frontend_settings (
        id, brand_name, brand_tagline, logo_url,
        primary_color, secondary_color, accent_color, surface_bg_color,
        hero_title, hero_subtitle,
        show_tracking_menu, show_login_menu, show_service_highlights,
        support_phone, support_email, office_address, announcement_banner,
        updated_by, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(id) DO UPDATE SET
        brand_name = excluded.brand_name,
        brand_tagline = excluded.brand_tagline,
        logo_url = excluded.logo_url,
        primary_color = excluded.primary_color,
        secondary_color = excluded.secondary_color,
        accent_color = excluded.accent_color,
        surface_bg_color = excluded.surface_bg_color,
        hero_title = excluded.hero_title,
        hero_subtitle = excluded.hero_subtitle,
        show_tracking_menu = excluded.show_tracking_menu,
        show_login_menu = excluded.show_login_menu,
        show_service_highlights = excluded.show_service_highlights,
        support_phone = excluded.support_phone,
        support_email = excluded.support_email,
        office_address = excluded.office_address,
        announcement_banner = excluded.announcement_banner,
        updated_by = excluded.updated_by,
        updated_at = datetime('now')`
    )
    .bind(
      brandName,
      brandTagline,
      logoUrl,
      primaryColor,
      secondaryColor,
      accentColor,
      surfaceBgColor,
      heroTitle,
      heroSubtitle,
      showTrackingMenu,
      showLoginMenu,
      showServiceHighlights,
      supportPhone,
      supportEmail,
      officeAddress,
      announcementBanner,
      updatedBy
    )
    .run();

  const saved = await getFrontendSettings(db);
  return {
    success: true,
    settings: saved,
    message: 'Public website & login page settings saved to Cloudflare D1.',
  };
}

function formatPublicStatusLabel(rawStatus, fallbackTitle = '') {
  if (fallbackTitle && String(fallbackTitle).trim()) {
    const t = String(fallbackTitle).trim();
    if (!/3pl|upaya|ncm|third[- ]?party|external/i.test(t)) return t;
  }
  const key = String(rawStatus || 'pending').toLowerCase().trim().replace(/[\s-]+/g, '_');
  if (PUBLIC_STATUS_LABELS[key]) return PUBLIC_STATUS_LABELS[key];
  return key.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function sanitizePublicNote(rawNote, statusCode) {
  const txt = String(rawNote || '').trim();
  if (!txt) return '';
  // Strip any phone numbers, 3PL carrier names, internal IDs, or staff notes
  if (/3pl|third[- ]?party|external courier|external waybill|waybill|upaya|ncm|handover|handed over|commission|wallet/i.test(txt)) {
    const st = String(statusCode || '').toLowerCase();
    if (st.includes('deliver') && !st.includes('out') && !st.includes('fail')) return 'Parcel delivered to recipient.';
    if (st.includes('out')) return 'Parcel is out for delivery.';
    if (st.includes('transit') || st.includes('dispatch')) return 'Parcel is in transit to destination hub.';
    if (st.includes('receive') || st.includes('picked')) return 'Parcel processed at courier hub.';
    return 'Shipment progress updated.';
  }
  // Redact any accidental 9-10 digit phone numbers in remarks
  return txt.replace(/\b(?:\+?977[-\s]?)?(?:9[678]\d{8}|0\d{7,8})\b/g, '********');
}

function cleanBranchCityLabel(branchRow, fallback = 'Origin Hub') {
  if (!branchRow) return fallback;
  const name = String(branchRow.name || '').trim();
  if (name) return name;
  const parts = [branchRow.municipality, branchRow.district].filter(Boolean);
  return parts.length ? parts.join(', ') : fallback;
}

function maskPublicPhone(rawPhone) {
  if (!rawPhone || typeof rawPhone !== 'string') return '';
  const cleaned = rawPhone.trim();
  if (cleaned.length < 8) return cleaned;
  return cleaned.slice(0, 4) + '****' + cleaned.slice(-2);
}

function maskPublicSenderName(rawName) {
  if (!rawName || typeof rawName !== 'string') return '';
  const cleaned = rawName.trim();
  if (!cleaned) return '';
  if (cleaned.includes('****')) return cleaned;
  if (cleaned.length <= 2) return cleaned[0] + '****';
  if (cleaned.length <= 5) return cleaned.slice(0, 2) + '****' + cleaned.slice(-1);
  if (cleaned.length < 8) return cleaned.slice(0, 3) + '****' + cleaned.slice(-2);
  return cleaned.slice(0, 4) + '****' + cleaned.slice(-2);
}

/**
 * Privacy-safe public Order ID / AWB tracking lookup.
 * Supports both domestic (`shipments`) and international (`intl_shipments`) parcels.
 * Strictly strips sender/receiver phone numbers, internal commissions, wallet data, admin notes, and 3PL names.
 */
export async function lookupPublicOrderTracking(db, rawOrderId) {
  const q = String(rawOrderId || '').trim().replace(/^#+/, '');
  if (!q || q.length < 3 || q.length > 80) {
    return {
      found: false,
      status: 400,
      error: 'Please enter a valid Order ID or AWB number (e.g., RTC-20261213-39 or RTC-INTL-2026-00001).',
    };
  }

  // 1. Check International Shipments first if prefix looks international (or fallback later)
  const searchIntl = async () => {
    const intl = await db
      .prepare(
        `SELECT s.id, s.intl_awb_number, s.origin_branch_id, s.destination_country_code,
                s.shipper_name, s.receiver_name, s.receiver_phone,
                s.receiver_city, s.service_tier, s.status, s.created_at, s.updated_at,
                c.country_name, c.estimated_transit_days
         FROM intl_shipments s
         LEFT JOIN intl_countries_and_zones c ON c.country_code = s.destination_country_code
         WHERE LOWER(s.intl_awb_number) = LOWER(?) OR LOWER(COALESCE(s.external_awb, '')) = LOWER(?)
         LIMIT 1`
      )
      .bind(q, q)
      .first()
      .catch(() => null);

    if (!intl) return null;

    const [originBranch, evRes] = await Promise.all([
      intl.origin_branch_id
        ? db.prepare('SELECT name, district, municipality FROM branches WHERE id = ?').bind(intl.origin_branch_id).first().catch(() => null)
        : Promise.resolve(null),
      db
        .prepare(
          `SELECT status, location_label, remarks, created_at
           FROM intl_shipment_events
           WHERE intl_shipment_id = ?
           ORDER BY id ASC`
        )
        .bind(intl.id)
        .all()
        .catch(() => ({ results: [] })),
    ]);

    const events = (evRes?.results || []).map((ev) => ({
      status_code: String(ev.status || 'BOOKED').toLowerCase(),
      status_label: formatPublicStatusLabel(ev.status),
      location_label: ev.location_label || 'International Gateway',
      remarks: sanitizePublicNote(ev.remarks, ev.status),
      event_time: ev.created_at,
    }));

    if (events.length === 0) {
      events.push({
        status_code: String(intl.status || 'booked').toLowerCase(),
        status_label: formatPublicStatusLabel(intl.status),
        location_label: cleanBranchCityLabel(originBranch, 'Kathmandu International Hub'),
        remarks: 'International shipment booked.',
        event_time: intl.created_at,
      });
    }

    const destParts = [intl.receiver_city, intl.country_name || intl.destination_country_code].filter(Boolean);

    return {
      found: true,
      shipment_mode: 'INTERNATIONAL',
      order: {
        order_id: intl.intl_awb_number,
        tracking_number: intl.intl_awb_number,
        shipment_mode: 'INTERNATIONAL',
        status: String(intl.status || 'BOOKED').toLowerCase(),
        status_label: formatPublicStatusLabel(intl.status),
        origin_label: cleanBranchCityLabel(originBranch, 'Kathmandu International Hub'),
        destination_label: destParts.join(', ') || 'International Destination',
        delivery_address: [intl.receiver_address, intl.receiver_city, intl.receiver_postal_code, intl.country_name || intl.destination_country_code]
          .filter(Boolean)
          .join(', ') || destParts.join(', ') || null,
        sender_name_masked: maskPublicSenderName(intl.shipper_name) || null,
        receiver_name: intl.receiver_name || null,
        receiver_phone_masked: maskPublicPhone(intl.receiver_phone) || null,
        service_type: String(intl.service_tier || 'STANDARD_AIR').replace(/_/g, ' '),
        estimated_transit: intl.estimated_transit_days || null,
        created_at: intl.created_at,
        updated_at: intl.updated_at || intl.created_at,
        events,
      },
    };
  };

  if (/^rtc-intl-/i.test(q)) {
    const intlResult = await searchIntl();
    if (intlResult) return intlResult;
  }

  // 2. Check Domestic Shipments (exact tracking_number or vendor_reference_id — never phone search for privacy!)
  const qDash = q.replace(/_/g, '-');
  const qUnder = q.replace(/-/g, '_');
  const ship = await db
    .prepare(
      `SELECT id, tracking_number, vendor_reference_id, customer_id, branch_id, destination_branch_id, current_branch_id,
              sender_name, receiver_name, receiver_phone, delivery_address,
              service_type, order_type, status, tracking_events_json,
              third_party_order_id, created_at, status_updated_at, updated_at, delivered_at
       FROM shipments
       WHERE LOWER(tracking_number) = LOWER(?)
          OR LOWER(tracking_number) = LOWER(?)
          OR LOWER(COALESCE(vendor_reference_id, '')) = LOWER(?)
       ORDER BY id DESC
       LIMIT 1`
    )
    .bind(q, qDash, q)
    .first()
    .catch(() => null);

  if (ship) {
    // Enrich with sanitized live carrier tracking if linked (strips all 3PL names/waybills)
    let enriched = { ...ship, tracking_events: [] };
    if (ship.tracking_events_json) {
      try {
        const parsed = JSON.parse(ship.tracking_events_json);
        if (Array.isArray(parsed)) enriched.tracking_events = parsed;
      } catch {}
    }

    try {
      const upaya = await import('../upayaService.js');
      const [withUpaya] = await upaya.enrichOrdersWithUpayaTracking(db, [enriched], {
        isSingleLookup: true,
        stripThirdParty: true,
        sourceTable: 'shipments',
      });
      if (withUpaya) enriched = withUpaya;
    } catch {}

    const [originBranch, destBranch, currBranch, vendorRow] = await Promise.all([
      ship.branch_id
        ? db.prepare('SELECT name, district, municipality FROM branches WHERE id = ?').bind(ship.branch_id).first().catch(() => null)
        : Promise.resolve(null),
      ship.destination_branch_id
        ? db.prepare('SELECT name, district, municipality FROM branches WHERE id = ?').bind(ship.destination_branch_id).first().catch(() => null)
        : Promise.resolve(null),
      ship.current_branch_id && ship.current_branch_id !== ship.branch_id
        ? db.prepare('SELECT name, district, municipality FROM branches WHERE id = ?').bind(ship.current_branch_id).first().catch(() => null)
        : Promise.resolve(null),
      !ship.sender_name && ship.customer_id
        ? db.prepare('SELECT name, business_name FROM vendors WHERE id = ?').bind(ship.customer_id).first().catch(() => null)
        : Promise.resolve(null),
    ]);

    const resolvedSenderName = ship.sender_name || vendorRow?.business_name || vendorRow?.name || null;

    const originLabel = cleanBranchCityLabel(originBranch, 'Origin Hub');
    const destLabel = cleanBranchCityLabel(destBranch, 'Destination Hub');
    const currentLabel = enriched.live_tracking_hub || cleanBranchCityLabel(currBranch, originLabel);

    const rawList = Array.isArray(enriched.tracking_events) ? enriched.tracking_events : [];
    const events = rawList
      .filter((ev) => {
        if (!ev) return false;
        const notes = String(ev.notes || '');
        const title = String(ev.title || '');
        if (ev.partner || /handover|handed over|3pl|third[- ]?party|upaya|ncm/i.test(title)) return false;
        if (/handover to|handed over to/i.test(notes)) return false;
        return true;
      })
      .map((ev) => {
        const stCode = String(ev.status || 'pending').toLowerCase().trim();
        const locRaw = ev.location && !/^\d+$/.test(String(ev.location).trim()) ? String(ev.location).trim() : '';
        return {
          status_code: stCode,
          status_label: formatPublicStatusLabel(stCode, ev.preserve_title ? ev.title : ''),
          location_label: locRaw || (stCode === 'pending' ? originLabel : currentLabel),
          remarks: sanitizePublicNote(ev.notes, stCode),
          event_time: ev.at || ev.time || ev.created_at || ship.created_at,
        };
      });

    if (events.length === 0) {
      events.push({
        status_code: String(enriched.status || 'pending').toLowerCase(),
        status_label: formatPublicStatusLabel(enriched.status, enriched.live_tracking_status),
        location_label: originLabel,
        remarks: 'Order booked in R.T.C. Courier network.',
        event_time: ship.created_at,
      });
    }

    return {
      found: true,
      shipment_mode: 'DOMESTIC',
      order: {
        order_id: ship.tracking_number,
        tracking_number: ship.tracking_number,
        reference_id: ship.vendor_reference_id || null,
        shipment_mode: 'DOMESTIC',
        status: String(enriched.status || 'pending').toLowerCase(),
        status_label: formatPublicStatusLabel(enriched.status, enriched.live_tracking_status),
        origin_label: originLabel,
        destination_label: destLabel,
        delivery_address: ship.delivery_address || null,
        current_hub: currentLabel,
        sender_name_masked: maskPublicSenderName(resolvedSenderName) || null,
        receiver_name: ship.receiver_name || null,
        receiver_phone_masked: maskPublicPhone(ship.receiver_phone) || null,
        service_type: ship.service_type || ship.order_type || 'Door to Door Delivery',
        created_at: ship.created_at,
        updated_at: enriched.status_updated_at || ship.status_updated_at || ship.updated_at || ship.created_at,
        delivered_at: ship.delivered_at || null,
        events,
      },
    };
  }

  // 3. Fallback: try international if prefix wasn't RTC-INTL-
  if (!/^rtc-intl-/i.test(q)) {
    const intlResult = await searchIntl();
    if (intlResult) return intlResult;
  }

  return {
    found: false,
    status: 404,
    error: `No shipment found for Order ID / AWB "${q}". Please check the tracking number and try again.`,
  };
}

/**
 * Privacy-safe Public Branch Directory (zero passwords, bank details, staff users, or KYC docs).
 */
export async function listPublicBranches(db, { companyId = 1, search = '', province = '', limit = 60 } = {}) {
  const cid = Number(companyId || 1);
  const lim = Math.min(120, Math.max(12, Number(limit || 60)));

  let sql = `
    SELECT id, branch_code, name, tier, province, district, municipality, phone, status
    FROM branches
    WHERE company_id = ?
      AND COALESCE(status, 'active') != 'inactive'
      AND COALESCE(status, 'active') != 'disabled'
  `;
  const params = [cid];

  if (province && province.trim() && province.toLowerCase() !== 'all') {
    sql += ' AND LOWER(COALESCE(province, \'\')) LIKE LOWER(?)';
    params.push(`%${province.trim()}%`);
  }

  if (search && search.trim()) {
    const like = `%${search.trim()}%`;
    sql += ` AND (
      name LIKE ? OR
      COALESCE(branch_code, '') LIKE ? OR
      COALESCE(district, '') LIKE ? OR
      COALESCE(municipality, '') LIKE ? OR
      COALESCE(province, '') LIKE ?
    )`;
    params.push(like, like, like, like, like);
  }

  sql += `
    ORDER BY
      CASE tier
        WHEN 'CENTRAL_OFFICE' THEN 0
        WHEN 'PROVINCE_HUB' THEN 1
        WHEN 'DISTRICT_HUB' THEN 2
        WHEN 'MUNICIPALITY_BRANCH' THEN 3
        ELSE 4
      END ASC,
      name ASC
    LIMIT ?
  `;
  params.push(lim);

  const [listRes, statsRes, provRes] = await Promise.all([
    db.prepare(sql).bind(...params).all().catch(() => ({ results: [] })),
    db
      .prepare(
        `SELECT COUNT(*) AS total_branches, COUNT(DISTINCT NULLIF(TRIM(district), '')) AS total_districts
         FROM branches
         WHERE company_id = ? AND COALESCE(status, 'active') NOT IN ('inactive', 'disabled')`
      )
      .bind(cid)
      .first()
      .catch(() => ({ total_branches: 0, total_districts: 77 })),
    db
      .prepare(
        `SELECT DISTINCT TRIM(province) AS province
         FROM branches
         WHERE company_id = ? AND TRIM(COALESCE(province, '')) != ''
         ORDER BY province ASC`
      )
      .bind(cid)
      .all()
      .catch(() => ({ results: [] })),
  ]);

  return {
    success: true,
    total_branches: Number(statsRes?.total_branches || 0),
    total_districts: Math.max(Number(statsRes?.total_districts || 0), 77),
    provinces: (provRes?.results || []).map((r) => r.province).filter(Boolean),
    branches: listRes?.results || [],
  };
}

/**
 * Public Domestic & International Shipping Rate Reference Data (cached for fast calculator UI).
 */
export async function getPublicShippingRates(db, companyId = 1) {
  const cid = Number(companyId || 1);

  const [settingsRow, zonesRes, svcRes, intlCountriesRes] = await Promise.all([
    db.prepare('SELECT first_weight_kg, default_zone, volumetric_enabled, volumetric_divisor, cod_enabled, cod_percent, cod_minimum, tax_enabled, tax_percent, services FROM delivery_charge_settings WHERE company_id = ?').bind(cid).first().catch(() => null),
    db.prepare('SELECT zone_code, name, color, base_rate, extra_per_kg, places, districts, sort_order FROM shipping_zones WHERE company_id = ? ORDER BY sort_order ASC, id ASC').bind(cid).all().catch(() => ({ results: [] })),
    db.prepare("SELECT id, name, code, delivery_time FROM delivery_service_types WHERE company_id = ? AND COALESCE(status, 'active') = 'active' ORDER BY id ASC").bind(cid).all().catch(() => ({ results: [] })),
    db.prepare('SELECT country_code, country_name, zone_code, service_tier, estimated_transit_days FROM intl_countries_and_zones WHERE company_id = ? AND is_active = 1 ORDER BY country_name ASC').bind(cid).all().catch(() => ({ results: [] })),
  ]);

  const defaultZones = [
    { zone_code: 'A', name: 'Local & Nearby Terai', base_rate: 120, extra_per_kg: 60, places: 'Butwal, Tilottama, Bhairahawa', districts: ['Rupandehi'] },
    { zone_code: 'B', name: 'Major Inter-City Hubs', base_rate: 180, extra_per_kg: 90, places: 'Kathmandu Valley, Pokhara, Chitwan, Nepalgunj', districts: ['Kathmandu', 'Lalitpur', 'Bhaktapur', 'Kaski', 'Chitwan', 'Banke'] },
    { zone_code: 'C', name: 'Other Terai & Inner Terai', base_rate: 215, extra_per_kg: 70, places: 'Dang, Kapilvastu, Biratnagar, Itahari, Birtamod', districts: ['Dang', 'Kapilvastu', 'Nawalpur', 'Parasi', 'Morang', 'Sunsari', 'Jhapa', 'Bardiya', 'Kailali', 'Kanchanpur', 'Parsa', 'Bara', 'Rautahat', 'Sarlahi', 'Mahottari', 'Dhanusha', 'Siraha', 'Saptari', 'Makwanpur', 'Udayapur'] },
    { zone_code: 'D', name: 'Hill Districts', base_rate: 300, extra_per_kg: 80, places: 'Gulmi, Arghakhanchi, Palpa, Syangja, Baglung, Surkhet', districts: ['Gulmi', 'Arghakhanchi', 'Syangja', 'Baglung', 'Pyuthan', 'Rolpa', 'Gorkha', 'Palpa', 'Tanahun', 'Lamjung', 'Parbat', 'Myagdi', 'Salyan', 'Surkhet', 'Dailekh', 'Kavrepalanchok', 'Nuwakot', 'Dhading', 'Ilam', 'Dhankuta'] },
    { zone_code: 'E', name: 'Remote Mountain & High-Hill', base_rate: 500, extra_per_kg: 100, places: 'Humla, Jumla, Mugu, Dolpa, Mustang, Manang', districts: ['Humla', 'Jumla', 'Mugu', 'Dolpa', 'Bajura', 'Kalikot', 'Jajarkot', 'Bajhang', 'Darchula', 'Achham', 'Mustang', 'Manang'] },
  ];

  const zones = (zonesRes?.results || []).length > 0
    ? zonesRes.results.map((z) => {
        let districts = [];
        try { districts = JSON.parse(z.districts || '[]'); } catch {}
        return {
          zone_code: z.zone_code,
          name: z.name,
          base_rate: Number(z.base_rate || 150),
          extra_per_kg: Number(z.extra_per_kg || 70),
          places: z.places || '',
          districts: Array.isArray(districts) ? districts : [],
        };
      })
    : defaultZones;

  let savedServices = [
    { id: 1, name: 'Standard', surcharge_percent: 0 },
    { id: 2, name: 'Express', surcharge_percent: 30 },
  ];
  if (settingsRow?.services) {
    try {
      const parsed = JSON.parse(settingsRow.services);
      if (Array.isArray(parsed) && parsed.length > 0) savedServices = parsed;
    } catch {}
  }

  const dbServices = svcRes?.results || [];
  const services = dbServices.length > 0
    ? dbServices.map((st) => {
        const match = savedServices.find((s) => s.id === st.id || String(s.name || '').toLowerCase() === String(st.name || '').toLowerCase());
        const defSur = /same\s*day/i.test(st.name || '') ? 50 : /express/i.test(st.name || '') ? 30 : 0;
        return {
          id: st.id,
          name: st.name,
          delivery_time: st.delivery_time || '',
          surcharge_percent: match?.surcharge_percent !== undefined ? Number(match.surcharge_percent) : defSur,
        };
      })
    : savedServices;

  return {
    success: true,
    domestic: {
      first_weight_kg: Number(settingsRow?.first_weight_kg || 2),
      default_zone: settingsRow?.default_zone || 'C',
      volumetric_enabled: settingsRow ? Number(settingsRow.volumetric_enabled) === 1 : true,
      volumetric_divisor: Number(settingsRow?.volumetric_divisor || 5000),
      cod_enabled: settingsRow ? Number(settingsRow.cod_enabled) === 1 : false,
      cod_percent: Number(settingsRow?.cod_percent || 1.5),
      cod_minimum: Number(settingsRow?.cod_minimum || 30),
      tax_enabled: settingsRow ? Number(settingsRow.tax_enabled ?? 1) === 1 : false,
      tax_percent: Number(settingsRow?.tax_percent ?? 13),
      zones,
      services,
    },
    international_countries: intlCountriesRes?.results || [],
  };
}
