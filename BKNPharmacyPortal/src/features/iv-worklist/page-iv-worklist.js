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

  const committed = new Map();
  const dirty = new Set();
  const rowEpochs = new Map();
  const transitioning = new Set();
  let editEpoch = 0, saving = 0, loading = false, writeQueue = Promise.resolve();
  let globalMixTime = null, printing = false;
  const clone = value => JSON.parse(JSON.stringify(value));
  function rememberRows() {
    committed.clear();
    state.rows.forEach(row => committed.set(row.id, clone(row)));
  }
  function editingDrawer() {
    const drawer = document.getElementById('ivw-drawer');
    return !!drawer?.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  }
  function markDirty(row) { dirty.add(row.id); editEpoch++; rowEpochs.set(row.id, (rowEpochs.get(row.id) || 0) + 1); }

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
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date());
  }

  /* Route through BKNData when the portal's client is present (it knows the
     server URL and carries auth); fall back to a same-origin fetch. */
  async function api(path, opts) {
    if (window.BKNData && window.BKNData.serverFetch) {
      let action;
      try { action = JSON.parse(opts?.body || '{}').action; } catch (_) {}
      if (['resolve-duplicate','reschedule','acknowledge-order-alert','acknowledge-queue-notice'].includes(action)) {
        const capabilities=await window.BKNData.serverFetch('/api/iv-worklist/capabilities');
        if (!capabilities.ok || !capabilities.json?.actions?.includes(action)) {
          return {ok:false,status:426,json:{error:'The running pharmacy server has not loaded this IV update. Restart the Python pharmacy server, then reload this page. No dose was changed.'}};
        }
      }
      const response=await window.BKNData.serverFetch(path, opts);
      if(action && response.json?.error==='Unknown status') {
        return {...response,json:{error:'The running pharmacy server does not support this IV action. Restart the Python pharmacy server, then reload this page. No dose was changed.'}};
      }
      return response;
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
      chip(C.slotTime(s), state.f.slots.includes(s),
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
    if (state.f.slots.length)    p.push('เวลา ' + state.f.slots.map(C.slotTime).join(', '));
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
    p.onchange = () => { U.setPreparedBy(p.value); render(); };
    c.onchange = () => { U.setCheckedBy(c.value); render(); };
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

  const observedRows = new Map();
  const localAlerts = new Map();
  const dismissedAlerts = new Set();
  function notice(key, row, label, detail = '') {
    if (!dismissedAlerts.has(key) && !row.queueAlertAcknowledgements?.[key]) localAlerts.set(key, {rowId:row.id,label,detail});
  }
  function announceNew(rows) {
    const fields = row => ({slot: String(row.slot || '').slice(0,5), dueAt:row.dueAt,
      dose:row.drug?.dose, frequency:row.drug?.freq, medicine:row.drug?.name,
      ward:row.ward, room:row.room, status:row.status, removedAt:row.removedAt});
    const labels = {slot:'Administration time changed',dueAt:'Dose due time changed',
      dose:'Dose changed',frequency:'Frequency changed',medicine:'Medicine changed',
      ward:'Ward changed',room:'Room changed',status:'Queue status changed',removedAt:'Removed from queue'};
    for (const row of rows) {
      const value=fields(row), previous=observedRows.get(row.id);
      if (!state.firstLoad && !previous && !row.removedAt) notice(row.id+':new',row,'New dose added');
      if (previous) for (const [key,label] of Object.entries(labels)) {
        if (!(key==='dueAt'&&previous.slot!==value.slot) && !(key==='status'&&value[key]==='cancelled') && previous[key] !== value[key] && (value[key] || previous[key]))
          notice(row.id+':'+key+':'+JSON.stringify([previous[key],value[key],row.updatedAt || '']),row,label,String(previous[key] || '—')+' → '+String(value[key] || '—'));
      }
      observedRows.set(row.id,value);
      state.knownIds.add(row.id);
    }
    state.firstLoad=false;
  }

  function renderAlerts() {
    const host=$('ivw-order-alert-list');
    if (!host) return;
    const now=Date.now();
    for (const row of state.rows) {
      if (row.removedAt || ['cancelled','returned','sent'].includes(row.status)) continue;
      const expiry=C.expiryState(row,now);
      if (expiry==='expired' || expiry==='soon') notice(row.id+':expiry:'+row.expiresAt+':'+expiry,row,
        expiry==='expired'?'Prepared dose expired':'Prepared dose expiring soon');
      if (C.dueState(row,now)==='late') notice(row.id+':overdue:'+row.dueAt,row,'Dose overdue',C.slotTime(row.slot));
    }
    host.replaceChildren();
    const show=(row,label,detail,onAck,alertId='') => {
      const line=el('div','ivw-order-alert');
      if(alertId)line.dataset.alertId=alertId;
      line.append(el('span','',[row.ward,row.room,row.hn,row.drug?.name,label,detail].filter(Boolean).join(' · ')));
      const button=el('button','ivw-btn ivw-btn-sm','Acknowledge');
      button.addEventListener('click',async()=>{button.disabled=true;try{await onAck();renderAlerts();}catch(error){alert(error.message);button.disabled=false;}});
      line.append(button);host.append(line);
    };
    const sourceGroups=new Map();
    for (const row of state.rows) for (const event of row.orderAlerts || []) {
      const admission=row.patientvisituid || row.visitNo || row.hn;
      let identity=row.orderItemId || row.id;
      if(String(identity).startsWith('emar:')) {
        const realIds=new Set(state.rows.filter(item=>item.patientvisituid===row.patientvisituid && item.drug?.name===row.drug?.name && item.orderItemId && !String(item.orderItemId).startsWith('emar:')).map(item=>item.orderItemId));
        if(realIds.size===1)identity=[...realIds][0];
      }
      const scope=['room','ward','onBedBoard'].includes(event.type)?'admission':identity;
      const key=JSON.stringify([row.date,admission,scope,event.type,event.from,event.to]);
      if(!sourceGroups.has(key))sourceGroups.set(key,[]);
      sourceGroups.get(key).push({row,event});
    }
    for (const entries of sourceGroups.values()) {
      entries.sort((a,b)=>(Date.parse(b.event.ts)||0)-(Date.parse(a.event.ts)||0));
      const {row,event}=entries[0];
      if (entries.some(item=>item.event.acknowledgedAt && Date.parse(item.event.acknowledgedAt)>= (Date.parse(event.ts)||0))) continue;
      const format=value=>Array.isArray(value)?value.join(', '):String(value ?? '—');
      show(row,event.label,format(event.from)+' → '+format(event.to),async()=>{
        const user=U.state.preparedBy||U.state.detected;
        if(!user)throw Error('Enter your staff name in Controls before acknowledging');
        editEpoch++;
        for (const item of entries) {
        const response=await api('/api/iv-worklist/'+encodeURIComponent(item.row.id),{
          method:'PUT',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({action:'acknowledge-order-alert',alertId:item.event.id,date:item.row.date,user})});
        if(!response.ok)throw Error(response.json?.error||'Could not acknowledge alert');
        // Only update this event: do not overwrite an unsaved dose draft.
        editEpoch++;
        const saved=response.json?.orderAlerts?.find(entry=>entry.id===item.event.id);
        if(!saved?.acknowledgedAt)throw Error('Acknowledgement was not confirmed by the server');
        Object.assign(item.event,saved);
        const liveEvent=state.rows.find(row=>row.id===item.row.id)?.orderAlerts?.find(entry=>entry.id===item.event.id);if(liveEvent)Object.assign(liveEvent,saved);
        const baseline=committed.get(item.row.id)?.orderAlerts?.find(entry=>entry.id===item.event.id);if(baseline)Object.assign(baseline,saved);
        }
      },event.id);
    }
    for (const row of state.rows) if (!row.removedAt && row.status==='cancelled' && !row.cancellationAcknowledgedAt) {
      show(row,'Order cancelled','Review cancellation before preparing',async()=>{
        const user=U.state.preparedBy||U.state.detected;
        if(!user)throw Error('Enter your staff name in Controls before acknowledging');
        const response=await api('/api/iv-worklist/'+encodeURIComponent(row.id),{method:'PUT',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({action:'acknowledge-cancellation',date:row.date,user})});
        if(!response.ok)throw Error(response.json?.error||'Could not acknowledge cancellation');
        editEpoch++;
        row.cancellationAcknowledgedAt=response.json.cancellationAcknowledgedAt;
        row.cancellationAcknowledgedBy=response.json.cancellationAcknowledgedBy;
        const current=state.rows.find(item=>item.id===row.id);
        if(current)Object.assign(current,{cancellationAcknowledgedAt:row.cancellationAcknowledgedAt,cancellationAcknowledgedBy:row.cancellationAcknowledgedBy});
      });
    }
    for (const [key,event] of localAlerts) {
      const row=state.rows.find(item=>item.id===event.rowId);
      if(!row || row.queueAlertAcknowledgements?.[key])continue;
      // The persistent source event owns its acknowledgement; do not add a
      // second page-local notification for the same observed change.
      if((row.orderAlerts || []).some(source=>source.label===event.label &&
        (Array.isArray(source.from)?source.from.join(', '):String(source.from ?? '—'))+' → '+
        (Array.isArray(source.to)?source.to.join(', '):String(source.to ?? '—'))===event.detail))continue;
      const obsolete=key.includes(':expiry:') ? row.removedAt || !key.startsWith(row.id+':expiry:'+row.expiresAt+':') || ['cancelled','returned','sent'].includes(row.status) || C.expiryState(row,now)==='none' ||
        (key.endsWith(':soon')&&C.expiryState(row,now)!=='soon') : key.includes(':overdue:') && (row.removedAt || ['cancelled','returned','sent'].includes(row.status) || C.dueState(row,now)!=='late' || key!==row.id+':overdue:'+row.dueAt);
      if(obsolete)continue;
      show(row,event.label,event.detail,async()=>{
        const user=U.state.preparedBy||U.state.detected;
        if(!user)throw Error('Enter your staff name in Controls before acknowledging');
        editEpoch++;
        const response=await api('/api/iv-worklist/'+encodeURIComponent(row.id),{method:'PUT',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({action:'acknowledge-queue-notice',noticeKey:key,label:event.label,date:row.date,user})});
        if(!response.ok || !response.json?.queueAlertAcknowledgements?.[key]?.acknowledgedAt)throw Error(response.json?.error || 'Acknowledgement was not saved');
        editEpoch++;
        row.queueAlertAcknowledgements=response.json.queueAlertAcknowledgements;
        const current=state.rows.find(item=>item.id===row.id);if(current)current.queueAlertAcknowledgements=clone(row.queueAlertAcknowledgements);
        const baseline=committed.get(row.id);if(baseline)baseline.queueAlertAcknowledgements=clone(row.queueAlertAcknowledgements);
        dismissedAlerts.add(key);localAlerts.delete(key);
      });
    }
    $('ivw-alert-count').textContent='Alerts · '+host.children.length;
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
        Object.assign(row,response.json); committed.set(row.id, clone(row)); renderFilters(); render();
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

    const slot = el('span', 'ivw-slot', C.slotTime(r.slot));
    if (due === 'late') slot.classList.add('is-late');
    else if (due === 'due') slot.classList.add('is-due');
    n.appendChild(slot);

    const main = el('div', 'ivw-dose-main');
    main.appendChild(el('div', 'ivw-dose-drug', [d.name, d.dose].filter(Boolean).join(' ')));
    // The diluent here is the workbook's own column, so what the board shows and
    // what the sticker prints are the same string.
    main.appendChild(el('div', 'ivw-dose-sub',
      [d.solvent, d.freq].filter(Boolean).join('  ·  ')));
    const timeAlert = (r.orderAlerts || []).filter(event => event.type === 'slots' && !event.acknowledgedAt).at(-1);
    if (timeAlert) {
      const warning = el('div', 'ivw-dose-sub', '⚠ ArcusAir time changed: ' + (timeAlert.from || []).join(', ') + ' → ' + (timeAlert.to || []).join(', ') + ' · Review required');
      warning.style.color = '#a34b00';
      warning.setAttribute('role', 'alert');
      main.appendChild(warning);
    }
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

    for (const {primary,duplicate} of C.dailyDuplicatePairs(c.rows)) {
      const warning=el('div','ivw-duplicate-warning','Possible duplicate daily dose: '+C.slotTime(primary.slot)+' / '+C.slotTime(duplicate.slot));
      const resolve=el('button','ivw-btn ivw-btn-sm','Use '+String(duplicate.slot).slice(0,5)+' on existing dose');
      resolve.addEventListener('dblclick',event=>event.stopPropagation());
      resolve.addEventListener('click',async event=>{
        event.stopPropagation();
        const user=U.state.preparedBy||U.state.detected;
        if(!user){alert('Enter your staff name in Controls first');return;}
        if(!confirm('Use '+duplicate.slot+' on the existing dose and remove its manual duplicate? Existing preparation, signatures and notes will be kept.'))return;
        resolve.disabled=true;
        try{
          const response=await api('/api/iv-worklist/'+encodeURIComponent(primary.id),{
            method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'resolve-duplicate',duplicateId:duplicate.id,user,date:primary.date})});
          if(!response.ok)throw Error(response.json?.error||'Could not resolve duplicate');
          await reload();
        }catch(error){alert(error.message);resolve.disabled=false;}
      });
      warning.append(resolve);box.append(warning);
    }

    const doses = el('div', 'ivw-doses');
    c.rows.forEach(r => doses.appendChild(doseRow(r, now)));
    box.appendChild(doses);

    // Whole-patient printing: every bag for this admission on one action.
    box.addEventListener('dblclick', () => void printRows(c.rows, 'ipd'));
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
      bLbl.addEventListener('click', e => { e.stopPropagation(); void printRows(allRows, 'both'); });
      const bRep = el('button', 'ivw-btn ivw-btn-sm', '🖨 Send sheet');
      bRep.addEventListener('click', e => {
        e.stopPropagation();
        void printSendReport(g.ward);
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
    const d = el('span', 'ivw-card-due', C.slotTime(row.slot));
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
    renderAlerts();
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

    if (state.selectedId && !editingDrawer() && !dirty.size && !saving) fillDrawer(state.selectedId, now);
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
    $('ivw-d-slot').textContent = C.slotTime(r.slot);
    $('ivw-d-dose').textContent = d.dose || '—';
    // diluent + mix time are inputs now — filled in wireDoseInputs()
    $('ivw-d-freq').textContent = d.freq || '—';
    $('ivw-d-due').textContent  = C.hhmm(r.dueAt) + '  (' + C.relTime(r.dueAt, now) + ')';
    wireDoseInputs(r, now);

    const dp = $('ivw-d-prep-by'), dc = $('ivw-d-check-by');
    dp.value = r.preparedBy || '';
    dc.value = r.checkedBy || '';
    dp.placeholder = U.state.preparedBy || 'Preparer';
    dc.placeholder = U.state.checkedBy || 'Checker';
    dp.oninput = () => { markDirty(r); r.preparedBy = dp.value.trim(); refreshSignHint(r); paintSticker(r); };
    dc.oninput = () => { markDirty(r); r.checkedBy = dc.value.trim(); refreshSignHint(r); paintSticker(r); };
    dp.onchange = () => void saveFields(r, { preparedBy: dp.value.trim() });
    dc.onchange = () => void saveFields(r, { checkedBy: dc.value.trim() });
    refreshSignHint(r);
    paintSticker(r);

    const audit = $('ivw-d-audit');
    audit.textContent = '';
    (r.auditLog || []).forEach(a => {
      const li = el('li');
      li.appendChild(el('time', null, C.hhmm(a.ts)));
      li.appendChild(el('span', null, a.action + (a.user ? ' — ' + a.user : '')));
      audit.appendChild(li);
    });
    if (!audit.childNodes.length) audit.appendChild(el('li', null, 'No activity yet'));

    // Printing reads confirmed server values and does not advance the status.
    $('ivw-d-print-ipd').onclick   = () => void printRows([r], 'ipd');
    $('ivw-d-print-small').onclick = () => void printRows([r], 'small');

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
    note.oninput = () => { markDirty(r); r.note = note.value; paintSticker(r); };
    note.onchange = () => saveFields(r, {note: note.value});


    sol.value = d.solvent || '';
    sol.oninput = () => {
      markDirty(r);
      d.solvent = sol.value.trim();
      paintSticker(r);
    };
    sol.onchange = () => saveFields(r, { solvent: d.solvent });

    mix.value = toLocalInput(r.preparedAt);
    const applyMix = () => {
      markDirty(r);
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
      const err = C.transitionError({...r, preparedBy: r.preparedBy || U.state.preparedBy, checkedBy: r.checkedBy || U.state.checkedBy}, to);
      const b = el('button', 'ivw-btn' + (to === 'cancelled' ? '' : ' ivw-btn-primary'),
                   C.LABEL[to].icon + ' ' + C.LABEL[to].en);
      if (err) {
        b.disabled = true;
        b.title = err;
        blocked.textContent = '⚠ ' + err;   // say why, or it's a support call
        blocked.classList.add('is-shown');
      } else {
        b.addEventListener('click', () => {
          b.disabled = true; b.textContent = 'Saving…';
          void transition(r.id, to).finally(() => {
            const current = state.rows.find(row => row.id === r.id);
            if (b.isConnected && current && state.selectedId === r.id) {
              renderActions(current);
              if (!current.removedAt) $('ivw-d-actions').append(removeButton(current));
            }
          });
        });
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
    if (transitioning.has(id)) return;
    transitioning.add(id);
    await writeQueue;
    if (dirty.size) { transitioning.delete(id); alert('Save the dose edits before changing status'); return; }
    const r = state.rows.find(x => x.id === id);
    if (!r) { transitioning.delete(id); return; }
    saving++;
    try {
      const res = await api('/api/iv-worklist/' + encodeURIComponent(id), {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: to, date: r.date,
          user: (to === 'checked' ? U.state.checkedBy : U.state.preparedBy) || U.state.detected || 'Unknown',
          preparedBy: r.preparedBy || U.state.preparedBy || '',
          checkedBy: r.checkedBy || U.state.checkedBy || '',
        }),
      });
      if (!res.ok || !res.json?.id) throw Error(res.json?.error || 'HTTP ' + res.status);
      Object.assign(r, res.json); committed.set(id, clone(r));
    } catch (error) { setBanner('Status was not saved: ' + error.message); alert(error.message); }
    finally { saving--; transitioning.delete(id); if (!dirty.size && !saving) render(); }
  }

  /** Persist a hand-typed correction (preparer, checker, note). */
  function saveFields(r, fields) {
    const epoch = rowEpochs.get(r.id) || 0;
    saving++;
    const task = writeQueue.then(async () => {
      try {
        const res = await api('/api/iv-worklist/' + encodeURIComponent(r.id), {
          method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ date: r.date, fields, user: U.state.preparedBy || U.state.detected || 'Unknown' }),
        });
        if (!res.ok || !res.json?.id) throw Error(res.json?.error || 'Save failed: HTTP ' + res.status);
        committed.set(r.id, clone(res.json));
        if (epoch === (rowEpochs.get(r.id) || 0)) { Object.assign(r, res.json); dirty.delete(r.id); }
        return true;
      } catch (error) {
        if (epoch === (rowEpochs.get(r.id) || 0) && committed.has(r.id)) {
          Object.assign(r, clone(committed.get(r.id))); dirty.delete(r.id);
        }
        setBanner('Changes were not saved: ' + error.message);
        alert('Changes were not saved: ' + error.message);
        return false;
      } finally {
        saving--;
        if (!printing && !editingDrawer() && !dirty.size && !saving) render();
      }
    });
    writeQueue = task.then(() => undefined);
    return task;
  }

  // Always print current server rows. A global mix time only supplies missing
  // mix times; it is saved and the server expiry returned before printing.
  async function printRows(selected, kind, meta = {}) {
    if (printing) return;
    printing = true;
    const printButtons = [...document.querySelectorAll('#ivw-print-report, #ivw-d-print-ipd, #ivw-d-print-small, .ivw-wardbar button')].map(button => ({button, disabled: button.disabled, text: button.textContent}));
    for (const {button} of printButtons) { button.disabled = true; button.setAttribute('aria-busy', 'true'); button.textContent = 'Preparing print…'; }
    try {
      await writeQueue;
      if (dirty.size) throw Error('Finish saving the dose edits before printing');
      const latest = await loadRows();
      const ids = new Set(selected.map(row => row.id));
      if(C.dailyDuplicatePairs(latest).some(pair=>ids.has(pair.primary.id)||ids.has(pair.duplicate.id))) throw Error('Resolve the duplicate daily dose before printing');
      let rows = latest.filter(row => ids.has(row.id) && !row.removedAt);
      rows = rows.filter(row => !['cancelled', 'returned'].includes(row.status));
      if(kind==='report' && meta.selectedWards)rows=rows.filter(row=>meta.selectedWards.includes(row.ward || 'Unspecified ward'));
      if (kind === 'report') rows = rows.filter(row => row.status === 'sent' || (row.status === 'checked' && !C.transitionError(row, 'sent')));
      if (!rows.length) throw Error(kind === 'report' ? 'Nothing is ready to send under these filters.' : 'No active doses to print');
      if (kind === 'report') {
        const sent=rows.filter(row=>row.status==='sent');
        if(sent.length && !confirm(sent.length+' selected dose(s) are already sent. Print them again?'))return;
        const pending=rows.filter(row=>row.status!=='sent');
        const user=U.state.preparedBy || U.state.detected;
        if(pending.length && !user)throw Error('Enter your staff name in Controls before confirming dispatch');
        for(const row of pending) {
          const result=await api('/api/iv-worklist/'+encodeURIComponent(row.id),{method:'PUT',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({date:row.date,status:'sent',user})});
          if(!result.ok || result.json?.status!=='sent')throw Error('Dispatch stopped: '+(result.json?.error || 'Could not mark dose sent')+'. Refresh the queue before retrying.');
          Object.assign(row,result.json);
          const current=state.rows.find(item=>item.id===row.id);if(current)Object.assign(current,result.json);
          committed.set(row.id,clone(row));
        }
      }
      if (kind !== 'report' && globalMixTime) {
        for (const row of rows) {
          if (!row.preparedAt && row.status !== 'sent') {
            if (!(await saveFields(row, { preparedAt: globalMixTime }))) return;
          }
        }
      }
      if (dirty.size) throw Error('Dose edits changed during printing; save and retry');
      if (kind === 'report') S.printReport(C.groupByWardRoom(rows, Date.now()), meta);
      else if (kind === 'both') S.printBoth(rows);
      else if (kind === 'small') S.printSmall(rows);
      else S.printIpd(rows);
      await reload();
    } catch (error) {
      if(kind==='report')await reload();
      setBanner(error.message); alert(error.message);
    }
    finally {
      printing = false;
      for (const {button, disabled, text} of printButtons) { button.disabled = disabled; button.textContent = text; button.removeAttribute('aria-busy'); }
    }
  }

  async function printSendReport(initialWard) {
    if(document.getElementById('ivw-report-dialog') || printing)return;
    const dialog=el('dialog','ivw-report-dialog');dialog.id='ivw-report-dialog';
    dialog.setAttribute('aria-labelledby','ivw-report-title');
    const title=el('h2',null,'Send report · Select wards');title.id='ivw-report-title';dialog.appendChild(title);
    dialog.appendChild(el('p',null,'Print confirms dispatch and marks checked doses as sent. Browser print cancellation cannot undo dispatch. Already sent doses can be reprinted.'));
    const list=el('div','ivw-report-wards');dialog.appendChild(list);
    const summary=el('p',null,'Loading available wards…');summary.setAttribute('role','status');dialog.appendChild(summary);
    const preview=el('div','ivw-report-preview');dialog.appendChild(preview);
    const actions=el('div','ivw-report-actions');
    const cancel=el('button','ivw-btn','Cancel'),print=el('button','ivw-btn ivw-btn-primary','Print & mark sent');print.disabled=true;
    cancel.onclick=()=>dialog.close();actions.append(cancel,print);dialog.appendChild(actions);
    dialog.addEventListener('close',()=>dialog.remove());document.body.appendChild(dialog);dialog.showModal();
    try {
      const latest=await loadRows();if(!dialog.isConnected)return;
      const rows=C.applyFilters(latest.filter(row=>!row.removedAt && (row.status==='sent' || (row.status==='checked' && !C.transitionError(row,'sent')))),state.f);
      const wards=[...new Set(rows.map(row=>row.ward || 'Unspecified ward'))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
      const selected=new Set(),selectedDoses=new Set(),wardInputs=new Map(),doseInputs=new Map();
      if(typeof initialWard==='string' && wards.includes(initialWard)) {
        selected.add(initialWard);
        rows.filter(row=>(row.ward || 'Unspecified ward')===initialWard).forEach(row=>selectedDoses.add(row.id));
      }
      function selection(){return rows.filter(row=>selectedDoses.has(row.id) && selected.has(row.ward || 'Unspecified ward'));}
      function update() {
        const chosen=selection();const sent=chosen.filter(row=>row.status==='sent').length;
        summary.textContent=wards.length?chosen.length+' doses selected · '+sent+' already sent'+(sent?' · Reprint confirmation will be requested.':''):'No ready or sent doses under the current filters.';
        print.disabled=!chosen.length;
        for(const [ward,input] of wardInputs) {
          const wardRows=rows.filter(row=>(row.ward || 'Unspecified ward')===ward);
          const count=wardRows.filter(row=>selectedDoses.has(row.id)).length;
          input.checked=count===wardRows.length;
          input.indeterminate=count>0 && count<wardRows.length;
        }
        for(const row of rows) {
          const input=doseInputs.get(row.id);
          input.checked=selectedDoses.has(row.id);
          input.parentElement.hidden=!selected.has(row.ward || 'Unspecified ward');
        }
      }
      for(const ward of wards) {
        const label=el('label');const input=el('input');input.type='checkbox';input.value=ward;
        const wardRows=rows.filter(row=>(row.ward || 'Unspecified ward')===ward);
        label.append(input,document.createTextNode(' '+ward+' · '+wardRows.length+' doses · '+wardRows.filter(row=>row.status==='sent').length+' sent'));
        input.onchange=()=>{
          if(input.checked){selected.add(ward);wardRows.forEach(row=>selectedDoses.add(row.id));}
          else {selected.delete(ward);wardRows.forEach(row=>selectedDoses.delete(row.id));}
          update();
        };
        wardInputs.set(ward,input);list.appendChild(label);
      }
      rows.sort((a,b)=>String(a.ward).localeCompare(String(b.ward),'en',{numeric:true}) || String(a.room).localeCompare(String(b.room),'en',{numeric:true}) || String(a.slot).localeCompare(String(b.slot))).forEach(row=>{
        const label=el('label','ivw-report-dose'),input=el('input');input.type='checkbox';input.value=row.id;input.dataset.doseId=row.id;
        label.append(input,document.createTextNode(' '+[row.ward,row.room,row.hn,row.name,row.drug?.name,C.slotTime(row.slot),row.status==='sent'?'✓ SENT · '+(row.sentBy || 'Unrecorded')+' · '+(row.sentAt?new Date(row.sentAt).toLocaleString('en-GB',{timeZone:'Asia/Bangkok'}):'time unrecorded'):'Ready to send'].filter(Boolean).join(' · ')));
        input.onchange=()=>{input.checked?selectedDoses.add(row.id):selectedDoses.delete(row.id);update();};
        doseInputs.set(row.id,input);preview.appendChild(label);
      });
      print.onclick=async()=>{
        print.disabled=true;cancel.disabled=true;print.textContent='Preparing report…';
        try {await printRows(selection(),'report',{selectedWards:[...selected],filterText:[...selected].join(', ')+' · '+filterText()});}
        finally {if(dialog.isConnected)dialog.close();}
      };
      update();
    } catch(error) {summary.textContent='Could not load wards: '+error.message;}
  }

  // ── Wiring ────────────────────────────────────────────────────────────────

  function tickClock() {
    const d = new Date();
    $('ivw-clock').textContent = String(d.getHours()).padStart(2, '0') + ':' +
                                 String(d.getMinutes()).padStart(2, '0');
  }

  async function reload() {
    if (loading) return;
    if (saving) { await writeQueue; if (saving) return; }
    loading = true;
    const refreshButton = $('ivw-refresh');
    refreshButton.disabled = true; refreshButton.textContent = 'Refreshing…';
    const epoch = editEpoch;
    try {
      const rows = await loadRows();
      if (!Array.isArray(rows)) throw Error('Invalid queue response');
      if (epoch !== editEpoch || saving) return;
      if (dirty.size || editingDrawer()) {
        // Source alerts must still arrive while someone is editing a dose.
        // Merge only alert metadata, never the draft's order/preparation fields.
        for (const row of state.rows) {
          const current=rows.find(item=>item.id===row.id);
          if(!current)continue;
          for(const key of ['queueAlertAcknowledgements','orderAlerts','arcusCheckedAt','cancellationAcknowledgedAt','cancellationAcknowledgedBy']) {
            if(key in current){row[key]=clone(current[key]);const baseline=committed.get(row.id);if(baseline)baseline[key]=clone(current[key]);}
          }
        }
        renderAlerts();
        return;
      }
      state.rows = rows;
      rememberRows();
      setBanner('');
      announceNew(state.rows);
      renderFilters(); fillDiluentList(); render();
    } catch (error) {
      console.error('[iv-worklist] load failed', error);
      setBanner('Queue could not refresh; displayed data may be out of date. ' + error.message);
    } finally { loading = false; refreshButton.disabled = false; refreshButton.textContent = '↻ Refresh'; }
  }

  function toggleFilters(open) {
    state.filtersOpen = open === undefined ? !state.filtersOpen : open;
    $('ivw-filters').classList.toggle('is-collapsed', !state.filtersOpen);
    $('ivw-filters-toggle').setAttribute('aria-expanded', String(state.filtersOpen));
  }

  window.IVQueueMonitor = { rows: () => state.rows.map(clone), refresh: reload };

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

    // Optional identity requests must not delay wiring the queue controls.
    const userReady = U.init();
    wireUserBoxes();
    void userReady.then(() => { fillStaffList(); wireUserBoxes(); if (!dirty.size && !editingDrawer()) render(); });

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
      globalMixTime = value ? fromLocalInput(value) : null;
      const selected = state.rows.find(row => row.id === state.selectedId);
      if (selected) paintSticker(selected);
    }
    $('ivw-global-mixed').addEventListener('change', applyGlobalMix);
    $('ivw-global-mixed-now').addEventListener('click', () => { $('ivw-global-mixed').value = toLocalInput(new Date().toISOString()); applyGlobalMix(); });
    $('ivw-global-mixed-clear').addEventListener('click', () => { $('ivw-global-mixed').value = ''; applyGlobalMix(); });
    $('ivw-print-report').addEventListener('click', () => void printSendReport());
    $('ivw-d-close').addEventListener('click', closeDrawer);
    $('ivw-drawer-back').addEventListener('click', closeDrawer);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });

    tickClock();
    setInterval(tickClock, 10e3);
    // Expiry and lateness are time-derived: a board left open must age itself.
    setInterval(() => { if (!document.hidden) { void reload(); } }, 30e3);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void reload(); });

    reload();
  });
})();
