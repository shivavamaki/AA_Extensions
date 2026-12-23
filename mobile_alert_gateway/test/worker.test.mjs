import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { handle } from '../src/worker.mjs';

const NOW = Date.parse('2026-12-21T10:45:00Z');
const SECRET = 'a'.repeat(64), ALICE = 'b'.repeat(64), BOB = 'c'.repeat(64), ID = 'd'.repeat(32);
const origin = 'https://alert-test.example';

function fixture() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../migrations/0001_alert_gateway.sql', import.meta.url), 'utf8'));
  sqlite.exec(readFileSync(new URL('../migrations/0002_line_group.sql', import.meta.url), 'utf8'));
  class Statement {
    constructor(sql, args = []) { this.sql = sql; this.args = args; }
    bind(...args) { return new Statement(this.sql, args); }
    first() { return sqlite.prepare(this.sql).get(...this.args) || null; }
    all() { return { results: sqlite.prepare(this.sql).all(...this.args) }; }
    run() { return { meta: { changes: Number(sqlite.prepare(this.sql).run(...this.args).changes) } }; }
  }
  const env = { ALERT_BRIDGE_SECRET: SECRET, ALERTS: { prepare: sql => new Statement(sql), batch(statements) {
    sqlite.exec('BEGIN');
    try { const results = statements.map(statement => statement.run()); sqlite.exec('COMMIT'); return results; }
    catch (error) { sqlite.exec('ROLLBACK'); throw error; }
  } } };
  async function call(path, value, { bearer = false, cookie, now = NOW, requestOrigin = origin } = {}) {
    const headers = {};
    if (value !== undefined) { headers['Content-Type'] = 'application/json'; headers.Origin = requestOrigin; }
    if (bearer) headers.Authorization = 'Bearer ' + SECRET;
    if (cookie) headers.Cookie = cookie;
    try {
      const response = await handle(new Request(origin + path, { method: value === undefined ? 'GET' : 'POST', headers,
        body: value === undefined ? undefined : JSON.stringify(value) }), env, now);
      return { status: response.status, body: await response.json(), cookies: response.headers.getSetCookie().map(c => c.split(';')[0]) };
    } catch (error) { if (!error.status) throw error; return { status: error.status, error: error.message }; }
  }
  return { sqlite, env, call };
}

test('LINE group pairing, acknowledgement and mention-only replies require signature and approved group', async t => {
  const f = fixture();
  f.env.LINE_CHANNEL_SECRET = 'a'.repeat(32);
  f.env.LINE_CHANNEL_ID = '123456';
  const outbound = t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === 'https://api.line.me/oauth2/v3/token') return Response.json({ access_token: 'test-token', expires_in: 900 });
    assert.equal(url, 'https://api.line.me/v2/bot/message/reply');
    assert.equal(options.headers.Authorization, 'Bearer test-token');
    assert.equal(JSON.parse(options.body).messages[0].type, 'text');
    return Response.json({});
  });
  const group = 'C' + '1'.repeat(32), other = 'C' + '2'.repeat(32);
  const pair = await f.call('/bridge/line-pair', {}, { bearer: true });
  assert.equal(pair.status, 200);
  assert.equal((await f.call('/bridge/line-state')).status, 401);
  const webhook = async (events, valid = true) => {
    const body = JSON.stringify({ events });
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(f.env.LINE_CHANNEL_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const signature = Buffer.from(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body))).toString('base64');
    try {
      const result = await handle(new Request(origin + '/line/webhook', { method: 'POST', body,
        headers: { 'x-line-signature': valid ? signature : Buffer.alloc(32).toString('base64') } }), f.env, NOW);
      return result.status;
    } catch (error) { return error.status; }
  };
  const link = { type: 'message', source: { type: 'group', groupId: group }, message: { type: 'text', text: 'BKN LINK ' + pair.body.code } };
  assert.equal(await webhook([link], false), 401);
  assert.equal((await f.call('/bridge/line-state', undefined, { bearer: true })).body.groupId, null);
  assert.equal(await webhook([link]), 200);
  assert.equal(await webhook([{ ...link, source: { type: 'group', groupId: other } }]), 200);
  assert.equal((await f.call('/bridge/line-state', undefined, { bearer: true })).body.groupId, group);
  const ack = { type: 'postback', source: { type: 'group', groupId: other }, postback: { data: 'ack=' + ID } };
  await webhook([ack]);
  assert.equal((await f.call('/bridge/line-state', undefined, { bearer: true })).body.acknowledgements.length, 0);
  ack.source.groupId = group;
  await webhook([ack, ack]);
  assert.deepEqual((await f.call('/bridge/line-state', undefined, { bearer: true })).body.acknowledgements, [{ id: ID, acknowledgedAt: NOW }]);
  const message = { type: 'message', mode: 'active', replyToken: 'synthetic-reply-1', source: { type: 'group', groupId: group },
    message: { type: 'text', text: 'Ordinary group conversation' } };
  const mention = { ...message, message: { type: 'text', text: '@BKN Pharmacy Alert', mention: { mentionees: [{ type: 'user', isSelf: true }] } } };
  await webhook([message, { ...mention, mode: 'standby' }, { ...mention, source: { type: 'group', groupId: other } }]);
  await webhook([{ ...message, message: { type: 'text', text: '@All', mention: { mentionees: [{ type: 'all' }] } } },
    { ...message, message: { type: 'text', text: '@Other', mention: { mentionees: [{ type: 'user', isSelf: false }] } } }]);
  await webhook([mention], false);
  assert.equal(outbound.mock.callCount(), 0);
  assert.equal(await webhook([mention]), 200);
  assert.equal(outbound.mock.callCount(), 2);
  assert.equal(JSON.parse(outbound.mock.calls[1].arguments[1].body).replyToken, 'synthetic-reply-1');
  await webhook([{ ...mention, replyToken: 'synthetic-reply-2' }]);
  assert.equal(outbound.mock.callCount(), 3); // Reuse the short-lived token for the next mention.
});

test('retired receiver endpoints refuse requests and old registrations are revoked', async () => {
  const f = fixture();
  const result = await f.call('/api/pair/start', { label: 'Old phone' });
  assert.equal(result.status, 410);
  assert.equal((await f.call('/api/inbox')).status, 410);
  assert.equal((await f.call('/bridge/publish', {}, { bearer: true })).status, 410);
  assert.equal((await f.call('/bridge/line-state')).status, 401);
  assert.deepEqual((await f.call('/bridge/state', undefined, { bearer: true })).body, { devices: [], receipts: [] });
  const worker = await handle(new Request(origin+'/sw.js'), f.env, NOW);
  assert.ok((await worker.text()).includes('unregister'));
  f.sqlite.prepare('INSERT INTO devices(id,token_hash,staff_key,label,created_ms,expires_ms,subscription) VALUES(?,?,?,?,?,?,?)').run('phone','token','staff','phone',NOW,NOW+10000,'subscription');
  f.sqlite.prepare('INSERT INTO pairings(code,proof_hash,label,created_ms,expires_ms) VALUES(?,?,?,?,?)').run('code','proof','phone',NOW,NOW+10000);
  f.sqlite.prepare('INSERT INTO push_jobs(alert_id,staff_key,device_id,next_ms) VALUES(?,?,?,?)').run('a','staff','phone',NOW);
  f.sqlite.exec(readFileSync(new URL('../migrations/0003_retire_mobile_receivers.sql',import.meta.url),'utf8'));
  const device = f.sqlite.prepare('SELECT revoked_ms,subscription FROM devices').get();
  assert.ok(device.revoked_ms); assert.equal(device.subscription,null);
  assert.ok(f.sqlite.prepare('SELECT revoked_ms FROM pairings').get().revoked_ms);
  assert.equal(f.sqlite.prepare('SELECT state FROM push_jobs').get().state,'cancelled');
});
