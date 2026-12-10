'use strict';

globalThis.BKNVaccineDates = (() => {
  const thMonths = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const thDays = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  const enDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const enMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const bangkokDate = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit',
  });

  function addDays(base, days) {
    const date = new Date(base);
    date.setDate(date.getDate() + days);
    return date;
  }

  function addCalendarMonths(base, months) {
    const date = new Date(base);
    date.setDate(1);
    date.setMonth(date.getMonth() + months + 1, 0);
    date.setDate(Math.min(base.getDate(), date.getDate()));
    return date;
  }

  function calcDate(base, offset, factor) {
    if (factor === 'day') return addDays(base, offset);
    if (factor === 'month') return addCalendarMonths(base, offset);
    return new Date(base);
  }

  function formatTH(date) {
    return `วัน${thDays[date.getDay()]}ที่ ${date.getDate()} ${thMonths[date.getMonth()]} ${date.getFullYear() + 543}`;
  }

  function formatEN(date) {
    return `${enDays[date.getDay()]} ${date.getDate()} ${enMonths[date.getMonth()]} ${date.getFullYear()}`;
  }

  function dateISO(date) {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }

  function parseISODate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return dateISO(date) === value ? date : null;
  }

  function bangkokTodayISO(now = new Date()) {
    const parts = Object.fromEntries(bangkokDate.formatToParts(now).map(({ type, value }) => [type, value]));
    return `${parts.year}-${parts.month}-${parts.day}`;
  }

  return { calcDate, formatTH, formatEN, dateISO, parseISODate, bangkokTodayISO };
})();
