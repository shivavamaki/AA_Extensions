CREATE TABLE IF NOT EXISTS pairings (
  code TEXT PRIMARY KEY,
  proof_hash TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  created_ms INTEGER NOT NULL,
  expires_ms INTEGER NOT NULL,
  staff_key TEXT,
  device_id TEXT,
  revoked_ms INTEGER
);
CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  staff_key TEXT NOT NULL,
  label TEXT NOT NULL,
  created_ms INTEGER NOT NULL,
  expires_ms INTEGER NOT NULL,
  revoked_ms INTEGER,
  subscription TEXT
);
CREATE INDEX IF NOT EXISTS devices_by_staff ON devices(staff_key, revoked_ms, expires_ms);
CREATE TABLE IF NOT EXISTS alerts (
  id TEXT NOT NULL,
  staff_key TEXT NOT NULL,
  category TEXT NOT NULL,
  severity TEXT NOT NULL,
  change_count INTEGER,
  created_ms INTEGER NOT NULL,
  received_ms INTEGER,
  ack_ms INTEGER,
  server_received_ms INTEGER,
  server_ack_ms INTEGER,
  PRIMARY KEY (id, staff_key)
);
CREATE INDEX IF NOT EXISTS alerts_for_staff ON alerts(staff_key, created_ms DESC);
CREATE TABLE IF NOT EXISTS push_jobs (
  alert_id TEXT NOT NULL,
  staff_key TEXT NOT NULL,
  device_id TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'queued',
  attempts INTEGER NOT NULL DEFAULT 0,
  next_ms INTEGER NOT NULL,
  PRIMARY KEY (alert_id, staff_key, device_id)
);
CREATE INDEX IF NOT EXISTS push_jobs_due ON push_jobs(state, next_ms);
CREATE TABLE IF NOT EXISTS limits (
  key TEXT PRIMARY KEY,
  bucket INTEGER NOT NULL,
  attempts INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS bridge_status (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  last_sync_ms INTEGER NOT NULL
);
