-- Migration 0027: Admin-Controlled Public Website & Login Page Settings
-- R.T.C. Courier Pvt. Ltd. — Dynamic Brand Colors, Hero Content & Menu Toggles

CREATE TABLE IF NOT EXISTS site_frontend_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  brand_name TEXT NOT NULL DEFAULT 'R.T.C. Courier Pvt. Ltd.',
  brand_tagline TEXT NOT NULL DEFAULT 'Fast, Reliable & Nationwide Courier & Cargo Network',
  logo_url TEXT,
  primary_color TEXT NOT NULL DEFAULT '#0F2A5E',
  secondary_color TEXT NOT NULL DEFAULT '#E11D48',
  accent_color TEXT NOT NULL DEFAULT '#F59E0B',
  surface_bg_color TEXT NOT NULL DEFAULT '#F8FAFC',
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
);

INSERT OR IGNORE INTO site_frontend_settings (
  id,
  brand_name,
  brand_tagline,
  primary_color,
  secondary_color,
  accent_color,
  surface_bg_color,
  hero_title,
  hero_subtitle,
  show_tracking_menu,
  show_login_menu,
  show_service_highlights,
  support_phone,
  support_email,
  office_address,
  announcement_banner,
  updated_by,
  updated_at
) VALUES (
  1,
  'R.T.C. Courier Pvt. Ltd.',
  'Fast, Reliable & Nationwide Courier & Cargo Network',
  '#0F2A5E',
  '#E11D48',
  '#F59E0B',
  '#F8FAFC',
  'Track Your Shipment & Manage Deliveries Effortlessly',
  'Real-time parcel tracking across Nepal and international destinations.',
  1,
  1,
  1,
  '071-540123 / 9857036839',
  'support@rtccourier.com.np',
  'Butwal-6, Palpa Road, Rupandehi, Nepal',
  NULL,
  'SYSTEM',
  datetime('now')
);
