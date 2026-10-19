/* content-iv-worklist.js — "Add to IV Queue" inside ArcusAir's eMAR.
 *
 * Scope: the eMAR page only (#!/inpatient/emar). The button is injected into
 * the "Edit Administration Timings" dialog, on the same line as the drug name
 * heading — the one moment where ArcusAir has already told us the drug, the
 * frequency AND the exact administration time the ward intends.
 *
 * Everything is read from the open dialog rather than re-fetched, because the
 * dialog is the ward's own edit-in-progress: the time in the picker is what
 * they are about to save, which is exactly the round the bag has to make.
 *
 * The server owns the queue; this only POSTs a candidate row.
 */
(function () {
  'use strict';

  const LOG = '[BKN-IVQ]';
  const norm = s => (s || '').replace(/\s+/g, ' ').trim();

  /* Only on the eMAR route. ArcusAir is a hash-router SPA, so this is checked
     at every injection attempt, not once at load. */
  function isEmarPage() {
    return location.href.includes('/inpatient/emar');
  }

  // ── Reading the dialog ────────────────────────────────────────────────────

  /** The "Edit Administration Timings" dialog, or null. */
  function findDialog() {
    for (const d of document.querySelectorAll('md-dialog')) {
      const label = (d.getAttribute('aria-label') || '') + ' ' + norm(d.textContent).slice(0, 80);
      if (/administration timings/i.test(label)) return d;
    }
    return null;
  }

  /** The <h4> carrying the drug name — our anchor, and the drug itself. */
  function findHeading(dialog) {
    // Structural first (matches #dialogContent_NNN > .layout-column > div:first > h4),
    // then any h4 in the dialog: the generated id changes on every open, so it
    // can never be used as a selector.
    return dialog.querySelector('md-dialog-content .layout-column > div h4') ||
           dialog.querySelector('md-dialog-content h4') ||
           dialog.querySelector('h4');
  }

  /**
   * The administration time the ward is setting.
   *
   * `.tp` time-pickers hold hour and minute in two separate inputs. The dialog
   * shows the CURRENT timing first and the NEW timing second; when a nurse is
   * moving a dose, the last picker is the one that matters, so read that.
   * `.value` is the rendered attribute — read `.value` (live) not
   * getAttribute('value') (initial), or an edited time is missed.
   */
  function readTiming(dialog) {
    const pickers = dialog.querySelectorAll('.tp');
    if (!pickers.length) return null;
    const tp = pickers[pickers.length - 1];
    const hh = tp.querySelector('input.tp_hr');
    const mm = tp.querySelector('input.tp_min');
    if (!hh || !mm) return null;
    const h = String(hh.value || '').padStart(2, '0');
    const m = String(mm.value || '').padStart(2, '0');
    if (!/^\d{2}$/.test(h) || !/^\d{2}$/.test(m)) return null;
    return h + ':' + m;
  }

  /** Drug, frequency and dates, parsed from the dialog's own text. */
  /**
   * Drug, dose, frequency and route.
   *
   * The dialog states the drug and frequency; the eMAR ROW behind it carries
   * the full order line ("Infuse 1000 Milligram Every 24 Hours Route :
   * IntraVenously"), which is the only place the dose and route appear.
   *
   * That row is found by CONTENT, not by a selector. ArcusAir's generated path
   * (#tab-content-41 > … > tr:nth-child(3) > td…) changes with the tab id, the
   * row order and the number of routes above it, so any fixed selector would
   * break on the next patient. Instead: find the <h4> whose text equals the
   * drug in the dialog, then read its enclosing block.
   */
  function readOrder(dialog) {
    const h4 = findHeading(dialog);
    const drug = h4 ? norm(h4.textContent) : '';
    const dtext = norm(dialog.textContent);

    let freq = (/Frequency\s*:\s*([^:]+?)(?:\s+Timings|\s*$)/i.exec(dtext) || [])[1] || '';
    let dose = '', route = '';

    if (drug) {
      // The matching row's own heading — same drug name, outside the dialog.
      for (const el of document.querySelectorAll('h4')) {
        if (dialog.contains(el)) continue;
        if (norm(el.textContent) !== drug) continue;
        // Walk out to the block that also holds the "Infuse …" line.
        let box = el, txt = '';
        for (let i = 0; i < 5 && box; i++) {
          box = box.parentElement;
          if (!box) break;
          txt = norm(box.textContent);
          if (/Infuse|Route\s*:/i.test(txt)) break;
        }
        if (!txt) continue;
        dose  = (/Infuse\s+([\d.]+\s*\S+)/i.exec(txt) || [])[1] || '';
        route = (/Route\s*:\s*([A-Za-z ]+?)(?:\s+Date|\s*$)/i.exec(txt) || [])[1] || '';
        if (!freq) {
          freq = (/(Every\s+\d+\s*\w+|q\s*\d+\s*h\w*|Once\s+\w+)/i.exec(txt) || [])[1] || '';
        }
        break;
      }
    }

    return { drug, freq: norm(freq), dose: norm(dose), route: norm(route) };
  }

  /**
   * Patient from the eMAR banner (`.main-banner` / `patient-emr-banner`).
   *
   * Scoped to the banner element rather than scanning document.body: the eMAR
   * page also lists every ordered drug, the attending doctor and a ward column,
   * so a whole-page regex picks up whichever match happens to come first. That
   * is how room once came back as the doctor's name.
   */
  function bannerRoot() {
    return document.querySelector('.main-banner') ||
           document.querySelector('patient-emr-banner') ||
           null;
  }

  /**
   * Candidate texts to mine, most-specific first.
   *
   * Deliberately a LIST, not a single winner. The previous version picked the
   * banner and fell back to the page only when the banner was empty — but
   * .main-banner can hold the patient photo subtree and still return a bit of
   * text, so it never looked "empty", never fell through, and the HN was
   * missed while the console happily reported "banner element found: true".
   * Now every source is tried in turn until one yields the field.
   */
  function textSources() {
    const out = [];
    const push = el => { if (el) { const t = norm(el.textContent); if (t) out.push(t); } };
    push(bannerRoot());
    push(document.querySelector('patient-emr-banner'));
    push(document.querySelector('.sec-banner'));
    // The header strip above the tabs carries HN + ward on the eMAR page.
    document.querySelectorAll('md-content, .full-height').forEach(el => {
      if (out.length < 6) push(el);
    });
    push(document.body);
    return out;
  }

  /** First regex hit across the candidate texts. */
  function findIn(re, group) {
    for (const t of textSources()) {
      const m = re.exec(t);
      re.lastIndex = 0;
      if (m) return m[group || 1];
    }
    return '';
  }

  function readPatient() {
    const hn = findIn(/(\d{2}-\d{2}-\d{6,7})/);

    let name = '';
    const nameEl = document.querySelector('h4.patientbannername') ||
                   document.querySelector('.patientbannername');
    if (nameEl) {
      const full = norm(nameEl.textContent);
      const m = /\((\d{2}-\d{2}-\d{6,7})\)/.exec(full);
      name = m ? norm(full.slice(0, m.index)) : full;
    }
    if (!name && hn) {
      /* "ด.ช. ชนิดนัย พมมะจัก 48-24-006947" — the name precedes the HN.
         Split on the HN and take the tail of the left side, rather than
         building a RegExp from a string: writing '\s' inside a normal string
         collapses to a bare "s", which silently turned the character class
         into [...s] and the separator into "s*". */
      for (const t of textSources()) {
        const i = t.indexOf(hn);
        if (i <= 0) continue;
        const before = t.slice(0, i).trim();
        // Last run of Thai/Latin name characters immediately before the HN.
        /* The banner repeats the romanised name twice before the Thai one
           ("MASTER X MASTER X ด.ช. …"). Prefer the trailing Thai form —
           it is what ward staff read on a label — and fall back to the
           last romanised run only when there is no Thai. */
        const th = /([฀-๿][฀-๿.\s]{2,59})$/.exec(before);
        const la = /([A-Za-z][A-Za-z.\s]{2,59})$/.exec(before);
        const hit = th || la;
        if (hit) {
          /* The banner repeats a Latin name back to back ("MR. X Y MR. X Y").
             Collapse an exact repeated tail so the stored row - and every label
             printed from it - carries the name once. */
          let v = norm(hit[1]);
          const half = Math.floor(v.length / 2);
          for (let L = half; L >= 6; L--) {
            const a = v.slice(-L).trim(), b = v.slice(-2 * L, -L).trim();
            if (a && a.toLowerCase() === b.toLowerCase()) { v = a; break; }
          }
          name = v;
          break;
        }
      }
    }

    /* Ward / bed. "Ward N / …" appears twice — once before the attending
       doctor, once before the bed — so require a bed-shaped token and take the
       LAST match in whichever source supplies it. */
    let ward = '', room = '';
    for (const t of textSources()) {
      const re = /(Ward\s*\d+|ICU\s*\d*|CCU\s*\d*|NICU\s*\d*)\s*\/\s*([0-9]{2,4}|(?:ICU|CCU|NICU)[-\s]?\d{1,3})/ig;
      let m, last = null;
      while ((m = re.exec(t))) last = m;
      if (last) { ward = norm(last[1]); room = norm(last[2]); break; }
    }

    return {
      hn, name, ward, room,
      visitNo: findIn(/(I\d{2}-\d{2}-\d{6,7})/),
      age: findIn(/(\d{1,3})\s*Y/i),
    };
  }

  // ── Server ────────────────────────────────────────────────────────────────

  async function api(path, opts) {
    if (window.BKNData && window.BKNData.serverFetch) {
      let action;
      try { action = JSON.parse(opts?.body || '{}').action; } catch (_) {}
      if (['resolve-duplicate','reschedule','acknowledge-order-alert'].includes(action)) {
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
    return { ok: false, status: 0, error: 'Extension connection unavailable. Reload the extension, then refresh this ArcusAir tab.' };
  }

  function todayStr() {
    const d = new Date();
    return d.getFullYear() + '-' +
           String(d.getMonth() + 1).padStart(2, '0') + '-' +
           String(d.getDate()).padStart(2, '0');
  }

  /**
   * Is this dose already queued?
   *
   * Matched on HN + drug + slot for today, not on an order id: the eMAR dialog
   * never exposes the order-item uid, and a pharmacist adding the same bag
   * twice is the exact mistake this guard exists to prevent.
   */
  async function findExisting(pt, drug, slot) {
    const r = await api('/api/iv-worklist?date=' + todayStr());
    if (!r.ok) throw new Error(r.error || r.json?.error || 'Cannot reach pharmacy server (HTTP ' + r.status + ')');
    if (!Array.isArray(r.json)) throw new Error('Unexpected IV worklist response');
    const key = drug.toLowerCase();
    return r.json.find(row =>
      row.hn === pt.hn && row.visitNo === pt.visitNo &&
      String(row.slot || '').slice(0,5) === String(slot || '').slice(0,5) &&
      String((row.drug || {}).name || '').trim().toLowerCase() === key.trim()) || null;
  }

  async function addCase(payload) {
    return api('/api/iv-worklist/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: todayStr(), rows: [payload], additive: true }),
    });
  }

  // ── Button ────────────────────────────────────────────────────────────────

  function toast(msg, kind) {
    let el = document.getElementById('ivq-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ivq-toast';
      document.body.appendChild(el);
    }
    el.className = 'ivq-toast is-' + (kind || 'ok');
    el.textContent = msg;
    el.style.opacity = '1';
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.style.opacity = '0'; }, 4200);
  }

  async function onClick(btn, dialog) {
    const pt = readPatient();
    const ord = readOrder(dialog);
    const slot = readTiming(dialog);

    if (!pt.hn) {
      // Distinguish "banner missing" from "banner present but unreadable" —
      // the two need different fixes and the old message covered both.
      // Dump what we actually saw, so a failure is diagnosable from the
      // console instead of guessing at selectors.
      const srcs = textSources();
      console.log(LOG, 'no HN. banner found:', !!bannerRoot(),
                  '| text sources:', srcs.length);
      srcs.forEach((t, i) => console.log(LOG, '  [' + i + ']', t.slice(0, 200)));
      return toast(bannerRoot()
        ? 'อ่าน HN ไม่ได้ · Found the banner but could not read the HN — please report this'
        : 'ไม่พบแถบข้อมูลผู้ป่วย · No patient banner on this page', 'err');
    }
    if (!pt.visitNo) return toast('Admission number is missing — reopen the patient before adding an IV dose', 'err');
    if (!ord.drug) return toast('ไม่พบชื่อยา · No drug name in the dialog', 'err');
    if (!slot)   return toast('ไม่พบเวลาให้ยา · No administration time set', 'err');

    /* The IV master marks 14 drugs as mixed on the WARD, not by pharmacy.
       Queueing one puts work on the board that nobody in the pharmacy will do,
       and the bag would carry a default 24 h expiry with no preset behind it.
       Warn and stop before anything is written. */
    const db = window.IVDrugDB;
    if (db && typeof db.isPharmacyIV === 'function' && !db.isPharmacyIV(ord.drug)) {
      const d = db.find(ord.drug);
      if (d && d.wardPrepares) {
        return toast('ยานี้วอร์ดผสมเอง ไม่ต้องเข้าคิวห้องยา · ' + d.nickname +
                     ' is mixed on the ward', 'warn');
      }
    }

    btn.disabled = true;
    btn.textContent = '…';
    try {
      const dup = await findExisting(pt, ord.drug, slot);
      if (dup) {
        const normalize = value => String(value || '').replace(/\s+/g, ' ').trim().toLowerCase();
        const changes = [
          ['Dose', dup.drug?.dose, ord.dose],
          ['Frequency', dup.drug?.freq, ord.freq],
          ['Route', dup.drug?.route, ord.route],
        ].filter(([, queued, current]) => normalize(queued) !== normalize(current));
        if (changes.length) {
          const message = 'IV order details changed. Review the existing dose in IV Queue before preparing or sending.\n' +
            changes.map(([label, queued, current]) => `${label}: queued ${queued || 'not recorded'} → eMAR ${current || 'not recorded'}`).join('\n') +
            '\nNo dose was added or updated. Existing preparation details were preserved.';
          alert(message);
          toast('Order changed — review the existing IV Queue dose. No update was made.', 'err');
          return;
        }
        if (pt.room && (dup.room !== pt.room || (pt.ward && dup.ward !== pt.ward))) {
          const updated = await addCase({...dup, room: pt.room, ward: pt.ward || dup.ward});
          if (!updated.ok) throw new Error(updated.error || updated.json?.error || 'Could not update room');
        }
        // Already queued — say what state it is in rather than silently adding
        // a second bag for the same round.
        toast(`มีในคิวแล้ว · Already queued: ${dup.room || ''} ${slot} — ${dup.status}`, 'warn');
        return;
      }

      const res = await addCase({
        patientvisituid: '',                 // eMAR dialog exposes no uid
        orderItemId: `emar:${pt.hn}:${ord.drug}`.slice(0, 120),
        hn: pt.hn, name: pt.name, ward: pt.ward, room: pt.room,
        visitNo: pt.visitNo, age: pt.age,
        slot,
        date: todayStr(),
        dueAt: `${todayStr()}T${slot}:00+07:00`,
        drug: {
          name: ord.drug,
          dose: ord.dose,
          // Diluent is NOT on the eMAR row — the server fills it from the
          // workbook (iv-drug-db) by drug name, which is the authority.
          solvent: '',
          route: ord.route || 'IV',
          rate: '',
          freq: ord.freq,
          had: false,
          // The SERVER re-resolves stability and HAD from the workbook; these
          // are only a floor so a row is never stored without an expiry basis.
          stabilityHours: 24,
        },
        status: 'ordered',
        note: '',
        auditLog: [],
      });

      if (res.ok) toast(`เพิ่มลงคิว IV แล้ว · Added: ${ord.drug} ${slot}`, 'ok');
      else if (res.status === 409 && res.json?.conflicts?.length === 1 && res.json.conflicts[0].existingIds.length === 1) {
        const conflict=res.json.conflicts[0];
        if (!confirm('This daily dose is already queued at '+conflict.existingSlot+'. Update that existing dose to '+slot+' instead? Existing preparation details will be kept.')) return;
        const user=String(document.querySelector('.headUserDetBtn span.ng-binding')?.textContent||'').trim();
        if(!user)throw Error('Could not identify your staff name. Resolve the time in IV Queue Controls.');
        const saved=await api('/api/iv-worklist/'+encodeURIComponent(conflict.existingIds[0]),{
          method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'reschedule',slot,expectedSlot:conflict.existingSlot,user,date:todayStr()})});
        if(!saved.ok)throw Error(saved.json?.error||'Could not update existing dose');
        toast('Updated existing dose to '+slot+' — no extra dose added','ok');
      } else throw new Error(res.error || res.json?.error || 'Server returned HTTP ' + res.status);
    } catch (e) {
      console.log(LOG, 'add failed', e);
      const reason = /context invalidated|receiving end|message port|connection unavailable/i.test(String(e.message))
        ? 'Extension updated — refresh this ArcusAir tab and retry.' : e.message;
      toast('Could not add: ' + reason, 'err');
    } finally {
      btn.disabled = false;
      btn.textContent = '💉 Add to IV Queue';
    }
  }

  function inject() {
    if (!isEmarPage()) return;
    const dialog = findDialog();
    if (!dialog) return;
    if (dialog.querySelector('.ivq-add-btn')) return;   // already injected

    const h4 = findHeading(dialog);
    if (!h4) return;

    const btn = document.createElement('button');
    btn.type = 'button';                 // inside a <form>: a bare button submits
    btn.className = 'ivq-add-btn';
    btn.textContent = '💉 Add to IV Queue';
    btn.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      onClick(btn, dialog);
    });

    // Anchor on the same line as the heading: the h4 is a flex child, so the
    // button sits beside it rather than pushing the layout.
    h4.parentNode.style.display = 'flex';
    h4.parentNode.style.alignItems = 'center';
    h4.parentNode.style.gap = '10px';
    h4.insertAdjacentElement('afterend', btn);
  }

  /* Angular tears the dialog down and rebuilds it, so watch rather than run
     once. The observer is debounced and paired with a light poll, matching how
     content-hmr handles the same class of dialog. */
  let _t = null;
  const observer = new MutationObserver(() => {
    clearTimeout(_t);
    _t = setTimeout(inject, 120);
  });
  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  }
  setInterval(inject, 700);
  inject();
})();
