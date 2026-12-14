/**
 * Real-Time / Near-Real-Time Admin & Branch Chat Service
 * R.T.C. Courier Pvt. Ltd. — Cloudflare Workers + Cloudflare D1 (SQLite)
 *
 * Enforces master `is_chat_enabled` switch, granular sub-toggles (`allow_order_tagging`,
 * `allow_branch_attachments`, `polling_interval_seconds`), incremental `after_id` polling,
 * and atomic `db.batch()` writes for messages and unread counters.
 */

export const ONLINE_WINDOW_SECONDS = 75;
export const PRESENCE_WRITE_THROTTLE_SECONDS = 25;

let _chatSchemaReady = false;
// Per-isolate throttle map (branchId -> last write epoch ms) to eliminate redundant D1 writes
const _presenceThrottleCache = new Map();

export async function ensureChatSchema(db) {
  if (_chatSchemaReady) return;
  try {
    await db.batch([
      db.prepare(
        "CREATE TABLE IF NOT EXISTS chat_settings (id INTEGER PRIMARY KEY AUTOINCREMENT, company_id INTEGER NOT NULL DEFAULT 1 UNIQUE, is_chat_enabled INTEGER NOT NULL DEFAULT 1, allow_branch_attachments INTEGER NOT NULL DEFAULT 0, allow_order_tagging INTEGER NOT NULL DEFAULT 1, polling_interval_seconds INTEGER NOT NULL DEFAULT 5, updated_by TEXT, updated_at TEXT NOT NULL DEFAULT (datetime('now')))"
      ),
      db.prepare(
        "CREATE TABLE IF NOT EXISTS chat_conversations (id INTEGER PRIMARY KEY AUTOINCREMENT, company_id INTEGER NOT NULL DEFAULT 1, branch_id INTEGER NOT NULL UNIQUE, last_message_preview TEXT, last_message_sender_role TEXT, last_message_at TEXT, admin_unread_count INTEGER NOT NULL DEFAULT 0, branch_unread_count INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')))"
      ),
      db.prepare(
        "CREATE TABLE IF NOT EXISTS chat_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, conversation_id INTEGER NOT NULL, sender_role TEXT NOT NULL, sender_user_id TEXT NOT NULL, sender_name TEXT NOT NULL, message_text TEXT NOT NULL, related_shipment_id TEXT, attachment_url TEXT, is_read_by_recipient INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')))"
      ),
      db.prepare(
        "CREATE TABLE IF NOT EXISTS branch_presence (branch_id INTEGER PRIMARY KEY, company_id INTEGER NOT NULL DEFAULT 1, last_seen_at TEXT NOT NULL DEFAULT (datetime('now')), active_user_name TEXT, is_explicitly_offline INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL DEFAULT (datetime('now')))"
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_chat_messages_conv_id ON chat_messages (conversation_id, id)'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_branch_presence_last_seen ON branch_presence (last_seen_at, is_explicitly_offline)'),
    ]);
    _chatSchemaReady = true;
  } catch (e) {
    console.warn('ensureChatSchema notice:', e?.message || e);
  }
}

/**
 * Lightweight, throttled branch online presence ping.
 * Skips redundant D1 writes when the branch was already written within PRESENCE_WRITE_THROTTLE_SECONDS (25s)
 * unless `force` is true (e.g., fresh login or tab visibility resume).
 */
export async function pingBranchPresence(
  db,
  { branchId, companyId = 1, activeUserName = null, force = false } = {}
) {
  const bId = Number(branchId);
  const cid = Number(companyId || 1);
  if (!bId) throw new Error('Valid branch_id is required');

  const cleanUser = activeUserName ? String(activeUserName).trim().substring(0, 120) : null;
  const nowMs = Date.now();
  const prevMs = _presenceThrottleCache.get(bId) || 0;

  // Fast isolate-level throttle skip (zero D1 queries when pinged again within 25s)
  if (!force && prevMs > 0 && nowMs - prevMs < PRESENCE_WRITE_THROTTLE_SECONDS * 1000) {
    return {
      success: true,
      branch_id: bId,
      is_online: true,
      throttled: true,
      online_window_seconds: ONLINE_WINDOW_SECONDS,
    };
  }

  await ensureChatSchema(db);

  // D1-level upsert with conditional update guard so even across isolates,
  // redundant writes within 25s are skipped unless branch was explicitly offline or force=true.
  if (force) {
    await db
      .prepare(
        `INSERT INTO branch_presence (branch_id, company_id, last_seen_at, active_user_name, is_explicitly_offline, updated_at)
         VALUES (?, ?, datetime('now'), ?, 0, datetime('now'))
         ON CONFLICT(branch_id) DO UPDATE SET
           company_id = excluded.company_id,
           last_seen_at = datetime('now'),
           active_user_name = COALESCE(excluded.active_user_name, branch_presence.active_user_name),
           is_explicitly_offline = 0,
           updated_at = datetime('now')`
      )
      .bind(bId, cid, cleanUser)
      .run();
  } else {
    await db
      .prepare(
        `INSERT INTO branch_presence (branch_id, company_id, last_seen_at, active_user_name, is_explicitly_offline, updated_at)
         VALUES (?, ?, datetime('now'), ?, 0, datetime('now'))
         ON CONFLICT(branch_id) DO UPDATE SET
           company_id = excluded.company_id,
           last_seen_at = datetime('now'),
           active_user_name = COALESCE(excluded.active_user_name, branch_presence.active_user_name),
           is_explicitly_offline = 0,
           updated_at = datetime('now')
         WHERE branch_presence.is_explicitly_offline = 1
            OR (unixepoch('now') - unixepoch(branch_presence.last_seen_at)) >= ?`
      )
      .bind(bId, cid, cleanUser, PRESENCE_WRITE_THROTTLE_SECONDS)
      .run();
  }

  _presenceThrottleCache.set(bId, nowMs);
  if (_presenceThrottleCache.size > 1000) {
    const oldestKey = _presenceThrottleCache.keys().next().value;
    if (oldestKey !== undefined) _presenceThrottleCache.delete(oldestKey);
  }

  return {
    success: true,
    branch_id: bId,
    is_online: true,
    throttled: false,
    online_window_seconds: ONLINE_WINDOW_SECONDS,
  };
}

/**
 * Mark a branch explicitly offline on logout or tab unload so Admin Portal reflects offline immediately.
 */
export async function markBranchOffline(db, { branchId, companyId = 1 } = {}) {
  const bId = Number(branchId);
  const cid = Number(companyId || 1);
  if (!bId) throw new Error('Valid branch_id is required');

  await ensureChatSchema(db);
  _presenceThrottleCache.delete(bId);

  await db
    .prepare(
      `INSERT INTO branch_presence (branch_id, company_id, last_seen_at, is_explicitly_offline, updated_at)
       VALUES (?, ?, datetime('now'), 1, datetime('now'))
       ON CONFLICT(branch_id) DO UPDATE SET
         is_explicitly_offline = 1,
         updated_at = datetime('now')`
    )
    .bind(bId, cid)
    .run();

  return {
    success: true,
    branch_id: bId,
    is_online: false,
  };
}

export async function getChatConfig(db, companyId = 1) {
  await ensureChatSchema(db);
  const cid = Number(companyId || 1);
  let row = await db.prepare('SELECT * FROM chat_settings WHERE company_id = ?').bind(cid).first();
  if (!row) {
    await db
      .prepare(
        `INSERT OR IGNORE INTO chat_settings
          (company_id, is_chat_enabled, allow_branch_attachments, allow_order_tagging, polling_interval_seconds, updated_by, updated_at)
         VALUES (?, 1, 0, 1, 5, 'SYSTEM', datetime('now'))`
      )
      .bind(cid)
      .run();
    row = await db.prepare('SELECT * FROM chat_settings WHERE company_id = ?').bind(cid).first();
  }
  return {
    id: row?.id || 1,
    company_id: cid,
    is_chat_enabled: Boolean(Number(row?.is_chat_enabled ?? 1) === 1),
    allow_branch_attachments: Boolean(Number(row?.allow_branch_attachments ?? 0) === 1),
    allow_order_tagging: Boolean(Number(row?.allow_order_tagging ?? 1) === 1),
    polling_interval_seconds: Math.min(60, Math.max(3, Number(row?.polling_interval_seconds || 5))),
    updated_by: row?.updated_by || 'SYSTEM',
    updated_at: row?.updated_at || null,
  };
}

export async function updateChatConfig(db, companyId = 1, body = {}) {
  const current = await getChatConfig(db, companyId);
  const cid = Number(companyId || 1);

  const isChatEnabled =
    body.is_chat_enabled !== undefined ? (body.is_chat_enabled ? 1 : 0) : (current.is_chat_enabled ? 1 : 0);
  const allowAttachments =
    body.allow_branch_attachments !== undefined
      ? (body.allow_branch_attachments ? 1 : 0)
      : (current.allow_branch_attachments ? 1 : 0);
  const allowOrderTagging =
    body.allow_order_tagging !== undefined
      ? (body.allow_order_tagging ? 1 : 0)
      : (current.allow_order_tagging ? 1 : 0);
  const pollingInterval =
    body.polling_interval_seconds !== undefined
      ? Math.min(60, Math.max(3, Math.round(Number(body.polling_interval_seconds) || 5)))
      : current.polling_interval_seconds;
  const updatedBy = String(body.updated_by || body.actor || 'Super Administrator').trim() || 'Super Administrator';

  await db
    .prepare(
      `UPDATE chat_settings
       SET is_chat_enabled = ?,
           allow_branch_attachments = ?,
           allow_order_tagging = ?,
           polling_interval_seconds = ?,
           updated_by = ?,
           updated_at = datetime('now')
       WHERE company_id = ?`
    )
    .bind(isChatEnabled, allowAttachments, allowOrderTagging, pollingInterval, updatedBy, cid)
    .run();

  const updated = await getChatConfig(db, cid);
  return {
    success: true,
    config: updated,
    message: updated.is_chat_enabled
      ? 'Admin & Branch Chat is now ENABLED.'
      : 'Admin & Branch Chat is now DISABLED. Existing chat history is safely preserved.',
  };
}

export async function getOrCreateConversation(db, branchId, companyId = 1) {
  const bId = Number(branchId);
  if (!bId) throw new Error('Valid branch_id is required');
  await ensureChatSchema(db);

  let conv = await db.prepare('SELECT * FROM chat_conversations WHERE branch_id = ?').bind(bId).first();
  if (!conv) {
    await db
      .prepare(
        `INSERT OR IGNORE INTO chat_conversations
          (company_id, branch_id, admin_unread_count, branch_unread_count, created_at)
         VALUES (?, ?, 0, 0, datetime('now'))`
      )
      .bind(Number(companyId || 1), bId)
      .run();
    conv = await db.prepare('SELECT * FROM chat_conversations WHERE branch_id = ?').bind(bId).first();
  }
  return conv;
}

/**
 * List branches + conversation threads + live online presence for Admin "Branch Support Chat"
 * Deterministic top-first sorting:
 *   1. is_online DESC (Online branches always pinned to the very top)
 *   2. admin_unread_count DESC (Unread messages prioritized within online/offline groups)
 *   3. COALESCE(last_message_at, last_seen_at) DESC (Most recent activity first)
 *   4. branch_name ASC (Alphabetical tie-breaker)
 */
export async function listAdminChatConversations(db, companyId = 1, { search = '' } = {}) {
  const cid = Number(companyId || 1);
  const config = await getChatConfig(db, cid);

  let sql = `
    SELECT
      b.id AS branch_id,
      b.name AS branch_name,
      b.branch_code,
      b.tier,
      b.phone AS branch_phone,
      c.id AS conversation_id,
      c.last_message_preview,
      c.last_message_sender_role,
      c.last_message_at,
      COALESCE(c.admin_unread_count, 0) AS admin_unread_count,
      COALESCE(c.branch_unread_count, 0) AS branch_unread_count,
      p.last_seen_at,
      p.active_user_name,
      COALESCE(p.is_explicitly_offline, 0) AS is_explicitly_offline,
      CASE
        WHEN p.branch_id IS NOT NULL
         AND COALESCE(p.is_explicitly_offline, 0) = 0
         AND (unixepoch('now') - unixepoch(p.last_seen_at)) <= ?
        THEN 1
        ELSE 0
      END AS is_online
    FROM branches b
    LEFT JOIN chat_conversations c ON c.branch_id = b.id
    LEFT JOIN branch_presence p ON p.branch_id = b.id
    WHERE b.company_id = ?
  `;
  const params = [ONLINE_WINDOW_SECONDS, cid];

  if (search && search.trim()) {
    const like = `%${search.trim()}%`;
    sql += " AND (b.name LIKE ? OR COALESCE(b.branch_code, '') LIKE ? OR COALESCE(b.phone, '') LIKE ? OR COALESCE(p.active_user_name, '') LIKE ?)";
    params.push(like, like, like, like);
  }

  sql += `
    ORDER BY
      is_online DESC,
      COALESCE(c.admin_unread_count, 0) DESC,
      CASE WHEN COALESCE(c.last_message_at, p.last_seen_at) IS NOT NULL THEN 0 ELSE 1 END ASC,
      COALESCE(c.last_message_at, p.last_seen_at) DESC,
      b.name ASC
    LIMIT 250
  `;

  const [rowsRes, unreadAgg, onlineAgg] = await Promise.all([
    db.prepare(sql).bind(...params).all(),
    db
      .prepare('SELECT COALESCE(SUM(admin_unread_count), 0) AS total_unread FROM chat_conversations WHERE company_id = ?')
      .bind(cid)
      .first()
      .catch(() => ({ total_unread: 0 })),
    db
      .prepare(
        `SELECT COUNT(*) AS online_cnt
         FROM branch_presence p
         INNER JOIN branches b ON b.id = p.branch_id
         WHERE b.company_id = ?
           AND COALESCE(p.is_explicitly_offline, 0) = 0
           AND (unixepoch('now') - unixepoch(p.last_seen_at)) <= ?`
      )
      .bind(cid, ONLINE_WINDOW_SECONDS)
      .first()
      .catch(() => ({ online_cnt: 0 })),
  ]);

  const rows = (rowsRes?.results || []).map((r) => ({
    ...r,
    is_online: Number(r.is_online) === 1,
    is_explicitly_offline: Number(r.is_explicitly_offline) === 1,
    admin_unread_count: Number(r.admin_unread_count || 0),
    branch_unread_count: Number(r.branch_unread_count || 0),
  }));

  return {
    success: true,
    config,
    online_window_seconds: ONLINE_WINDOW_SECONDS,
    online_count: Number(onlineAgg?.online_cnt || 0),
    total_admin_unread: Number(unreadAgg?.total_unread || 0),
    conversations: rows,
  };
}

/**
 * Fetch messages for a branch conversation (supports incremental polling via after_id)
 * and atomically marks incoming messages read via db.batch() when markRead=true.
 */
export async function getConversationMessages(
  db,
  branchId,
  { companyId = 1, afterId = 0, viewerRole = '', markRead = false, limit = 100 } = {}
) {
  const bId = Number(branchId);
  if (!bId) throw new Error('Valid branch_id is required');
  const cid = Number(companyId || 1);
  const config = await getChatConfig(db, cid);
  const conv = await getOrCreateConversation(db, bId, cid);

  const after = Math.max(0, Number(afterId || 0));
  const lim = Math.min(Math.max(1, Number(limit || 100)), 250);

  let messages = [];
  if (after > 0) {
    const res = await db
      .prepare(
        `SELECT * FROM chat_messages
         WHERE conversation_id = ? AND id > ?
         ORDER BY id ASC
         LIMIT ?`
      )
      .bind(conv.id, after, lim)
      .all();
    messages = res?.results || [];
  } else {
    // Initial fetch: grab most recent `lim` messages, returned oldest -> newest
    const res = await db
      .prepare(
        `SELECT * FROM (
           SELECT * FROM chat_messages
           WHERE conversation_id = ?
           ORDER BY id DESC
           LIMIT ?
         ) sub ORDER BY id ASC`
      )
      .bind(conv.id, lim)
      .all();
    messages = res?.results || [];
  }

  // Mark incoming messages read atomically if requested
  const role = String(viewerRole || '').toUpperCase().trim();
  // Piggyback throttled branch presence when branch polls chat messages (skips write if <25s elapsed)
  if (role === 'BRANCH') {
    await pingBranchPresence(db, { branchId: bId, companyId: cid }).catch(() => {});
  }
  if (markRead && (role === 'ADMIN' || role === 'BRANCH')) {
    const incomingSenderRole = role === 'ADMIN' ? 'BRANCH' : 'ADMIN';
    const unreadCol = role === 'ADMIN' ? 'admin_unread_count' : 'branch_unread_count';
    if (Number(conv[unreadCol] || 0) > 0 || messages.some((m) => m.sender_role === incomingSenderRole && !m.is_read_by_recipient)) {
      await db.batch([
        db
          .prepare(
            `UPDATE chat_messages
             SET is_read_by_recipient = 1
             WHERE conversation_id = ? AND sender_role = ? AND is_read_by_recipient = 0`
          )
          .bind(conv.id, incomingSenderRole),
        db
          .prepare(`UPDATE chat_conversations SET ${unreadCol} = 0 WHERE id = ?`)
          .bind(conv.id),
      ]);
      conv[unreadCol] = 0;
    }
  }

  const branch = await db
    .prepare('SELECT id, name, branch_code, tier, phone FROM branches WHERE id = ?')
    .bind(bId)
    .first()
    .catch(() => null);

  return {
    success: true,
    config,
    branch: branch || { id: bId, name: `Branch #${bId}` },
    conversation: conv,
    messages,
  };
}

/**
 * Send a message in a branch conversation (enforces is_chat_enabled === 1 + atomic db.batch())
 */
export async function sendChatMessage(
  db,
  branchId,
  {
    companyId = 1,
    senderRole,
    senderUserId,
    senderName,
    messageText,
    relatedShipmentId = null,
    attachmentUrl = null,
  }
) {
  const bId = Number(branchId);
  const cid = Number(companyId || 1);
  const role = String(senderRole || '').toUpperCase().trim();
  const text = String(messageText || '').trim();

  if (!bId) throw new Error('Valid branch_id is required');
  if (role !== 'ADMIN' && role !== 'BRANCH') throw new Error('sender_role must be ADMIN or BRANCH');

  const config = await getChatConfig(db, cid);
  if (!config.is_chat_enabled) {
    const err = new Error('Chat is currently disabled by Company Administration.');
    err.code = 'CHAT_DISABLED';
    err.statusCode = 403;
    throw err;
  }

  const cleanAttachment =
    attachmentUrl && String(attachmentUrl).trim() && (role === 'ADMIN' || config.allow_branch_attachments)
      ? String(attachmentUrl).trim()
      : null;

  if (!text && !cleanAttachment) {
    throw new Error('Message text is required.');
  }

  const cleanShipmentTag =
    relatedShipmentId && String(relatedShipmentId).trim() && config.allow_order_tagging
      ? String(relatedShipmentId).trim()
      : null;

  const conv = await getOrCreateConversation(db, bId, cid);
  const previewRaw = text || (cleanAttachment ? '[Image Attachment]' : '');
  const preview = previewRaw.length > 90 ? `${previewRaw.slice(0, 87)}...` : previewRaw;
  const unreadIncrementSql =
    role === 'BRANCH'
      ? 'admin_unread_count = admin_unread_count + 1'
      : 'branch_unread_count = branch_unread_count + 1';

  const nowIso = new Date().toISOString();

  const insertMsgStmt = db
    .prepare(
      `INSERT INTO chat_messages (
        conversation_id, sender_role, sender_user_id, sender_name,
        message_text, related_shipment_id, attachment_url, is_read_by_recipient, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`
    )
    .bind(
      conv.id,
      role,
      String(senderUserId || (role === 'ADMIN' ? 'admin' : bId)),
      String(senderName || (role === 'ADMIN' ? 'Head Office Admin' : `Branch #${bId}`)).trim(),
      text || 'Attachment',
      cleanShipmentTag,
      cleanAttachment,
      nowIso
    );

  const updateConvStmt = db
    .prepare(
      `UPDATE chat_conversations
       SET last_message_preview = ?,
           last_message_sender_role = ?,
           last_message_at = ?,
           ${unreadIncrementSql}
       WHERE id = ?`
    )
    .bind(preview, role, nowIso, conv.id);

  const batchRes = await db.batch([insertMsgStmt, updateConvStmt]);
  const insertedId = batchRes?.[0]?.meta?.last_row_id;

  // Refresh branch online presence when a branch sends a message (throttled to 25s)
  if (role === 'BRANCH') {
    await pingBranchPresence(db, {
      branchId: bId,
      companyId: cid,
      activeUserName: senderName || null,
    }).catch(() => {});
  }

  const createdMsg = insertedId
    ? await db.prepare('SELECT * FROM chat_messages WHERE id = ?').bind(insertedId).first()
    : await db
        .prepare('SELECT * FROM chat_messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 1')
        .bind(conv.id)
        .first();

  const updatedConv = await db.prepare('SELECT * FROM chat_conversations WHERE id = ?').bind(conv.id).first();

  return {
    success: true,
    message: createdMsg,
    conversation: updatedConv,
  };
}

/**
 * Mark a conversation read for ADMIN or BRANCH atomically via db.batch()
 */
export async function markConversationRead(db, branchId, { companyId = 1, viewerRole }) {
  const bId = Number(branchId);
  const role = String(viewerRole || '').toUpperCase().trim();
  if (!bId) throw new Error('Valid branch_id is required');
  if (role !== 'ADMIN' && role !== 'BRANCH') throw new Error('viewer_role must be ADMIN or BRANCH');

  const conv = await getOrCreateConversation(db, bId, companyId);
  const incomingSenderRole = role === 'ADMIN' ? 'BRANCH' : 'ADMIN';
  const unreadCol = role === 'ADMIN' ? 'admin_unread_count' : 'branch_unread_count';

  await db.batch([
    db
      .prepare(
        `UPDATE chat_messages
         SET is_read_by_recipient = 1
         WHERE conversation_id = ? AND sender_role = ? AND is_read_by_recipient = 0`
      )
      .bind(conv.id, incomingSenderRole),
    db
      .prepare(`UPDATE chat_conversations SET ${unreadCol} = 0 WHERE id = ?`)
      .bind(conv.id),
  ]);

  const updated = await db.prepare('SELECT * FROM chat_conversations WHERE id = ?').bind(conv.id).first();
  return { success: true, conversation: updated };
}

/**
 * Lightweight unread count lookup for Admin or a specific Branch
 */
export async function getChatUnreadSummary(db, companyId = 1, { branchId = null, role = '' } = {}) {
  await ensureChatSchema(db);
  const cid = Number(companyId || 1);
  const normalizedRole = String(role || '').toUpperCase().trim();
  const bId = branchId ? Number(branchId) : 0;

  let branchUnread = 0;
  let adminUnread = 0;

  if (bId > 0) {
    const row = await db
      .prepare('SELECT COALESCE(branch_unread_count, 0) AS cnt FROM chat_conversations WHERE company_id = ? AND branch_id = ?')
      .bind(cid, bId)
      .first()
      .catch(() => null);
    branchUnread = Number(row?.cnt || 0);
  }

  if (normalizedRole === 'ADMIN' || !bId) {
    const agg = await db
      .prepare('SELECT COALESCE(SUM(admin_unread_count), 0) AS cnt FROM chat_conversations WHERE company_id = ?')
      .bind(cid)
      .first()
      .catch(() => null);
    adminUnread = Number(agg?.cnt || 0);
  }

  return {
    branch_unread_count: branchUnread,
    admin_unread_count: adminUnread,
    unread_count: normalizedRole === 'ADMIN' ? adminUnread : bId > 0 ? branchUnread : adminUnread,
  };
}
