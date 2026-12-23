-- Retain delivery and acknowledgement history, but revoke every phone registration.
UPDATE devices SET revoked_ms = COALESCE(revoked_ms, CAST(strftime('%s','now') AS INTEGER) * 1000), subscription = NULL;
UPDATE pairings SET revoked_ms = COALESCE(revoked_ms, CAST(strftime('%s','now') AS INTEGER) * 1000);
UPDATE push_jobs SET state = 'cancelled' WHERE state = 'queued';
