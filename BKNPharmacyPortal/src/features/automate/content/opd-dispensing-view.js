'use strict';

(() => {
  const escape = value => String(value ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
  const today = () => new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Bangkok'}).format(new Date());
  const done = item => item.status === 'completed';
  const validOrder = item => /^[OE][0-9]+$/.test(item.arcusOrderNumber || '');
  const callerUrl = 'http://10.134.10.91:8084/pq_bkn_hms/login.aspx?site=bkn';
  const duration = minutes => minutes < 60 ? `${minutes} นาที` : `${Math.floor(minutes / 60)} ชม. ${minutes % 60} นาที`;
  const waitMinutes = (item, now) => Number.isFinite(Date.parse(item.createdAt))
    ? Math.max(0, Math.floor((now - Date.parse(item.createdAt)) / 60000)) : null;

  const style = `
    :host{position:fixed;inset:clamp(75px,12vh,112px) auto 12px 8px;width:min(300px,44vw,var(--bkn-queue-max-width,100vw));z-index:10060;color:#142f43;font:13px/1.45 Tahoma,sans-serif}
    :host([inert]){visibility:hidden;pointer-events:none}
    :host([data-history-stacked]){bottom:var(--bkn-history-dock-offset)}
    *{box-sizing:border-box}
    [hidden]{display:none!important}
    .surface{height:100%;display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;overflow:hidden;background:#e5f2fa;border:1px solid #a6c4c3;border-radius:9px;box-shadow:0 8px 22px #13293235;container-type:inline-size}
    .surface.with-caller{grid-template-rows:auto auto auto minmax(0,1fr) auto}
    .caller{background:#f8fcfa;border-bottom:1px solid #a6c4c3}
    .caller-head{display:flex;align-items:center;justify-content:space-between;gap:4px;padding:4px 8px;background:#e5f2fa}
    .caller-head button{font-size:11px;padding:2px 5px;font-weight:700}
    .caller-head a{font-size:11px;color:#27576a;text-decoration:underline;text-underline-offset:2px}
    header{display:flex;align-items:center;justify-content:space-between;gap:5px;padding:8px 10px;background:#dcf3e7;border-bottom:1px solid #bfdcd1}
    h2,h3,p,dl{margin:0}
    h2{font-size:15px}
    h3,summary{font-size:13px}
    .filters{padding:8px 10px;background:#f8fcfa;border-bottom:1px solid #cddfe8}
    .dates{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:6px 0}
    label{font-size:11px}
    input,button,.links a{font:inherit;color:inherit;border:1px solid #a6c4c3;border-radius:5px;padding:4px 6px;background:white}
    input{display:block;width:100%;min-width:0;margin-top:2px}
    button{cursor:pointer}
    button:disabled{opacity:.55;cursor:default}
    :is(button,input,a):focus-visible{outline:2px solid #0d7392;outline-offset:2px}
    .metrics,.links{display:flex;align-items:center;flex-wrap:wrap;gap:4px 10px}
    .metrics{margin:5px 0;color:#3e5b6e;font-size:11px}
    .links{gap:4px}
    .links a{text-decoration:none}
    aside{overflow:auto;min-height:0;padding:8px 9px}
    .queue-heading{margin-bottom:4px}
    .case-row{display:flex;align-items:center;gap:4px;margin-bottom:5px}
    .case{display:grid;gap:4px;flex:1;min-width:0;text-align:left;border-left:3px solid var(--tone,#a6c9d5);overflow-wrap:anywhere}
    .case[aria-pressed=true]{background:#e9f8ef;border-color:#77ad96;border-left-color:var(--tone,#77ad96)}
    .case-bottom{display:flex;justify-content:space-between;align-items:baseline;gap:3px 6px;flex-wrap:wrap}
    .case-number{color:#405d71;font-size:.85em;margin-right:4px}
    .case small,.muted{color:#496364}
    .tier{font-size:10px;font-weight:700;border-radius:4px;padding:1px 4px;background:var(--wait-bg,#e5f2fa);color:var(--tone,#215363)}
    .fresh{--tone:#237789;--wait-bg:#e7f2f6}
    .w2{--tone:#8b5515;--wait-bg:#fff0dc}
    .w4{--tone:#a04421;--wait-bg:#fde8dd}
    .w6{--tone:#9a2c3a;--wait-bg:#ffe7eb}
    summary{cursor:pointer;font-weight:700;margin:6px 0}
    footer{padding:7px 9px;background:#eef9f2;border-top:1px solid #d2e3e9;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:5px}
    footer:has(#status:empty):has(#stop[hidden]){display:none}
    #status{width:100%;font-size:11px;overflow-wrap:anywhere}
    #status:empty{display:none}
    #status[data-error]{color:#912536}
    #complete{flex:none;padding:3px 5px;background:#c0ebd1;border-color:#78ad97;font-size:11px;font-weight:700}
    @container(max-width:220px){.case-row{flex-wrap:wrap}.case{flex-basis:100%}#complete{margin-left:auto}}
    @media(max-width:580px){:host{width:min(242px,56vw,var(--bkn-queue-max-width,100vw))}.links a{font-size:10px}.dates{grid-template-columns:1fr}}
  `;

  function create({close, refresh, select, retrySave, stop, dashboardUrl, openCaller}) {
    const host = document.createElement('section');
    host.id = 'bkn-dispensing-mode';
    host.setAttribute('aria-label', 'Dispensing mode');
    const root = host.attachShadow({mode:'open'});
    root.innerHTML = `<style>${style}</style><div class="surface${openCaller ? ' with-caller' : ''}">
      ${openCaller ? `<section class="caller" aria-label="ระบบเรียกคิว">
        <div class="caller-head"><button id="caller-open" type="button" title="เปิดหน้าต่างเรียกคิวขนาดเล็ก">ระบบเรียกคิว ↗</button>
          <a href="${callerUrl}" target="_blank" rel="noopener noreferrer">เปิดเต็มหน้า ↗</a></div>
      </section>` : ''}
      <header><h2>คิวจ่ายยา OPD</h2><button id="close" type="button">ปิด</button></header>
      <div class="filters">
        <input type="search" id="search" aria-label="ค้นหาคิว" placeholder="สแกนบาร์โค้ด / ค้นหา HN, ชื่อ, เลขใบสั่งยา">
        <div class="dates"><label>ตั้งแต่ <input type="date" id="from"></label><label>ถึง <input type="date" id="to"></label></div>
        <p id="metrics" class="metrics" aria-label="สรุปคิว"></p>
        <div class="links">${openCaller ? '' : `<a href="${callerUrl}" target="_blank" rel="noopener noreferrer">เรียกคิว</a>`}
          ${dashboardUrl ? `<a href="${escape(dashboardUrl)}" target="_blank" rel="noopener noreferrer">Dashboard</a>` : ''}
          <button id="refresh" type="button">รีเฟรช</button></div>
      </div>
      <aside aria-label="รายการคิว"><h3 id="waitingHeading" class="queue-heading"></h3><div id="waiting"></div>
        <details><summary id="doneHeading"></summary><div id="done"></div></details></aside>
      <footer><p id="status" role="status"></p><button id="retry-save" type="button" hidden>ลองบันทึกอีกครั้ง</button><button id="stop" type="button" hidden>หยุด</button></footer>
    </div>`;
    const $ = id => root.getElementById(id);
    const completeButton = document.createElement('button');
    completeButton.id = 'complete';
    completeButton.type = 'button';
    completeButton.textContent = 'เรียกคิว';
    $('from').value = $('to').value = today();
    let queue = [], selectedId = '', readyId = '', pending = false, workbenchAvailable = true;

    function matches() {
      const term = $('search').value.trim().toLowerCase();
      const digits = /^[\d\s-]+$/.test(term) ? term.replace(/\D/g, '') : '';
      return queue.filter(item =>
        (digits && String(item.hn || '').replace(/\D/g, '').includes(digits)) ||
        [item.id,item.hn,item.name,item.arcusOrderNumber].some(value => String(value || '').toLowerCase().includes(term)));
    }

    function updateControls(item = matches().find(entry => entry.id === selectedId)) {
      for (const id of ['from','to','refresh','search']) $(id).disabled = pending || !workbenchAvailable;
      const callerButton = $('caller-open');
      if (callerButton) callerButton.disabled = pending || !workbenchAvailable;
      $('close').disabled = pending;
      completeButton.disabled = pending || !workbenchAvailable || !item || item.id !== readyId || done(item) || !validOrder(item);
    }

    function card(item, now) {
      const number = String(item.id || '').match(/^OPDQ-\d{8}-(\d+)$/)?.[1];
      const minutes = waitMinutes(item, now);
      const level = done(item) || minutes == null ? '' : minutes >= 360 ? 'w6' : minutes >= 240 ? 'w4' : minutes >= 120 ? 'w2' : 'fresh';
      const wait = done(item) ? 'จ่ายแล้ว' : minutes == null ? 'รอจ่าย' : `รอ ${duration(minutes)}`;
      return `<div class="case-row"><button class="case ${level}" data-case="${escape(item.id)}" type="button" aria-pressed="${item.id === selectedId}">
        <strong>${number ? `<span class="case-number">#${number}</span>` : ''}${escape(item.name || '–')}</strong>
        <span class="case-bottom"><small>HN ${escape(item.hn || '–')}${item.arcusOrderNumber ? ` · ${escape(item.arcusOrderNumber)}` : ''}</small><span class="tier">${wait}</span></span>
      </button></div>`;
    }

    function render() {
      const now = Date.now();
      const waits = queue.filter(item => !done(item)).map(item => waitMinutes(item, now)).filter(value => value != null);
      const avg = waits.length ? duration(Math.round(waits.reduce((sum, value) => sum + value, 0) / waits.length)) : '–';
      $('metrics').textContent = `เวลารอเฉลี่ย ${avg}`;
      const focusedCase = root.activeElement?.dataset.case;
      const actionFocused = root.activeElement === completeButton;
      const visible = matches();
      const waiting = visible.filter(item => !done(item)).sort((a,b) => String(a.createdAt).localeCompare(String(b.createdAt)));
      const completed = visible.filter(done).sort((a,b) => String(b.completedAt || '').localeCompare(String(a.completedAt || '')));
      $('waitingHeading').textContent = `รอจ่าย ${waiting.length}`;
      $('doneHeading').textContent = `จ่ายแล้ว ${completed.length}`;
      $('waiting').innerHTML = waiting.map(item => card(item, now)).join('') || '<p class="muted">ไม่มีเคสรอจ่าย</p>';
      $('done').innerHTML = completed.map(item => card(item, now)).join('');
      const selected = visible.find(item => item.id === selectedId);
      updateControls(selected);
      if (selected && !done(selected) && validOrder(selected)) {
        $('waiting').querySelector('.case[aria-pressed="true"]')?.parentElement.append(completeButton);
        if (actionFocused) completeButton.focus({preventScroll:true});
      }
      if (focusedCase) [...root.querySelectorAll('[data-case]')].find(el => el.dataset.case === focusedCase)?.focus({preventScroll:true});
    }

    function choose(item) {
      if (pending || !workbenchAvailable || !item) return;
      selectedId = item.id;
      readyId = '';
      render();
      void select(item);
    }

    root.addEventListener('click', event => {
      if (!event.isTrusted) return;
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      if (button.id === 'caller-open') void openCaller();
      else if (button.id === 'close') close();
      else if (button.id === 'refresh') refresh();
      else if (button.id === 'stop') stop();
      else if (button.id === 'retry-save') retrySave();
      else if (button.id === 'complete') {
        const item = matches().find(entry => entry.id === selectedId && entry.id === readyId);
        if (item && !done(item) && validOrder(item)) void openCaller();
      } else if (button.dataset.case) choose(queue.find(entry => entry.id === button.dataset.case));
    });
    $('search').addEventListener('input', render);
    $('search').addEventListener('keydown', event => {
      if (event.key !== 'Enter' || !$('search').value.trim()) return;
      const found = matches();
      if (found.length === 1) choose(found[0]);
    });
    $('from').addEventListener('change', () => refresh());
    $('to').addEventListener('change', () => refresh());
    render();
    return {
      host,
      range:() => ({from:$('from').value || today(), to:$('to').value || today()}),
      setQueue(items) {
        const previous = queue.find(item => item.id === readyId);
        const current = items.find(item => item.id === readyId);
        if (!current || current.arcusOrderNumber !== previous?.arcusOrderNumber || current.resentAt !== previous?.resentAt) readyId = '';
        queue = items;
        render();
      },
      updateCase(item) {
        if (item?.id) queue = queue.map(entry => entry.id === item.id ? item : entry);
        render();
      },
      setReady(id) { readyId = id; updateControls(); },
      readyCase() { return queue.find(item => item.id === selectedId && item.id === readyId && !done(item)); },
      setSaveRetry(value) { $('retry-save').hidden = !value; },
      setPending(value, canStop = value) {
        pending = value;
        $('stop').hidden = !canStop;
        updateControls();
      },
      setWorkbenchAvailable(value) {
        if (workbenchAvailable === value) return;
        workbenchAvailable = value;
        updateControls();
      },
      setStatus(message, error = false) {
        $('status').textContent = message;
        $('status').toggleAttribute('data-error', error);
      },
      focus() { $('search').focus(); },
    };
  }

  window.ArcusDispensingView = {create};
})();
