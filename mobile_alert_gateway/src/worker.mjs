// LINE-only webhook and private acknowledgement bridge.
const RETENTION = 30 * 86400000;
const HEADERS = {
  'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
};
const keyPattern = /^[a-f0-9]{64}$/;
const encode = new TextEncoder();
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const random = length => hex(crypto.getRandomValues(new Uint8Array(length)));
const digest = async value => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encode.encode(value))));
const json = (value, status = 200, extra = {}) => Response.json(value, { status, headers: { ...HEADERS, ...extra } });
class Fault extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function fail(status, message) { throw new Fault(status, message); }
function only(value, names) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !names.includes(key))) fail(400, 'Unexpected fields');
}
async function body(request) {
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) fail(415, 'JSON required');
  const reader = request.body?.getReader();
  if (!reader) fail(400, 'JSON body required');
  let size = 0;
  const chunks = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 65_536) { await reader.cancel(); fail(413, 'Body too large'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  try { return JSON.parse(new TextDecoder().decode(bytes)); } catch { fail(400, 'Invalid JSON'); }
}
function equal(a, b) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}
async function bridgeAuth(request, env) {
  const token = request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (!keyPattern.test(env.ALERT_BRIDGE_SECRET || '') || !token || !equal(await digest(token), await digest(env.ALERT_BRIDGE_SECRET))) fail(401, 'Bridge authentication required');
}

let lineToken = null;

async function replyToLineMention(env, replyToken) {
  if (!env.LINE_CHANNEL_ID) return;
  const now = Date.now();
  if (!lineToken || lineToken.channel !== env.LINE_CHANNEL_ID || lineToken.expiresAt <= now) {
    const response = await fetch('https://api.line.me/oauth2/v3/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'client_credentials', client_id: env.LINE_CHANNEL_ID, client_secret: env.LINE_CHANNEL_SECRET }),
      redirect: 'error'
    });
    if (!response.ok) throw new Error('LINE token request failed');
    const value = await response.json();
    if (typeof value.access_token !== 'string' || !value.access_token || !Number.isFinite(value.expires_in) || value.expires_in <= 60) throw new Error('LINE token response invalid');
    lineToken = { channel: env.LINE_CHANNEL_ID, token: value.access_token, expiresAt: now + (value.expires_in - 60) * 1000 };
  }
  const result = await fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'POST', headers: { Authorization: `Bearer ${lineToken.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ replyToken, messages: [{ type: 'text', text: 'สวัสดีค่ะ BKN Pharmacy Alert รับข้อความแล้วค่ะ 🔔\nเมื่อได้รับการแจ้งเตือน กรุณากด “รับทราบ” และตรวจสอบงานในระบบเภสัชกรรม' }] }),
    redirect: 'error'
  });
  if (!result.ok) throw new Error('LINE reply request failed');
}

// Accept pairing, acknowledgements and explicit mentions in the designated group.
// Ordinary group conversation, user identities and message content are never stored.
async function lineWebhook(request, env, now, ctx) {
  if (request.method !== 'POST') fail(405, 'Method not supported');
  if (!env.LINE_CHANNEL_SECRET) fail(503, 'LINE webhook is awaiting configuration');
  const signature = request.headers.get('x-line-signature') || '';
  if (!/^[A-Za-z0-9+/]{43}=$/.test(signature)) fail(401, 'Invalid LINE signature');
  const reader = request.body?.getReader();
  if (!reader) fail(400, 'Missing LINE event');
  let size = 0;
  const chunks = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 65536) { await reader.cancel(); fail(413, 'Body too large'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  const key = await crypto.subtle.importKey('raw', encode.encode(env.LINE_CHANNEL_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const valid = await crypto.subtle.verify('HMAC', key, Uint8Array.from(atob(signature), char => char.charCodeAt(0)), bytes);
  if (!valid) fail(401, 'Invalid LINE signature');
  let input;
  try { input = JSON.parse(new TextDecoder().decode(bytes)); } catch { fail(400, 'Invalid LINE event'); }
  if (!Array.isArray(input.events)) fail(400, 'Invalid LINE events');
  for (const event of input.events) {
    const group = event.source?.groupId;
    if (event.source?.type !== 'group' || !/^C[0-9a-f]{32}$/.test(group || '')) continue;
    const code = event.type === 'message' && event.message?.type === 'text' && /^BKN LINK ([A-F0-9]{12})$/.exec(event.message.text || '');
    if (code) {
      await env.ALERTS.prepare('UPDATE line_group SET group_id=?,paired_ms=?,code_hash=NULL,expires_ms=NULL WHERE id=1 AND code_hash=? AND expires_ms>?')
        .bind(group, now, await digest(code[1]), now).run();
    } else if (event.type === 'postback') {
      const ack = /^ack=([a-f0-9]{32})$/.exec(event.postback?.data || '');
      if (ack) await env.ALERTS.prepare('INSERT OR IGNORE INTO line_ack(group_id,alert_id,ack_ms) SELECT group_id,?,? FROM line_group WHERE id=1 AND group_id=?')
        .bind(ack[1], now, group).run();
    } else if (event.type === 'leave') {
      await env.ALERTS.prepare('UPDATE line_group SET group_id=NULL,paired_ms=NULL WHERE id=1 AND group_id=?').bind(group).run();
    } else if (event.type === 'message' && event.mode === 'active' && event.message?.type === 'text'
      && Array.isArray(event.message.mention?.mentionees)
      && event.message.mention.mentionees.some(mention => mention.type === 'user' && mention.isSelf === true)
      && typeof event.replyToken === 'string' && event.replyToken.length > 0 && event.replyToken.length <= 128) {
      const paired = await env.ALERTS.prepare('SELECT id FROM line_group WHERE id=1 AND group_id=?').bind(group).first();
      if (paired) {
        const reply = replyToLineMention(env, event.replyToken).catch(() => console.warn('LINE mention reply failed'));
        if (ctx) ctx.waitUntil(reply);
        else await reply;
      }
    }
  }
  return json({ ok: true });
}

async function bridge(request, env, path, now) {
  await bridgeAuth(request, env);
  const db = env.ALERTS;
  if (path === '/bridge/line-state' && request.method === 'GET') {
    const group = await db.prepare('SELECT group_id AS groupId,paired_ms AS pairedAt FROM line_group WHERE id=1').first();
    const acks = group?.groupId ? await db.prepare('SELECT alert_id AS id,ack_ms AS acknowledgedAt FROM line_ack WHERE group_id=? AND ack_ms>=? ORDER BY ack_ms DESC LIMIT 500')
      .bind(group.groupId, now - RETENTION).all() : { results: [] };
    return json({ groupId: group?.groupId ?? null, pairedAt: group?.pairedAt ?? null, acknowledgements: acks.results });
  }
  // Older hospital processes can finish syncing without exposing retired phone data.
  if (path === '/bridge/state' && request.method === 'GET') return json({ devices: [], receipts: [] });
  if (path !== '/bridge/line-pair' && path !== '/bridge/heartbeat') fail(410, 'Mobile receiver service retired');
  if (request.method !== 'POST') fail(405, 'Method not supported');
  only(await body(request), []);
  if (path === '/bridge/line-pair') {
    if (!env.LINE_CHANNEL_SECRET) fail(503, 'Set LINE_CHANNEL_SECRET first');
    const code = random(6).toUpperCase();
    await db.prepare('INSERT INTO line_group(id,code_hash,expires_ms) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET code_hash=excluded.code_hash,expires_ms=excluded.expires_ms')
      .bind(await digest(code), now + 600_000).run();
    return json({ code, expiresAt: now + 600_000 });
  }
  await db.prepare('INSERT INTO bridge_status(id,last_sync_ms) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET last_sync_ms=excluded.last_sync_ms').bind(now).run();
  return json({ ok: true });
}

const RETIRE_SW = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil((async () => {
  const subscription = await self.registration.pushManager.getSubscription().catch(() => null);
  if (subscription) await subscription.unsubscribe().catch(() => {});
  for (const key of await caches.keys()) if (key.startsWith('bkn-remote-alerts-')) await caches.delete(key);
  await self.registration.unregister();
})()));`;

export async function handle(request, env, now = Date.now(), ctx = null) {
  const path = new URL(request.url).pathname;
  if (path === '/api/health' && request.method === 'GET') return json({ ok: true, service: 'bkn-line-alert-gateway' });
  if (path === '/sw.js' && request.method === 'GET') return new Response(RETIRE_SW, { headers: { ...HEADERS, 'Content-Type': 'text/javascript; charset=utf-8' } });
  if (!env.ALERTS || !keyPattern.test(env.ALERT_BRIDGE_SECRET || '')) fail(503, 'Gateway unavailable');
  if (path === '/line/webhook') return lineWebhook(request, env, now, ctx);
  if (path.startsWith('/bridge/')) return bridge(request, env, path, now);
  return json({ error: 'Mobile receiver service retired. Pharmacy alerts use LINE.' }, 410,
    { 'Set-Cookie': '__Host-bkn_alert_device=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0' });
}

export default {
  async fetch(request, env, ctx) {
    try { return await handle(request, env, Date.now(), ctx); }
    catch (error) {
      if (error instanceof Fault) return json({ error: error.message }, error.status);
      console.warn('LINE gateway request failed');
      return json({ error: 'Gateway temporarily unavailable' }, 503);
    }
  },
  async scheduled(event, env) {
    await env.ALERTS.prepare('DELETE FROM line_ack WHERE ack_ms<?').bind(Date.now() - RETENTION).run();
  }
};
