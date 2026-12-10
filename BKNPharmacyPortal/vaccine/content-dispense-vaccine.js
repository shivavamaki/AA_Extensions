'use strict';

(() => {
  const guard = Symbol.for('BKN_DISPENSE_VACCINE');
  if (document[guard] || location.hostname !== 'arcusair.bdms.co.th' || window !== window.top) return;
  document[guard] = true;

  const { calcDate, dateISO, formatTH, formatEN, parseISODate, bangkokTodayISO } = globalThis.BKNVaccineDates;
  const route = '#!/pharmacy/dispenseworkbench/pharmacy/dispense';
  const rowSelector = '#ordertable > tbody > tr[ng-repeat-start*="selecteddispense.patientorderitems"]';
  const nameSelector = 'td[id^="showMonographname"]';
  const marker = 'data-bkn-vaccine-schedule';
  const products = globalThis.BKNDispenseVaccineReferences;
  const routes = [
    [/\b(?:intramuscular\w*|IM)\b/i, 'IM', 'IM · เข้ากล้ามเนื้อ'],
    [/\b(?:intradermal\w*|ID)\b/i, 'ID', 'ID · เข้าชั้นผิวหนัง'],
    [/\b(?:subcutan\w*|SC|SQ)\b/i, 'SC', 'SC · ใต้ผิวหนัง'],
    [/\b(?:oral\w*|PO|by mouth)\b/i, 'Oral', 'Oral · รับประทาน'],
    [/\b(?:intranasal\w*|nasal)\b/i, 'Intranasal', 'Intranasal · ทางจมูก'],
    [/\b(?:intravenous\w*|IV)\b/i, 'IV', 'IV · เข้าหลอดเลือดดำ'],
  ];

  const panel = document.createElement('section');
  panel.id = 'bkn-vaccine-schedule';
  panel.hidden = true;
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-label', 'ตารางนัดวัคซีน / Vaccine schedule');
  panel.innerHTML = `
    <div class="bkn-vaccine-route">
      <span lang="th">วิธีให้วัคซีน <span lang="en">/ Route</span></span>
      <strong></strong>
    </div>
    <div class="bkn-vaccine-calendar">
      <div class="bkn-vaccine-controls">
        <label>
          <span class="bkn-vaccine-label">
            <span lang="th">วันแรก <span lang="en">/ Day 0</span></span>
            <span class="bkn-vaccine-today" lang="th">วันนี้ <span lang="en">/ Today</span></span>
          </span>
          <input type="date">
        </label>
        <label class="bkn-vaccine-course">
          <span lang="th">สูตรวัคซีน <span lang="en">/ Reference schedule</span></span>
          <select></select>
        </label>
      </div>
      <p class="bkn-vaccine-date-heading" lang="th">วันนัดอ้างอิง <span lang="en">/ Reference dates</span></p>
      <ol class="bkn-vaccine-dates" aria-label="วันนัดอ้างอิง / Reference dates" aria-live="polite"></ol>
    </div>
    <section class="bkn-vaccine-age-reference" aria-labelledby="bkn-vaccine-age-title" tabindex="-1" hidden>
      <div class="bkn-vaccine-label">
        <strong id="bkn-vaccine-age-title" lang="th">อายุอ้างอิง <span lang="en">/ Recommended ages</span></strong>
      </div>
      <ul class="bkn-vaccine-ages" aria-label="ช่วงอายุที่แนะนำให้มารับวัคซีน / Recommended vaccination ages"></ul>
    </section>
    <section class="bkn-vaccine-reference">
      <div class="bkn-vaccine-label">
        <strong></strong>
        <a target="_blank" rel="noopener noreferrer"></a>
      </div>
      <p lang="th"></p>
      <p lang="en"></p>
    </section>`;

  const routeLabel = panel.querySelector('.bkn-vaccine-route strong');
  const calendar = panel.querySelector('.bkn-vaccine-calendar');
  const dayZero = panel.querySelector('input[type=date]');
  const todayLabel = panel.querySelector('.bkn-vaccine-today');
  const courseField = panel.querySelector('.bkn-vaccine-course');
  const courseSelect = courseField.querySelector('select');
  const dateHeading = panel.querySelector('.bkn-vaccine-date-heading');
  const dates = panel.querySelector('.bkn-vaccine-dates');
  const ageReference = panel.querySelector('.bkn-vaccine-age-reference');
  const ageRows = panel.querySelector('.bkn-vaccine-ages');
  const referencePanel = panel.querySelector('.bkn-vaccine-reference');
  const referenceLink = referencePanel.querySelector('a');
  let marked = new Set();
  let saved = new WeakMap();
  let active, syncTimer, closeTimer, restoringFocus;

  const onRoute = () => location.hash === route;
  const normalize = value => (value || '').replace(/\s+/g, ' ').trim();
  const codeFor = row => normalize(row.querySelector('td[id^="showMonographcode"]')?.textContent);

  function readOrder(cell) {
    const row = cell.closest('tr');
    const table = row.closest('table');
    const headers = Array.from(table.tHead?.rows || []).flatMap(header => Array.from(header.cells));
    const column = label => {
      const header = headers.find(item => normalize(item.textContent).toLowerCase() === label);
      return normalize(row.cells[header?.cellIndex]?.textContent);
    };
    const details = column('route') || column('medicine details');
    const routeMatches = routes.filter(([pattern]) => pattern.test(details));
    const [, routeCode, orderedRoute = '—'] = routeMatches.length === 1 ? routeMatches[0] : [];
    const orderPanel = table.closest('md-content[ng-if="vm.showdetailspanel"]');
    const heading = Array.from(orderPanel?.querySelectorAll('h4') || [])
      .map(header => normalize(header.textContent))
      .find(text => /^Order Details\b/i.test(text));
    const code = codeFor(row);
    const key = JSON.stringify([heading, code, details, column('start date')]);
    const reference = products.get(code);
    const courses = reference?.isAge ? [] : reference?.courses || [];
    const matching = routeCode ? courses.filter(course => course.route === routeCode) : [];
    return { key, heading, orderedRoute, reference, courses: matching.length ? matching : courses };
  }

  function renderReference(reference) {
    const { isAge, ages } = reference;
    ageReference.hidden = !isAge;
    calendar.hidden = isAge;
    ageRows.replaceChildren(...(ages || []).map(([th, en]) => {
      const row = document.createElement('li');
      const thai = document.createElement('span');
      thai.lang = 'th';
      thai.textContent = th;
      const english = document.createElement('span');
      english.lang = 'en';
      english.textContent = en;
      row.append(thai, english);
      return row;
    }));
    referencePanel.querySelector('strong').textContent = isAge
      ? 'ข้อมูลวัคซีน / Vaccine information' : 'ข้อมูลวัคซีน / Schedule note';
    referencePanel.querySelector('[lang=th]').textContent = reference.th;
    referencePanel.querySelector('[lang=en]').textContent = reference.en;
    (isAge ? ageReference : referencePanel).querySelector('.bkn-vaccine-label').append(referenceLink);
    referenceLink.hidden = !reference.source;
    if (reference.source) {
      [referenceLink.textContent, referenceLink.href] = reference.source;
    } else {
      referenceLink.removeAttribute('href');
    }
  }

  function renderDates() {
    const course = active.order.courses.find(candidate => candidate.key === courseSelect.value);
    const start = parseISODate(dayZero.value);
    todayLabel.hidden = dayZero.value !== bangkokTodayISO();
    const factor = course?.factor || 'day';
    const offsets = course?.schedule || [];
    const rows = offsets.map(offset => {
      const row = document.createElement('li');
      const interval = document.createElement('span');
      interval.className = 'bkn-vaccine-offset';
      interval.textContent = `${factor === 'month' ? 'Month' : 'Day'} ${offset}`;
      const dateTexts = document.createElement('div');
      if (start) {
        const date = calcDate(start, offset, factor);
        for (const [lang, format] of [['th', formatTH], ['en', formatEN]]) {
          const time = document.createElement('time');
          time.lang = lang;
          time.dateTime = dateISO(date);
          time.textContent = format(date);
          dateTexts.append(time);
        }
      } else {
        dateTexts.textContent = '—';
      }
      row.append(interval, dateTexts);
      return row;
    });
    dateHeading.hidden = !rows.length;
    dates.replaceChildren(...rows);
    position();
  }

  function position() {
    if (!active) return;
    const anchor = active.cell.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const height = document.documentElement.clientHeight;
    if (!anchor.width || anchor.bottom < 0 || anchor.top > height || anchor.right < 0 || anchor.left > width) return close();
    const margin = 8;
    const panelWidth = panel.offsetWidth;
    const panelHeight = panel.offsetHeight;
    const right = anchor.right;
    const left = anchor.left - panelWidth;
    if (right + panelWidth <= width - margin || left >= margin) {
      panel.style.left = `${right + panelWidth <= width - margin ? right : left}px`;
      panel.style.top = `${Math.max(margin, Math.min(anchor.top, height - panelHeight - margin))}px`;
      return;
    }
    const alignedLeft = Math.max(margin, Math.min(anchor.left, width - panelWidth - margin));
    const below = anchor.bottom;
    const above = anchor.top - panelHeight;
    const top = below + panelHeight <= height - margin ? below
      : Math.max(margin, Math.min(above, height - panelHeight - margin));
    panel.style.left = `${alignedLeft}px`;
    panel.style.top = `${top}px`;
  }

  function open(cell) {
    if (!onRoute() || !cell?.hasAttribute(marker)) return;
    clearTimeout(closeTimer);
    const order = readOrder(cell);
    if (!order.reference || (!order.reference.isAge && !order.courses.length)) return close();
    if (active?.cell === cell && active.order.key === order.key) return;
    const previous = saved.get(cell);
    const inputs = previous?.key === order.key ? previous : {};
    active = { cell, order, dateEdited: inputs.date !== undefined };
    routeLabel.textContent = order.orderedRoute;
    renderReference(order.reference);
    panel.setAttribute('role', 'region');
    panel.hidden = false;
    if (order.reference.isAge) {
      dayZero.value = '';
      courseSelect.replaceChildren();
      dates.replaceChildren();
      position();
      return;
    }
    dayZero.value = inputs.date ?? bangkokTodayISO();
    const requiresChoice = order.courses.length > 1;
    const options = order.courses.map(course => new Option(course.label, course.key));
    if (requiresChoice) {
      const placeholder = new Option('เลือกสูตร / Choose a schedule', '');
      placeholder.disabled = true;
      options.unshift(placeholder);
    }
    courseSelect.replaceChildren(...options);
    const selected = order.courses.find(course => course.key === inputs.course);
    courseSelect.value = selected?.key ?? (requiresChoice ? '' : order.courses[0].key);
    courseField.hidden = !requiresChoice;
    renderDates();
  }

  function close(restore = false) {
    clearTimeout(closeTimer);
    const cell = active?.cell;
    active = null;
    panel.hidden = true;
    if (restore && cell?.isConnected) {
      restoringFocus = true;
      cell.focus({ preventScroll: true });
      restoringFocus = false;
    }
  }

  function closeAfterHover() {
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      if (active && !active.cell.matches(':hover') && !panel.matches(':hover') &&
          !panel.contains(document.activeElement) && document.activeElement !== active.cell) close();
    }, 220);
  }

  function sync() {
    clearTimeout(syncTimer);
    syncTimer = null;
    const next = new Set();
    if (onRoute()) {
      for (const row of document.querySelectorAll(rowSelector)) {
        if (row.classList.contains('cancel-order') || !products.has(codeFor(row))) continue;
        const cell = row.querySelector(nameSelector);
        if (!cell) continue;
        next.add(cell);
        cell.setAttribute(marker, '');
      }
    }
    for (const cell of marked) {
      if (!next.has(cell)) cell.removeAttribute(marker);
    }
    marked = next;
    if (active && (!marked.has(active.cell) || !active.cell.getClientRects().length ||
        readOrder(active.cell).key !== active.order.key)) close();
  }

  const observer = new MutationObserver(records => {
    if (!syncTimer && records.some(record => !panel.contains(record.target))) syncTimer = setTimeout(sync, 60);
  });
  function syncRoute() {
    observer.disconnect();
    close();
    saved = new WeakMap();
    if (onRoute()) {
      if (!panel.isConnected) document.body.append(panel);
      observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
    } else {
      panel.remove();
    }
    sync();
  }

  const markedCell = target => target.closest?.(`[${marker}]`);
  document.addEventListener('pointerover', event => {
    if (panel.contains(event.target)) clearTimeout(closeTimer);
    else if (!panel.contains(document.activeElement)) open(markedCell(event.target));
  });
  document.addEventListener('pointerout', event => {
    if (active && (active.cell.contains(event.target) || panel.contains(event.target))) closeAfterHover();
  });
  document.addEventListener('focusin', event => {
    if (panel.contains(event.target)) {
      clearTimeout(closeTimer);
      panel.setAttribute('role', 'dialog');
    } else if (!restoringFocus) {
      const cell = markedCell(event.target);
      if (cell) open(cell);
      else if (active) {
        panel.setAttribute('role', 'region');
        closeAfterHover();
      }
    }
  });
  document.addEventListener('pointerdown', event => {
    if (active && !panel.contains(event.target)) close();
  }, true);
  document.addEventListener('click', event => {
    if (active?.cell.contains(event.target)) close();
  }, true);
  document.addEventListener('keydown', event => {
    const cell = markedCell(event.target);
    if (cell && (event.altKey && event.key === 'ArrowDown' ||
        !event.shiftKey && event.key === 'Tab' && active?.cell === cell)) {
      event.preventDefault();
      open(cell);
      if (active) (active.order.reference.isAge ? ageReference : dayZero).focus();
    } else if (active && event.key === 'Escape') {
      const restore = panel.contains(event.target);
      if (restore) {
        event.preventDefault();
        event.stopPropagation();
      }
      close(restore);
    }
  }, true);
  panel.addEventListener('input', event => {
    if (!active || active.order.reference.isAge) return;
    if (!active.cell.isConnected || readOrder(active.cell).key !== active.order.key) return close();
    if (event.target === dayZero) active.dateEdited = true;
    if (active.order.heading) {
      saved.set(active.cell, {
        key: active.order.key,
        date: active.dateEdited ? dayZero.value : undefined,
        course: courseSelect.value,
      });
    }
    renderDates();
  });
  window.addEventListener('hashchange', syncRoute);
  window.addEventListener('scroll', position, { capture: true, passive: true });
  window.addEventListener('resize', position);
  syncRoute();
})();
