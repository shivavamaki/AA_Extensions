"use strict";
// Server-hosted HM Process Queue dashboard.
// HM Process Queue Dashboard — shared manual checklist and queue actions for the same
// data the Ward View floating popup (content-hmq.js) shows live. Opened from
// /hmq-dashboard; all reads use the same-origin pharmacy API.

(function () {
  const norm = s => String(s || "").replace(/\s+/g, " ").trim();
  const escapeHtml = s => String(s == null ? "" : s).replace(/[&<>"']/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const COLUMNS = [
    {status: "predc", key: "predc", label: "Pre D/C queue", dateField: "preDcAt"},
    { status: "done", key: "done", label: "Completed", dateField: "completedAt" },
    { status: "process", key: "proc", label: "On Process", dateField: "startedAt" },
    { status: "new", key: "new", label: "Waiting", dateField: "createdAt" },
  ];

  let _entries = [];
  let _allPatients = false;
  let _polling = false;
  let _saving = false;
  let _noteEditing = null;
  let _rowCache = new WeakMap();
  const _dateFormatter = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "Asia/Bangkok",
  });

  function todayStr(d) {
    return bkkDay((d || new Date()).toISOString());
  }

  function fmtDateTime(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "—";
    const date = _dateFormatter.format(d);
    const time = d.toLocaleTimeString("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" });
    return { date, time };
  }

  // ── Data fetch ───────────────────────────────────────────────────────
  async function fetchQueue(from, to) {
    try {
      const r = await fetch(`/api/hmq?${new URLSearchParams(_allPatients ? { all: "1", process: "1", includePreDc: "1" } : { from, to, process: "1", includePreDc: "1" })}`, {
        cache: "no-store", credentials: "same-origin", signal: AbortSignal.timeout(90000),
      });
      if (!r.ok) return { ok: false, reason: `Could not load the queue (HTTP ${r.status}).` };
      const list = await r.json();
      if (!Array.isArray(list)) throw new Error("Unexpected queue response.");
      return { ok: true, list };
    } catch (e) {
      return { ok: false, reason: `Could not reach the pharmacy server: ${e.message || e}` };
    }
  }

  function matchesSearch(entry, q) {
    if (!q) return true;
    // Search the FULL stored name (English + Thai) even though only the Thai
    // half is displayed, plus ward/room — so an English-name or bed search
    // still finds the case.
    const hay = `${entry.hn || ""} ${entry.name || ""} ${entry.ward || ""} ${entry.room || ""}`.toLowerCase();
    return hay.includes(q.toLowerCase());
  }

  // ── Rendering ────────────────────────────────────────────────────────
  /* Names are stored as "ENGLISH NAME - ชื่อไทย" (ArcusAir's banner format).
     Pharmacy staff read the Thai half, so show that and drop the English.
     Split on the LAST " - " because English names legitimately contain a
     hyphen (SAE-LEE, MACHA-ALE); only accept the tail if it really is Thai,
     so a purely English name (JOHN DANIEL MC CORD) is left intact. */
  const THAI_RE = /[฀-๿]/;
  function thaiName(full) {
    const s = String(full || "").trim();
    const i = s.lastIndexOf(" - ");
    if (i > 0) {
      const tail = s.slice(i + 3).trim();
      if (THAI_RE.test(tail)) return tail;
    }
    return s;
  }

  /* "ตัวอย่าง มงคล, ภก." → "ตัวอย่าง มงคล" — drop ArcusAir's title suffix so
     the chip stays short. The full value remains in the log modal. */
  function shortUser(u) {
    const s = String(u || "").trim();
    if (!s || s === "Unknown") return "";
    return s.split(",")[0].trim() || s;
  }

  // HM Master layout: show only fields recorded by the queue API.
  let _status = 'all';
  function currentActivity(entry) {
    const logs = Array.isArray(entry.auditLog) ? entry.auditLog : [];
    const last = logs[logs.length - 1];
    if (last && norm(last.action)) return last;
    const col = COLUMNS.find(c => c.status === entry.status);
    return { action: col ? col.label : entry.status,
      ts: entry[col ? col.dateField : 'createdAt'] || entry.createdAt,
      user: entry.status === 'new' ? entry.addedBy : entry.status === 'process' ? entry.startedBy : '' };
  }

  function formatWaiting(minutes) {
    const total = Math.floor(minutes);
    return total >= 60 ? Math.floor(total / 60) + 'h ' + String(total % 60).padStart(2, '0') + 'm' : total + ' min';
  }

  function waitingMinutes(entry, now = Date.now()) {
    const created = Date.parse(entry.createdAt);
    const end = Date.parse(entry.startedAt || (entry.status === 'done' ? entry.completedAt : '')) || now;
    return Number.isFinite(created) ? Math.max(0, (end - created) / 60000) : null;
  }
  function waitingClass(entry) {
    const minutes = waitingMinutes(entry);
    return entry.status !== 'new' ? '' : minutes > 120 ? ' wait-priority' : minutes > 60 ? ' wait-warning' : '';
  }
  function autoChangeTime(entry) {
    return Date.parse(entry.hmProcess?.autoCheckChangedAt) || Date.parse(entry.createdAt) || 0;
  }
  function autoCheckCount(entry) {
    const checks = entry.hmProcess?.checklist || {};
    return (Number(checks.dischargeStage) > 0 ? 1 : 0) +
      ['medReturned', 'homemedordered', 'standingOrdersOff'].filter(key => checks[key] === true).length;
  }
  function activityOrder(a, b) {
    return autoCheckCount(b) - autoCheckCount(a) || autoChangeTime(a) - autoChangeTime(b) ||
      (Date.parse(a.createdAt) || 0) - (Date.parse(b.createdAt) || 0) ||
      String(a.id || '').localeCompare(String(b.id || ''));
  }

  function departmentName(entry) {
    return norm(typeof entry.department === 'string' ? entry.department : entry.ward) || 'Department not recorded';
  }
  function departmentHue(entry) {
    const key = departmentName(entry).toLowerCase();
    let hash = 0;
    for (const char of key) hash = (Math.imul(hash, 31) + char.codePointAt(0)) >>> 0;
    return hash % 360;
  }

  function ivAntibioticSummary(entry) {
    const details = entry.ivAntibioticDetails;
    if (!Array.isArray(details) || !details.length) {
      return escapeHtml(Array.isArray(entry.ivAntibiotics) ? entry.ivAntibiotics.join(', ') || 'No ATB' : 'Unavailable');
    }
    const labels = {preparing: 'Preparing', checked: 'Checked', sent: 'Sent to ward'};
    return details.map(item => {
      const time = /^(\d{2}):(\d{2})/.exec(item.adminTime || '');
      const admin = time ? ' (' + time[1] + '.' + time[2] + ')' : '';
      const stamp = fmtDateTime(item.statusAt);
      return '<div class="hmqd-iv-dose"><strong>' + escapeHtml(item.name) + '</strong>' + escapeHtml(admin) +
        '<small>' + escapeHtml(labels[item.status] || item.status || '') + (stamp === '—' ? '' : ' ' + escapeHtml(stamp.time)) + '</small></div>';
    }).join('');
  }

  function masterRow(entry) {
    const record = entry.hmProcess;
    const completed = ['done', 'predc'].includes(entry.status);
    const checks = record?.checklist || {};
    const steps = record?.steps || {};
    const cell = (v, cls = '') => '<td class="' + cls + '">' + escapeHtml(v == null ? '' : v) + '</td>';
    const auto = value => '<td class="sheet-auto"><span class="hmqd-check-badge ' + (value === true ? 'yes' : 'neutral') + '">' + (value === true ? '✓ Yes' : value === false ? '○ No' : '—') + '</span></td>';
    const select = (field, value, choices) => '<td class="sheet-manual">' + (field === 'hasAtb' ?
      '<div class="hmqd-iv-antibiotics" title="Prepared IV antibiotics in today’s IV queue">' +
      ivAntibioticSummary(entry) + '</div>' : '') + '<select data-field="' + field +
      '" data-id="' + escapeHtml(entry.id) + '" aria-label="' + field + ' for HN ' + escapeHtml(entry.hn) +
      '"' + (completed ? ' disabled title="Completed case — revert to edit"' : !record ? ' disabled title="Open this patient in HM Process on Ward View to link the visit"' : '') + '>' +
      choices.map(([v, label]) => '<option value="' + v + '"' + (String(value ?? '') === v ? ' selected' : '') + '>' + label + '</option>').join('') + '</select></td>';
    const stage = ['—', 'Discharge Advice', 'Discharge Order', 'Medical Discharge', 'Final Discharge'][checks.dischargeStage || 0] || checks.dischargeStatus || '—';
    const col = COLUMNS.find(c => c.status === entry.status);
    const actions = entry.status === 'new' ? [['start', '▶ Start']] : entry.status === 'process' ?
      [['complete', '✓ Complete'], ['revert-new', '↺ New']] : entry.status === 'predc' ? [['complete', '✓ Complete discharge'], ['revert-process', '↺ Revert admit']] : [['revert-process', '↺ Revert admit'], ['pre-dc', 'Pre D/C']];
    return '<tr class="hmqd-master-row ' + (col ? col.key : '') + waitingClass(entry) + '" data-patient-id="' + escapeHtml(entry.id) + '" style="--department-hue:' + departmentHue(entry) + '">' +
      cell(entry.queueNum) + '<td class="master-room"><span>' + escapeHtml(entry.room || '—') + '</span></td>' + '<td class="freeze-name">' + escapeHtml(thaiName(entry.name)) + '<small class="hmqd-patient-hn">' + escapeHtml(entry.hn || '—') + '</small>' + (waitingMinutes(entry) !== null ? '<small class="hmqd-wait-badge">Waiting ' + formatWaiting(waitingMinutes(entry)) + '</small>' : '') + '</td>' +
      '<td class="sheet-auto"><span class="hmqd-stage">' + escapeHtml(stage) + '</span></td>' + auto(checks.medReturned) + auto(checks.homemedordered) + auto(checks.standingOrdersOff) +
      select('hasAtb', checks.hasAtb ?? (Array.isArray(entry.ivAntibiotics) && entry.ivAntibiotics.length === 0 ? false : null), [['', 'Not checked'], ['true', 'Yes'], ['false', 'No']]) +
      select('controlledRemaining', checks.controlledRemaining === true ? 'true' : '', [['', 'Pending'], ['true', 'Complete']]) +
      select('medReconcile', record?.medReconcileCaptured ? 'done' : steps.medReconcile === 'skip' ? 'skip' : 'pending', [['pending', 'Not captured'], ['skip', 'No Medreconcile'], ['done', 'Done']]) +
      select('allocateDispensed', steps.allocateDispensed || 'pending', [['pending', 'Pending'], ['done', 'Done']]) +
      '<td class="master-remark"><div class="hmqd-note-text">' + escapeHtml(record?.note || '') + '</div>' +
      '<button class="hmqd-btn sheet-note" data-note="' + escapeHtml(entry.id) + '"' + (completed || !record ? ' disabled' : '') + ' aria-label="Edit pharmacist note">' + (record?.note ? '✎ Edit' : '＋ Add note') + '</button>' +
      (!record ? '<small class="sheet-link-warning">Open HM Process on Ward View to link this visit.</small>' :
        '<small>' + escapeHtml(record.visitid + (record.lastModifiedBy ? ' · ' + record.lastModifiedBy : '')) + '</small>') + '</td>' +
      '<td class="sheet-actions">' + cellStatus(entry.status) + actions.map(([action, label]) =>
        '<button class="hmqd-btn" data-action="' + action + '" data-id="' + escapeHtml(entry.id) + '">' + label + '</button>').join('') + '</td>' +
      '<td><button class="hmqd-log-btn" data-id="' + escapeHtml(entry.id) + '"  title="View patient log" aria-label="View log for HN ' + escapeHtml(entry.hn) + '">🕒 View log</button></td></tr>';
  }

  function cellStatus(status) {
    return '<small>' + escapeHtml(status === 'new' ? 'Waiting' : status === 'process' ? 'On Process' : status === 'predc' ? 'Pre D/C' : 'Completed') + '</small>';
  }

  async function saveChange(id, patch) {
    if (_saving) { document.getElementById('hmqd-updated').textContent = 'A save is in progress — please retry shortly'; return false; }
    const user = norm(document.getElementById('hmqd-pharmacist-select').value);
    if (!user) { alert('Select a pharmacist before saving.'); document.getElementById('hmqd-pharmacist-select').focus(); return false; }
    _saving = true;
    document.getElementById('hmqd-updated').textContent = 'Saving…';
    try {
      const response = await fetch('/api/hmq/' + encodeURIComponent(id), {
        method: 'PUT', credentials: 'same-origin', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({...patch, user}), signal: AbortSignal.timeout(15000),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Save failed (HTTP ' + response.status + ')');
      const entry = _entries.find(e => e.id === id);
      if (entry && patch.action === 'manual-check' && entry.hmProcess) {
        if (patch.field === 'note') entry.hmProcess.note = patch.value;
        else if (['hasAtb', 'controlledRemaining'].includes(patch.field)) {
          entry.hmProcess.checklist = {...entry.hmProcess.checklist, [patch.field]: patch.value};
        } else entry.hmProcess.steps = {...entry.hmProcess.steps, [patch.field]: patch.value};
      } else if (entry && result.id === id) {
        Object.assign(entry, result);
      }
      document.getElementById('hmqd-updated').textContent = 'Saved';
      if (!_noteEditing) renderActive();
      return true;
    } catch (error) {
      alert('Could not save: ' + error.message);
      document.getElementById('hmqd-updated').textContent = 'Save failed — retry';
      return false;
    } finally { _saving = false; }
  }

  function renderBoard() {
    const body = document.getElementById('hmqd-body');
    const q = norm(document.getElementById('hmqd-search').value);
    const matched = _entries.filter(e => matchesSearch(e, q));
    const filtered = matched.filter(e => _status === 'all' || e.status === _status);
    document.getElementById('hmqd-total-badge').textContent = filtered.length + ' cases';
    const dateLabel = value => value.split('-').reverse().join('/');
    const from = document.getElementById('hmqd-from').value;
    const to = document.getElementById('hmqd-to').value;
    const filters = [{ status: 'all', key: 'all', label: 'All cases' }, ...['new', 'process', 'done', 'predc'].map(status => COLUMNS.find(c => c.status === status))].map(col =>
      '<button class="hmqd-status-filter ' + col.key + '" data-status="' + col.status +
      '" aria-pressed="' + (_status === col.status) + '"><span>' + col.label + '</span>' +
      ' <b>' + matched.filter(e => col.status === 'all' || e.status === col.status).length + '</b></button>').join('');
    const headers = ['Q', 'Room', 'Patient / HN', 'Stage', 'Return', 'D/C order', 'Off order',
      'ATB before D/C', 'Controlled drugs', 'Med reconcile', 'Allocate / Dispense', 'Pharmacist note', 'Actions', 'Log'];
    const widths = [36, 60, 210, 90, 65, 65, 75, 85, 90, 85, 95, 280, 100, 75];
    const waitDuration = entry => {
      const created = Date.parse(entry.createdAt);
      const end = entry.startedAt || (entry.status === 'done' ? entry.completedAt : null);
      const until = end ? Date.parse(end) : Date.now();
      return Number.isFinite(created) && Number.isFinite(until) ? Math.max(0, until - created) : -1;
    };
    const groups = COLUMNS.filter(column => _status === 'all' || column.status === _status).map(column => {
      const rows = filtered.filter(entry => entry.status === column.status).sort((a, b) =>
        waitDuration(b) - waitDuration(a) || (Date.parse(a.createdAt) || 0) - (Date.parse(b.createdAt) || 0));
      if (!rows.length && _status === 'all') return '';
      return '<tbody><tr class="hmqd-status-group ' + column.key + '"><th colspan="14" scope="rowgroup">' +
        escapeHtml(column.label) + ' <span>' + rows.length + ' cases</span></th></tr>' +
        (rows.length ? rows.map(masterRow).join('') : '<tr><td colspan="14" class="hmqd-group-empty">No cases</td></tr>') + '</tbody>';
    }).join('');
    const scroll = body.querySelector('.hmqd-master-scroll');
    const position = scroll ? [scroll.scrollLeft, scroll.scrollTop] : [0, 0];
    body.innerHTML = '<section class="hmqd-master"><div class="hmqd-master-heading">' +
      '<div><strong>Process queue</strong><span>ทะเบียนคิว Home Medication</span></div>' +
      '<div class="hmqd-master-date">' + escapeHtml(_allPatients ? dateLabel(todayStr()) : dateLabel(from) + (from === to ? '' : ' – ' + dateLabel(to))) +
      '</div><span class="hmqd-master-readonly">Shared with 💊 HM Process</span></div>' +
      '<div class="hmqd-status-filters" aria-label="Filter queue status">' + filters + '</div>' +
      '<div class="hmqd-master-scroll" tabindex="0" role="region" aria-label="HM Master queue table">' +
      '<table class="hmqd-master-table"><colgroup>' + widths.map(w => '<col style="width:' + w + 'px">').join('') + '</colgroup><caption class="hmqd-sr-only">HM Master patient worksheet</caption><thead><tr class="sheet-groups"><th colspan="3">Patient</th><th colspan="4" class="sheet-auto-group">ตรวจสอบอัตโนมัติ · Auto check</th><th colspan="5" class="sheet-manual-group">ขั้นตอนที่ต้องทำ · Manual check</th><th colspan="2">Queue</th></tr><tr>' +
      headers.map((h, i) => '<th scope="col" class="' + (i === 2 ? 'freeze-name' : i >= 3 && i <= 6 ? 'sheet-auto' : i >= 7 && i <= 11 ? 'sheet-manual' : '') + '">' + h + '</th>').join('') +
      '</tr></thead>' + groups +
      '</table></div><div class="hmqd-master-footer">' + filtered.length + ' of ' + matched.length +
      ' cases · Longest waiting first · Bangkok time<span>Auto refresh every 8 seconds · Shared with HM Process</span></div></section>';
    const nextScroll = body.querySelector('.hmqd-master-scroll');
    nextScroll.scrollLeft = position[0];
    nextScroll.scrollTop = position[1];
  }

  function showError(reason) {
    _entries = [];
    const message = `<div class="hmqd-error">⚠️ ${escapeHtml(reason)}</div>`;
    document.getElementById("hmqd-body").innerHTML = message;
    document.getElementById("hmqd-stats").innerHTML = message;
    document.getElementById("hmqd-total-badge").textContent = "0 cases";
  }

  // ── Log modal ────────────────────────────────────────────────────────
  let _logVersion = 0;
  async function showLog(id) {
    const entry = _entries.find(e => e.id === id);
    if (!entry) return;
    const version = ++_logVersion;
    const overlay = document.getElementById('hmqd-modal-overlay');
    document.getElementById('hmqd-modal-title').textContent = 'Patient log · ' + (thaiName(entry.name) || 'Patient');
    const bed = [entry.ward, entry.room].filter(Boolean).join(' · ');
    document.getElementById('hmqd-modal-sub').textContent =
      `HN ${entry.hn || '—'} · Q${entry.queueNum ?? '?'}` + (bed ? ' · ' + bed : '');
    const queueLogs = (entry.auditLog || []).map(l => ({...l, source: 'Queue'}));
    function render(logs, warning = '') {
      document.getElementById('hmqd-modal-body').innerHTML =
        (warning ? '<div class="hmqd-log-notice">' + escapeHtml(warning) + '</div>' : '') +
        (logs.length ? [...logs].sort((a, b) => (Date.parse(b.ts) || 0) - (Date.parse(a.ts) || 0)).map(l => {
          const dt = fmtDateTime(l.ts);
          const stamp = dt === '—' ? '—' : dt.date + ' ' + dt.time;
          return '<div class="hmqd-log-entry"><span class="hmqd-log-time">' + stamp +
            '</span><div class="hmqd-log-text"><span class="hmqd-log-source">' + escapeHtml(l.source) +
            '</span> ' + escapeHtml(l.action || '') + '<div class="hmqd-log-user">' + escapeHtml(l.user || '') + '</div></div></div>';
        }).join('') : '<div class="hmqd-log-entry">No log entries.</div>');
    }
    overlay.classList.add('open');
    render(queueLogs, entry.hmProcess?.visitid ? 'Loading HM Process history…' : '');
    if (!entry.hmProcess?.visitid) return;
    try {
      const response = await fetch('/api/hmr/' + encodeURIComponent(entry.hmProcess.visitid), {
        cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const record = await response.json();
      if (version !== _logVersion || !overlay.classList.contains('open')) return;
      const processLogs = (Array.isArray(record.auditLog) ? record.auditLog : []).map(l => ({...l, source: 'HM Process'}));
      render([...queueLogs, ...processLogs]);
    } catch (error) {
      if (version === _logVersion && overlay.classList.contains('open')) {
        render(queueLogs, 'Queue history shown. HM Process history could not load; close and retry.');
      }
    }
  }

  /* ══ Statistics ═══════════════════════════════════════════════════════
     Every number here is derived from the three timestamps each case
     already carries — createdAt (queued), startedAt (pharmacist pressed
     Start), completedAt — so nothing new has to be stored server-side.

       wait    = startedAt   − createdAt   (queued, nobody working it)
       process = completedAt − startedAt   (being worked)
       total   = completedAt − createdAt

     Cases missing a timestamp are EXCLUDED from that metric rather than
     counted as zero: an unfinished case has no process time, and averaging
     it in as 0 would silently drag every average down. */
  const MIN = 60000;

  function _mins(a, b) {
    if (!a || !b) return null;
    const t0 = Date.parse(a), t1 = Date.parse(b);
    if (isNaN(t0) || isNaN(t1)) return null;
    const d = (t1 - t0) / MIN;
    return d >= 0 ? d : null;          // clock skew / reverted case
  }

  function _median(xs) {
    if (!xs.length) return null;
    const s = [...xs].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  function fmtMins(v) {
    if (v == null) return "—";
    if (v < 1) return "<1m";
    if (v < 60) return `${Math.round(v)}m`;
    const h = Math.floor(v / 60), m = Math.round(v % 60);
    return m ? `${h}h ${m}m` : `${h}h`;
  }

  /* Bangkok calendar day of a UTC timestamp — matches the server's own
     bucketing, so a case queued at 04:00 Bangkok lands on the right day. */
  function bkkDay(iso) {
    const t = Date.parse(iso);
    if (isNaN(t)) return "";
    return new Date(t + 7 * 3600 * 1000).toISOString().slice(0, 10);
  }
  function bkkHour(iso) {
    const t = Date.parse(iso);
    if (isNaN(t)) return null;
    return new Date(t + 7 * 3600 * 1000).getUTCHours();
  }

  function computeStats(entries) {
    const waits = [], procs = [], totals = [];
    const byDay = new Map(), byHour = new Array(24).fill(0);
    const byWard = new Map(), byPharm = new Map();
    let done = 0, active = 0, waiting = 0;

    for (const e of entries) {
      const day = bkkDay(e.reportingAt || (e.status === "done" ? e.completedAt : e.createdAt));
      if (day) byDay.set(day, (byDay.get(day) || 0) + 1);
      const hr = bkkHour(e.createdAt);
      if (hr != null) byHour[hr]++;

      const ward = String(e.ward || "").trim() || "—";
      byWard.set(ward, (byWard.get(ward) || 0) + 1);

      if (e.status === "done") done++;
      else if (e.status === "process") active++;
      else waiting++;

      const w = _mins(e.createdAt, e.startedAt);
      const p = _mins(e.startedAt, e.completedAt);
      const t = _mins(e.createdAt, e.completedAt);
      if (w != null) waits.push(w);
      if (p != null) procs.push(p);
      if (t != null) totals.push(t);

      const who = shortUser(e.startedBy);
      if (who && p != null) {
        const cur = byPharm.get(who) || { n: 0, mins: 0 };
        cur.n++; cur.mins += p;
        byPharm.set(who, cur);
      }
    }

    const days = [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    return {
      total: entries.length, done, active, waiting,
      medWait: _median(waits), medProc: _median(procs), medTotal: _median(totals),
      avgPerDay: days.length ? entries.length / days.length : 0,
      days,
      byHour,
      wards: [...byWard.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8),
      pharmacists: [...byPharm.entries()]
        .map(([k, v]) => [k, v.n, v.mins / v.n])
        .sort((a, b) => b[1] - a[1]).slice(0, 8),
      waits, procs,
    };
  }

  /* ── Chart primitives ──────────────────────────────────────────────
     Hand-authored SVG: no library, no CDN (MV3 CSP blocks both). Marks
     are thin with 4px rounded data-ends anchored to the baseline; the
     grid is recessive; values are direct-labelled selectively, never on
     every mark. Series colours come from --c1/--c2 so both themes get
     their own validated step rather than an automatic flip. */
  function svgBars(rows, opts) {
    const o = Object.assign({ h: 150, pad: 26, label: v => v, unit: "" }, opts || {});
    if (!rows.length) return `<div class="hmqd-nodata">No data in this range.</div>`;
    const max = Math.max(...rows.map(r => r[1]), 1);
    const n = rows.length;
    const W = 640, H = o.h, bw = Math.max(3, Math.min(34, (W - o.pad) / n - 4));
    const step = (W - o.pad) / n;
    // Label every bar when they fit, otherwise thin them out — never a
    // number on every mark when they would collide.
    const every = n <= 12 ? 1 : Math.ceil(n / 12);
    const bars = rows.map((r, i) => {
      const bh = Math.max(2, (r[1] / max) * (H - 34));
      const x = o.pad + i * step + (step - bw) / 2;
      const y = H - 20 - bh;
      const lbl = (i % every === 0)
        ? `<text x="${x + bw / 2}" y="${H - 7}" class="hmqd-cx" text-anchor="middle">${escapeHtml(String(r[0]))}</text>`
        : "";
      const val = (i % every === 0 && r[1] > 0)
        ? `<text x="${x + bw / 2}" y="${y - 4}" class="hmqd-cv" text-anchor="middle">${o.label(r[1])}</text>`
        : "";
      return `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="4" class="hmqd-bar">
                <title>${escapeHtml(String(r[0]))} · ${o.label(r[1])}${o.unit}</title></rect>${lbl}${val}`;
    }).join("");
    return `<svg viewBox="0 0 ${W} ${H}" class="hmqd-svg" role="img"
      aria-label="${escapeHtml(o.aria || "bar chart")}">
      <line x1="${o.pad}" y1="${H - 20}" x2="${W}" y2="${H - 20}" class="hmqd-axis"/>
      ${bars}</svg>`;
  }

  function svgHBars(rows, opts) {
    const o = Object.assign({ label: v => v, unit: "" }, opts || {});
    if (!rows.length) return `<div class="hmqd-nodata">No data in this range.</div>`;
    const max = Math.max(...rows.map(r => r[1]), 1);
    return `<div class="hmqd-hbars">` + rows.map(r => {
      const pct = (r[1] / max) * 100;
      return `<div class="hmqd-hb">
        <span class="hmqd-hb-lbl" title="${escapeHtml(String(r[0]))}">${escapeHtml(String(r[0]))}</span>
        <span class="hmqd-hb-track"><span class="hmqd-hb-fill" style="width:${pct}%"></span></span>
        <span class="hmqd-hb-val">${o.label(r[1])}${o.unit}</span>
      </div>`;
    }).join("") + `</div>`;
  }

  /* Wait vs process, stacked — the only place two series share a mark, so
     the only place a categorical palette is needed. Two series, both
     direct-labelled in the legend; a 2px surface gap separates the fills. */
  function svgStackedStage(wait, proc) {
    if (wait == null && proc == null) {
      return `<div class="hmqd-nodata">No completed cases in this range.</div>`;
    }
    const w = wait || 0, p = proc || 0, tot = w + p || 1;
    const W = 640, H = 62, x0 = 10, bw = W - 20;
    const ww = (w / tot) * bw, pw = Math.max(0, (p / tot) * bw - 2);
    return `<svg viewBox="0 0 ${W} ${H}" class="hmqd-svg" role="img"
      aria-label="Median time per stage: ${fmtMins(wait)} waiting, ${fmtMins(proc)} in process">
      <rect x="${x0}" y="14" width="${ww}" height="26" rx="4" class="hmqd-s1"><title>Waiting ${fmtMins(wait)}</title></rect>
      <rect x="${x0 + ww + 2}" y="14" width="${pw}" height="26" rx="4" class="hmqd-s2"><title>In process ${fmtMins(proc)}</title></rect>
      <text x="${x0}" y="56" class="hmqd-cx">Waiting ${fmtMins(wait)}</text>
      <text x="${W - 10}" y="56" class="hmqd-cx" text-anchor="end">In process ${fmtMins(proc)}</text>
    </svg>`;
  }

  function renderStats() {
    const el = document.getElementById("hmqd-stats");
    if (!el) return;
    const q = norm(document.getElementById("hmqd-search").value || "");
    const rows = _entries.filter(e => e.status !== "predc" && matchesSearch(e, q));
    if (!rows.length) {
      el.innerHTML = `<div class="hmqd-error">No cases in this range.</div>`;
      return;
    }
    const s = computeStats(rows);

    const tile = (v, lbl, sub) => `<div class="hmqd-tile">
      <div class="hmqd-tile-v">${v}</div>
      <div class="hmqd-tile-l">${lbl}</div>
      ${sub ? `<div class="hmqd-tile-s">${sub}</div>` : ""}</div>`;

    el.innerHTML = `
      <div class="hmqd-kpis">
        ${tile(s.total, "Cases", `${s.done} completed · ${s.active} on process · ${s.waiting} new`)}
        ${tile(s.avgPerDay.toFixed(1), "Cases / day", `over ${s.days.length} day${s.days.length === 1 ? "" : "s"}`)}
        ${tile(fmtMins(s.medWait), "Median wait", "queued → started")}
        ${tile(fmtMins(s.medProc), "Median process", "started → completed")}
      </div>

      <div class="hmqd-panel">
        <h3>Cases per day</h3>
        <p class="hmqd-sub">Queued per Bangkok calendar day.</p>
        ${svgBars(s.days.map(([d, n]) => [d.slice(5), n]), {
          aria: "Cases queued per day", h: 170,
        })}
      </div>

      <div class="hmqd-panel">
        <h3>Median time per stage</h3>
        <p class="hmqd-sub">Where a case's time actually goes — median of
          ${s.waits.length} waits and ${s.procs.length} processed cases.
          Median, not mean: one forgotten case left open overnight would
          otherwise dominate the average.</p>
        ${svgStackedStage(s.medWait, s.medProc)}
        <div class="hmqd-legend">
          <span><i class="hmqd-sw1"></i>Waiting (queued → started)</span>
          <span><i class="hmqd-sw2"></i>In process (started → completed)</span>
        </div>
      </div>

      <div class="hmqd-panel">
        <h3>When cases arrive</h3>
        <p class="hmqd-sub">Queued by hour of day — where the staffing pressure sits.</p>
        ${svgBars(s.byHour.map((n, h) => [String(h).padStart(2, "0"), n]), {
          aria: "Cases queued by hour of day", h: 150,
        })}
      </div>

      <div class="hmqd-grid2">
        <div class="hmqd-panel">
          <h3>Busiest wards</h3>
          <p class="hmqd-sub">Cases per ward, top 8.</p>
          ${svgHBars(s.wards, { unit: "" })}
        </div>
        <div class="hmqd-panel">
          <h3>Pharmacist workload</h3>
          <p class="hmqd-sub">Cases completed, with median process time each.</p>
          ${s.pharmacists.length
            ? svgHBars(s.pharmacists.map(p => [`${p[0]} · ${fmtMins(p[2])}`, p[1]]))
            : `<div class="hmqd-nodata">No completed cases with a recorded pharmacist.</div>`}
        </div>
      </div>

      <div class="hmqd-panel">
        <h3>Daily detail</h3>
        <div class="hmqd-scroll">
          <table class="hmqd-dtable">
            <thead><tr><th>Day</th><th>Cases</th><th>Completed</th><th>Median wait</th><th>Median process</th></tr></thead>
            <tbody>${s.days.map(([d]) => {
              const dr = rows.filter(e => bkkDay(e.reportingAt || (e.status === "done" ? e.completedAt : e.createdAt)) === d);
              const w = dr.map(e => _mins(e.createdAt, e.startedAt)).filter(v => v != null);
              const p = dr.map(e => _mins(e.startedAt, e.completedAt)).filter(v => v != null);
              return `<tr><td>${d}</td><td class="n">${dr.length}</td>
                <td class="n">${dr.filter(e => e.status === "done").length}</td>
                <td class="n">${fmtMins(_median(w))}</td>
                <td class="n">${fmtMins(_median(p))}</td></tr>`;
            }).reverse().join("")}</tbody>
          </table>
        </div>
      </div>`;
  }

  // ── Load / refresh ───────────────────────────────────────────────────
  // Default to all queue patients; date ranges remain available for history.
  let _lastKey = "";
  let _loadVersion = 0;
  let _loading = 0;

  async function load(force) {
    const from = document.getElementById("hmqd-from").value;
    const to   = document.getElementById("hmqd-to").value;
    if (!_allPatients && (!from || !to)) return;
    const key = _allPatients ? "all" : `${from}|${to}`;
    const version = ++_loadVersion;
    if (!force && key === _lastKey) {
      renderActive();
      document.getElementById("hmqd-updated").textContent = "Loaded";
      return;
    }
    document.getElementById("hmqd-updated").textContent = "Loading queue…";
    _loading++;
    let r;
    try { r = await fetchQueue(from, to); } finally { _loading--; }
    if (version !== _loadVersion) return;
    if (!r.ok) { _lastKey = ""; document.getElementById("hmqd-updated").textContent = "Refresh failed — retrying"; if (!_entries.length) showError(r.reason); return; }
    _lastKey = key;
    _entries = r.list.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    _rowCache = new WeakMap();
    if (!_noteEditing) renderActive();
    document.getElementById("hmqd-updated").textContent = `Updated ${new Date().toLocaleTimeString("en-GB")}`;
  }

  function setRange(days) {
    _allPatients = days === "all";
    const to = new Date();
    const from = days === 0 || _allPatients ? new Date(to) : new Date(to.getTime() - (days - 1) * 24 * 3600 * 1000);
    document.getElementById("hmqd-from").value = _allPatients ? "" : todayStr(from);
    document.getElementById("hmqd-to").value   = _allPatients ? "" : todayStr(to);
    document.querySelectorAll(".hmqd-quick-ranges .hmqd-btn").forEach((b) => b.classList.remove("active"));
  }

  /* Render whichever tab is showing. Both views read the same _entries, so
     switching tabs never re-queries the server. */
  let _tab = "board";
  function renderActive() {
    if (_tab === "stats") renderStats(); else renderBoard();
  }

  function switchTab(name) {
    _tab = name;
    document.querySelectorAll(".hmqd-tab").forEach(b => {
      const on = b.dataset.tab === name;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    document.getElementById("hmqd-body").hidden  = name !== "board";
    document.getElementById("hmqd-stats").hidden = name !== "stats";
    renderActive();
  }

  function wire() {
    document.querySelectorAll(".hmqd-tab").forEach(b =>
      b.addEventListener("click", () => switchTab(b.dataset.tab)));
    // Refresh forces a re-query even when the window is unchanged.
    document.getElementById("hmqd-refresh").addEventListener("click", () => load(true));
    let searchTimer;
    document.getElementById("hmqd-search").addEventListener("input", () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(renderActive, 120);
    });

    document.getElementById("hmqd-search-clear").addEventListener("click", () => {
      clearTimeout(searchTimer);
      const search = document.getElementById("hmqd-search");
      search.value = "";
      renderActive();
      search.focus();
    });

    document.querySelectorAll(".hmqd-quick-ranges .hmqd-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const range = btn.dataset.range;
        setRange(range === "all" ? "all" : range === "today" ? 0 : Number(range));
        btn.classList.add("active");
        load();
      });
    });

    // Wrap: a listener would otherwise pass the Event object as `force`.
    function dateChanged() {
      _allPatients = false;
      document.querySelectorAll(".hmqd-quick-ranges .hmqd-btn").forEach(b => b.classList.remove("active"));
      load();
    }
    document.getElementById("hmqd-from").addEventListener("change", dateChanged);
    document.getElementById("hmqd-to").addEventListener("change", dateChanged);

    document.getElementById('hmqd-body').addEventListener('change', async e => {
      const select = e.target.closest('select[data-field]');
      if (!select) return;
      const field = select.dataset.field;
      const value = ['hasAtb', 'controlledRemaining'].includes(field) ?
        (select.value === '' ? null : select.value === 'true') : select.value;
      select.disabled = true;
      const saved = await saveChange(select.dataset.id, {action: 'manual-check', field, value});
      if (!saved) { renderActive(); }
    });
    document.getElementById("hmqd-body").addEventListener("click", (e) => {
      const action = e.target.closest('[data-action]');
      if (action) {
        action.disabled = true;
        const id = action.dataset.id;
        const transition = action.dataset.action;
        saveChange(id, {action: transition}).then(saved => {
          if (!saved || transition !== 'start') return;
          _status = 'process';
          _tab = 'board';
          switchTab('board');
          // Locate by the stable queue ID, independent of department grouping.
          const row = [...document.querySelectorAll('[data-patient-id]')].find(row => row.dataset.patientId === id);
          if (row) {
            row.classList.add('hmqd-patient-focus');
            row.setAttribute('tabindex', '-1');
            row.scrollIntoView({block: 'center', inline: 'nearest', behavior: 'smooth'});
            row.focus({preventScroll: true});
          }
        }).finally(() => { action.disabled = false; });
        return;
      }
      const saveNote = e.target.closest('[data-note-save]');
      if (saveNote) {
        const textarea = document.getElementById('hmqd-note-editor');
        saveNote.disabled = true;
        saveChange(saveNote.dataset.noteSave, {action: 'manual-check', field: 'note', value: textarea.value}).then(saved => {
          if (saved) { _noteEditing = null; renderActive(); }
          else saveNote.disabled = false;
        });
        return;
      }
      if (e.target.closest('[data-note-cancel]')) { _noteEditing = null; renderActive(); return; }
      const note = e.target.closest('[data-note]');
      if (note) {
        if (_saving || _noteEditing) return;
        const entry = _entries.find(e => e.id === note.dataset.note);
        if (!entry?.hmProcess) return;
        _noteEditing = entry.id;
        const cell = note.closest('td');
        cell.innerHTML = '<textarea id="hmqd-note-editor" maxlength="4000" aria-label="Pharmacist note">' +
          escapeHtml(entry.hmProcess.note || '') + '</textarea><div class="hmqd-note-actions"><button class="hmqd-btn" data-note-save="' +
          escapeHtml(entry.id) + '">Save</button><button class="hmqd-btn" data-note-cancel>Cancel</button></div>';
        document.getElementById('hmqd-note-editor').focus();
        return;
      }
      const status = e.target.closest('[data-status]');
      if (status) {
        _status = status.dataset.status;
        renderBoard();
        document.querySelector('[data-status="' + _status + '"]').focus();
        return;
      }
      const btn = e.target.closest(".hmqd-log-btn");
      if (btn) showLog(btn.dataset.id);
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') document.getElementById('hmqd-modal-overlay').classList.remove('open');
    });
    document.getElementById("hmqd-modal-close").addEventListener("click", () => {
      document.getElementById("hmqd-modal-overlay").classList.remove("open");
    });
    document.getElementById("hmqd-modal-overlay").addEventListener("click", (e) => {
      if (e.target.id === "hmqd-modal-overlay") e.currentTarget.classList.remove("open");
    });
  }

  let _staffSelectedManually = false;
  let _detectedStaffName = '';
  function applyDetectedStaff() {
    if (_staffSelectedManually) return;
    const select = document.getElementById('hmqd-pharmacist-select');
    const canonical = value => norm(value).replace(/,/g, '').toLowerCase();
    const match = [...select.options].find(option => option.value && canonical(option.value) === canonical(_detectedStaffName));
    select.value = match ? match.value : '';
    document.getElementById('hmqd-staff-hint').textContent = match ? 'Detected from ArcusAir' : 'Select a pharmacist';
  }
  async function loadPharmacistOptions() {
    const select = document.getElementById('hmqd-pharmacist-select');
    select.addEventListener('change', () => {
      _staffSelectedManually = !!select.value;
      document.getElementById('hmqd-staff-hint').textContent = select.value ? 'Selected from saved pharmacist list' : 'Select a pharmacist';
    });
    try {
      const response = await fetch('/api/hmq-pharmacists', {
        cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(90000),
      });
      if (!response.ok) throw new Error('Could not load pharmacist list');
      const data = await response.json();
      const names = Array.isArray(data.names) ? data.names.filter(name => typeof name === 'string') : [];
      select.innerHTML = '<option value="">' + (names.length ? 'Select pharmacist…' : 'No recorded pharmacists') + '</option>' +
        names.map(name => '<option value="' + escapeHtml(name) + '">' + escapeHtml(name) + '</option>').join('');
      select.disabled = !names.length;
      applyDetectedStaff();
    } catch (_) {
      select.innerHTML = '<option value="">List unavailable — refresh to retry</option>';
      select.disabled = true;
    }
  }

  function detectStaffName() {
    const hint = document.getElementById('hmqd-staff-hint');
    let requestId = '';
    window.addEventListener('message', event => {
      if (event.source !== window || event.origin !== location.origin ||
          event.data?.type !== 'BKN_HMQ_STAFF_RESULT' || event.data.requestId !== requestId || _staffSelectedManually) return;
      _detectedStaffName = typeof event.data.name === 'string' ? event.data.name.trim() : '';
      applyDetectedStaff();
    });
    function request() {
      if (_staffSelectedManually || document.hidden) return;
      requestId = typeof globalThis.crypto?.randomUUID === 'function'
        ? globalThis.crypto.randomUUID()
        : 'hmq-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
      window.postMessage({type: 'BKN_HMQ_REQUEST_STAFF', requestId}, location.origin);
    }
    hint.textContent = 'Auto-detecting from ArcusAir…';
    request();
    setTimeout(request, 1500);
    setInterval(request, 15000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) request(); });
  }

  wire();
  setRange(0);
  document.querySelector('.hmqd-quick-ranges .hmqd-btn[data-range="today"]')?.classList.add("active");
  load();
  // Optional staff detection must never prevent queue initialization.
  try { detectStaffName(); } catch (error) {
    document.getElementById('hmqd-staff-hint').textContent = 'Select a pharmacist';
    console.warn('[HMQ] Staff detection unavailable:', error);
  }
  void loadPharmacistOptions();
  // Refresh new cases and status changes automatically while visible.
  async function pollQueue() {
    if (document.hidden || _polling || _saving || _loading || _noteEditing || document.activeElement?.matches('#hmqd-body select, #hmqd-body textarea, #hmqd-body input')) return;
    _polling = true;
    try { await load(true); } finally { _polling = false; }
  }
  setInterval(pollQueue, 8000);
  setInterval(() => {
    if (!document.hidden && !_saving && !_noteEditing && _tab === 'board' &&
        !document.activeElement?.matches('#hmqd-body select, #hmqd-body textarea, #hmqd-body input')) renderBoard();
  }, 30000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) pollQueue();
  });
})();
