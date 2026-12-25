-- The owner's phone and computer alerts, and the email settings typed in the admin panel.
-- Everything here is private: only the signed-in admin reaches it, and the secrets never leave the server.
CREATE TABLE mail (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  api_key TEXT NOT NULL,
  sender TEXT NOT NULL,
  owner TEXT NOT NULL,
  site TEXT NOT NULL,
  orders_on INTEGER NOT NULL DEFAULT 1 CHECK (orders_on IN (0, 1)),
  resets_on INTEGER NOT NULL DEFAULT 0 CHECK (resets_on IN (0, 1)),
  revision TEXT NOT NULL,
  last_at TEXT,
  last_result TEXT
);
-- One pair of keys for the whole site, made by the server the first time. Changing it would
-- silence every device, so nothing in the site ever replaces it.
CREATE TABLE push_keys (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  public_key TEXT NOT NULL,
  private_key TEXT NOT NULL
);
CREATE TABLE push_devices (
  id TEXT PRIMARY KEY CHECK (length(id) = 32),
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT 'ar' CHECK (lang IN ('ar', 'en')),
  created_at TEXT NOT NULL,
  last_at TEXT,
  last_result TEXT
);
