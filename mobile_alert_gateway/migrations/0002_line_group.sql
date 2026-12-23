CREATE TABLE IF NOT EXISTS line_group (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  group_id TEXT,
  paired_ms INTEGER,
  code_hash TEXT,
  expires_ms INTEGER
);
CREATE TABLE IF NOT EXISTS line_ack (
  group_id TEXT NOT NULL,
  alert_id TEXT NOT NULL,
  ack_ms INTEGER NOT NULL,
  PRIMARY KEY (group_id, alert_id)
);
