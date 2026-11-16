CREATE TABLE IF NOT EXISTS pairings (
  code TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL, staff_id TEXT
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, staff_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS packages (
  id TEXT PRIMARY KEY, revision INTEGER NOT NULL,
  order_number TEXT NOT NULL, expires_at INTEGER NOT NULL,
  revoked INTEGER NOT NULL DEFAULT 0, payload TEXT NOT NULL, publish_nonce TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS packages_order ON packages(order_number, expires_at);
CREATE TABLE IF NOT EXISTS assignments (
  package_id TEXT NOT NULL REFERENCES packages(id),
  staff_id TEXT NOT NULL, PRIMARY KEY(package_id, staff_id)
);
CREATE TABLE IF NOT EXISTS submissions (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE, package_id TEXT NOT NULL,
  revision INTEGER NOT NULL, staff_id TEXT NOT NULL,
  received_at INTEGER NOT NULL,
  disposition TEXT NOT NULL DEFAULT 'pending_internal_review',
  UNIQUE(package_id, revision)
);
CREATE TABLE IF NOT EXISTS limits (
  key TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
