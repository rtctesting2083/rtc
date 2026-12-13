/**
 * ShipmentInspectionService.js
 * Unified Admin Shipment Comments Management, Shipment Details View & Tracking View Engine
 * R.T.C. Courier Pvt. Ltd. — Cloudflare Workers + Cloudflare D1 (SQLite)
 */

const VALID_AUTHOR_ROLES = new Set(['ADMIN', 'BRANCH', 'VENDOR', 'RIDER', 'SYSTEM', 'EXTERNAL_3PL']);
const VALID_VISIBILITIES = new Set(['INTERNAL_ADMIN', 'SHARED_PORTAL', 'EXTERNAL_3PL_SYNC']);
const VALID_COMMENT_TYPES = new Set([
  'GENERAL',
  'DELIVERY_INSTRUCTION',
  'ADDRESS_ISSUE',
  'COD_QUERY',
  'RETURN_FOLLOWUP',
  'ESCALATION',
]);
const VALID_EVENT_SOURCES = new Set(['INTERNAL', 'RIDER_APP', 'WEBHOOK', 'API_SYNC', 'ADMIN']);

const STATUS_LABELS = {
  pending: 'Pending',
  pickup_requested: 'Pickup Requested',
  assigned: 'Pickup Assigned',
  pickup_assigned: 'Pickup Assigned',
  picked_up: 'Picked Up by Rider',
  received_at_branch: 'Received At Hub',
  received_at_hub: 'Received At Hub',
  at_branch: 'Received At Hub',
  in_transit: 'In Transit',
  dispatched: 'Dispatched (In Transit)',
  arrived_at_destination: 'Arrived At Destination Hub',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  failed: 'Delivery Failed',
  returned: 'Returned',
  cancelled: 'Cancelled',
};

function formatStatusLabel(code, fallbackTitle = '') {
  if (fallbackTitle && String(fallbackTitle).trim()) return String(fallbackTitle).trim();
  const key = String(code || 'pending').toLowerCase().trim();
  if (STATUS_LABELS[key]) return STATUS_LABELS[key];
  return key
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function normalizeAuthorRole(rawRole, externalSource = '') {
  const ext = String(externalSource || '').toLowerCase();
  if (ext.includes('upaya') || ext.includes('3pl') || ext.includes('ncm')) return 'EXTERNAL_3PL';
  const r = String(rawRole || 'ADMIN').toUpperCase().trim();
  if (VALID_AUTHOR_ROLES.has(r)) return r;
  if (r === 'CUSTOMER' || r === 'MERCHANT') return 'VENDOR';
  if (r === 'COURIER') return 'RIDER';
  if (r === 'COMPANY' || r === 'STAFF') return 'ADMIN';
  return 'ADMIN';
}

function normalizeVisibility(rawVis, syncTo3pl = false) {
  if (syncTo3pl) return 'EXTERNAL_3PL_SYNC';
  const v = String(rawVis || 'SHARED_PORTAL').toUpperCase().trim();
  return VALID_VISIBILITIES.has(v) ? v : 'SHARED_PORTAL';
}

function normalizeCommentType(rawType) {
  const t = String(rawType || 'GENERAL').toUpperCase().trim();
  return VALID_COMMENT_TYPES.has(t) ? t : 'GENERAL';
}

function normalizeEventSource(rawSource) {
  const s = String(rawSource || 'INTERNAL').toUpperCase().trim();
  if (VALID_EVENT_SOURCES.has(s)) return s;
  if (s.includes('CARRIER') || s.includes('UPAYA') || s.includes('SYNC')) return 'API_SYNC';
  if (s.includes('WEBHOOK')) return 'WEBHOOK';
  if (s.includes('RIDER')) return 'RIDER_APP';
  if (s.includes('ADMIN')) return 'ADMIN';
  return 'INTERNAL';
}

function parseJsonSafe(str, fallback = null) {
  if (!str) return fallback;
  if (typeof str === 'object') return str;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

let _inspectionSchemaReady = false;
let _lastLegacyBackfillMs = 0;

/**
 * Ensures shipment_comments & shipment_tracking_events exist and backfills any new legacy order_comments.
 * Memoized per isolate to avoid running DDL on every request; legacy backfill throttled to 30s.
 */
export async function ensureShipmentInspectionSchema(db) {
  try {
    if (!_inspectionSchemaReady) {
      await db.batch([
        db.prepare(
          `CREATE TABLE IF NOT EXISTS shipment_comments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            company_id INTEGER NOT NULL DEFAULT 1,
            shipment_id TEXT NOT NULL,
            tracking_code TEXT,
            author_role TEXT NOT NULL DEFAULT 'ADMIN',
            author_id TEXT,
            author_name TEXT NOT NULL,
            visibility TEXT NOT NULL DEFAULT 'SHARED_PORTAL',
            comment_type TEXT NOT NULL DEFAULT 'GENERAL',
            message TEXT NOT NULL,
            is_pinned INTEGER NOT NULL DEFAULT 0,
            is_resolved INTEGER NOT NULL DEFAULT 0,
            resolved_by TEXT,
            resolved_at TEXT,
            is_deleted INTEGER NOT NULL DEFAULT 0,
            deleted_by TEXT,
            deleted_at TEXT,
            synced_to_3pl INTEGER NOT NULL DEFAULT 0,
            external_source TEXT,
            legacy_order_comment_id INTEGER UNIQUE,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT
          )`
        ),
        db.prepare(
          `CREATE TABLE IF NOT EXISTS shipment_tracking_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            company_id INTEGER NOT NULL DEFAULT 1,
            shipment_id TEXT NOT NULL,
            tracking_code TEXT,
            status_code TEXT NOT NULL,
            status_label TEXT NOT NULL,
            hub_or_location TEXT,
            actor_name TEXT,
            remarks TEXT,
            source TEXT NOT NULL DEFAULT 'INTERNAL',
            event_time TEXT NOT NULL DEFAULT (datetime('now')),
            event_fingerprint TEXT UNIQUE
          )`
        ),
      ]);
      _inspectionSchemaReady = true;
    }

    const nowMs = Date.now();
    if (nowMs - _lastLegacyBackfillMs < 30000) return;
    _lastLegacyBackfillMs = nowMs;

    // Non-destructive sync of any new rows written to legacy order_comments (e.g. from Vendor/Branch/Upaya)
    await db
      .prepare(
        `INSERT OR IGNORE INTO shipment_comments (
          company_id, shipment_id, tracking_code, author_role, author_id, author_name,
          visibility, comment_type, message, is_pinned, is_resolved, synced_to_3pl,
          external_source, legacy_order_comment_id, created_at
        )
        SELECT
          COALESCE(oc.company_id, 1),
          COALESCE(CAST(oc.shipment_id AS TEXT), oc.tracking_number),
          oc.tracking_number,
          CASE
            WHEN LOWER(COALESCE(oc.external_source, '')) LIKE '%upaya%' OR LOWER(COALESCE(oc.external_source, '')) LIKE '%3pl%' THEN 'EXTERNAL_3PL'
            WHEN UPPER(COALESCE(oc.author_type, '')) IN ('ADMIN', 'BRANCH', 'VENDOR', 'RIDER', 'SYSTEM', 'EXTERNAL_3PL') THEN UPPER(oc.author_type)
            ELSE 'ADMIN'
          END,
          CASE WHEN oc.author_id IS NOT NULL THEN CAST(oc.author_id AS TEXT) ELSE NULL END,
          COALESCE(NULLIF(TRIM(oc.author_name), ''), 'Staff'),
          CASE
            WHEN LOWER(COALESCE(oc.external_source, '')) LIKE '%upaya%' THEN 'EXTERNAL_3PL_SYNC'
            ELSE 'SHARED_PORTAL'
          END,
          'GENERAL',
          oc.comment,
          0,
          0,
          CASE WHEN LOWER(COALESCE(oc.external_source, '')) LIKE '%upaya%' THEN 1 ELSE 0 END,
          oc.external_source,
          oc.id,
          COALESCE(oc.created_at, datetime('now'))
        FROM order_comments oc
        WHERE oc.comment IS NOT NULL AND TRIM(oc.comment) != ''`
      )
      .run()
      .catch(() => {});
  } catch (e) {
    console.warn('ensureShipmentInspectionSchema notice:', e?.message || e);
  }
}

/**
 * Resolve a shipment row by numeric id, internal tracking_number, or 3PL tracking_code.
 */
export async function resolveShipmentRow(db, shipmentIdOrCode, companyId = null) {
  const key = String(shipmentIdOrCode || '').trim();
  if (!key) return null;

  let row = null;
  if (/^\d+$/.test(key)) {
    row = await db
      .prepare('SELECT * FROM shipments WHERE id = ? LIMIT 1')
      .bind(Number(key))
      .first()
      .catch(() => null);
  }
  if (!row) {
    row = await db
      .prepare('SELECT * FROM shipments WHERE tracking_number = ? OR third_party_order_id = ? ORDER BY id DESC LIMIT 1')
      .bind(key, key)
      .first()
      .catch(() => null);
  }
  if (!row && companyId) {
    row = await db
      .prepare('SELECT * FROM shipments WHERE company_id = ? AND (vendor_reference_id = ? OR tracking_number LIKE ?) ORDER BY id DESC LIMIT 1')
      .bind(Number(companyId), key, `%${key}%`)
      .first()
      .catch(() => null);
  }
  return row;
}

/**
 * 1. GET /api/admin/shipments/comments
 * Lists all operational comments across all shipments with rich filters & summary counts.
 */
export async function listAdminShipmentComments(db, params = {}) {
  await ensureShipmentInspectionSchema(db);
  const companyId = Number(params.company_id || 1);

  const shipmentIdFilter = String(params.shipment_id || '').trim();
  const trackingCodeFilter = String(params.tracking_code || '').trim();
  const authorRoleFilter = String(params.author_role || '').trim().toUpperCase();
  const commentTypeFilter = String(params.comment_type || '').trim().toUpperCase();
  const visibilityFilter = String(params.visibility || '').trim().toUpperCase();
  const isResolvedFilter = params.is_resolved;
  const isPinnedFilter = params.is_pinned;
  const searchQ = String(params.q || '').trim().toLowerCase();
  const limit = Math.min(300, Math.max(1, Number(params.limit || 150)));

  const { results: rawRows } = await db
    .prepare(
      `SELECT
        sc.*,
        s.id AS resolved_shipment_id,
        s.tracking_number AS shipment_tracking_number,
        s.vendor_reference_id,
        s.status AS shipment_status,
        s.receiver_name,
        s.receiver_phone,
        s.sender_name,
        s.sender_phone,
        s.delivery_address,
        s.cod_amount,
        s.delivery_fee,
        s.third_party_courier_name,
        s.third_party_order_id,
        ob.name AS origin_branch_name,
        db_b.name AS destination_branch_name
       FROM shipment_comments sc
       LEFT JOIN shipments s
         ON (CAST(s.id AS TEXT) = sc.shipment_id OR (sc.tracking_code IS NOT NULL AND (s.tracking_number = sc.tracking_code OR s.third_party_order_id = sc.tracking_code)))
       LEFT JOIN branches ob ON ob.id = s.branch_id
       LEFT JOIN branches db_b ON db_b.id = s.destination_branch_id
       WHERE sc.company_id = ? AND COALESCE(sc.is_deleted, 0) = 0
       ORDER BY sc.is_pinned DESC, sc.is_resolved ASC, sc.created_at DESC, sc.id DESC
       LIMIT 500`
    )
    .bind(companyId)
    .all()
    .catch(() => ({ results: [] }));

  const allActive = (rawRows || []).map((r) => ({
    id: r.id,
    company_id: r.company_id,
    shipment_id: r.resolved_shipment_id ? String(r.resolved_shipment_id) : String(r.shipment_id || ''),
    tracking_code: r.shipment_tracking_number || r.tracking_code || '',
    third_party_order_id: r.third_party_order_id || null,
    third_party_courier_name: r.third_party_courier_name || null,
    vendor_reference_id: r.vendor_reference_id || null,
    author_role: r.author_role,
    author_id: r.author_id,
    author_name: r.author_name,
    visibility: r.visibility,
    comment_type: r.comment_type,
    message: r.message,
    is_pinned: Boolean(r.is_pinned),
    is_resolved: Boolean(r.is_resolved),
    resolved_by: r.resolved_by || null,
    resolved_at: r.resolved_at || null,
    synced_to_3pl: Boolean(r.synced_to_3pl),
    external_source: r.external_source || null,
    created_at: r.created_at,
    updated_at: r.updated_at || null,
    shipment_meta: r.resolved_shipment_id
      ? {
          id: r.resolved_shipment_id,
          tracking_number: r.shipment_tracking_number,
          status: r.shipment_status,
          status_label: formatStatusLabel(r.shipment_status),
          receiver_name: r.receiver_name || '',
          receiver_phone: r.receiver_phone || '',
          sender_name: r.sender_name || '',
          delivery_address: r.delivery_address || '',
          cod_amount: Number(r.cod_amount || 0),
          delivery_fee: Number(r.delivery_fee || 0),
          origin_branch_name: r.origin_branch_name || '',
          destination_branch_name: r.destination_branch_name || '',
        }
      : null,
  }));

  // Summary counts over the whole company active comments (or scoped shipment if shipment_id/tracking_code passed)
  const summaryBase = allActive.filter((c) => {
    if (shipmentIdFilter && String(c.shipment_id) !== shipmentIdFilter && String(c.tracking_code) !== shipmentIdFilter) {
      return false;
    }
    if (
      trackingCodeFilter &&
      String(c.tracking_code || '').toLowerCase() !== trackingCodeFilter.toLowerCase() &&
      String(c.third_party_order_id || '').toLowerCase() !== trackingCodeFilter.toLowerCase()
    ) {
      return false;
    }
    return true;
  });

  const summary = {
    total: summaryBase.length,
    unresolved: summaryBase.filter((c) => !c.is_resolved).length,
    resolved: summaryBase.filter((c) => c.is_resolved).length,
    pinned: summaryBase.filter((c) => c.is_pinned).length,
    escalations: summaryBase.filter((c) => c.comment_type === 'ESCALATION' && !c.is_resolved).length,
    issue_flags: summaryBase.filter((c) =>
      ['ADDRESS_ISSUE', 'COD_QUERY', 'RETURN_FOLLOWUP', 'ESCALATION'].includes(c.comment_type)
    ).length,
    internal_only: summaryBase.filter((c) => c.visibility === 'INTERNAL_ADMIN').length,
    synced_3pl: summaryBase.filter((c) => c.synced_to_3pl || c.visibility === 'EXTERNAL_3PL_SYNC').length,
  };

  const filtered = summaryBase.filter((c) => {
    if (authorRoleFilter && authorRoleFilter !== 'ALL' && c.author_role !== authorRoleFilter) return false;
    if (commentTypeFilter && commentTypeFilter !== 'ALL') {
      if (commentTypeFilter === 'ISSUES') {
        if (!['ADDRESS_ISSUE', 'COD_QUERY', 'RETURN_FOLLOWUP', 'ESCALATION'].includes(c.comment_type)) return false;
      } else if (c.comment_type !== commentTypeFilter) {
        return false;
      }
    }
    if (visibilityFilter && visibilityFilter !== 'ALL' && c.visibility !== visibilityFilter) return false;
    if (isResolvedFilter !== undefined && isResolvedFilter !== null && String(isResolvedFilter) !== '' && String(isResolvedFilter).toUpperCase() !== 'ALL') {
      const wantResolved = String(isResolvedFilter) === '1' || String(isResolvedFilter).toLowerCase() === 'true';
      if (c.is_resolved !== wantResolved) return false;
    }
    if (isPinnedFilter !== undefined && isPinnedFilter !== null && String(isPinnedFilter) !== '' && String(isPinnedFilter).toUpperCase() !== 'ALL') {
      const wantPinned = String(isPinnedFilter) === '1' || String(isPinnedFilter).toLowerCase() === 'true';
      if (c.is_pinned !== wantPinned) return false;
    }
    if (searchQ) {
      const hay = [
        c.tracking_code,
        c.third_party_order_id,
        c.vendor_reference_id,
        c.shipment_id,
        c.author_name,
        c.message,
        c.comment_type,
        c.shipment_meta?.receiver_name,
        c.shipment_meta?.receiver_phone,
        c.shipment_meta?.sender_name,
        c.shipment_meta?.destination_branch_name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(searchQ)) return false;
    }
    return true;
  });

  return {
    success: true,
    summary,
    count: filtered.length,
    comments: filtered.slice(0, limit),
  };
}

/**
 * 2. POST /api/shipments/:shipmentId/comments
 * Appends a comment atomically via db.batch() without overwriting historical timeline or comments.
 * Mirrors SHARED_PORTAL / EXTERNAL_3PL_SYNC comments into legacy order_comments for backwards compatibility,
 * and optionally forwards to linked 3PL (Upaya) when sync_to_3pl is enabled.
 */
export async function createShipmentComment(db, shipmentIdOrCode, body = {}) {
  await ensureShipmentInspectionSchema(db);
  const companyId = Number(body.company_id || 1);
  const message = String(body.message || body.comment || body.text || '').trim();
  if (!message) {
    throw new Error('Comment message cannot be empty.');
  }

  const shipRow = await resolveShipmentRow(db, shipmentIdOrCode || body.shipment_id || body.tracking_code || body.tracking_number, companyId);
  const resolvedShipId = shipRow?.id ? String(shipRow.id) : String(shipmentIdOrCode || body.shipment_id || body.tracking_code || '').trim();
  const resolvedTracking = shipRow?.tracking_number || String(body.tracking_code || body.tracking_number || '').trim() || resolvedShipId;

  if (!resolvedShipId && !resolvedTracking) {
    throw new Error('Valid shipment_id or tracking_code is required.');
  }

  const authorRole = normalizeAuthorRole(body.author_role || body.author_type || 'ADMIN', body.external_source);
  const authorId = body.author_id !== undefined && body.author_id !== null ? String(body.author_id) : null;
  const authorName = String(body.author_name || 'RTC Admin').trim() || 'RTC Admin';
  const syncTo3pl = Boolean(body.sync_to_3pl);
  const visibility = normalizeVisibility(body.visibility, syncTo3pl);
  const commentType = normalizeCommentType(body.comment_type);
  const isPinned = body.is_pinned ? 1 : 0;

  let legacyCommentId = null;
  // Mirror non-internal comments to legacy order_comments so Branch/Vendor existing modals stay 100% synced
  if (visibility !== 'INTERNAL_ADMIN') {
    try {
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS order_comments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            shipment_id INTEGER,
            tracking_number TEXT NOT NULL,
            company_id INTEGER DEFAULT 1,
            author_type TEXT NOT NULL,
            author_id INTEGER,
            author_name TEXT NOT NULL,
            comment TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            created_at_formatted TEXT,
            external_source TEXT
          )`
        )
        .run();

      const legacyRole = authorRole === 'EXTERNAL_3PL' ? 'admin' : authorRole.toLowerCase();
      const legRes = await db
        .prepare(
          `INSERT INTO order_comments (
            shipment_id, tracking_number, company_id, author_type, author_id, author_name, comment, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))`
        )
        .bind(
          shipRow?.id || (/^\d+$/.test(resolvedShipId) ? Number(resolvedShipId) : null),
          resolvedTracking,
          companyId,
          legacyRole,
          authorId && /^\d+$/.test(authorId) ? Number(authorId) : null,
          authorName,
          message
        )
        .run();
      legacyCommentId = legRes?.meta?.last_row_id || null;
    } catch (e) {
      console.warn('Legacy order_comments mirror notice:', e?.message || e);
    }
  }

  // Forward to linked Upaya 3PL if requested (or when visibility is EXTERNAL_3PL_SYNC)
  let forwarded3pl = false;
  let thirdPartySyncNote = null;
  if (syncTo3pl || visibility === 'EXTERNAL_3PL_SYNC') {
    try {
      const upaya = await import('../upayaService.js');
      const fwdRes = await upaya.forwardCommentToUpayaIfLinked(db, {
        trackingNumber: resolvedTracking,
        shipmentId: shipRow?.id || resolvedShipId,
        comment: message,
      });
      if (fwdRes && !fwdRes.skipped) {
        forwarded3pl = true;
        thirdPartySyncNote = 'Comment forwarded to Upaya 3PL.';
      } else {
        thirdPartySyncNote = fwdRes?.reason || 'No active Upaya 3PL link found; saved locally in D1.';
      }
    } catch (err3pl) {
      thirdPartySyncNote = `3PL sync warning: ${err3pl?.message || 'failed'}`;
    }
  }

  const batchStmts = [
    db
      .prepare(
        `INSERT INTO shipment_comments (
          company_id, shipment_id, tracking_code, author_role, author_id, author_name,
          visibility, comment_type, message, is_pinned, is_resolved, synced_to_3pl,
          external_source, legacy_order_comment_id, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, datetime('now'))`
      )
      .bind(
        companyId,
        resolvedShipId,
        resolvedTracking,
        authorRole,
        authorId,
        authorName,
        visibility,
        commentType,
        message,
        isPinned,
        forwarded3pl ? 1 : 0,
        forwarded3pl ? 'upaya_outbound' : body.external_source || null,
        legacyCommentId
      ),
  ];

  // Append an immutable audit tracking note when it's an ESCALATION (non-destructive)
  if (commentType === 'ESCALATION' && shipRow?.id) {
    batchStmts.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO shipment_tracking_events (
            company_id, shipment_id, tracking_code, status_code, status_label,
            hub_or_location, actor_name, remarks, source, event_time, event_fingerprint
          ) VALUES (?, ?, ?, ?, 'Escalation Logged', ?, ?, ?, 'ADMIN', datetime('now'), ?)`
        )
        .bind(
          companyId,
          String(shipRow.id),
          resolvedTracking,
          String(shipRow.status || 'in_transit'),
          shipRow.destination_hub || null,
          authorName,
          message,
          `ESC:${shipRow.id}:${Date.now()}:${Math.random().toString(36).slice(2, 7)}`
        )
    );
  }

  const batchRes = await db.batch(batchStmts);
  const insertedId = batchRes?.[0]?.meta?.last_row_id || null;
  const created = insertedId
    ? await db.prepare('SELECT * FROM shipment_comments WHERE id = ?').bind(insertedId).first().catch(() => null)
    : null;

  return {
    success: true,
    comment: created
      ? {
          ...created,
          is_pinned: Boolean(created.is_pinned),
          is_resolved: Boolean(created.is_resolved),
          synced_to_3pl: Boolean(created.synced_to_3pl),
        }
      : {
          id: insertedId,
          shipment_id: resolvedShipId,
          tracking_code: resolvedTracking,
          author_role: authorRole,
          author_name: authorName,
          visibility,
          comment_type: commentType,
          message,
          is_pinned: Boolean(isPinned),
          is_resolved: false,
          synced_to_3pl: forwarded3pl,
        },
    synced_to_3pl: forwarded3pl,
    third_party_note: thirdPartySyncNote,
  };
}

/**
 * 3. PATCH /api/admin/shipments/comments/:commentId
 */
export async function updateAdminShipmentComment(db, commentId, body = {}) {
  await ensureShipmentInspectionSchema(db);
  const cId = Number(commentId);
  if (!cId) throw new Error('Valid commentId is required.');

  const existing = await db
    .prepare('SELECT * FROM shipment_comments WHERE id = ? AND COALESCE(is_deleted, 0) = 0')
    .bind(cId)
    .first();
  if (!existing) throw new Error(`Comment #${cId} not found.`);

  const nextMessage = body.message !== undefined ? String(body.message).trim() : existing.message;
  if (!nextMessage) throw new Error('Comment message cannot be empty.');

  const nextPinned = body.is_pinned !== undefined ? (body.is_pinned ? 1 : 0) : existing.is_pinned;
  const nextResolved = body.is_resolved !== undefined ? (body.is_resolved ? 1 : 0) : existing.is_resolved;
  const nextVisibility = body.visibility !== undefined ? normalizeVisibility(body.visibility) : existing.visibility;
  const nextType = body.comment_type !== undefined ? normalizeCommentType(body.comment_type) : existing.comment_type;

  const actor = String(body.resolved_by || body.updated_by || body.actor || 'Admin').trim();
  const resolvedBy = nextResolved ? (existing.is_resolved ? existing.resolved_by || actor : actor) : null;
  const resolvedAt = nextResolved ? (existing.is_resolved ? existing.resolved_at || new Date().toISOString() : new Date().toISOString()) : null;

  const stmts = [
    db
      .prepare(
        `UPDATE shipment_comments
         SET message = ?, visibility = ?, comment_type = ?, is_pinned = ?,
             is_resolved = ?, resolved_by = ?, resolved_at = ?, updated_at = datetime('now')
         WHERE id = ?`
      )
      .bind(nextMessage, nextVisibility, nextType, nextPinned, nextResolved, resolvedBy, resolvedAt, cId),
  ];

  if (existing.legacy_order_comment_id && nextMessage !== existing.message) {
    stmts.push(
      db
        .prepare('UPDATE order_comments SET comment = ? WHERE id = ?')
        .bind(nextMessage, existing.legacy_order_comment_id)
    );
  }

  await db.batch(stmts);
  const updated = await db.prepare('SELECT * FROM shipment_comments WHERE id = ?').bind(cId).first();

  return {
    success: true,
    comment: {
      ...updated,
      is_pinned: Boolean(updated.is_pinned),
      is_resolved: Boolean(updated.is_resolved),
      synced_to_3pl: Boolean(updated.synced_to_3pl),
    },
  };
}

/**
 * 4. DELETE /api/admin/shipments/comments/:commentId (Soft-delete with audit metadata)
 */
export async function deleteAdminShipmentComment(db, commentId, actor = 'Admin') {
  await ensureShipmentInspectionSchema(db);
  const cId = Number(commentId);
  if (!cId) throw new Error('Valid commentId is required.');

  const existing = await db.prepare('SELECT * FROM shipment_comments WHERE id = ?').bind(cId).first();
  if (!existing) throw new Error(`Comment #${cId} not found.`);

  const stmts = [
    db
      .prepare(
        `UPDATE shipment_comments
         SET is_deleted = 1, deleted_by = ?, deleted_at = datetime('now'), updated_at = datetime('now')
         WHERE id = ?`
      )
      .bind(String(actor || 'Admin'), cId),
  ];

  if (existing.legacy_order_comment_id) {
    stmts.push(
      db.prepare('DELETE FROM order_comments WHERE id = ?').bind(existing.legacy_order_comment_id)
    );
  }

  await db.batch(stmts);
  return { success: true, id: cId, soft_deleted: true };
}

/**
 * Helper: Mirror tracking events from shipments.tracking_events_json & live Upaya into shipment_tracking_events idempotently.
 */
async function syncAndGetShipmentTrackingEvents(db, shipRow, { refreshLive3pl = true } = {}) {
  await ensureShipmentInspectionSchema(db);
  const companyId = Number(shipRow.company_id || 1);
  const shipIdStr = String(shipRow.id);
  const trk = shipRow.tracking_number || shipIdStr;

  let live3pl = null;
  let upayaLink = null;
  try {
    const upaya = await import('../upayaService.js');
    live3pl = await upaya.getVendorSafeUpayaTracking(db, {
      trackingNumber: trk,
      shipmentId: shipRow.id,
      refreshLive: refreshLive3pl,
      existingEvents: parseJsonSafe(shipRow.tracking_events_json, []),
    });
    upayaLink = await db
      .prepare('SELECT * FROM upaya_shipment_links WHERE internal_shipment_id = ? OR order_reference_id = ? OR tracking_code = ? ORDER BY id DESC LIMIT 1')
      .bind(shipIdStr, trk.replace(/-/g, '_'), shipRow.third_party_order_id || '__NONE__')
      .first()
      .catch(() => null);
  } catch (e) {
    console.warn('3PL tracking lookup notice:', e?.message || e);
  }

  const rawEvents = Array.isArray(live3pl?.events) && live3pl.events.length > 0
    ? live3pl.events
    : parseJsonSafe(shipRow.tracking_events_json, []);

  // Idempotently append any missing events into shipment_tracking_events via db.batch()
  const insertStmts = [];
  for (const ev of Array.isArray(rawEvents) ? rawEvents : []) {
    if (!ev) continue;
    const statusCode = String(ev.status || shipRow.status || 'pending').toLowerCase().trim();
    const statusLabel = formatStatusLabel(statusCode, ev.title);
    const hub = String(ev.location || ev.hub_or_location || '').trim() || null;
    const actor = String(ev.actor_name || ev.by || (ev.source === 'carrier_tracking' ? '3PL Carrier' : 'RTC Operations')).trim();
    const remarks = String(ev.notes || ev.remarks || '').trim() || null;
    const source = normalizeEventSource(ev.source || (ev.partner ? 'API_SYNC' : 'INTERNAL'));
    const evTime = String(ev.at || ev.event_time || ev.time || shipRow.created_at || new Date().toISOString()).trim();
    const fp = `${shipIdStr}|${statusCode}|${statusLabel.toLowerCase()}|${evTime.slice(0, 19)}|${(hub || '').toLowerCase()}`;

    insertStmts.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO shipment_tracking_events (
            company_id, shipment_id, tracking_code, status_code, status_label,
            hub_or_location, actor_name, remarks, source, event_time, event_fingerprint
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(companyId, shipIdStr, trk, statusCode, statusLabel, hub, actor, remarks, source, evTime, fp)
    );
  }

  // Ensure at least an initial BOOKED event exists if shipment has no events at all
  if (insertStmts.length === 0) {
    const bookedAt = shipRow.created_at || new Date().toISOString();
    insertStmts.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO shipment_tracking_events (
            company_id, shipment_id, tracking_code, status_code, status_label,
            hub_or_location, actor_name, remarks, source, event_time, event_fingerprint
          ) VALUES (?, ?, ?, 'pending', 'Order Booked', NULL, 'RTC System', 'Shipment created in Cloudflare D1.', 'INTERNAL', ?, ?)`
        )
        .bind(companyId, shipIdStr, trk, bookedAt, `${shipIdStr}|pending|order booked|${String(bookedAt).slice(0, 19)}|`)
    );
  }

  if (insertStmts.length > 0) {
    try {
      await db.batch(insertStmts);
    } catch (e) {
      console.warn('Tracking event batch insert notice:', e?.message || e);
    }
  }

  const { results: storedEvents } = await db
    .prepare(
      `SELECT * FROM shipment_tracking_events
       WHERE shipment_id = ? OR tracking_code = ?
       ORDER BY event_time ASC, id ASC`
    )
    .bind(shipIdStr, trk)
    .all()
    .catch(() => ({ results: [] }));

  return {
    events: storedEvents || [],
    live3pl,
    upayaLink,
  };
}

/**
 * 5. GET /api/admin/shipments/:shipmentId/details
 * Complete Shipment Details View payload (Identity, Sender/Branch/Vendor, Receiver & 4-tier hierarchy,
 * Parcel & Financial/Settlement, 3PL metadata, Comments & Tracking preview).
 */
export async function getAdminShipmentDetails(db, shipmentIdOrCode, companyId = 1) {
  await ensureShipmentInspectionSchema(db);
  const shipRow = await resolveShipmentRow(db, shipmentIdOrCode, companyId);
  if (!shipRow) return null;

  const [origBranch, destBranch, currBranch, vendorRow, riderRow, commLedger, commentsRes, trackBundle] =
    await Promise.all([
      shipRow.branch_id
        ? db.prepare('SELECT id, branch_code, name, tier, model_type, phone, province, district, municipality, address_json FROM branches WHERE id = ?').bind(shipRow.branch_id).first().catch(() => null)
        : Promise.resolve(null),
      shipRow.destination_branch_id
        ? db.prepare('SELECT id, branch_code, name, tier, model_type, phone, province, district, municipality, address_json FROM branches WHERE id = ?').bind(shipRow.destination_branch_id).first().catch(() => null)
        : Promise.resolve(null),
      shipRow.current_branch_id
        ? db.prepare('SELECT id, branch_code, name, tier, phone FROM branches WHERE id = ?').bind(shipRow.current_branch_id).first().catch(() => null)
        : Promise.resolve(null),
      shipRow.customer_id
        ? db.prepare('SELECT id, name, business_name, phone, email, address, verification_status FROM customers WHERE id = ?').bind(shipRow.customer_id).first().catch(() => null)
        : Promise.resolve(null),
      shipRow.courier_id
        ? db.prepare('SELECT id, name, phone, vehicle_type, vehicle_number, compensation_type FROM couriers WHERE id = ?').bind(shipRow.courier_id).first().catch(() => null)
        : Promise.resolve(null),
      db
        .prepare('SELECT * FROM shipment_commission_ledger WHERE shipment_id = ? OR tracking_number = ? ORDER BY id DESC LIMIT 1')
        .bind(String(shipRow.id), shipRow.tracking_number || '')
        .first()
        .catch(() => null),
      listAdminShipmentComments(db, {
        company_id: shipRow.company_id || companyId,
        shipment_id: String(shipRow.id),
        limit: 50,
      }),
      syncAndGetShipmentTrackingEvents(db, shipRow, { refreshLive3pl: true }),
    ]);

  const origAddr = parseJsonSafe(origBranch?.address_json, {});
  const destAddr = parseJsonSafe(destBranch?.address_json, {});
  const latestEvent = trackBundle.events.length > 0 ? trackBundle.events[trackBundle.events.length - 1] : null;
  const effectiveStatus = trackBundle.live3pl?.internalStatus || shipRow.status || 'pending';
  const effectiveStatusLabel =
    trackBundle.live3pl?.liveStatusLabel || latestEvent?.status_label || formatStatusLabel(effectiveStatus);
  const currentHub =
    trackBundle.live3pl?.currentHub || latestEvent?.hub_or_location || currBranch?.name || origBranch?.name || '';

  return {
    success: true,
    shipment: {
      id: shipRow.id,
      tracking_number: shipRow.tracking_number,
      vendor_reference_id: shipRow.vendor_reference_id || null,
      status: effectiveStatus,
      status_label: effectiveStatusLabel,
      current_hub: currentHub,
      order_type: shipRow.order_type || 'Delivery Order',
      service_type: shipRow.service_type || 'Door to Door Delivery',
      client_type: shipRow.client_type || (shipRow.customer_id ? 'vendor' : 'walk_in'),
      priority: shipRow.priority || 'normal',
      created_at: shipRow.created_at,
      status_updated_at: trackBundle.live3pl?.latestUpdateDate || shipRow.status_updated_at || shipRow.updated_at,
      delivered_at: shipRow.delivered_at || null,
      notes: shipRow.notes || '',
      sender: {
        name: shipRow.sender_name || vendorRow?.business_name || vendorRow?.name || '',
        phone: shipRow.sender_phone || vendorRow?.phone || '',
        address: shipRow.pickup_address || vendorRow?.address || '',
        vendor: vendorRow
          ? {
              id: vendorRow.id,
              name: vendorRow.business_name || vendorRow.name,
              phone: vendorRow.phone,
              email: vendorRow.email,
              verification_status: vendorRow.verification_status,
            }
          : null,
        origin_branch: origBranch
          ? {
              id: origBranch.id,
              branch_code: origBranch.branch_code,
              name: origBranch.name,
              tier: origBranch.tier,
              model_type: origBranch.model_type,
              phone: origBranch.phone,
              province: origBranch.province || origAddr?.province || '',
              district: origBranch.district || origAddr?.district || '',
              municipality: origBranch.municipality || origAddr?.municipality || '',
            }
          : null,
      },
      receiver: {
        name: shipRow.receiver_name || '',
        phone: shipRow.receiver_phone || '',
        alt_phone: shipRow.alt_phone || null,
        address: shipRow.delivery_address || '',
        destination_branch: destBranch
          ? {
              id: destBranch.id,
              branch_code: destBranch.branch_code,
              name: destBranch.name,
              tier: destBranch.tier,
              model_type: destBranch.model_type,
              phone: destBranch.phone,
              province: destBranch.province || destAddr?.province || '',
              district: destBranch.district || destAddr?.district || '',
              municipality: destBranch.municipality || destAddr?.municipality || '',
            }
          : null,
        current_branch: currBranch || null,
        rider: riderRow || null,
      },
      parcel: {
        product_category: shipRow.product_category || 'General',
        package_description: shipRow.package_description || '',
        weight_kg: Number(shipRow.weight_kg || 0),
        item_value: Number(shipRow.item_value || 0),
        is_exchange: Boolean(shipRow.is_exchange),
        return_product_name: shipRow.return_product_name || null,
      },
      financials: {
        cod_amount: Number(shipRow.cod_amount || 0),
        delivery_fee: Number(shipRow.delivery_fee || 0),
        invoice_id: shipRow.invoice_id || null,
        commission_settled: Boolean(commLedger),
        commission_ledger: commLedger || null,
      },
      third_party:
        shipRow.third_party_order_id || trackBundle.upayaLink
          ? {
              courier_name: shipRow.third_party_courier_name || 'Upaya City Cargo',
              tracking_code: shipRow.third_party_order_id || trackBundle.upayaLink?.tracking_code || null,
              current_status: trackBundle.upayaLink?.current_status || trackBundle.live3pl?.liveStatusLabel || null,
              cod_settlement_status: trackBundle.upayaLink?.cod_settlement_status || null,
              service_charge: Number(trackBundle.upayaLink?.final_service_charge || trackBundle.upayaLink?.estimated_delivery_charge || 0),
              sender_branch_name: trackBundle.upayaLink?.sender_branch_name || null,
              is_final_status: Boolean(trackBundle.upayaLink?.is_final_status),
              last_synced_at: trackBundle.upayaLink?.last_synced_at || null,
            }
          : null,
      proof: trackBundle.live3pl?.proof || null,
    },
    comments_summary: commentsRes.summary,
    comments: commentsRes.comments,
    tracking_summary: {
      total_events: trackBundle.events.length,
      latest_event: latestEvent,
    },
    tracking_events: trackBundle.events,
  };
}

/**
 * 6. GET /api/admin/shipments/:shipmentId/tracking
 * Ordered shipment_tracking_events timeline, current stage, latest hub & proof of delivery/pickup/return.
 */
export async function getAdminShipmentTracking(db, shipmentIdOrCode, companyId = 1, { refreshLive = true } = {}) {
  await ensureShipmentInspectionSchema(db);
  const shipRow = await resolveShipmentRow(db, shipmentIdOrCode, companyId);
  if (!shipRow) return null;

  const trackBundle = await syncAndGetShipmentTrackingEvents(db, shipRow, { refreshLive3pl: refreshLive });
  const latestEvent = trackBundle.events.length > 0 ? trackBundle.events[trackBundle.events.length - 1] : null;
  const effectiveStatus = trackBundle.live3pl?.internalStatus || shipRow.status || 'pending';
  const effectiveStatusLabel =
    trackBundle.live3pl?.liveStatusLabel || latestEvent?.status_label || formatStatusLabel(effectiveStatus);

  const stageMap = {
    pending: 1,
    pickup_requested: 1,
    assigned: 1,
    pickup_assigned: 1,
    picked_up: 2,
    received_at_branch: 3,
    received_at_hub: 3,
    at_branch: 3,
    in_transit: 3,
    dispatched: 3,
    arrived_at_destination: 3,
    out_for_delivery: 4,
    delivered: 5,
    failed: 4,
    returned: 5,
    cancelled: 1,
  };

  return {
    success: true,
    shipment_id: shipRow.id,
    tracking_number: shipRow.tracking_number,
    third_party_courier_name: shipRow.third_party_courier_name || null,
    third_party_order_id: shipRow.third_party_order_id || trackBundle.upayaLink?.tracking_code || null,
    status: effectiveStatus,
    status_label: effectiveStatusLabel,
    milestone_stage: stageMap[String(effectiveStatus).toLowerCase()] || 1,
    latest_location: trackBundle.live3pl?.currentHub || latestEvent?.hub_or_location || '',
    latest_event_time: latestEvent?.event_time || trackBundle.live3pl?.latestUpdateDate || shipRow.status_updated_at || shipRow.created_at,
    proof: trackBundle.live3pl?.proof || null,
    events: trackBundle.events,
  };
}

/**
 * 7. POST /api/admin/shipments/:shipmentId/tracking (Append manual tracking scan event non-destructively via db.batch)
 */
export async function appendAdminShipmentTrackingEvent(db, shipmentIdOrCode, body = {}) {
  await ensureShipmentInspectionSchema(db);
  const companyId = Number(body.company_id || 1);
  const shipRow = await resolveShipmentRow(db, shipmentIdOrCode, companyId);
  if (!shipRow) throw new Error('Shipment not found.');

  const statusCode = String(body.status_code || shipRow.status || 'in_transit').toLowerCase().trim();
  const statusLabel = formatStatusLabel(statusCode, body.status_label);
  const hubOrLocation = String(body.hub_or_location || body.location || '').trim() || null;
  const actorName = String(body.actor_name || 'Admin').trim();
  const remarks = String(body.remarks || '').trim() || null;
  const source = normalizeEventSource(body.source || 'ADMIN');
  const eventTime = body.event_time || new Date().toISOString();
  const fp = `MANUAL:${shipRow.id}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;

  const existingEvents = parseJsonSafe(shipRow.tracking_events_json, []);
  const nextEvents = [
    ...(Array.isArray(existingEvents) ? existingEvents : []),
    {
      status: statusCode,
      title: statusLabel,
      location: hubOrLocation,
      notes: remarks || statusLabel,
      actor_name: actorName,
      source,
      at: eventTime,
    },
  ];

  const batchStmts = [
    db
      .prepare(
        `INSERT INTO shipment_tracking_events (
          company_id, shipment_id, tracking_code, status_code, status_label,
          hub_or_location, actor_name, remarks, source, event_time, event_fingerprint
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        Number(shipRow.company_id || companyId),
        String(shipRow.id),
        shipRow.tracking_number,
        statusCode,
        statusLabel,
        hubOrLocation,
        actorName,
        remarks,
        source,
        eventTime,
        fp
      ),
    db
      .prepare(
        `UPDATE shipments
         SET tracking_events_json = ?,
             status = CASE WHEN ? = 1 THEN ? ELSE status END,
             status_updated_at = ?,
             updated_at = datetime('now')
         WHERE id = ?`
      )
      .bind(JSON.stringify(nextEvents), body.update_shipment_status ? 1 : 0, statusCode, eventTime, shipRow.id),
  ];

  const res = await db.batch(batchStmts);
  const insertedId = res?.[0]?.meta?.last_row_id || null;
  const created = insertedId
    ? await db.prepare('SELECT * FROM shipment_tracking_events WHERE id = ?').bind(insertedId).first().catch(() => null)
    : null;

  return { success: true, event: created };
}
