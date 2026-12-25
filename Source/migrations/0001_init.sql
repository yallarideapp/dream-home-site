-- Dream Home: first tables. Money is in whole fils (1 JD = 1000 fils).
-- Never edit this file once it has been applied; add a new numbered file instead.

CREATE TABLE content (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  version INTEGER NOT NULL,
  json TEXT NOT NULL,          -- everything, for the admin
  public_json TEXT NOT NULL,   -- without hidden products, for shoppers
  saved_at TEXT NOT NULL
);

CREATE TABLE counters (name TEXT PRIMARY KEY, value INTEGER NOT NULL);
INSERT INTO counters (name, value) VALUES ('order', 1000);

CREATE TABLE orders (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  no TEXT NOT NULL UNIQUE,
  token TEXT NOT NULL UNIQUE CHECK (length(token) = 32),   -- one per checkout
  at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','confirmed','out','delivered','cancelled')),
  lang TEXT NOT NULL CHECK (lang IN ('ar','en')),
  name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  fulfil TEXT NOT NULL CHECK (fulfil IN ('delivery','pickup')),
  branch TEXT NOT NULL DEFAULT '',
  gov TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  subtotal INTEGER NOT NULL,
  savings INTEGER NOT NULL,
  delivery INTEGER,            -- fils; NULL = the shop confirms the fee
  total INTEGER NOT NULL,
  admin_note TEXT NOT NULL DEFAULT ''
);
CREATE INDEX orders_by_status ON orders (status, seq DESC);

CREATE TABLE order_lines (
  order_seq INTEGER NOT NULL REFERENCES orders(seq) ON DELETE CASCADE,
  n INTEGER NOT NULL,
  product_id TEXT NOT NULL,
  ar TEXT NOT NULL,
  en TEXT NOT NULL,
  qty INTEGER NOT NULL,
  unit INTEGER NOT NULL,
  total INTEGER NOT NULL,
  PRIMARY KEY (order_seq, n)
);

-- One admin. The password is kept only as a salted hash.
CREATE TABLE admin (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  hash TEXT NOT NULL CHECK (length(hash) = 64),
  salt TEXT NOT NULL CHECK (length(salt) = 32),
  rounds INTEGER NOT NULL CHECK (rounds BETWEEN 10000 AND 100000),
  generation INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY CHECK (length(token_hash) = 64),
  generation INTEGER NOT NULL,
  expires INTEGER NOT NULL
);

-- Counts tries per hour or day. The key holds a scrambled address, never the address itself.
CREATE TABLE attempts (key TEXT PRIMARY KEY, count INTEGER NOT NULL, resets INTEGER NOT NULL);
CREATE INDEX attempts_by_reset ON attempts (resets);
CREATE TABLE meta (name TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO meta (name, value) VALUES ('ip-salt', lower(hex(randomblob(16))));

-- The Telegram connection for order alerts. The token never leaves the server.
CREATE TABLE alerts (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  token TEXT NOT NULL,
  bot TEXT NOT NULL DEFAULT '',
  chat TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
  revision TEXT NOT NULL,
  ok_at TEXT NOT NULL DEFAULT '',
  failed_at TEXT NOT NULL DEFAULT '',
  failure TEXT NOT NULL DEFAULT ''
);
