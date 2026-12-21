'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const data = window.BKNInventoryData;
  const {STORES, LEGACY_STORE} = window.BKNInventoryConfig;
  const catalog = new Map();
  const pageSize = 100;
  let records = [];
  let offset = 0;
  let busy = false;
  const timeFormat = new Intl.DateTimeFormat('en-GB', {timeZone: 'Asia/Bangkok', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'});
  const dateFormat = new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit'});

  function element(tag, name, value) {
    const node = document.createElement(tag);
    if (name) node.className = name;
    if (value !== undefined) node.textContent = value;
    return node;
  }

  function formatTime(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : timeFormat.format(date);
  }

  function staffIdentity(record) {
    const name = record.staffName || '';
    const id = record.staffId || (/^[0-9]{6}$/.test(name) ? name : '');
    return {key: id ? 'id:' + id : 'name:' + name, name: id || name || 'Unknown', id};
  }

  function medicine(record) {
    const entry = catalog.get(record.drugCode);
    return {name: record.drugName || entry?.name || record.drugCode, unit: record.unit || entry?.unit || ''};
  }

  function recordStore(record) {
    const code = record.storeCode || (record.storeUid === LEGACY_STORE.uid || !record.storeUid ? LEGACY_STORE.code : '');
    const definition = STORES.find(store => store.code === code);
    return {code, name: record.storeName || definition?.name || 'Unknown store'};
  }

  function orderKey(record) {
    return `${record.storeUid || LEGACY_STORE.uid}|${record.orderNumber}`;
  }

  function filteredRecords() {
    const query = $('history-search').value.trim().toLowerCase();
    const selectedStore = $('history-store').value;
    const words = query ? query.split(/\s+/) : [];
    return records.filter(record => {
      const store = recordStore(record);
      if (selectedStore && store.code !== selectedStore) return false;
      const text = [record.staffName, record.staffId, record.orderNumber, record.reference, record.drugCode,
        medicine(record).name, record.batchId, store.code, store.name].filter(Boolean).join(' ').toLowerCase();
      return words.every(word => text.includes(word));
    });
  }

  function renderActivity(rows) {
    const groups = new Map();
    for (const row of rows) {
      const staff = staffIdentity(row);
      if (!groups.has(staff.key)) groups.set(staff.key, {staff, orders: new Set(), count: 0, latest: row.signedAt});
      const group = groups.get(staff.key);
      if (row.orderNumber) group.orders.add(orderKey(row));
      group.count++;
    }
    const activity = [...groups.values()].sort((a, b) => b.count - a.count || a.staff.name.localeCompare(b.staff.name));
    const max = activity[0]?.count || 1;
    const fragment = document.createDocumentFragment();
    for (const {staff, orders, count, latest} of activity) {
      const card = element('div', 'activity-row');
      const heading = element('div', 'activity-top');
      heading.append(element('strong', '', staff.id ? 'ID ' + staff.id : staff.name), element('span', 'activity-count', count));
      const track = element('div', 'activity-track');
      track.setAttribute('aria-hidden', 'true');
      const fill = element('span', 'activity-fill');
      fill.style.width = `${count / max * 100}%`;
      track.append(fill);
      card.append(heading, track, element('div', 'activity-detail', `${orders.size} ${orders.size === 1 ? 'order' : 'orders'} · Last ${formatTime(latest)}`));
      fragment.append(card);
    }
    if (!activity.length) fragment.append(element('p', 'ledger-empty', 'No technician activity in this selection.'));
    $('technician-activity').replaceChildren(fragment);
    $('metric-staff').textContent = activity.length;
  }

  function render() {
    const filtered = filteredRecords();
    offset = Math.min(offset, Math.max(0, (Math.ceil(filtered.length / pageSize) - 1) * pageSize));
    $('metric-movements').textContent = filtered.length;
    $('metric-orders').textContent = new Set(filtered.filter(row => row.orderNumber).map(orderKey)).size;
    renderActivity(filtered);
    const fragment = document.createDocumentFragment();
    for (const row of filtered.slice(offset, offset + pageSize)) {
      const tr = element('tr');
      const signed = element('td', '', formatTime(row.signedAt));
      const staff = staffIdentity(row);
      const technician = element('td');
      technician.append(element('span', 'history-staff', staff.name));
      if (staff.id) technician.append(element('span', 'cell-detail', 'Staff ID'));
      const store = element('td');
      const location = recordStore(row);
      store.append(element('span', 'history-code', location.code || '—'), element('span', 'cell-detail', location.name));
      const order = element('td');
      order.append(element('span', 'history-code', row.orderNumber || '—'));
      if (row.reference) order.append(element('span', 'cell-detail', row.reference));
      const drug = element('td');
      const info = medicine(row);
      drug.append(element('span', 'medicine-name', info.name), element('span', 'cell-detail', row.drugCode));
      if (row.batchId) drug.append(element('span', 'cell-detail', 'Batch ' + row.batchId));
      const qty = element('td', 'qty-cell');
      qty.append(element('span', 'quantity', (row.quantity > 0 ? '+' : '') + row.quantity), element('span', 'cell-detail', info.unit));
      const movement = element('td', '', formatTime(row.recordedAt));
      movement.append(element('span', 'cell-detail', row.movementLabel || row.movementType?.split('.').pop() || ''));
      tr.append(signed, technician, store, order, drug, qty, movement);
      fragment.append(tr);
    }
    $('history-rows').replaceChildren(fragment);
    $('history-empty').hidden = filtered.length > 0;
    $('history-empty').textContent = busy ? 'Loading records…' : 'No sign-offs in this selection.';
    $('history-count').textContent = `${filtered.length} records`;
    $('history-page').textContent = filtered.length ? `${offset + 1}–${Math.min(offset + pageSize, filtered.length)} of ${filtered.length}` : '0 records';
    $('history-prev').disabled = busy || offset === 0;
    $('history-next').disabled = busy || offset + pageSize >= filtered.length;
  }

  function setStatus(message, error = false) {
    $('history-status').textContent = message;
    $('history-status').classList.toggle('error', error);
  }

  async function refresh() {
    if (busy) return;
    const from = $('history-from').value, to = $('history-to').value;
    records = [];
    offset = 0;
    if (!from || !to || from > to) {
      setStatus('Choose a valid sign-off date range.', true);
      render();
      return;
    }
    busy = true;
    $('history-refresh').disabled = $('history-from').disabled = $('history-to').disabled = true;
    setStatus('Loading shared preparation records…');
    render();
    try {
      records = (await data.readHistory(from, to)).sort((a, b) => Date.parse(b.signedAt) - Date.parse(a.signedAt));
      setStatus(`Shared preparation log · ${formatTime(new Date())} (Bangkok)`);
    } catch (error) {
      setStatus(error.message === 'Unknown inventory action' ? 'Restart the updated pharmacy server to enable preparation history.' : error.message, true);
    } finally {
      busy = false;
      $('history-refresh').disabled = $('history-from').disabled = $('history-to').disabled = false;
      render();
    }
  }

  function initTheme() {
    const button = $('dashboard-theme');
    const storage = window.chrome?.storage?.local;
    function apply(theme) {
      const dark = theme !== 'light';
      document.body.dataset.theme = dark ? 'dark' : 'light';
      button.setAttribute('aria-pressed', String(dark));
      button.firstElementChild.textContent = dark ? '☾' : '☀';
      button.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    }
    if (storage) storage.get('popupTheme').then(result => apply(result.popupTheme)).catch(() => {});
    button.addEventListener('click', () => {
      apply(document.body.dataset.theme === 'dark' ? 'light' : 'dark');
      if (storage) storage.set({popupTheme: document.body.dataset.theme}).catch(() => {});
    });
  }

  $('history-form').addEventListener('submit', event => { event.preventDefault(); refresh(); });
  $('history-search').addEventListener('input', () => { offset = 0; render(); });
  $('history-store').addEventListener('change', () => { offset = 0; render(); });
  $('history-prev').addEventListener('click', () => { offset -= pageSize; render(); });
  $('history-next').addEventListener('click', () => { offset += pageSize; render(); });
  initTheme();
  $('history-store').replaceChildren(new Option('All stores', ''), ...STORES.map(store => new Option(`${store.code} · ${store.name}`, store.code)));
  $('history-from').value = $('history-to').value = dateFormat.format(new Date());
  data.listDrugs().then(drugs => { for (const drug of drugs) catalog.set(drug.code, drug); render(); }).catch(() => {});
  refresh();
})();
