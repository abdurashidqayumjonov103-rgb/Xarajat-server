const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const between = (start, end) => {
  const from = html.indexOf(start);
  assert.ok(from >= 0, start + ' not found');
  return html.slice(from, html.indexOf(end, from));
};
const groups = (...args) => {
  const context = {};
  vm.runInNewContext(between('/* day-groups:start */', '/* day-groups:end */'), context);
  return JSON.parse(JSON.stringify(context.groupByDay(...args)));
};
const now = new Date(2026, 11, 22, 14, 0);
const tx = (id, summa, type, ...date) => ({ id, summa, type, sana: date.length ? new Date(...date).toISOString() : 'broken' });

test('operations are grouped by local day, newest first, with day totals', () => {
  const list = [
    tx(1, 6000000, 'income', 2026, 11, 1, 9),
    tx(2, 68000, 'expense', 2026, 11, 22, 0, 5),
    tx(3, 40000, 'expense', 2026, 11, 21, 23, 55),
    tx(4, 25000, 'expense', 2026, 11, 22, 13),
  ];
  const result = groups(list, now, 'uz', 8);
  assert.deepEqual(result.map(g => g.label), ['Bugun', 'Kecha', '1-dekabr']);
  assert.deepEqual(result.map(g => g.total), [-93000, -40000, 6000000]);
  assert.deepEqual(result[0].items.map(x => x.id), [4, 2]);
  assert.deepEqual(groups(list, now, 'ru', 8).map(g => g.label), ['Сегодня', 'Вчера', '1 декабря']);
  assert.deepEqual(groups(list, now, 'en', 8).map(g => g.label), ['Today', 'Yesterday', 'December 1']);
});

test('the limit cuts rows but not the day total; bad dates come last; old years are shown', () => {
  const list = [tx(1, 10, 'expense'), tx(2, 20, 'expense', 2026, 11, 22, 9), tx(3, 30, 'expense', 2026, 11, 22, 8), tx(4, 5, 'income', 2025, 4, 9)];
  const cut = groups(list, now, 'uz', 1);
  assert.equal(cut.length, 1);
  assert.equal(cut[0].total, -50);
  assert.deepEqual(cut[0].items.map(x => x.id), [2]);
  assert.deepEqual(groups(list, now, 'uz').map(g => g.label), ['Bugun', '9-may 2025', '—']);
  assert.deepEqual(groups([], now, 'uz', 8), []);
});

test('home keeps only the balance and recent operations; the rest has moved', () => {
  const home = between('<div id="page-home"', '<div id="page-ops"');
  assert.match(home, /id="hero-budget"/);
  assert.match(home, /id="home-ops"/);
  for (const gone of ['quick-grid', 'dashboard-grid', 'live-currency-bar', 'fam-banner', 'filter-bar']) assert.ok(!home.includes(gone), gone);
  const ops = between('<div id="page-ops"', '<!-- CHEK -->');
  assert.match(ops, /id="royxat"/);
  assert.match(ops, /filter-bar/);
  assert.match(between('<div id="page-stats"', '<!-- AI -->'), /dashboard-trend/);
  assert.match(html, /id="btn-settings-rates" onclick="openConverterModal\(\)"/);
});

test('the converter lists the official rates that used to be on the home page', () => {
  const modal = between('<div id="modal-converter"', '<div id="modal-add-debt"');
  assert.match(modal, /id="conv-rates"/);
  assert.match(between('function calcConverter()', '\n}\n'), /renderRates\(\)/);
});

test('placeholder rates are never listed as official ones', () => {
  const box = {};
  const context = { $: () => box, fmt: String, liveCurrencyRates: { USD: { rate: 12850, diff: 0 } }, ratesLoaded: false };
  vm.runInNewContext(between('function renderRates()', '\n}\n') + '\n}', context);
  context.renderRates();
  assert.ok(!box.innerHTML.includes('12850'));
  context.ratesLoaded = true;
  context.renderRates();
  assert.ok(box.innerHTML.includes('12850'));
});

test('dialog cards have a solid background in both themes', () => {
  assert.equal((html.match(/--card: #/g) || []).length, 2);
});
