-- Daily pilot sessions must not silently become persistent registrations.
UPDATE sessions SET revoked=1;
ALTER TABLE sessions ADD COLUMN device_id TEXT;
ALTER TABLE sessions ADD COLUMN registered_at INTEGER;
ALTER TABLE sessions ADD COLUMN last_seen_at INTEGER;
CREATE UNIQUE INDEX sessions_device ON sessions(device_id);
ALTER TABLE pairings ADD COLUMN device_id TEXT;
-- Old pending approvals use the old protocol and must be restarted.
DELETE FROM pairings;
