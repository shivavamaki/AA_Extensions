/* page-iv-dashboard.js — history, workload and turnaround.
 *
 * Read-only by design: the board is where work is driven, this is where it is
 * reviewed. Same swap point as the board — `loadRange()` is the only function
 * that knows where rows come from.
 */
(function () {
  'use strict';

  const C = window.IVWorklistCore;
  const D = window.IVDashboardCore;
  let requestEpoch = 0;
  const bangkokDay = date => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(date);
  function timestamp(value) {
    if (!value || !Number.isFinite(Date.parse(value))) return '—';
    return new Date(value).toLocaleString('en-GB',{timeZone:'Asia/Bangkok',hour12:false});
  }

  const state = { days: 7, rows: [] };

  /* Must go through BKNData: this page is served from chrome-extension://, so a
     bare fetch('/api/...') resolves against the EXTENSION origin, not the
     pharmacy server, and quietly returns nothing. */
  async function api(path, opts) {
    if (window.BKNData && window.BKNData.serverFetch) {
      return window.BKNData.serverFetch(path, opts);
    }
    const r = await fetch(path, opts);
    let json = null;
    try { json = await r.json(); } catch (_) {}
    return { ok: r.ok, status: r.status, json };
  }
  const $ = id => document.getElementById(id);
  const el = (t, c, x) => {
    const n = document.createElement(t);
    if (c) n.className = c;
    if (x != null) n.textContent = x;
    return n;
  };

  async function loadRange(days) {
    const to = new Date();
    const from = new Date(to.getTime() - (days - 1) * 86400e3);
    const q = `from=${bangkokDay(from)}&to=${bangkokDay(to)}`;
    const r = await api('/api/iv-worklist?' + q);
    if (!r.ok) throw new Error('range ' + r.status);
    return r.json;
  }

  // ── Panels ────────────────────────────────────────────────────────────────

  function renderHeadline(rows) {
    const now = Date.now();
    const s = C.summarise(rows, now);
    const days = state.days || 1;

    // "Prepared" counts doses that actually got made — an order cancelled
    // before mixing consumed no vial and should not inflate the workload.
    const prepared = rows.filter(r => r.preparedAt).length;

    $('ivd-total').textContent  = prepared;
    $('ivd-perday').textContent = Math.round(prepared / days);

    const t = C.median(rows.map(C.turnaroundMinutes).filter(n => n != null));
    $('ivd-turnaround').textContent = t == null ? '—' : t;

    $('ivd-cancelled').textContent = s.cancelled;
    // Wastage: a bag that was mixed and then not used. The number the IV team
    // actually cares about, because each one is a discarded vial.
    $('ivd-wasted').textContent = rows.filter(r =>
      r.preparedAt && (r.status === 'returned' ||
        (r.status === 'cancelled' && r.preparedAt))).length;
    $('ivd-had').textContent = s.had;
  }

  function bars(containerId, labelId, values, labels, fmt) {
    const box = $(containerId);
    const lab = $(labelId);
    box.textContent = '';
    if (lab) lab.textContent = '';
    const max = Math.max(1, ...values);

    values.forEach((v, i) => {
      const b = el('div', 'ivd-bar');
      b.style.height = Math.round((v / max) * 100) + '%';
      b.title = (labels[i] != null ? labels[i] + ': ' : '') + (fmt ? fmt(v) : v);
      box.appendChild(b);
      if (lab) lab.appendChild(el('span', null, labels[i] != null ? labels[i] : ''));
    });
  }

  function renderHours(rows) {
    const load = C.hourlyLoad(rows);
    // Night hours are noise on an IPD board — show the working window.
    const from = 6, to = 23;
    const vals = load.slice(from, to + 1);
    const labs = vals.map((_, i) => {
      const h = from + i;
      return h % 3 === 0 ? String(h).padStart(2, '0') : '';
    });
    bars('ivd-hours', 'ivd-hour-labels', vals, labs, v => v + ' doses');
  }

  function renderDrugs(rows) {
    const m = new Map();
    rows.filter(r => r.preparedAt && !r.removedAt).forEach(r => {
      const n = r.drug && r.drug.name;
      if (!n) return;
      if (!m.has(n)) m.set(n, { n: 0, had: !!(r.drug && r.drug.had) });
      m.get(n).n++;
    });
    const top = [...m.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 10);

    const tb = $('ivd-drugs');
    tb.textContent = '';
    top.forEach(([name, o]) => {
      const tr = el('tr');
      tr.appendChild(el('td', null, name));
      tr.appendChild(el('td', 'num', String(o.n)));
      const had = el('td', 'num');
      if (o.had) had.appendChild(el('span', 'ivw-tag ivw-tag-had', 'HAD'));
      else had.textContent = '—';
      tr.appendChild(had);
      tb.appendChild(tr);
    });
    if (!top.length) tb.appendChild(el('tr')).appendChild(el('td', null, 'No data'));
  }

  function renderWards(rows) {
    const m = new Map();
    rows.forEach(r => m.set(r.ward || '—', (m.get(r.ward || '—') || 0) + 1));
    const total = rows.length || 1;
    const list = [...m.entries()].sort((a, b) => b[1] - a[1]);

    const tb = $('ivd-wards');
    tb.textContent = '';
    list.forEach(([w, n]) => {
      const tr = el('tr');
      tr.appendChild(el('td', null, w));
      tr.appendChild(el('td', 'num', String(n)));
      tr.appendChild(el('td', 'num', Math.round(n / total * 100) + '%'));
      tb.appendChild(tr);
    });
  }

  function renderDaily(rows) {
    const m = new Map();
    rows.forEach(r => { if (r.date) m.set(r.date, (m.get(r.date) || 0) + 1); });
    const days = [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    bars('ivd-daily', 'ivd-daily-labels',
         days.map(d => d[1]),
         days.map(d => d[0].slice(5)),      // MM-DD
         v => v + ' doses');
  }

  function tableRows(id, values) {
    const host=$(id);host.replaceChildren();
    for(const valuesRow of values) {const tr=el('tr');for(const value of valuesRow)tr.appendChild(el('td',null,value));host.appendChild(tr);}
    if(!values.length) {const td=el('td',null,'No records in this period');td.colSpan=10;host.appendChild(el('tr')).appendChild(td);}
  }
  const locationText = row => (row.ward || '—')+' / '+(row.room || '—');
  const doseText = row => [row.hn,row.name,row.drug?.name,row.date,C.slotTime(row.slot)].filter(Boolean).join(' · ');
  function renderDetails() {
    tableRows('ivd-users',D.workload(state.rows).map(user=>[user.name,...D.stages.map(stage=>user[stage[0]]),user.acknowledgements]));
    tableRows('ivd-acknowledgements',D.acknowledgements(state.rows).map(event=>[locationText(event.row),doseText(event.row),event.action,event.user,timestamp(event.ts)]));
    tableRows('ivd-log',D.activity(state.rows).map(event=>[timestamp(event.ts),locationText(event.row),doseText(event.row),event.user || 'Unrecorded',event.action]));
    const host=$('ivd-tracking');
    const openWards=new Set([...host.querySelectorAll('details[open]')].map(node=>node.dataset.ward));
    const first=!host.childNodes.length;host.replaceChildren();
    const groups=new Map();for(const row of D.tracking(state.rows)){const ward=row.ward || 'Unspecified ward';if(!groups.has(ward))groups.set(ward,[]);groups.get(ward).push(row);}
    for(const [ward,rows] of groups) {
      const detail=el('details');detail.dataset.ward=ward;detail.open=first || openWards.has(ward);
      detail.appendChild(el('summary',null,ward+' · '+rows.length+' doses'));
      const wrap=el('div','ivd-scroll'),table=el('table','ivd-table ivd-tracking-table');
      const header=el('tr');for(const title of ['Room','Patient / Dose','Current status',...D.stages.map(stage=>stage[0]),'Last ArcusAir check'])header.appendChild(el('th',null,title));
      table.appendChild(el('thead')).appendChild(header);const body=el('tbody');table.appendChild(body);
      for(const row of rows) {
        const tr=el('tr');
        const terminal=(row.auditLog || []).filter(event=>['Cancelled','Returned','Removed from IV queue'].includes(event.action)).at(-1);
        const current=(row.removedAt?'Removed · ':'')+(C.LABEL[row.status]?.en || row.status)+(terminal?'\n'+timestamp(terminal.ts)+'\n'+(terminal.user || 'Unrecorded'):'');
        const cells=[row.room || '—',doseText(row),current];
        for(const stage of D.stages){const event=D.process(row,stage);cells.push(event.ts?timestamp(event.ts)+'\n'+event.user:'—');}
        cells.push(timestamp(row.arcusCheckedAt));
        for(const value of cells)tr.appendChild(el('td','ivd-stage',value));body.appendChild(tr);
      }
      wrap.appendChild(table);detail.appendChild(wrap);host.appendChild(detail);
    }
    if(!groups.size)host.appendChild(el('p',null,'No doses in this period'));
  }

  function render() {
    const active = state.rows.filter(row => !row.removedAt);
    renderHeadline(active);
    renderHours(active);
    renderDrugs(active);
    renderWards(active);
    renderDaily(active);
    $('ivd-accepted').textContent=active.filter(row=>D.process(row,D.stages[0]).ts).length;
    $('ivd-checked').textContent=active.filter(row=>D.process(row,D.stages[2]).ts).length;
    $('ivd-sent').textContent=active.filter(row=>D.process(row,D.stages[3]).ts).length;
    $('ivd-ack-count').textContent=D.acknowledgements(state.rows).filter(event=>event.kind==='acknowledgement').length;
    $('ivd-alert-count').textContent=active.reduce((sum,row)=>sum+(row.orderAlerts || []).filter(event=>!event.acknowledgedAt).length,0);
    renderDetails();
    $('ivd-updated').textContent = 'Updated ' + timestamp(new Date().toISOString());
  }

  async function reload() {
    const epoch=++requestEpoch;
    $('ivd-refresh').disabled=true;$('ivd-updated').textContent='Loading…';
    try {
      const rows=await loadRange(state.days);
      if(epoch!==requestEpoch)return;
      if(!Array.isArray(rows))throw Error('Invalid dashboard response');
      state.rows=rows;render();
    } catch(error) {
      if(epoch!==requestEpoch)return;
      $('ivd-updated').textContent='Refresh failed; displayed data may be out of date. '+error.message;
    } finally {if(epoch===requestEpoch)$('ivd-refresh').disabled=false;}
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('ivd-range').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      [...b.parentNode.children].forEach(x => x.classList.remove('is-active'));
      b.classList.add('is-active');
      state.days = Number(b.dataset.days) || 7;
      reload();
    });
    $('ivd-refresh').addEventListener('click',reload);
    setInterval(()=>{if(!document.hidden)void reload();},30000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)void reload();});
    reload();
  });
})();
