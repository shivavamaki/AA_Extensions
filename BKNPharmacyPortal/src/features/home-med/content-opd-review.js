"use strict";
(() => {
  const guard = Symbol.for('BKN_OPD_REVIEW');
  if (document[guard]) return;
  document[guard] = true;
  const route = '#!/pharmacy/dispenseworkbench/pharmacy/dispense';
  const selector = 'md-content[ng-if="vm.showdetailspanel"].stickydiv';
  let active = null, scheduled = null;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function pharmacistRoleEnabled() {
    const headers = [...document.querySelectorAll('div[layout="column"][show-gt-sm].font-size-14-imp.ng-binding')]
      .filter(el => el.getClientRects().length && el.textContent.includes(' - '));
    return headers.length > 0 && headers.every(el => el.textContent.trim().split(' - ').pop().trim() === 'Pharmacist');
  }
  function isCurrent(state) {
    if (!pharmacistRoleEnabled() || active !== state || !location.hash.startsWith(route) || !state.panel.isConnected || !state.panel.getClientRects().length) return false;
    const body = state.panel.querySelector(':scope > div.ng-isolate-scope.flex-initial');
    const heading = body && [...body.children].find(el => el.matches('h4') && /Order Details/i.test(el.textContent));
    const banner = state.panel.querySelector('patient-emr-banner');
    return !!heading && (banner?.textContent || '') + '|' + heading.textContent === state.signature;
  }
  function clear() {
    if (!active) return;
    clearTimeout(active.retry);
    active.inline.remove(); active.overlay.remove(); active = null;
  }
  function setOpen(state, open) {
    if (!isCurrent(state)) { clear(); queue(); return; }
    state.overlay.hidden = !open;
    state.toggle.setAttribute('aria-expanded', String(open));
    if (open) state.close.focus();
    else state.toggle.focus();
  }
  function create(panel, anchor, signature) {
    clear();
    const inline = document.createElement('section');
    inline.id = 'bkn-opd-clinical';
    inline.innerHTML = `<style>
      #bkn-opd-clinical{margin:10px 0;padding:12px;border:1px solid #a7dfc2;border-radius:8px;background:#f0fdf5;color:#164734;font:13px/1.5 Tahoma,sans-serif}
      #bkn-opd-clinical .bkn-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}#bkn-opd-clinical .bkn-head strong{flex:1}
      #bkn-opd-clinical button,#bkn-opd-overlay button{cursor:pointer;padding:6px 10px;border:1px solid #9bcbb3;border-radius:5px;background:white;color:#164734;font:inherit}
      #bkn-opd-clinical .bkn-columns{display:grid;grid-template-columns:minmax(0,2fr) repeat(2,minmax(0,1fr));gap:12px}#bkn-opd-clinical article{white-space:pre-wrap;overflow-wrap:anywhere;margin:6px 0;padding:8px;background:white;border-left:3px solid #67b88e}#bkn-opd-clinical time{font-size:11px;color:#526e62;display:block}
      #bkn-opd-overlay{position:fixed;inset:72px 12px 12px 12px;z-index:10050;display:flex;flex-direction:column;background:#fff;border:1px solid #8bbca4;border-radius:9px;box-shadow:0 12px 40px #102b3440}#bkn-opd-overlay[hidden]{display:none}#bkn-opd-overlay header{padding:8px 12px;display:flex;align-items:center;gap:12px;background:#e8f7ee;color:#164734;font:14px Tahoma,sans-serif}#bkn-opd-overlay header strong{flex:1}#bkn-opd-overlay iframe{flex:1;width:100%;border:0;min-height:0}
      @media(max-width:800px){#bkn-opd-clinical .bkn-columns{grid-template-columns:1fr}}
      @media print{#bkn-opd-clinical,#bkn-opd-overlay{display:none!important}}
      #bkn-opd-clinical .bkn-labs{container-type:inline-size;margin-top:12px;border-top:1px solid #bed5df;padding-top:10px;color:#173e55}
      #bkn-opd-clinical .bkn-labs h3{font:600 14px Tahoma,sans-serif;margin:0 0 8px}#bkn-opd-clinical .bkn-lab-panels{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
      #bkn-opd-clinical .bkn-lab-panel{min-width:0;background:#fff;border:1px solid #cbdfe9;border-radius:5px;max-height:380px;overflow:auto}#bkn-opd-clinical .bkn-lab-panel header{background:#eef6fa;padding:7px 9px;position:sticky;top:0;display:flex;justify-content:space-between;gap:8px}#bkn-opd-clinical .bkn-labs table{width:100%;table-layout:fixed;border-collapse:collapse;font:12px/1.5 Tahoma,sans-serif}#bkn-opd-clinical .bkn-labs th,#bkn-opd-clinical .bkn-labs td{padding:5px 8px;text-align:left;border-bottom:1px solid #edf2f5;overflow-wrap:anywhere}#bkn-opd-clinical .bkn-labs th{color:#587381;font-weight:400}#bkn-opd-clinical .bkn-lab-H{color:#a02728;background:#fff1f0}#bkn-opd-clinical .bkn-lab-L{color:#225a9b;background:#eff6ff}#bkn-opd-clinical .bkn-lab-value{font-weight:600;white-space:pre-wrap}
      #bkn-opd-clinical .bkn-labs th:first-child{width:45%}#bkn-opd-clinical .bkn-labs th:nth-child(2){width:35%}#bkn-opd-clinical .bkn-labs th:last-child{width:20%}
      @container(max-width:1100px){#bkn-opd-clinical .bkn-lab-panels{grid-template-columns:repeat(3,minmax(0,1fr))}}
      @container(max-width:800px){#bkn-opd-clinical .bkn-lab-panels{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @container(max-width:520px){#bkn-opd-clinical .bkn-lab-panels{grid-template-columns:minmax(0,1fr)}}
    </style><div class="bkn-head"><strong>สรุปข้อมูลประกอบการตรวจสอบยา</strong><button type="button" aria-expanded="false">ตรวจสอบยา / ประวัติการใช้ยา</button><button type="button" class="bkn-retry">โหลดใหม่</button></div><div class="bkn-data" role="status">กำลังโหลดข้อมูลการตรวจครั้งนี้…</div><section class="bkn-labs" aria-label="Today Lab result"><h3>Today Lab result</h3><div class="bkn-lab-content" role="status">Loading lab results…</div></section>`;
    anchor.before(inline);
    const overlay = document.createElement('section');
    overlay.id = 'bkn-opd-overlay'; overlay.hidden = true;
    overlay.setAttribute('role', 'region'); overlay.setAttribute('aria-label','ตรวจสอบรายการยา');
    overlay.innerHTML = '<header><strong>ตรวจสอบยา / ประวัติการใช้ยา</strong><button type="button">ปิด</button></header>';
    const frame = document.createElement('iframe'); frame.title = 'OPD medication review';
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2,'0')).join('');
    frame.src = chrome.runtime.getURL('src/features/home-med/OPD-Sheet.html') + '#opdEmbed=' + nonce;
    overlay.append(frame); document.body.append(overlay);
    const state = active = {panel, signature, inline, overlay, frame, nonce, context:null, ready:false, attempts:0,
      toggle:inline.querySelector('button'), close:overlay.querySelector('button')};
    state.toggle.addEventListener('click', () => setOpen(state, overlay.hidden));
    state.close.addEventListener('click', () => setOpen(state, false));
    inline.querySelector('.bkn-retry').addEventListener('click', () => { clear(); queue(); });
    void loadContext(state);
  }
  async function loadContext(state) {
    if (!isCurrent(state)) { queue(); return; }
    try {
      const page = await window.MedicationJourney?.extractAngularContextFromPage?.();
      if (!isCurrent(state)) { queue(); return; }
      const selected = page?._raw?.dispensePanel;
      const hdr = page?._raw?.arcusHdrs || {};
      if (!selected?.patientuid || !selected?.patientvisituid || !hdr['incus-token']) throw Error('context');
      // Only the selected details panel supplies identity; no root/tap fallback.
      state.context = {...page.userCtx, ...page.stateParams, ...selected, incusToken:hdr['incus-token'], mode:'opd'};
      state.arcusHeaders = hdr;
      state.overlay.querySelector('header strong').textContent = 'ตรวจสอบยา / ประวัติการใช้ยา' + (selected.hn ? ' — HN ' + selected.hn : '');
      deliver(state);
      void loadLabs(state, hdr);
    } catch (_) {
      if (!isCurrent(state)) { queue(); return; }
      if (++state.attempts < 10) state.retry = setTimeout(() => loadContext(state), 1000);
      else state.inline.querySelector('.bkn-data').textContent = 'ยังอ่านข้อมูลผู้ป่วยไม่ได้ กรุณาปิดและเปิด Details ใหม่ หรือกดโหลดใหม่';
    }
  }
  function requestArcus(state, message) {
    return new Promise(resolve => {
      if (!isCurrent(state)) { resolve({ok:false}); return; }
      chrome.runtime.sendMessage(message, response => {
        const error = chrome.runtime.lastError;
        resolve(error ? {ok:false} : response);
      });
    });
  }
  async function loadLabs(state, headers) {
    try {
      const reports = await BKNOpdLabs.load(state.context, headers, message => requestArcus(state, message));
      if (!isCurrent(state)) return;
      const host = state.inline.querySelector('.bkn-lab-content');
      if (!reports.length) { host.textContent = 'No lab results reported today (Bangkok time).'; return; }
      const time = value => new Date(value).toLocaleTimeString('th-TH',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit'});
      host.innerHTML = '<div class="bkn-lab-panels">'+reports.map(report => `<div class="bkn-lab-panel"><header><b>${escape(report.name)}</b><time>${escape(time(report.at))}</time></header><table><thead><tr><th>Test</th><th>Result</th><th>Unit</th></tr></thead><tbody>${report.rows.map(row => `<tr class="bkn-lab-${escape(row.flag)}"><td>${escape(row.name)}</td><td class="bkn-lab-value" title="${escape(row.comment)}">${escape(row.value)}${row.flag ? ' ('+row.flag+')' : ''}</td><td>${escape(row.unit)}</td></tr>`).join('')}</tbody></table></div>`).join('')+'</div>';
    } catch (error) {
      if (isCurrent(state)) state.inline.querySelector('.bkn-lab-content').textContent = error.message || 'Unable to load lab results. Click Reload.';
    }
  }
  function deliver(state) {
    if (!isCurrent(state) || !state.context || !state.ready) return;
    state.frame.contentWindow.postMessage({type:'BKN_OPD_CONTEXT',nonce:state.nonce,context:state.context}, new URL(state.frame.src).origin);
  }
  async function loadCcHpi(state, visits) {
    const departments = new Map();
    const pairs = [];
    for (const visit of visits) {
      if (!visit.visitUid || !visit.departmentUid) continue;
      const key = visit.visitUid + '/' + visit.departmentUid;
      if (departments.has(key)) continue;
      departments.set(key, visit.department);
      pairs.push(visit);
    }
    if (!pairs.length) return null;
    const headers = {'content-type':'application/json;charset=UTF-8',appname:'ARCUSAIR',utcoffset:'420',hasanonymouspermission:'false'};
    for (const key of ['incus-token','departmentuid','orguid','parentorguid','roleuid','useruid']) {
      if (state.arcusHeaders[key]) headers[key] = state.arcusHeaders[key];
    }
    const patientuid = state.context.patientuid;
    const response = await requestArcus(state, {
      type:'BKN_SERVER_PROXY', url:location.origin + '/emr/cchpi/getlist', method:'POST', headers,
      body:{patientuid, patientvisituid:pairs.map(v => v.visitUid), departmentuid:pairs.map(v => v.departmentUid)},
    });
    if (!response?.ok || !Array.isArray(response.json?.cchpis)) return null;
    return response.json.cchpis.flatMap(entry => {
      const key = entry.patientvisituid + '/' + entry.departmentuid;
      if (entry.patientuid !== patientuid || !departments.has(key) || entry.statusflag === 'D') return [];
      const complaints = (entry.cchpis || []).map(item => String(item.chiefcomplaint || '').trim()).filter(Boolean);
      const hpi = String(entry.presentillness || '').trim();
      const at = entry.createdat || entry.modifiedat;
      return at && (complaints.length || hpi) ? [{at, department:departments.get(key), complaints, hpi}] : [];
    }).sort((a, b) => new Date(b.at) - new Date(a.at));
  }
  function renderSummary(state, data) {
    const d = data || {};
    const date = value => { const dt = new Date(value); return Number.isNaN(dt.getTime()) ? '' : dt.toLocaleString('th-TH'); };
    const bangkok = {timeZone:'Asia/Bangkok'};
    const today = new Date().toLocaleDateString('th-TH', bangkok);
    const ccHpi = rows => Array.isArray(rows)
      ? rows.filter(row => new Date(row.at).toLocaleDateString('th-TH', bangkok) === today).map(row => {
        const cc = row.complaints.length ? `<div><b>CC</b> ${escape(row.complaints.join('\n'))}</div>` : '';
        const hpi = row.hpi ? `<div><b>HPI</b> ${escape(row.hpi)}</div>` : '';
        return `<article><b>${escape(row.department)}</b><time>${escape(new Date(row.at).toLocaleString('th-TH', bangkok))}</time>${cc}${hpi}</article>`;
      }).join('') || '<p>ไม่มีข้อมูล CC/HPI วันนี้</p>'
      : '<p>ไม่สามารถโหลด CC/HPI ได้</p>';
    const visits = (Array.isArray(d.visits) ? d.visits : []).filter(v => v.isCurrent).map(v => `<article><b>${escape(v.department)}</b><time>${escape(date(v.date))}</time>${escape(v.provider)}\n${escape(v.complaint)}</article>`).join('');
    const appointments = (d.appointmentText || '').split('\n').filter(line => line.trim()).map(line => {
      const [time, details] = line.split('\t');
      return details === undefined
        ? `<p>${escape(time)}</p>`
        : `<article><time>${escape(time)}</time>${escape(details)}</article>`;
    }).join('');
    const hasCcHpi = Array.isArray(d.currentCcHpi);
    state.inline.querySelector('.bkn-data').innerHTML = `<div class="bkn-columns"><div><b>Current CC/HPI</b><div class="bkn-cc-hpi">${hasCcHpi ? ccHpi(d.currentCcHpi) : '<p>กำลังโหลด CC/HPI…</p>'}</div></div><div><b>สรุปการตรวจครั้งนี้</b>${visits || '<p>ไม่มีข้อมูลสรุปการตรวจ</p>'}</div><div><b>นัดหมายครั้งถัดไป</b>${appointments || '<p>ไม่มีข้อมูลนัดหมาย</p>'}</div></div>`;
    if (!hasCcHpi) {
      const host = state.inline.querySelector('.bkn-cc-hpi');
      void loadCcHpi(state, Array.isArray(d.visits) ? d.visits : []).catch(() => null).then(rows => {
        if (isCurrent(state) && host.isConnected) host.innerHTML = ccHpi(rows);
      });
    }
  }
  window.addEventListener('message', event => {
    const state = active;
    if (!state || event.source !== state.frame.contentWindow || event.origin !== new URL(state.frame.src).origin || event.data?.nonce !== state.nonce) return;
    if (!isCurrent(state)) { clear(); queue(); return; }
    if (event.data.type === 'BKN_OPD_STATUS' && typeof event.data.text === 'string' && event.data.text.includes('❌')) state.inline.querySelector('.bkn-data').textContent = event.data.text;
    if (event.data.type === 'BKN_OPD_READY') { state.ready = true; deliver(state); }
    if (event.data.type === 'BKN_OPD_SUMMARY' && state.context) renderSummary(state, event.data.data);
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && active && !active.overlay.hidden) setOpen(active,false); });
  function sync() {
    scheduled = null;
    if (!pharmacistRoleEnabled()) { clear(); return; }
    const panel = location.hash.startsWith(route) && document.querySelector(selector);
    if (!panel || !panel.getClientRects().length) { clear(); return; }
    const body = panel.querySelector(':scope > div.ng-isolate-scope.flex-initial');
    if (!body) { clear(); return; }
    // Keep order identity separate from the requested insertion anchor.
    const heading = [...body.children].find(el => el.matches('h4') && /Order Details/i.test(el.textContent));
    const anchor = [...body.querySelectorAll('h4')].find(el =>
      (el.getAttribute('ng-if') || '').replace(/\s/g, '') === 'vm.otherorders.length>0' ||
      el.textContent.trim() === 'Other Orders') ||
      [...body.querySelectorAll('h4')].find(el => el.textContent.trim() === 'Patient Tracking') ||
      body.querySelector(':scope > h4:nth-child(8)');
    if (!heading || !anchor) { clear(); return; }
    const banner = panel.querySelector('patient-emr-banner');
    const signature = (banner?.textContent || '') + '|' + heading.textContent;
    if (active?.panel === panel && active.signature === signature) {
      // Angular may add/remove Other Orders without changing the patient.
      // Move the existing summary without restarting its review session.
      if (active.inline.nextElementSibling !== anchor) anchor.before(active.inline);
      return;
    }
    create(panel, anchor, signature);
  }
  function queue() { if (!scheduled) scheduled = setTimeout(sync, 200); }
  new MutationObserver(queue).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','style']});
  window.addEventListener('hashchange',queue); window.addEventListener('popstate',queue);
  queue();
})();
