const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const splash = html.slice(html.indexOf('<div id="app-splash"'), html.indexOf('<div class="container header-container">'));

test('the splash shows the X logo with its winter details', () => {
  assert.match(splash, /class="splash-logo"/);
  assert.match(splash, /class="logo-winter/);
  assert.doesNotMatch(html, /splash-(?:coin|wallet)/);
});

test('hat and snow show from 1 December to 14 January only', () => {
  const source = html.match(/function isWinterSeason\(date\) \{[\s\S]*?\n\}/)[0];
  const context = { };
  vm.runInNewContext(source + '\nthis.f = isWinterSeason;', context);
  const on = (y, m, d) => context.f(new Date(y, m - 1, d, 12));
  assert.deepEqual([on(2026, 11, 30), on(2026, 12, 1), on(2026, 12, 31), on(2027, 1, 14), on(2027, 1, 15), on(2027, 7, 1)],
    [false, true, true, true, false, false]);
  assert.match(html, /body:not\(\.winter\) \.logo-winter[^{]*\{ display: none; \}/);
});
