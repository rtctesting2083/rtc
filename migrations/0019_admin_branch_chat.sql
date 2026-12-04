-- Migration 0019: Admin & Branch Real-Time Chat System with Master Enable/Disable Control
-- Tables: chat_settings, chat_conversations, chat_messages

CREATE TABLE IF NOT EXISTS chat_settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL DEFAULT 1 UNIQUE,
  is_chat_enabled INTEGER NOT NULL DEFAULT 1,
  allow_branch_attachments INTEGER NOT NULL DEFAULT 0,
  allow_order_tagging INTEGER NOT NULL DEFAULT 1,
  polling_interval_seconds INTEGER NOT NULL DEFAULT 5,
  updated_by TEXT,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS chat_conversations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL DEFAULT 1,
  branch_id INTEGER NOT NULL UNIQUE,
  last_message_preview TEXT,
  last_message_sender_role TEXT CHECK (last_message_sender_role IS NULL OR last_message_sender_role IN ('ADMIN', 'BRANCH')),
  last_message_at DATETIME,
  admin_unread_count INTEGER NOT NULL DEFAULT 0,
  branch_unread_count INTEGER NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_chat_conversations_last_msg
  ON chat_conversations (company_id, last_message_at DESC);

CREATE TABLE IF NOT EXISTS chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id INTEGER NOT NULL,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('ADMIN', 'BRANCH')),
  sender_user_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  message_text TEXT NOT NULL,
  related_shipment_id TEXT,
  attachment_url TEXT,
  is_read_by_recipient INTEGER NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_conv_id
  ON chat_messages (conversation_id, id);

-- Seed default chat configuration (enabled by default, order tagging ON, 5s polling)
INSERT OR IGNORE INTO chat_settings (
  company_id, is_chat_enabled, allow_branch_attachments, allow_order_tagging, polling_interval_seconds, updated_by, updated_at
) VALUES (1, 1, 0, 1, 5, 'SYSTEM', datetime('now'));
