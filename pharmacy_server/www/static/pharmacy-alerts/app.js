'use strict';

const $ = id => document.getElementById(id);
const BASE = '/api/pharmacy-alerts';
const TOKEN_KEY = 'bkn-alert-session';
const DELIVERY = { queued: 'Queued', accepted: 'LINE accepted', failed: 'Failed', expired: 'Expired', cancelled: 'Cancelled', 'quota-exhausted': 'Monthly quota exhausted', unconfirmed: 'Delivery unconfirmed' };
const formatter = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
let token = '';
try { token = sessionStorage.getItem(TOKEN_KEY) || ''; } catch (_) {}
let current = null;
let sessionVersion = 0;
let loading = false;
let sending = false;
let sendKey = null;
let sendPayload = null;
let testKey = null;

function setToken(value) {
  token = value;
  sessionVersion++;
  try { if (value) sessionStorage.setItem(TOKEN_KEY, value); else sessionStorage.removeItem(TOKEN_KEY); } catch (_) {}
}
function eventKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, '0')).join('');
}
function feedback(message, error = false, login = false) {
  const target = $(login ? 'login-feedback' : 'feedback');
  target.textContent = message;
  target.classList.toggle('error', error);
}
async function api(path, body, authenticated = true) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  const headers = { Accept: 'application/json' };
  if (authenticated && token) headers.Authorization = 'Bearer ' + token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  try {
    const response = await fetch(path, { method: body === undefined ? 'GET' : 'POST', headers,
      body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store', signal: controller.signal });
    const result = await response.json();
    if (!response.ok) { const error = new Error(result.error || 'Request failed'); error.status = response.status; throw error; }
    return result;
  } finally { clearTimeout(timer); }
}
function showLogin(message = '') {
  setToken(''); current = null; sendKey = sendPayload = testKey = null;
  $('app-view').hidden = true; $('login-view').hidden = false;
  $('password').value = ''; $('message').value = ''; $('sent-alerts').replaceChildren();
  $('connection').textContent = 'Sign in'; feedback(message, !!message, true); updateButtons();
}
function updateButtons() {
  const line = current?.line;
  const ready = !!line?.connected && line.remainingAlerts > 0 && !sending && !current?.alerts;
  $('send').disabled = !ready || !$('message').value.trim();
  $('line-test').disabled = !ready;
  $('text-count').textContent = `${$('message').value.length}/1000`;
}
function element(tag, text, css = '') {
  const node = document.createElement(tag); node.textContent = text;
  if (css) node.className = css;
  return node;
}
function renderHistory() {
  const list = $('sent-alerts'); list.replaceChildren();
  const records = (current?.sent || []).filter(record => record.lineDelivery && (!$('pending-only').checked || !record.lineDelivery.acknowledgedAt));
  if (!records.length) { list.append(element('p', 'No alerts in this view.', 'muted')); return; }
  for (const record of records) {
    const entry = document.createElement('article'); entry.className = 'sent-record';
    const line = record.lineDelivery;
    entry.append(element('p', record.message || record.title, 'message-text'),
      element('p', `${formatter.format(new Date(record.createdAt))} · ${record.sender} · ${record.severity}`, 'small'),
      element('p', line.acknowledgedAt ? 'Acknowledged ' + formatter.format(new Date(line.acknowledgedAt)) : DELIVERY[line.state] || line.state,
        line.acknowledgedAt ? 'delivery acknowledged' : 'delivery'));
    list.append(entry);
  }
}
function render(result) {
  const previous = current; current = result;
  $('login-view').hidden = true; $('app-view').hidden = false;
  $('account').textContent = 'Signed in as ' + result.username;
  $('connection').textContent = 'Server connected';
  const line = result.line || {};
  $('remaining').textContent = line.connected ? (line.remainingMessages ?? Math.max(0, line.limit - line.used)) : '—';
  $('members').textContent = line.connected ? line.members : '—';
  $('alerts-left').textContent = line.connected ? line.remainingAlerts : '—';
  $('quota-progress').max = line.limit || 300;
  $('quota-progress').value = Math.min(line.used || 0, line.limit || 300);
  $('line-status').textContent = line.connected ? 'LINE connected' : 'Unavailable';
  $('line-status').classList.toggle('active', !!line.connected);
  $('quota-detail').textContent = line.connected ? `${line.used} of ${line.limit} recipient messages used. Each send uses approximately ${line.members}.` : line.error || 'LINE quota check pending.';
  $('line-test').hidden = !result.canManage;
  if (result.alerts) feedback('Server update pending. Restart the pharmacy server to activate LINE-only sending.', true);
  $('updated').textContent = 'Updated ' + formatter.format(new Date());
  if (!previous || JSON.stringify(previous.sent) !== JSON.stringify(result.sent)) renderHistory();
  updateButtons();
}
async function refresh() {
  if (!token || loading) return;
  const version = sessionVersion; loading = true;
  try { const result = await api(BASE); if (version === sessionVersion) render(result); }
  catch (error) {
    if (version !== sessionVersion) return;
    if (error.status === 401 || error.status === 403) showLogin(error.message);
    else { $('connection').textContent = 'Server unavailable'; current = null; updateButtons(); feedback(error.message, true); }
  } finally { loading = false; }
}
$('login-form').addEventListener('submit', async event => {
  event.preventDefault(); event.submitter.disabled = true;
  try {
    const result = await api('/api/auth/login', { username: $('username').value.trim(), password: $('password').value }, false);
    $('password').value = '';
    if (result.mustChangePw) throw new Error('Change your initial password in the pharmacy server admin portal.');
    setToken(result.token); await refresh();
  } catch (error) { feedback(error.message, true, true); }
  finally { event.submitter.disabled = false; }
});
$('send-form').addEventListener('submit', async event => {
  event.preventDefault(); if (sending || $('send').disabled) return;
  const payload = { text: $('message').value.trim(), severity: $('severity').value };
  const serialized = JSON.stringify(payload);
  if (serialized !== sendPayload) { sendKey = eventKey(); sendPayload = serialized; }
  sending = true; updateButtons();
  try {
    await api(BASE + '/send', { ...payload, eventKey: sendKey });
    sendKey = sendPayload = null; $('message').value = ''; feedback('LINE alert queued. Check the delivery history.');
    await refresh();
  } catch (error) { feedback(error.message, true); }
  finally { sending = false; updateButtons(); }
});
$('line-test').addEventListener('click', async () => {
  if (sending || $('line-test').disabled) return;
  if (!confirm(`Send one LINE test to ${current.line.members} group members?`)) return;
  sending = true; updateButtons(); testKey ||= eventKey();
  try { await api(BASE + '/line-test', { eventKey: testKey }); testKey = null; feedback('LINE test queued.'); await refresh(); }
  catch (error) { feedback(error.message, true); }
  finally { sending = false; updateButtons(); }
});
$('message').addEventListener('input', updateButtons);
$('refresh').addEventListener('click', refresh);
$('pending-only').addEventListener('change', renderHistory);
$('signout').addEventListener('click', async () => { try { await api('/api/auth/logout', {}); } finally { showLogin(); } });

// Remove registrations and cached pages left by the retired staff receiver app.
async function retireReceiver() {
  if ('serviceWorker' in navigator) {
    const scope = new URL('./', location.href).href;
    for (const registration of await navigator.serviceWorker.getRegistrations()) {
      if (registration.scope === scope) {
        const subscription = await registration.pushManager.getSubscription().catch(() => null);
        if (subscription) await subscription.unsubscribe().catch(() => {});
        await registration.unregister();
      }
    }
  }
  if ('caches' in window) for (const key of await caches.keys()) if (key.startsWith('bkn-pharmacy-alerts-')) await caches.delete(key);
  try { localStorage.removeItem('bkn-alert-push-owner'); } catch (_) {}
}
retireReceiver().catch(() => {});
if (token) refresh(); else showLogin();
setInterval(refresh, 10000);
