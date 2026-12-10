'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const manifest = require('../manifest.json');
require('../vaccine/schedule-dates.js');
require('../vaccine/schedule-data.js');
require('../vaccine/dispense-vaccine-reference.js');

const { vaccines, coursesFor } = globalThis.BKNVaccineSchedules;
const products = globalThis.BKNDispenseVaccineReferences;
const { bangkokTodayISO, calcDate, dateISO, parseISODate } = globalThis.BKNVaccineDates;

test('all Vaccine Schedule cards supply courses to the mapped ArcusAir products', () => {
  assert.equal(vaccines.length, 28);
  const catalog = new Map(vaccines.flatMap(coursesFor).map(course => [course.key, course]));
  const mapped = new Set();
  for (const [code, { courses, isAge }] of products) {
    assert.match(code, /^\d{14}$/);
    assert.ok(isAge || courses.length, `No schedules for ArcusAir item ${code}`);
    for (const course of courses) {
      const { key, schedule, factor } = course;
      assert.deepEqual(course, catalog.get(key), `Unknown schedule ${key}`);
      assert.ok(['day', 'month', 'STAT'].includes(factor), key);
      assert.equal(schedule[0], 0, key);
      assert.ok(schedule.every((n, i) => Number.isInteger(n) && (i === 0 || n > schedule[i - 1])), key);
      if (factor === 'STAT') assert.deepEqual(schedule, [0], key);
      mapped.add(key.split(':')[0]);
    }
  }
  assert.deepEqual(mapped, new Set(vaccines.map(vaccine => vaccine.id)));
});

test('formulations and route-specific courses resolve independently', () => {
  assert.deepEqual(products.get('51201618000001').courses.map(c => c.schedule), [[0, 2]]);
  assert.deepEqual(products.get('51201618000002').courses.map(c => c.schedule), [[0, 2, 4]]);
  assert.deepEqual(products.get('51201649000001').courses.map(c => c.schedule), [[0, 1, 6], [0, 6]]);
  assert.deepEqual(products.get('51201649000002').courses.map(c => c.schedule), [[0, 2, 6], [0, 6]]);
  const speeda = products.get('51201617000003').courses;
  assert.deepEqual(speeda.filter(c => c.route === 'IM').map(c => c.schedule), [[0, 3, 7, 14, 30], [0, 3], [0, 7]]);
  assert.deepEqual(speeda.filter(c => c.route === 'ID').map(c => c.schedule), [[0, 3, 7, 30], [0, 3], [0, 7]]);
  assert.deepEqual(products.get('51201628700004').courses.map(c => c.schedule), [[0, 9], [0, 1]]);
});

test('age-based products have bilingual dose ages and vaccine notes', () => {
  for (const [code, { isAge, ages, th, en }] of products) {
    if (!isAge) {
      assert.equal(ages, undefined, code);
      continue;
    }
    assert.ok(ages.length && th && en, code);
    for (const [thaiAge, englishAge] of ages) assert.ok(thaiAge && englishAge, code);
  }
  assert.deepEqual(products.get('51201618000001').ages.map(([, en]) => en), [
    'Dose 1 · 2 months', 'Dose 2 · 4 months',
  ]);
  assert.deepEqual(products.get('51201618000002').ages.map(([, en]) => en), [
    'Dose 1 · 2 months', 'Dose 2 · 4 months', 'Dose 3 · 6 months',
  ]);
  const pentaxim = products.get('51010070301006');
  const infanrixHexa = products.get('51010070301009');
  assert.equal(pentaxim.isAge, true);
  assert.equal(infanrixHexa.isAge, true);
  assert.deepEqual(pentaxim.ages.map(([, en]) => en), [
    'Dose 1 · 2 months', 'Dose 2 · 4 months', 'Dose 3 · 6 months', 'Booster · 18 months',
  ]);
  assert.deepEqual(infanrixHexa.ages.map(([, en]) => en), [
    'Dose 1 · 2 months', 'Dose 2 · 4 months', 'Dose 3 · 6 months',
  ]);
  assert.match(infanrixHexa.en, /hepatitis B birth dose/);
  assert.deepEqual(pentaxim.courses, []);
  assert.deepEqual(infanrixHexa.courses, []);
  assert.equal(products.get('51012030124001'), undefined);
  assert.equal(products.get('51010070202011'), undefined);
});

test('month courses use calendar months and Day 0 follows Bangkok time', () => {
  const start = parseISODate('2028-01-31');
  assert.equal(dateISO(calcDate(start, 1, 'month')), '2028-02-29');
  assert.equal(dateISO(calcDate(start, 2, 'month')), '2028-03-31');
  assert.equal(dateISO(calcDate(start, 3, 'day')), '2028-02-03');
  assert.equal(bangkokTodayISO(new Date('2026-12-10T16:59:59Z')), '2026-12-10');
  assert.equal(bangkokTodayISO(new Date('2026-12-10T17:00:00Z')), '2026-12-11');
});

test('extension entry points load their shared vaccine dependencies first', () => {
  const scripts = manifest.content_scripts.find(entry => entry.js?.includes('vaccine/content-dispense-vaccine.js'));
  assert.deepEqual(scripts.js.filter(file => file.startsWith('vaccine/')), [
    'vaccine/schedule-dates.js',
    'vaccine/schedule-data.js',
    'vaccine/dispense-vaccine-reference.js',
    'vaccine/content-dispense-vaccine.js',
  ]);
  assert.ok(scripts.css.includes('vaccine/dispense-vaccine.css'));
  const standalone = fs.readFileSync(path.join(__dirname, '../vaccine/index.html'), 'utf8');
  const standaloneScripts = [...standalone.matchAll(/<script src="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(standaloneScripts, ['schedule-dates.js', 'schedule-data.js', 'app.js']);
});
