/* page-iv-worklist.js — v2 live board.
 *
 * Default view is ward-grouped, rooms in numeric order: that is the order the
 * pharmacy actually works and the porter actually walks. The kanban board is
 * still there behind a toggle for the "what stage is everything at" question.
 *
 * `loadRows()` is the ONLY place that knows where rows come from — point it at
 * GET /api/iv-worklist when the getter lands and delete the demo branch.
 */
(function () {
  'use strict';

  function root_version() { return window.IV_VERSION || null; }

  const C = window.IVWorklistCore;
  const S = window.IVSticker;
  const U = window.IVUser;
  const DEMO = new URLSearchParams(location.search).get('demo') !== '0';

  const state = {
    rows: [],
    view: 'ward',                                   // ward (default) | board
    f: { slots: [], wards: [], drugs: [], statuses: [], q: '' },
    selectedId: null,
    knownIds: new Set(),     // for new-case detection across polls
    filtersOpen: false,
    firstLoad: true,
    collapsedWards: new Set(),
  };

  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;         // textContent: patient names
    return n;
  };

  // ── Data ──────────────────────────────────────────────────────────────────

  /** The ONLY place that knows where rows come from. Server is the store. */
  async function loadRows() {
    const r = await api('/api/iv-worklist?date=' + todayStr());
    if (!r.ok) throw new Error('worklist ' + r.status);
    return r.json;
  }

  /** Bangkok-local date — the server keys a day's file on the ward's date, so
   *  a UTC-derived string would ask for the wrong file after 17:00 local. */
  function todayStr() {
    const d = new Date();
    return d.getFullYear() + '-' +
           String(d.getMonth() + 1).padStart(2, '0') + '-' +
           String(d.getDate()).padStart(2, '0');
  }

  /* Route through BKNData when the portal's client is present (it knows the
     server URL and carries auth); fall back to a same-origin fetch. */
  async function api(path, opts) {
    if (window.BKNData && window.BKNData.serverFetch) {
      return window.BKNData.serverFetch(path, opts);
    }
    /* Reached only if shared-data-client.js failed to load. This page is served
       from chrome-extension://, so a bare fetch('/api/...') resolves against the
       EXTENSION origin and can never reach the pharmacy server — it 404s and the
       board renders empty, which looks exactly like "no work today". Say so. */
    console.warn('[iv-worklist] BKNData missing — cannot reach the pharmacy server');
    const r = await fetch(path, opts);
    let json = null;
    try { json = await r.json(); } catch (_) {}
    return { ok: r.ok, status: r.status, json };
  }

  let atbLoading = false;
  async function loadAtbRequests() {
    if (atbLoading || document.hidden) return;
    atbLoading = true;
    const host = $('ivw-atb-requests');
    try {
      const response = await api('/api/hm-atb-requests');
      if (!response.ok || !Array.isArray(response.json)) return;
      host.replaceChildren();
      host.hidden = !response.json.length;
      if (host.hidden) return;
      host.append(el('h3', '', '🔔 ATB before discharge · ' + response.json.length));
      for (const request of response.json) {
        const row = el('div', 'ivw-atb-request');
        row.append(el('span', '', [request.name, 'HN ' + request.hn, request.visitid, request.ward, request.room].filter(Boolean).join(' · ')));
        row.append(el('small', '', 'Requested by ' + (request.requestedBy || '—')));
        const button = el('button', 'ivw-btn', 'รับทราบ · Acknowledge');
        button.addEventListener('click', async () => {
          const user = $('ivw-prep-by').value.trim();
          if (!user) { alert('Enter your staff name before acknowledging.'); $('ivw-prep-by').focus(); return; }
          button.disabled = true;
          try {
            const saved = await api('/api/hm-atb-requests/' + encodeURIComponent(request.visitid), {
              method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'acknowledge', user}),
            });
            if (!saved.ok) throw new Error(saved.json?.error || 'Could not acknowledge');
            row.remove();
            if (!host.querySelector('.ivw-atb-request')) host.hidden = true;
            await loadAtbRequests();
          } catch (error) { alert(error.message); button.disabled = false; }
        });
        row.append(button); host.append(row);
      }
    } finally { atbLoading = false; }
  }
  setTimeout(() => void loadAtbRequests().catch(console.error), 0);
  setInterval(() => void loadAtbRequests().catch(console.error), 10000);

  // ── Filter chips ──────────────────────────────────────────────────────────

  function chip(label, active, onToggle, extraCls) {
    const b = el('button', 'ivw-chip' + (active ? ' is-on' : '') + (extraCls ? ' ' + extraCls : ''), label);
    b.addEventListener('click', onToggle);
    return b;
  }

  function toggle(arr, v) {
    const i = arr.indexOf(v);
    if (i === -1) arr.push(v); else arr.splice(i, 1);
  }

  function renderFilters() {
    const fc = C.facets(state.rows.filter(row => !row.removedAt));

    function quickFilter(id, values, selected, label) {
      const select = $(id);
      select.replaceChildren();
      const all = el('option', '', label); all.value = ''; select.append(all);
      values.forEach(value => { const option = el('option', '', value); option.value = value; select.append(option); });
      if (selected.length > 1) { const multi = el('option', '', selected.length + ' selected'); multi.value = '__multiple__'; multi.disabled = true; select.append(multi); select.value = '__multiple__'; }
      else select.value = selected[0] || '';
    }
    quickFilter('ivw-admin-filter', fc.slots, state.f.slots, 'All times');
    quickFilter('ivw-medicine-filter', fc.drugs, state.f.drugs, 'All medicines');

    // Admin time — every slot the master sheet uses, in clock order.
    const slots = $('ivw-f-slots');
    slots.textContent = '';
    fc.slots.forEach(s => slots.appendChild(
      chip(s + ':00', state.f.slots.includes(s),
           () => { toggle(state.f.slots, s); renderFilters(); render(); })));

    const wards = $('ivw-f-wards');
    wards.textContent = '';
    fc.wards.forEach(w => {
      const b = chip(w, state.f.wards.includes(w),
                     () => { toggle(state.f.wards, w); renderFilters(); render(); });
      b.dataset.ward = w;            // active chip wears the ward's own colour
      wards.appendChild(b);
    });

    const drugs = $('ivw-f-drugs');
    drugs.textContent = '';
    fc.drugs.forEach(d => drugs.appendChild(
      chip(d, state.f.drugs.includes(d),
           () => { toggle(state.f.drugs, d); renderFilters(); render(); })));

    const st = $('ivw-f-status');
    st.textContent = '';
    C.FLOW.concat(C.TERMINAL).forEach(s => st.appendChild(
      chip(C.LABEL[s].icon + ' ' + C.LABEL[s].th, state.f.statuses.includes(s),
           () => { toggle(state.f.statuses, s); renderFilters(); render(); },
           'is-' + s)));
  }

  /** Human summary of the active filters — printed on the send report. */
  function filterText() {
    const p = [];
    if (state.f.slots.length)    p.push('เวลา ' + state.f.slots.map(s => s + ':00').join(', '));
    if (state.f.wards.length)    p.push(state.f.wards.join(', '));
    if (state.f.drugs.length)    p.push(state.f.drugs.join(', '));
    if (state.f.statuses.length) p.push(state.f.statuses.map(s => C.LABEL[s].en).join(', '));
    if (state.f.q)               p.push('"' + state.f.q + '"');
    return p.length ? p.join('  ·  ') : 'ทั้งหมด · All';
  }

  // ── User (bench identity) ─────────────────────────────────────────────────

  function fillStaffList() {
    const dl = $('ivw-staff-list');
    if (!dl) return;
    dl.textContent = '';
    (U.state.staff || []).forEach(st => {
      const o = document.createElement('option');
      o.value = st.name;
      o.label = st.role || '';
      dl.appendChild(o);
    });
  }

  function wireUserBoxes() {
    const p = $('ivw-prep-by'), c = $('ivw-check-by');
    p.value = U.state.preparedBy || '';
    c.value = U.state.checkedBy || '';
    // Detected name is a hint, never a lock — the person who mixed the bag is
    // often not the account logged into this workstation.
    if (U.state.detected) p.title = 'ตรวจพบจาก ArcusAir: ' + U.state.detected;
    p.addEventListener('change', () => { U.setPreparedBy(p.value); render(); });
    c.addEventListener('change', () => { U.setCheckedBy(c.value); render(); });
  }

  // ── Progress ──────────────────────────────────────────────────────────────

  function renderProgress(rows, now) {
    const tot = C.progress(rows);
    $('ivw-ptot-num').textContent = tot.done + ' / ' + tot.total;
    $('ivw-ptot-fill').style.width = tot.pct + '%';
    $('ivw-ptot-sub').textContent =
      `ส่งแล้ว ${tot.sent} · ยกเลิก ${tot.cancelled} · คงเหลือ ${tot.outstanding}`;

    const wrap = $('ivw-ward-progress');
    wrap.textContent = '';
    C.groupByWardPatient(rows, now).forEach(g => {
      const all = g.cards.reduce((a, c) => a.concat(c.rows), []);
      const p = C.progress(all);

      const box = el('div', 'ivw-wprog');
      box.dataset.ward = g.ward;
      const head = el('div', 'ivw-wprog-head');
      head.appendChild(el('span', 'ivw-wprog-name', g.ward));
      head.appendChild(el('span', 'ivw-wprog-num', p.done + '/' + p.total));
      box.appendChild(head);

      const bar = el('div', 'ivw-bar');
      const fill = el('div', 'ivw-bar-fill');
      fill.style.width = p.pct + '%';
      if (p.pct === 100) fill.classList.add('is-complete');
      bar.appendChild(fill);
      box.appendChild(bar);

      // Clicking a ward bar filters to that ward — the number and the way to
      // act on it in one place.
      box.addEventListener('click', () => {
        state.f.wards = state.f.wards.length === 1 && state.f.wards[0] === g.ward ? [] : [g.ward];
        renderFilters(); render();
      });
      wrap.appendChild(box);
    });
  }

  // ── New-case alert ────────────────────────────────────────────────────────

  function announceNew(rows) {
    rows.forEach(row => state.knownIds.add(row.id));
    state.firstLoad = false;
  }

  function setBanner(message) {
    const host = $('ivw-error-popup');
    if (!host) return;
    host.replaceChildren();
    host.hidden = !message;
    if (!message) return;
    host.append(el('span', '', message));
    const close = el('button', 'ivw-btn ivw-btn-sm', 'Close');
    close.addEventListener('click', () => { host.hidden = true; });
    host.append(close);
  }

  // ── Dose row (inside a patient card) ──────────────────────────────────────

  function removeButton(row) {
    const button = el('button', 'ivw-btn ivw-btn-sm ivw-remove', 'Remove');
    button.setAttribute('aria-label', 'Remove ' + (row.drug?.name || 'dose') + ' from queue');
    button.addEventListener('dblclick', event => event.stopPropagation());
    button.addEventListener('keydown', event => event.stopPropagation());
    button.addEventListener('click', async event => {
      event.stopPropagation();
      const user = $('ivw-prep-by').value.trim();
      if (!user) { alert('Enter Prepared by in Controls before removing a dose.'); return; }
      button.disabled = true;
      try {
        const response = await api('/api/iv-worklist/' + encodeURIComponent(row.id), {
          method:'PUT', headers:{'Content-Type':'application/json'},
          body:JSON.stringify({action:'remove',user,date:row.date})});
        if (!response.ok) throw Error(response.json?.error || response.error || 'Could not remove dose');
        Object.assign(row,response.json); renderFilters(); render();
      } catch(error) {alert(error.message);button.disabled=false;}
    });
    return button;
  }

  function doseRow(r, now) {
    const exp = C.expiryState(r, now);
    const due = C.dueState(r, now);
    const d = r.drug || {};

    const n = el('div', 'ivw-dose');
    n.tabIndex = 0;
    n.dataset.id = r.id;
    if (exp === 'expired') n.classList.add('is-expired');
    else if (r.priority === 'stat') n.classList.add('is-stat');
    if (r.status === 'sent') n.classList.add('is-done');
    if (r.status === 'cancelled') n.classList.add('is-cancelled');

    const slot = el('span', 'ivw-slot', (r.slot || '--') + ':00');
    if (due === 'late') slot.classList.add('is-late');
    else if (due === 'due') slot.classList.add('is-due');
    n.appendChild(slot);

    const main = el('div', 'ivw-dose-main');
    main.appendChild(el('div', 'ivw-dose-drug', [d.name, d.dose].filter(Boolean).join(' ')));
    // The diluent here is the workbook's own column, so what the board shows and
    // what the sticker prints are the same string.
    main.appendChild(el('div', 'ivw-dose-sub',
      [d.solvent, d.freq].filter(Boolean).join('  ·  ')));
    n.appendChild(main);

    const tags = el('div', 'ivw-tags');
    if (d.had) tags.appendChild(el('span', 'ivw-tag ivw-tag-had', 'HAD'));
    if (exp === 'expired') tags.appendChild(el('span', 'ivw-tag ivw-tag-expired', 'Expired'));
    else if (exp === 'soon') tags.appendChild(el('span', 'ivw-tag ivw-tag-soon', C.relTime(r.expiresAt, now)));
    if (tags.childNodes.length) n.appendChild(tags);

    n.appendChild(el('span', 'ivw-dot is-' + r.status));
    n.appendChild(removeButton(r));

    const open = () => openDrawer(r.id);
    n.addEventListener('click', open);
    n.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    return n;
  }

  /** One card per patient; every dose for that admission listed inside. */
  function patientCard(c, now) {
    const box = el('div', 'ivw-pcard');
    if (c.expired) box.classList.add('is-expired');

    const head = el('div', 'ivw-pcard-head');
    head.appendChild(el('span', 'ivw-room', c.room || '—'));

    const who = el('div', 'ivw-pcard-who');
    who.appendChild(el('div', 'ivw-pcard-name', c.name || '—'));
    who.appendChild(el('div', 'ivw-pcard-hn', c.hn || ''));
    head.appendChild(who);

    const badges = el('div', 'ivw-pcard-badges');
    if (c.had)  badges.appendChild(el('span', 'ivw-tag ivw-tag-had', 'HAD'));
    if (c.stat) badges.appendChild(el('span', 'ivw-tag ivw-tag-stat', 'STAT'));
    // "3/4" reads as three of four doses done — the card's progress at a glance.
    badges.appendChild(el('span', 'ivw-tag ivw-tag-soon',
      c.done + '/' + c.rows.length));
    head.appendChild(badges);
    box.appendChild(head);

    const doses = el('div', 'ivw-doses');
    c.rows.forEach(r => doses.appendChild(doseRow(r, now)));
    box.appendChild(doses);

    // Whole-patient printing: every bag for this admission on one action.
    box.addEventListener('dblclick', () => S.printIpd(c.rows));
    return box;
  }

  function renderWards(rows, now) {
    const wrap = $('ivw-wardlist');
    wrap.textContent = '';
    const groups = C.groupByWardPatient(rows, now);

    groups.forEach(g => {
      const box = el('div', 'ivw-wardgroup');
      box.dataset.ward = g.ward;              // drives the ward colour

      const h = el('h3');
      const collapse = el('button', 'ivw-btn ivw-btn-sm ivw-ward-toggle', state.collapsedWards.has(g.ward) ? '▸' : '▾');
      collapse.setAttribute('aria-label', 'Toggle ' + g.ward);
      collapse.setAttribute('aria-expanded', String(!state.collapsedWards.has(g.ward)));
      h.appendChild(collapse);
      h.appendChild(el('span', 'ivw-wardname', '🏥 ' + g.ward));
      h.appendChild(el('span', 'ivw-col-count', g.cards.length + ' pt · ' + g.doses + ' doses'));

      const bar = el('span', 'ivw-wardbar');
      const allRows = g.cards.reduce((a, c) => a.concat(c.rows), []);
      const bLbl = el('button', 'ivw-btn ivw-btn-sm', '🏷 Labels');
      bLbl.title = 'Print patient + prep stickers for every dose in this filtered department group';
      bLbl.addEventListener('click', e => { e.stopPropagation(); S.printBoth(allRows); });
      const bRep = el('button', 'ivw-btn ivw-btn-sm', '🖨 Send sheet');
      bRep.addEventListener('click', e => {
        e.stopPropagation();
        const ready = allRows.filter(r => ['checked', 'sent'].indexOf(r.status) !== -1);
        S.printReport(C.groupByWardRoom(ready.length ? ready : allRows, now),
                      { filterText: g.ward + '  ·  ' + filterText() });
      });
      bar.appendChild(bLbl); bar.appendChild(bRep);
      h.appendChild(bar);
      box.appendChild(h);

      const cards = el('div', 'ivw-wardgroup-cards');
      cards.id = 'ivw-ward-cards-' + encodeURIComponent(g.ward);
      collapse.setAttribute('aria-controls', cards.id);
      cards.hidden = state.collapsedWards.has(g.ward);
      collapse.addEventListener('click', () => { if (state.collapsedWards.has(g.ward)) state.collapsedWards.delete(g.ward); else state.collapsedWards.add(g.ward); render(); });
      g.cards.forEach(c => cards.appendChild(patientCard(c, now)));
      box.appendChild(cards);
      wrap.appendChild(box);
    });

    if (!groups.length) wrap.appendChild(el('div', 'ivw-empty', 'ไม่มีรายการ · Nothing matches these filters.'));
  }

  // Kanban card — the secondary "what stage is everything at" view.
  function card(row, now) {
    const exp = C.expiryState(row, now);
    const due = C.dueState(row, now);
    const n = el('div', 'ivw-card');
    n.dataset.ward = row.ward || '';
    if (exp === 'expired') n.classList.add('is-expired');
    else if (row.priority === 'stat') n.classList.add('is-stat');

    const top = el('div', 'ivw-card-top');
    top.appendChild(el('span', 'ivw-room', row.room));
    top.appendChild(el('span', 'ivw-card-drug', row.drug ? row.drug.name : '—'));
    const d = el('span', 'ivw-card-due', (row.slot || '--') + ':00');
    if (due === 'late') d.classList.add('is-late');
    top.appendChild(d);
    n.appendChild(top);

    n.appendChild(el('div', 'ivw-card-sub',
      [row.drug && row.drug.dose, row.drug && row.drug.solvent].filter(Boolean).join(' + ')));
    n.appendChild(el('div', 'ivw-card-pt', row.name));
    n.appendChild(removeButton(row));
    n.addEventListener('click', () => openDrawer(row.id));
    return n;
  }

  function renderBoard(rows, now) {
    const board = $('ivw-board');
    board.textContent = '';
    const g = C.groupByStatus(rows, now);

    C.FLOW.forEach(status => {
      const col = el('div', 'ivw-col');
      col.dataset.status = status;
      const head = el('div', 'ivw-col-head');
      head.appendChild(el('span', null, C.LABEL[status].icon));
      head.appendChild(el('span', null, C.LABEL[status].th));
      head.appendChild(el('span', 'ivw-col-count', String(g[status].length)));
      col.appendChild(head);

      const body = el('div', 'ivw-col-body');
      if (!g[status].length) body.appendChild(el('div', 'ivw-empty', '—'));
      else g[status].forEach(r => body.appendChild(card(r, now)));
      col.appendChild(body);
      board.appendChild(col);
    });
  }

  function renderChanges(rows) {
    const host = $('ivw-change-view');
    host.replaceChildren();
    const cancelled = state.view === 'cancelled';
    const changes = state.view === 'removed' ? rows.filter(r => r.removedAt).map(row => ({row,event:{ts:row.removedAt,user:row.removedBy,action:'Removed from IV queue'}})) : cancelled ? rows.filter(r => r.status === 'cancelled').map(row => ({row,
      event: [...(row.auditLog || [])].reverse().find(log => /cancel/i.test(log.action || '') && !/acknowledged/i.test(log.action || '')) || {}})) :
      rows.flatMap(row => (row.roomChanges || []).map(event => ({row, event})));
    changes.sort((a, b) => (Date.parse(b.event.ts) || 0) - (Date.parse(a.event.ts) || 0));
    host.append(el('h3', '', state.view === 'removed' ? 'Removed orders · retained audit logs' : cancelled ? 'Cancelled orders' : 'Room change history'));
    if (!changes.length) host.append(el('p', '', 'No recorded changes under these filters.'));
    for (const {row, event} of changes) {
      const card = el('article', 'ivw-change-card');
      card.append(el('strong', '', [row.name, 'HN ' + row.hn, row.drug?.name].filter(Boolean).join(' · ')));
      if (state.view === 'removed') { card.append(el('p', '', 'Removed from queue · ' + [row.ward,row.room].filter(Boolean).join(' / '))); } else if (cancelled) {
        card.append(el('p', '', event.action || 'Cancelled — reason not recorded'));
        card.append(el('small', '', 'Location: ' + [row.ward, row.room].filter(Boolean).join(' / ')));
        if (row.cancellationAcknowledgedAt) {
          card.append(el('small', '', '✓ Acknowledged by ' + row.cancellationAcknowledgedBy + ' · ' +
            new Date(row.cancellationAcknowledgedAt).toLocaleString('en-GB', {timeZone: 'Asia/Bangkok'})));
        } else {
          const acknowledge = el('button', 'ivw-btn ivw-btn-primary', 'รับทราบ · Acknowledge cancellation');
          acknowledge.addEventListener('click', async () => {
            const user = $('ivw-prep-by').value.trim();
            if (!user) { alert('Enter your staff name in Controls before acknowledging.'); return; }
            acknowledge.disabled = true;
            try {
              const response = await api('/api/iv-worklist/' + encodeURIComponent(row.id), {
                method: 'PUT', headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({action: 'acknowledge-cancellation', date: row.date, user}),
              });
              if (!response.ok) throw new Error(response.json?.error || response.error || 'Could not acknowledge');
              Object.assign(row, response.json);
              render();
            } catch (error) { alert(error.message); acknowledge.disabled = false; }
          });
          card.append(acknowledge);
        }

      } else {
        card.append(el('p', 'ivw-location-change', [event.from?.ward, event.from?.room].filter(Boolean).join(' / ') +
          ' → ' + [event.to?.ward, event.to?.room].filter(Boolean).join(' / ')));
      }
      const timestamp = Date.parse(event.ts);
      card.append(el('small', '', Number.isFinite(timestamp) ? new Date(timestamp).toLocaleString('en-GB', {timeZone: 'Asia/Bangkok'}) +
        (event.user ? ' · ' + event.user : '') : 'Time not recorded'));
      const button = el('button', 'ivw-btn ivw-btn-sm', 'View order / log');
      button.addEventListener('click', () => openDrawer(row.id));
      card.append(button); host.append(card);
    }
  }

  function render() {
    const now = Date.now();
    const changeView = ['cancelled', 'moves', 'removed'].includes(state.view);
    const activeRows = state.rows.filter(row => !row.removedAt);
    const rows = C.applyFilters(state.view === 'removed' ? state.rows.filter(row => row.removedAt) : activeRows, changeView ? {...state.f, statuses: []} : state.f);

    const s = C.summarise(activeRows, now);
    $('ivw-s-expired').textContent = s.expired;
    $('ivw-s-soon').textContent    = s.expiringSoon;
    $('ivw-s-late').textContent    = s.late;
    $('ivw-s-active').textContent  = s.active;
    $('ivw-s-sent').textContent    = s.sent;
    $('ivw-s-had').textContent     = s.had;

    $('ivw-count').textContent = rows.length + ' / ' + (state.view === 'removed' ? state.rows.filter(r=>r.removedAt).length : activeRows.length) + ' doses';
    renderProgress(activeRows, now);
    $('ivw-filter-summary').textContent = filterText();

    $('ivw-removed-count').textContent = state.rows.filter(row => row.removedAt).length;
    $('ivw-cancel-count').textContent = activeRows.filter(r => r.status === 'cancelled').length;
    $('ivw-move-count').textContent = activeRows.reduce((n, r) => n + (r.roomChanges || []).length, 0);
    $('ivw-change-view').hidden = !changeView;
    $('ivw-wardlist').hidden = state.view !== 'ward';
    $('ivw-board').hidden    = state.view !== 'board';
    if (state.view === 'ward') renderWards(rows, now);
    else if (state.view === 'board') renderBoard(rows, now);
    else renderChanges(rows);

    if (state.selectedId) fillDrawer(state.selectedId, now);
  }

  // ── Drawer ────────────────────────────────────────────────────────────────

  function openDrawer(id) {
    state.selectedId = id;
    $('ivw-drawer').classList.add('is-open');
    $('ivw-drawer').setAttribute('aria-hidden', 'false');
    $('ivw-drawer-back').classList.add('is-open');
    fillDrawer(id, Date.now());
  }

  function closeDrawer() {
    state.selectedId = null;
    $('ivw-drawer').classList.remove('is-open');
    $('ivw-drawer').setAttribute('aria-hidden', 'true');
    $('ivw-drawer-back').classList.remove('is-open');
  }

  function fillDrawer(id, now) {
    const r = state.rows.find(x => x.id === id);
    if (!r) return closeDrawer();
    const d = r.drug || {};

    $('ivw-d-drug').textContent = d.name || '—';
    $('ivw-d-id').textContent   = r.id + '  ·  ' + C.LABEL[r.status].en;
    $('ivw-d-pt').textContent   = r.name || '—';
    $('ivw-d-hn').textContent   = r.hn || '—';
    $('ivw-d-room').textContent = (r.ward || '') + '  ·  ' + (r.room || '');
    $('ivw-d-slot').textContent = (r.slot || '--') + ':00';
    $('ivw-d-dose').textContent = d.dose || '—';
    // diluent + mix time are inputs now — filled in wireDoseInputs()
    $('ivw-d-freq').textContent = d.freq || '—';
    $('ivw-d-due').textContent  = C.hhmm(r.dueAt) + '  (' + C.relTime(r.dueAt, now) + ')';
    wireDoseInputs(r, now);

    /* Per-dose signing, defaulting to the header pickers.
     *
     * The default must be written onto the ROW, not just into the input: the
     * sticker is built from the row, so a name that only ever lived in the
     * header printed as "Prep.: —" even though the field on screen showed it.
     * Whatever the pharmacist can see in the box is what the label must carry. */
    const dp = $('ivw-d-prep-by'), dc = $('ivw-d-check-by');
    let dirtySigners = false;
    if (!r.preparedBy && U.state.preparedBy) { r.preparedBy = U.state.preparedBy; dirtySigners = true; }
    if (!r.checkedBy  && U.state.checkedBy)  { r.checkedBy  = U.state.checkedBy;  dirtySigners = true; }
    dp.value = r.preparedBy || '';
    dc.value = r.checkedBy  || '';
    // Repaint the label as the names are typed: Prep./Check are printed on the
    // sticker, so the preview must show what will actually come out.
    dp.oninput  = () => { r.preparedBy = dp.value.trim(); refreshSignHint(r); paintSticker(r); };
    dc.oninput  = () => { r.checkedBy  = dc.value.trim(); refreshSignHint(r); paintSticker(r); };
    // Persist on blur, not per keystroke — one write per correction.
    dp.onchange = () => saveFields(r, { preparedBy: dp.value.trim() });
    dc.onchange = () => saveFields(r, { checkedBy:  dc.value.trim() });
    refreshSignHint(r);
    // wireDoseInputs() painted the label before these defaults were applied,
    // so repaint now that preparedBy / checkedBy are on the row.
    paintSticker(r);
    // Persist a default the moment it is adopted, so the name survives a reload
    // and other workstations see who prepared the bag — not just this screen.
    if (dirtySigners && !r.removedAt) saveFields(r, { preparedBy: r.preparedBy, checkedBy: r.checkedBy });

    // Preview is painted by paintSticker(), called from wireDoseInputs() and
    // again whenever a signer name changes — painting it here as well would
    // render a stale copy AFTER those handlers had already drawn the current one.

    const audit = $('ivw-d-audit');
    audit.textContent = '';
    (r.auditLog || []).forEach(a => {
      const li = el('li');
      li.appendChild(el('time', null, C.hhmm(a.ts)));
      li.appendChild(el('span', null, a.action + (a.user ? ' — ' + a.user : '')));
      audit.appendChild(li);
    });
    if (!audit.childNodes.length) audit.appendChild(el('li', null, 'No activity yet'));

    // Printing stamps the bag first: a label with no preparer and no mix time
    // is useless on a ward, so the click both records and prints.
    /* Printing does NOT change the status. Coupling the two meant a print
       silently pushed the dose to `preparing` through two server round-trips,
       and a refused transition stopped the label printing at all. The
       pharmacist advances the status with the buttons below when they mean to. */
    $('ivw-d-print-ipd').onclick   = () => S.printIpd([r]);
    $('ivw-d-print-small').onclick = () => S.printSmall([r]);

    renderActions(r);
    $('ivw-drawer').querySelectorAll('input, textarea, #ivw-d-mix-now, #ivw-d-print-ipd, #ivw-d-print-small').forEach(control => { control.disabled = !!r.removedAt; });
    if (r.removedAt) { $('ivw-d-actions').replaceChildren(); $('ivw-d-blocked').textContent = 'Removed from queue · audit history retained'; }
    else $('ivw-d-actions').append(removeButton(r));
  }

  function refreshSignHint(r) {
    const h = $('ivw-d-signhint');
    if (!h) return;
    const v = U.canCheck(r.preparedBy || U.state.preparedBy, r.checkedBy || U.state.checkedBy);
    h.textContent = v.ok ? '' : v.why;
    h.classList.toggle('is-warn', !v.ok);
  }


  /* Local datetime <-> ISO. A datetime-local input has no timezone, so it must
     be read as WALL CLOCK time — using toISOString() here would shift the mix
     time by the UTC offset and put the expiry 7 hours out. */
  function toLocalInput(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (!isFinite(d.getTime())) return '';
    const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
           'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function fromLocalInput(v) {
    if (!v) return null;
    const d = new Date(v);          // parsed in local time, which is what we want
    return isFinite(d.getTime()) ? d.toISOString() : null;
  }

  /** Diluent choices, from the preset DB plus whatever is already in use. */
  function fillDiluentList() {
    const dl = $('ivw-dil-list');
    if (!dl) return;
    const set = new Set();
    const db = window.IVDrugDB;
    if (db && db.DRUGS) {
      db.DRUGS.forEach(d => {
        if (d.adult) set.add(d.adult);
        if (d.child) set.add(d.child);
      });
    }
    state.rows.forEach(r => { if (r.drug && r.drug.solvent) set.add(r.drug.solvent); });
    ['NSS 50 mL', 'NSS 100 mL', 'NSS 250 mL', 'SWI 10 mL', 'SWI 20 mL', 'D-5-W']
      .forEach(v => set.add(v));
    dl.textContent = '';
    [...set].filter(Boolean).sort().forEach(v => {
      const o = document.createElement('option');
      o.value = v;
      dl.appendChild(o);
    });
  }

  /**
   * Diluent + mix time inputs.
   *
   * The pharmacist sets only WHEN it was mixed; the expiry is derived from the
   * drug's own shelf life, so nobody can type an expiry that contradicts the
   * stability rule. Changing either field re-renders the sticker preview
   * immediately, so what is on screen is what will print.
   */
  function wireDoseInputs(r, now) {
    const d = r.drug || {};
    const sol = $('ivw-d-solvent-in');
    const mix = $('ivw-d-mixed-in');
    const note = $('ivw-d-note-in');
    if (/^Added from eMAR$/i.test((r.note || '').trim())) r.note = '';
    note.value = r.note || '';
    note.oninput = () => { r.note = note.value; paintSticker(r); };
    note.onchange = () => saveFields(r, {note: note.value});


    sol.value = d.solvent || '';
    sol.oninput = () => {
      d.solvent = sol.value.trim();
      paintSticker(r);
    };
    sol.onchange = () => saveFields(r, { solvent: d.solvent });

    mix.value = toLocalInput(r.preparedAt);
    const applyMix = () => {
      r.preparedAt = fromLocalInput(mix.value);
      r.expiresAt = r.preparedAt
        ? C.computeExpiry(r.preparedAt, d.stabilityHours)
        : null;
      paintExpiry(r);
      paintSticker(r);
    };
    mix.oninput = applyMix;
    mix.onchange = () => {
      applyMix();
      saveFields(r, { preparedAt: r.preparedAt, expiresAt: r.expiresAt });
    };

    $('ivw-d-mix-now').onclick = () => {
      mix.value = toLocalInput(new Date().toISOString());
      applyMix();
      saveFields(r, { preparedAt: r.preparedAt, expiresAt: r.expiresAt });
    };

    paintExpiry(r);
  }

  /** Expiry is shown, never typed — it is computed from mix time + shelf life. */
  function paintExpiry(r) {
    const now = Date.now();
    const el = $('ivw-d-exp');
    if (!r.expiresAt) {
      const h = (r.drug || {}).stabilityHours;
      el.textContent = h ? ('— (อายุยา ' + h + ' ชม. หลังผสม)') : '—';
      return;
    }
    const st = C.expiryState(r, now);
    el.textContent = C.hhmm(r.expiresAt) + '  (' +
      (st === 'expired' ? 'หมดอายุแล้ว' : C.relTime(r.expiresAt, now)) + ')';
  }

  function paintSticker(r) {
    const host = $('ivw-d-sticker');
    if (host) host.innerHTML = S.buildIpdLabel(r);
  }

  function renderActions(r) {
    const wrap = $('ivw-d-actions');
    const blocked = $('ivw-d-blocked');
    wrap.textContent = '';
    blocked.textContent = '';
    blocked.classList.remove('is-shown');

    (C.NEXT[r.status] || []).forEach(to => {
      const err = C.transitionError(r, to);
      const b = el('button', 'ivw-btn' + (to === 'cancelled' ? '' : ' ivw-btn-primary'),
                   C.LABEL[to].icon + ' ' + C.LABEL[to].en);
      if (err) {
        b.disabled = true;
        b.title = err;
        blocked.textContent = '⚠ ' + err;   // say why, or it's a support call
        blocked.classList.add('is-shown');
      } else {
        b.addEventListener('click', () => transition(r.id, to));
      }
      wrap.appendChild(b);
    });

    if (!wrap.childNodes.length) {
      wrap.appendChild(el('div', 'ivw-empty', 'No further action — ' + C.LABEL[r.status].en));
    }
  }

  /**
   * Status change. Demo mutates locally; against the server this must be a
   * PATCH — the server owns expiresAt, the HAD rule and the auditLog append,
   * and resolves two technicians claiming the same dose.
   */
  /**
   * Request a transition. The SERVER performs it.
   *
   * Every timestamp, `expiresAt`, the HAD rule, the different-checker rule and
   * the audit line are the server's job — it is the only place that sees all
   * workstations, so it is the only place those can be consistent. The client
   * pre-checks purely to grey out a button; it never writes the record.
   */
  async function transition(id, to) {
    const r = state.rows.find(x => x.id === id);
    if (!r) return;

    const res = await api('/api/iv-worklist/' + encodeURIComponent(id), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: to,
        date: r.date,
        user: U.state.preparedBy || U.state.detected || 'Unknown',
        preparedBy: r.preparedBy || U.state.preparedBy || '',
        checkedBy:  r.checkedBy  || U.state.checkedBy  || '',
      }),
    });

    if (!res.ok) {
      // 409 carries the clinical reason (HAD needs a check, same person, …),
      // which is exactly what the pharmacist needs to see.
      const msg = (res.json && res.json.error) || ('HTTP ' + res.status);
      alert(msg);
      return;
    }
    Object.assign(r, res.json);
    render();
  }

  /** Persist a hand-typed correction (preparer, checker, note). */
  async function saveFields(r, fields) {
    const res = await api('/api/iv-worklist/' + encodeURIComponent(r.id), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: r.date, fields }),
    });
    if (res.ok && res.json) Object.assign(r, res.json);
  }

  // ── Send report (all wards currently in view) ──────────────────────────────

  function printSendReport() {
    const now = Date.now();
    let rows = C.applyFilters(state.rows.filter(row => !row.removedAt), state.f);
    // The sheet is a delivery record: only what is actually going out on this
    // round belongs on it, so drop what is still being made or already gone.
    rows = rows.filter(r => ['checked', 'sent'].indexOf(r.status) !== -1);
    const groups = C.groupByWardRoom(rows, now);
    if (!groups.length) {
      alert('ไม่มีรายการพร้อมส่ง · Nothing is ready to send under these filters.');
      return;
    }
    S.printReport(groups, { filterText: filterText() });
  }

  // ── Wiring ────────────────────────────────────────────────────────────────

  function tickClock() {
    const d = new Date();
    $('ivw-clock').textContent = String(d.getHours()).padStart(2, '0') + ':' +
                                 String(d.getMinutes()).padStart(2, '0');
  }

  async function reload() {
    try {
      state.rows = await loadRows();
      setBanner('');
    } catch (e) {
      state.rows = [];
      console.error('[iv-worklist] load failed', e);
      // An empty board and an unreachable server look identical on screen.
      // Never let a connection failure masquerade as "nothing to prepare".
      setBanner(window.BKNData
        ? 'ต่อ Server ไม่ได้ · Cannot reach the pharmacy server — check it is running.'
        : 'โหลดไม่ครบ · shared-data-client.js did not load; reload the extension.');
    }
    announceNew(state.rows);
    renderFilters();
    fillDiluentList();
    render();
  }

  function toggleFilters(open) {
    state.filtersOpen = open === undefined ? !state.filtersOpen : open;
    $('ivw-filters').classList.toggle('is-collapsed', !state.filtersOpen);
    $('ivw-filters-toggle').setAttribute('aria-expanded', String(state.filtersOpen));
  }

  document.addEventListener('DOMContentLoaded', async function () {
    const controls = $('ivw-controls-panel');
    const controlsToggle = $('ivw-controls-toggle');
    function showControls(open) {
      controls.hidden = !open;
      controlsToggle.setAttribute('aria-expanded', String(open));
      try { localStorage.setItem('ivw:controlsOpen', String(open)); } catch (_) {}
    }
    let controlsOpen = false;
    try { controlsOpen = localStorage.getItem('ivw:controlsOpen') === 'true'; } catch (_) {}
    showControls(controlsOpen);
    controlsToggle.addEventListener('click', () => showControls(controls.hidden));
    $('ivw-controls-close').addEventListener('click', () => { showControls(false); controlsToggle.focus(); });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !controls.hidden) { showControls(false); controlsToggle.focus(); }
    });

    const presetsLink = $('ivw-presets-link');
    if (presetsLink && window.BKNData?.getServerUrl) {
      window.BKNData.getServerUrl().then(base => { if (base) presetsLink.href = base.replace(/\/$/, '') + '/iv-presets'; }).catch(console.warn);
    }
    const v = root_version();
    if (v) $('ivw-ver').textContent = v.label;

    await U.init();
    fillStaffList();
    wireUserBoxes();

    $('ivw-filters-toggle').addEventListener('click', () => toggleFilters());
    toggleFilters(false);

    $('ivw-view').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      [...b.parentNode.children].forEach(x => x.classList.remove('is-active'));
      b.classList.add('is-active');
      state.view = b.dataset.view;
      render();
    });

    $('ivw-search').addEventListener('input', e => { state.f.q = e.target.value; render(); });
    $('ivw-clear').addEventListener('click', () => {
      state.f = { slots: [], wards: [], drugs: [], statuses: [], q: '' };
      $('ivw-search').value = '';
      renderFilters(); render();
    });
    $('ivw-refresh').addEventListener('click', reload);
    $('ivw-admin-filter').addEventListener('change', event => { state.f.slots = event.target.value ? [event.target.value] : []; renderFilters(); render(); });
    $('ivw-medicine-filter').addEventListener('change', event => { state.f.drugs = event.target.value ? [event.target.value] : []; renderFilters(); render(); });
    function applyGlobalMix() {
      const value = $('ivw-global-mixed').value;
      S.setMixTime(value ? fromLocalInput(value) : null);
      const selected = state.rows.find(row => row.id === state.selectedId);
      if (selected) paintSticker(selected);
    }
    $('ivw-global-mixed').addEventListener('change', applyGlobalMix);
    $('ivw-global-mixed-now').addEventListener('click', () => { $('ivw-global-mixed').value = toLocalInput(new Date().toISOString()); applyGlobalMix(); });
    $('ivw-global-mixed-clear').addEventListener('click', () => { $('ivw-global-mixed').value = ''; applyGlobalMix(); });
    $('ivw-print-report').addEventListener('click', printSendReport);
    $('ivw-d-close').addEventListener('click', closeDrawer);
    $('ivw-drawer-back').addEventListener('click', closeDrawer);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });

    tickClock();
    setInterval(tickClock, 10e3);
    // Expiry and lateness are time-derived: a board left open must age itself.
    setInterval(render, 30e3);

    reload();
  });
})();
