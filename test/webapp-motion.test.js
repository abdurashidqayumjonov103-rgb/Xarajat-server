const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
function load(extra) {
  const from = html.indexOf('/* motion:start */');
  assert.ok(from >= 0, 'motion block not found');
  const frames = [], calls = [];
  const context = Object.assign({
    splashHidden: true,
    document: { hidden: false },
    window: { matchMedia: () => ({ matches: false }) },
    requestAnimationFrame: fn => frames.push(fn),
    setTimeout: () => 0, clearTimeout: () => {}
  }, extra);
  vm.runInNewContext(html.slice(from, html.indexOf('/* motion:end */')), context);
  return { context, frames, calls };
}
const element = () => ({ textContent: '', offsetParent: {} });
const drain = (frames, step) => { let now = 0; while (frames.length) frames.shift()(now += step); };

test('a number counts up and always ends on the exact value', () => {
  const { context, frames } = load();
  const el = element(), seen = [];
  context.countTo(el, 907123, n => { seen.push(n); return '+' + n; });
  drain(frames, 50);
  assert.equal(el.textContent, '+907123');
  assert.ok(seen.length > 5 && seen.every((n, i) => Number.isInteger(n) && (!i || n >= seen[i - 1])));
});

test('a newer value replaces a running count, and a new format applies at once', () => {
  const { context, frames } = load();
  const el = element();
  context.countTo(el, 1000, String);
  frames.shift()(0);
  context.countTo(el, -50, n => 'x' + n);
  drain(frames, 50);
  assert.equal(el.textContent, 'x-50');
  context.countTo(el, -50, n => 'y' + n);
  assert.equal(el.textContent, 'y-50');
});

test('no animation when motion is reduced, the page is hidden or the splash covers it', () => {
  for (const extra of [
    { window: { matchMedia: () => ({ matches: true }) } }, { document: { hidden: true } }, { splashHidden: false }
  ]) {
    const { context, frames } = load(extra);
    const el = element();
    context.countTo(el, 500, String);
    assert.equal(el.textContent, '500');
    assert.equal(frames.length, 0);
  }
});

test('haptics follow the Telegram version and never throw', () => {
  const calls = [];
  const app = version => ({
    isVersionAtLeast: v => Number(version) >= Number(v),
    HapticFeedback: {
      selectionChanged: () => calls.push('selection'),
      impactOccurred: s => calls.push('impact ' + s),
      notificationOccurred: s => calls.push('note ' + s)
    }
  });
  const run = (webApp, kind) => load({ window: { matchMedia: () => ({ matches: false }), Telegram: webApp && { WebApp: webApp } } }).context.haptic(kind);
  run(app('7.0'), 'selection'); run(app('7.0'), 'light'); run(app('7.0'), 'success'); run(app('7.0'), 'error');
  assert.deepEqual(calls, ['selection', 'impact light', 'note success', 'note error']);
  run(app('6.0'), 'light'); run(null, 'light'); run({}, 'light');
  assert.equal(calls.length, 4);
});

test('an empty list shows a skeleton until the account data arrives, fails or times out', () => {
  assert.match(html, /var loading = accountDataPending && !list\.length/);
  const start = html.slice(html.indexOf('window.onload = function'));
  assert.match(start, /accountDataPending = true;/);
  assert.equal(start.match(/setAccountSyncStatus\("ready", ""\);/g).length, 3);
  assert.equal(start.match(/accountDataPending = false;\s+setAccountSyncStatus\("ready", ""\);/g).length, 3);
  assert.match(start, /if \(!accountDataPending\) return;\s+accountDataPending = false;\s+yangila\(\);\s+\}, 45000\)/);
});

test('a tap that fails at once vibrates only with the error', () => {
  const calls = [], timers = new Map();
  let id = 0;
  const app = { isVersionAtLeast: () => true, HapticFeedback: { impactOccurred: s => calls.push(s), notificationOccurred: s => calls.push(s), selectionChanged: () => calls.push('sel') } };
  const { context } = load({
    window: { matchMedia: () => ({ matches: false }), Telegram: { WebApp: app } },
    setTimeout: fn => { timers.set(++id, fn); return id; }, clearTimeout: t => timers.delete(t)
  });
  const flush = () => { for (const [t, fn] of [...timers]) { timers.delete(t); fn(); } };
  context.hapticTap('light'); context.haptic('error'); flush();
  context.hapticTap('light'); flush();
  assert.deepEqual(calls, ['error', 'light']);
});

test('reports do not claim there is no data while it is loading', () => {
  assert.match(html, /accountDataPending \? skeletonLines\(3\)/);
  assert.match(html, /accountDataPending \? skeletonLines\(4\)/);
  assert.match(html, /\.skeleton \{ animation: none !important; \}/);
  assert.match(html, /setAttribute\("aria-busy", String\(loading\)\)/);
});
