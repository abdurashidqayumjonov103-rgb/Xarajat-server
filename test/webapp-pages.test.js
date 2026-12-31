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
const page = name => between('<div id="page-' + name + '"', '\n<div id="');
const helpers = () => {
  const context = {};
  vm.runInNewContext(between('/* page-helpers:start */', '/* page-helpers:end */'), context);
  return context;
};

test('a payment status is coloured by its meaning', () => {
  const { paymentTone } = helpers();
  assert.deepEqual(['paid', 'review', 'pending', 'rejected', 'other'].map(paymentTone), ['ok', 'warn', 'muted', 'bad', 'muted']);
});

test('the budget says what is left and what a day may cost', () => {
  const { budgetState } = helpers();
  const plain = value => JSON.parse(JSON.stringify(value));
  assert.deepEqual(plain(budgetState(1000000, 4000000, new Date(2026, 11, 22))), { left: 3000000, percent: 25, over: false, perDay: 300000 });
  assert.deepEqual(plain(budgetState(5000000, 4000000, new Date(2026, 11, 31))), { left: -1000000, percent: 125, over: true, perDay: 0 });
  assert.equal(budgetState(0, 1000, new Date(2026, 1, 28)).perDay, 1000);
});

test('payments awaiting review come first, the rest keep their order', () => {
  const { reviewFirst } = helpers();
  const list = [{ id: 1, status: 'paid' }, { id: 2, status: 'review' }, { id: 3, status: 'rejected' }, { id: 4, status: 'review' }];
  assert.deepEqual([...reviewFirst(list)].map(x => x.id), [2, 4, 1, 3]);
});

test('the admin panel is split into tabs and every field is still there once', () => {
  const admin = page('admin');
  const tabs = [...admin.matchAll(/data-admin-tab="(\w+)"/g)].map(m => m[1]);
  const buttons = [...admin.matchAll(/adminTab\('(\w+)'\)" role="tab"/g)].map(m => m[1]);
  assert.deepEqual(buttons, ['overview', 'payments', 'subs', 'settings']);
  assert.deepEqual([...new Set(tabs)].sort(), [...buttons].sort());
  for (const id of ['admin-user-count', 'admin-active-count', 'admin-pro-count', 'admin-review-count', 'admin-pending-count', 'admin-rejected-count',
    'admin-approved-count', 'admin-revenue', 'admin-review-badge', 'admin-payments', 'admin-telegram-id', 'admin-months', 'admin-users', 'admin-plans',
    'admin-recent-users', 'manual-bank', 'manual-account', 'manual-account-name', 'manual-instructions', 'admin-broadcast', 'admin-ai-enabled',
    'admin-ai-prompt', 'admin-ai-provider-state', 'admin-notifications-enabled', 'admin-support-url', 'admin-support-message',
    'admin-expense-categories', 'admin-income-categories']) {
    assert.equal(html.split('id="' + id + '"').length - 1, 1, id);
  }
  for (const action of ["adminSubscription('grant')", "adminSubscription('promo')", "adminSubscription('extend')", "adminSubscription('revoke')",
    'savePaymentDetails()', 'sendBroadcast()', 'saveAiSettings()', 'saveSystemSettings()', 'saveAdminCategories()']) {
    assert.ok(admin.includes(action), action);
  }
});

test('the family page offers a retry when it cannot load', () => {
  assert.match(page('family'), /id="family-error"[\s\S]*?onclick="loadFamilyPage\(\)"/);
  assert.match(between('async function loadFamilyPage()', '\n}\n'), /catch[\s\S]*family-error"\)\.classList\.remove\("hidden"\)/);
});

test('every inner page starts with the shared header', () => {
  for (const name of ['ops', 'chek', 'budjet', 'stats', 'ai', 'settings', 'notifications', 'help', 'pro', 'admin', 'family', 'debts']) {
    assert.match(page(name), /<div class="page-head">/, name);
  }
});

test('new words on the pages are translated', () => {
  const context = { currentLang: 'ru' };
  vm.runInNewContext(between('/* phrases:start */', '/* phrases:end */'), context);
  for (const text of ['Shu oy natijasi', 'Kuniga sarflash mumkin', 'Limitdan oshdi', 'Bo‘limlar', 'Yordam', 'Qayta urinish', 'Oilaviy hamyon yuklanmadi',
    'Bugun qancha sarfladim?', 'Bu oy pulim nimaga ketdi?', 'Qanday tejasam bo‘ladi?', 'Sarflandi', 'Limit', 'Qoldi']) {
    assert.notEqual(context.tr(text), text, text);
  }
});

test('loading hides only figures that come from the account data, and the whole budget card', () => {
  assert.doesNotMatch(html, /\.syncing \.hero-stat-value/);
  assert.match(html, /\.syncing \[data-account-data\] \.hero-stat-value/);
  assert.match(html, /\.syncing #budget-summary \.hero-amount/);
});

test('a budget that is almost spent is not shown as fully spent', () => {
  const { budgetState } = helpers();
  assert.equal(budgetState(995, 1000, new Date(2026, 11, 1)).percent, 99);
  assert.equal(budgetState(1000, 1000, new Date(2026, 11, 1)).percent, 100);
});

test('an initial may be an emoji', () => {
  const { firstLetter } = helpers();
  assert.deepEqual(['😎 Ali', 'malika', ''].map(firstLetter), ['😎', 'M', '?']);
});

test('escaped text cannot close an HTML attribute', () => {
  const context = {};
  vm.runInNewContext(between('function escape(', '\n}\n') + '\n}\nthis.f = escape;', context);
  assert.equal(context.f('a" onerror=\'x\'<b>&'), 'a&quot; onerror=&#39;x&#39;&lt;b&gt;&amp;');
});
