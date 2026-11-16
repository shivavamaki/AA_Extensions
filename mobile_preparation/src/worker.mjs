const COOKIE = '__Host-bkn_mobile';
const DAY = 86400000, OFFSET = 7 * 3600000;
const DEVICE_LIFETIME = 90 * DAY;
const deviceCookie = (token, expires, now) => `${COOKIE}=${token}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${Math.max(0, Math.floor((expires-now)/1000))}`;
export const midnight = now => Math.floor((now + OFFSET) / DAY) * DAY + DAY - OFFSET;
export const bangkokDay = now => new Date(now + OFFSET).toISOString().slice(0, 10);
const hex = bytes => [...bytes].map(n => n.toString(16).padStart(2, '0')).join('');
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const hash = async value => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))));
class Fault extends Error { constructor(status, message) { super(message); this.status = status; } }
const fail = (status, message) => { throw new Fault(status, message); };
const headers = {
  'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff', 'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
};
const json = (value, status = 200, extra = {}) => Response.json(value, {status, headers: {...headers, ...extra}});
const bearer = request => request.headers.get('Authorization')?.replace(/^Bearer /, '') || '';
const only = (body, names) => {
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(key => !names.includes(key))) fail(400, 'Unexpected fields');
};
const text = (value, max = 160) => typeof value === 'string' && value.length > 0 && value.length <= max && !/[\u0000-\u001f]/.test(value);
const packageId = value => typeof value === 'string' && /^pkg_[a-f0-9]{32}$/.test(value);
async function body(request) {
  const reader = request.body?.getReader();
  if (!reader) fail(400, 'JSON body required');
  let size = 0, pieces = [];
  for (;;) {
    const {done, value} = await reader.read(); if (done) break;
    size += value.length;
    if (size > 65536) { await reader.cancel(); fail(413, 'Body too large'); }
    pieces.push(value);
  }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const piece of pieces) { bytes.set(piece, offset); offset += piece.length; }
  try { return JSON.parse(new TextDecoder().decode(bytes)); } catch { fail(400, 'Invalid JSON'); }
}
async function publisher(request, env) {
  const supplied = bearer(request);
  if (!env.BRIDGE_SECRET || env.BRIDGE_SECRET.length < 32 || !supplied || await hash(supplied) !== await hash(env.BRIDGE_SECRET)) fail(401, 'Bridge authentication required');
}
async function staff(request, db, now) {
  const cookie = request.headers.get('Cookie') || '';
  const token = cookie.split(';').map(v => v.trim()).find(v => v.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1) || '';
  if (!/^[a-f0-9]{64}$/.test(token)) fail(401, 'Register this phone with the pharmacy server');
  const session = await db.prepare('SELECT * FROM sessions WHERE token_hash=? AND expires_at>? AND revoked=0 AND device_id IS NOT NULL').bind(await hash(token), now).first();
  if (!session) fail(401, 'Device registration expired or was revoked. Register this phone again.');
  session.credential = token;
  return session;
}
async function assigned(db, id, user, now) {
  return db.prepare(`SELECT p.* FROM packages p JOIN assignments a ON a.package_id=p.id
    WHERE p.id=? AND a.staff_id=? AND p.expires_at>? AND p.revoked=0`).bind(id, user.staff_id, now).first();
}
export function validatePackage(input, now) {
  only(input, ['schemaVersion', 'packageId', 'revision', 'orderNumber', 'sourceCapturedAt', 'medicineRows', 'assignedStaffIds', 'sourceEvent']);
  if (input.sourceEvent !== undefined && input.sourceEvent !== 'first_check_allocate_clicked') fail(400, 'Invalid source event');
  if (input.schemaVersion !== 1 || !packageId(input.packageId) || !Number.isSafeInteger(input.revision) || input.revision < 1 ||
      typeof input.orderNumber !== 'string' || !/^[IOE][A-Za-z0-9._/-]{1,159}$/.test(input.orderNumber)) fail(400, 'Invalid package identity');
  const captured = Date.parse(input.sourceCapturedAt);
  if (!Number.isFinite(captured) || captured > now + 30000 || now - captured > 300000 || bangkokDay(captured) !== bangkokDay(now)) fail(400, 'Capture a fresh order snapshot for today');
  if (!Array.isArray(input.medicineRows) || input.medicineRows.length < 1 || input.medicineRows.length > 200) fail(400, 'Medicine rows required');
  const ids = new Set();
  for (const row of input.medicineRows) {
    only(row, ['rowId', 'code', 'sourceChecked']);
    if (!text(row.rowId, 80) || !text(row.code, 80) || typeof row.sourceChecked !== 'boolean' || ids.has(row.rowId)) fail(400, 'Invalid medicine row');
    ids.add(row.rowId);
  }
  const assigned = input.assignedStaffIds;
  if (!Array.isArray(assigned) || !assigned.length || assigned.length > 40 || assigned.some(id => !text(id, 100)) || new Set(assigned).size !== assigned.length) fail(400, 'Assign between 1 and 40 unique staff accounts');
  return {schemaVersion: 1, packageId: input.packageId, revision: input.revision, orderNumber: input.orderNumber,
    sourceCapturedAt: new Date(captured).toISOString(), publishedAt: new Date(now).toISOString(),
    validUntil: new Date(midnight(now)).toISOString(), contentMode: 'checker-codes-only', medicineRows: input.medicineRows,
    ...(input.sourceEvent ? {sourceEvent: input.sourceEvent} : {})};
}

export async function handle(request, env, now = Date.now()) {
  const url = new URL(request.url), path = url.pathname, db = env.bknmobile;
  if (!['GET', 'POST', 'PUT'].includes(request.method)) fail(405, 'Method not supported');
  if (request.method !== 'GET' && request.headers.get('Origin') && request.headers.get('Origin') !== url.origin) fail(403, 'Cross-origin action refused');
  if (path === '/api/health' && request.method === 'GET') return json({ok: true, service: 'mobile-preparation', mode: 'preparation-acknowledgements'});
  if (!path.startsWith('/mobile/') && !path.startsWith('/bridge/')) {
    if (!['/', '/index.html', '/app.js', '/app.css', '/scanner.js'].includes(path) || request.method !== 'GET') fail(404, 'Not found');
    const response = await env.ASSETS.fetch(request);
    return new Response(response.body, {status: response.status, headers: {...Object.fromEntries(response.headers), ...headers}});
  }
  if (!db) fail(503, 'Database binding bknmobile is missing');
  if (path.startsWith('/bridge/')) {
    await publisher(request, env);
    if (path === '/bridge/pairings/approve' && request.method === 'POST') {
      const input = await body(request); only(input, ['code', 'staffId']);
      if (!/^[A-F0-9]{12}$/.test(input.code || '') || !text(input.staffId, 100)) fail(400, 'Pairing code and verified staff required');
      const deviceId = 'dev_' + random().slice(0,32);
      const result = await db.prepare('UPDATE pairings SET staff_id=?,device_id=? WHERE code=? AND expires_at>? AND staff_id IS NULL')
        .bind(input.staffId, deviceId, input.code, now).run();
      if (!result.meta.changes) fail(409, 'Registration code expired or already approved');
      return json({ok: true, deviceId, staffId: input.staffId, approvedAt: now, state: 'awaiting_phone_confirmation'});
    }
    const publish = path.match(/^\/bridge\/packages\/(pkg_[a-f0-9]{32})$/);
    if (publish && request.method === 'GET') {
      const row = await db.prepare('SELECT payload FROM packages WHERE id=? AND revoked=0 AND expires_at>?').bind(publish[1],now).first();
      if (!row) fail(404, 'Active package unavailable');
      const assignments = await db.prepare('SELECT staff_id FROM assignments WHERE package_id=? ORDER BY staff_id').bind(publish[1]).all();
      return json({package:JSON.parse(row.payload),assignedStaffIds:assignments.results.map(row=>row.staff_id)});
    }
    if (publish && request.method === 'PUT') {
      const input = await body(request), payload = validatePackage(input, now);
      const nonce = random();
      if (payload.packageId !== publish[1]) fail(400, 'Package ID mismatch');
      // Revision and assignments change together. A stale publish cannot replace assignments.
      const changes = await db.batch([
        db.prepare(`INSERT INTO packages(id,revision,order_number,expires_at,payload,publish_nonce) VALUES(?,?,?,?,?,?)
          ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,order_number=excluded.order_number,
          expires_at=excluded.expires_at,payload=excluded.payload,publish_nonce=excluded.publish_nonce
          WHERE packages.revision<excluded.revision AND packages.revoked=0 AND packages.order_number=excluded.order_number
          AND packages.expires_at=excluded.expires_at`).bind(payload.packageId, payload.revision, payload.orderNumber, midnight(now), JSON.stringify(payload), nonce),
        db.prepare(`DELETE FROM assignments WHERE package_id=? AND EXISTS(SELECT 1 FROM packages WHERE id=? AND publish_nonce=?)`).bind(payload.packageId, payload.packageId, nonce),
        ...input.assignedStaffIds.map(id => db.prepare(`INSERT OR IGNORE INTO assignments(package_id,staff_id)
          SELECT ?,? WHERE EXISTS(SELECT 1 FROM packages WHERE id=? AND publish_nonce=?)`).bind(payload.packageId, id, payload.packageId, nonce))
      ]);
      if (!changes[0].meta.changes) fail(409, 'Publish requires a newer revision of the same active daily order');
      return json({ok: true, package: payload});
    }
    const revoke = path.match(/^\/bridge\/packages\/(pkg_[a-f0-9]{32})\/revoke$/);
    if (revoke && request.method === 'POST') {
      await db.prepare('UPDATE packages SET revoked=1 WHERE id=?').bind(revoke[1]).run();
      return json({ok: true});
    }
    if (path === '/bridge/staff/revoke' && request.method === 'POST') {
      const input = await body(request); only(input, ['staffId']); if (!text(input.staffId, 100)) fail(400, 'Staff ID required');
      await db.batch([
        db.prepare('UPDATE sessions SET revoked=1 WHERE staff_id=?').bind(input.staffId),
        db.prepare('DELETE FROM pairings WHERE staff_id=?').bind(input.staffId)
      ]);
      return json({ok: true});
    }
    if (path === '/bridge/devices' && request.method === 'GET') {
      const after = url.searchParams.get('after') || '';
      if (after && !/^dev_[a-f0-9]{32}$/.test(after)) fail(400, 'Invalid device cursor');
      const result = await db.prepare(`SELECT device_id,staff_id,registered_at,last_seen_at,expires_at,revoked
        FROM sessions WHERE device_id>? ORDER BY device_id LIMIT 100`).bind(after).all();
      return json({devices: result.results, nextCursor: result.results.at(-1)?.device_id || null});
    }
    const deviceRevoke = path.match(/^\/bridge\/devices\/(dev_[a-f0-9]{32})\/revoke$/);
    if (deviceRevoke && request.method === 'POST') {
      await db.batch([
        db.prepare('UPDATE sessions SET revoked=1 WHERE device_id=?').bind(deviceRevoke[1]),
        db.prepare('DELETE FROM pairings WHERE device_id=?').bind(deviceRevoke[1])
      ]);
      return json({ok: true});
    }
    if (path === '/bridge/submissions' && request.method === 'GET') {
      const cursor = Number(url.searchParams.get('cursor') || 0);
      if (!Number.isSafeInteger(cursor) || cursor < 0) fail(400, 'Invalid cursor');
      const result = await db.prepare('SELECT * FROM submissions WHERE seq>? ORDER BY seq LIMIT 100').bind(cursor).all();
      return json({rows: result.results, nextCursor: result.results.at(-1)?.seq || cursor});
    }
    // Receipt means a durable local review inbox, not clinical acceptance or dispensing.
    const receipt = path.match(/^\/bridge\/submissions\/(sub_[a-f0-9]{32})\/receipt$/);
    if (receipt && request.method === 'POST') {
      await db.prepare("UPDATE submissions SET disposition='received_for_internal_review' WHERE id=?").bind(receipt[1]).run();
      return json({ok: true});
    }
    fail(404, 'Not found');
  }
  if (path === '/mobile/pairings' && request.method === 'POST') {
    if (!env.BRIDGE_SECRET || env.BRIDGE_SECRET.length < 32) fail(503, 'Phone pairing is not configured');
    const key = 'pair:' + await hash(request.headers.get('CF-Connecting-IP') || 'local') + ':' + Math.floor(now / 600000);
    const limit = await db.prepare(`INSERT INTO limits(key,hits,expires_at) VALUES(?,1,?)
      ON CONFLICT(key) DO UPDATE SET hits=hits+1 RETURNING hits`).bind(key, now + 600000).first();
    if (limit.hits > 10) fail(429, 'Too many pairing requests. Try again later.');
    const token = random(), code = random().slice(0, 12).toUpperCase();
    await db.prepare('INSERT INTO pairings(code,token_hash,expires_at) VALUES(?,?,?)').bind(code, await hash(token), now + 600000).run();
    return json({code, pollToken: token, expiresAt: now + 600000}, 201);
  }
  if (path === '/mobile/pairings/status' && request.method === 'POST') {
    const token = bearer(request);
    if (!/^[a-f0-9]{64}$/.test(token)) fail(401, 'Pairing token required');
    const pairing = await db.prepare('SELECT * FROM pairings WHERE token_hash=? AND expires_at>?').bind(await hash(token), now).first();
    if (!pairing) fail(410, 'Pairing expired. Start again.');
    if (!pairing.staff_id) return json({state: 'waiting'});
    // The persistent credential never enters JavaScript or the approval helper.
    const credential = random(), expires = now + DEVICE_LIFETIME;
    const results = await db.batch([
      db.prepare(`INSERT INTO sessions(token_hash,staff_id,expires_at,device_id,registered_at,last_seen_at)
        SELECT ?,staff_id,?,device_id,?,? FROM pairings WHERE code=? AND expires_at>? AND staff_id IS NOT NULL AND device_id IS NOT NULL`)
        .bind(await hash(credential), expires, now, now, pairing.code, now),
      db.prepare('DELETE FROM pairings WHERE code=?').bind(pairing.code)
    ]);
    if (!results[0].meta.changes) fail(410, 'Registration already claimed or revoked. Start again.');
    return json({state: 'paired', staffId: pairing.staff_id, deviceId: pairing.device_id, expiresAt: expires}, 200,
      {'Set-Cookie': deviceCookie(credential, expires, now)});
  }
  const user = await staff(request, db, now);
  if (path === '/mobile/session' && request.method === 'GET') {
    // Renew only a still-valid registration, at most once per day. Revocation wins.
    if (now - user.last_seen_at >= DAY) {
      await db.prepare(`UPDATE sessions SET expires_at=MAX(expires_at,?),last_seen_at=MAX(last_seen_at,?)
        WHERE token_hash=? AND revoked=0 AND expires_at>?`).bind(now + DEVICE_LIFETIME, now, user.token_hash, now).run();
    }
    const live = await db.prepare('SELECT * FROM sessions WHERE token_hash=? AND revoked=0 AND expires_at>?').bind(user.token_hash, now).first();
    if (!live) fail(401, 'Device registration unavailable');
    return json({staffId: live.staff_id, deviceId: live.device_id, expiresAt: live.expires_at}, 200,
      {'Set-Cookie': deviceCookie(user.credential, live.expires_at, now)});
  }
  if (path === '/mobile/logout' && request.method === 'POST') {
    await db.prepare('UPDATE sessions SET revoked=1 WHERE token_hash=?').bind(user.token_hash).run();
    return json({ok: true}, 200, {'Set-Cookie': `${COOKIE}=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0`});
  }
  if (path === '/mobile/order-lookup' && request.method === 'POST') {
    const input = await body(request); only(input, ['orderNumber']);
    if (!text(input.orderNumber)) fail(400, 'Scan an order number');
    const matches = await db.prepare(`SELECT p.* FROM packages p JOIN assignments a ON a.package_id=p.id
      WHERE p.order_number=? AND a.staff_id=? AND p.expires_at>? AND p.revoked=0 LIMIT 2`).bind(input.orderNumber, user.staff_id, now).all();
    if (matches.results.length !== 1) fail(404, 'No single available order package. Ask the workstation to publish or review it.');
    const row = matches.results[0];
    return json({package: JSON.parse(row.payload)});
  }
  const submit = path.match(/^\/mobile\/packages\/(pkg_[a-f0-9]{32})\/submissions$/);
  if (submit && request.method === 'POST') {
    const input = await body(request); only(input, ['submissionId', 'revision', 'action']);
    if (!/^sub_[a-f0-9]{32}$/.test(input.submissionId || '') || !Number.isSafeInteger(input.revision) || input.action !== 'preparation_acknowledged') fail(400, 'Invalid preparation submission');
    const row = await assigned(db, submit[1], user, now);
    if (!row) fail(404, 'Package unavailable');
    if (row.revision !== input.revision) fail(409, 'Order changed. Scan again and review the latest revision.');
    await db.prepare(`INSERT OR IGNORE INTO submissions(id,package_id,revision,staff_id,received_at)
      SELECT ?,p.id,p.revision,?,? FROM packages p JOIN assignments a ON a.package_id=p.id
      WHERE p.id=? AND p.revision=? AND p.expires_at>? AND p.revoked=0 AND a.staff_id=?`).bind(input.submissionId, user.staff_id, now, row.id, input.revision, now, user.staff_id).run();
    const stored = await db.prepare('SELECT * FROM submissions WHERE id=?').bind(input.submissionId).first();
    if (!stored || stored.package_id !== row.id || stored.revision !== input.revision || stored.staff_id !== user.staff_id) fail(409, 'Submission conflict or order already acknowledged. Ask the workstation to review.');
    return json({ok: true, submissionId: stored.id, state: stored.disposition, receivedAt: stored.received_at});
  }
  fail(404, 'Not found');
}

export default {
  async scheduled(event, env) {
    const now = event.scheduledTime;
    await env.bknmobile.batch([
      env.bknmobile.prepare('DELETE FROM assignments WHERE package_id IN (SELECT id FROM packages WHERE expires_at<=?)').bind(now),
      env.bknmobile.prepare('DELETE FROM packages WHERE expires_at<=?').bind(now),
      env.bknmobile.prepare('DELETE FROM pairings WHERE expires_at<=?').bind(now),
      env.bknmobile.prepare('DELETE FROM sessions WHERE expires_at<=?').bind(now),
      env.bknmobile.prepare('DELETE FROM limits WHERE expires_at<=?').bind(now)
    ]);
  },
  async fetch(request, env) {
    try { return await handle(request, env); }
    catch (error) { return json({error: error instanceof Fault ? error.message : 'Service unavailable. No preparation is confirmed; retry the same submission.'}, error.status || 503); }
  }
};
