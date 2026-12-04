/**
 * Real-Time / Near-Real-Time Admin & Branch Chat Service
 * R.T.C. Courier Pvt. Ltd. — Cloudflare Workers + Cloudflare D1 (SQLite)
 *
 * Enforces master `is_chat_enabled` switch, granular sub-toggles (`allow_order_tagging`,
 * `allow_branch_attachments`, `polling_interval_seconds`), incremental `after_id` polling,
 * and atomic `db.batch()` writes for messages and unread counters.
 */

export async function ensureChatSchema(db) {
  try {
    await db
      .prepare(
        "CREATE TABLE IF NOT EXISTS chat_settings (id INTEGER PRIMARY KEY AUTOINCREMENT, company_id INTEGER NOT NULL DEFAULT 1 UNIQUE, is_chat_enabled INTEGER NOT NULL DEFAULT 1, allow_branch_attachments INTEGER NOT NULL DEFAULT 0, allow_order_tagging INTEGER NOT NULL DEFAULT 1, polling_interval_seconds INTEGER NOT NULL DEFAULT 5, updated_by TEXT, updated_at TEXT NOT NULL DEFAULT (datetime('now')))"
      )
      .run();

    await db
      .prepare(
        "CREATE TABLE IF NOT EXISTS chat_conversations (id INTEGER PRIMARY KEY AUTOINCREMENT, company_id INTEGER NOT NULL DEFAULT 1, branch_id INTEGER NOT NULL UNIQUE, last_message_preview TEXT, last_message_sender_role TEXT, last_message_at TEXT, admin_unread_count INTEGER NOT NULL DEFAULT 0, branch_unread_count INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')))"
      )
      .run();

    await db
      .prepare(
        "CREATE TABLE IF NOT EXISTS chat_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, conversation_id INTEGER NOT NULL, sender_role TEXT NOT NULL, sender_user_id TEXT NOT NULL, sender_name TEXT NOT NULL, message_text TEXT NOT NULL, related_shipment_id TEXT, attachment_url TEXT, is_read_by_recipient INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')))"
      )
      .run();

    await db
      .prepare('CREATE INDEX IF NOT EXISTS idx_chat_messages_conv_id ON chat_messages (conversation_id, id)')
      .run()
      .catch(() => {});
  } catch (e) {
    console.warn('ensureChatSchema notice:', e?.message || e);
  }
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
 * List branches + conversation threads for Admin Chat Inbox (sorted by last_message_at DESC)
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
      COALESCE(c.branch_unread_count, 0) AS branch_unread_count
    FROM branches b
    LEFT JOIN chat_conversations c ON c.branch_id = b.id
    WHERE b.company_id = ?
  `;
  const params = [cid];

  if (search && search.trim()) {
    const like = `%${search.trim()}%`;
    sql += " AND (b.name LIKE ? OR COALESCE(b.branch_code, '') LIKE ? OR COALESCE(b.phone, '') LIKE ?)";
    params.push(like, like, like);
  }

  sql += `
    ORDER BY
      CASE WHEN c.last_message_at IS NOT NULL THEN 0 ELSE 1 END,
      c.last_message_at DESC,
      COALESCE(c.admin_unread_count, 0) DESC,
      b.name ASC
    LIMIT 250
  `;

  const rowsRes = await db.prepare(sql).bind(...params).all();
  const rows = rowsRes?.results || [];

  const unreadAgg = await db
    .prepare('SELECT COALESCE(SUM(admin_unread_count), 0) AS total_unread FROM chat_conversations WHERE company_id = ?')
    .bind(cid)
    .first()
    .catch(() => ({ total_unread: 0 }));

  return {
    success: true,
    config,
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
