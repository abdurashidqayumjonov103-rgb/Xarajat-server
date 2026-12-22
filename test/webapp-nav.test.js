const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const section = (start, end) => {
  const from = html.indexOf(start);
  assert.ok(from >= 0, start + ' not found');
  return html.slice(from, html.indexOf(end, from));
};
const i18nValues = key => [...html.matchAll(new RegExp('\\b' + key + ': "([^"]*)"', 'g'))].map(m => m[1]);

test('bottom menu has the five main sections in order', () => {
  const nav = section('<nav class="bottom-nav">', '</nav>');
  const pages = [...nav.matchAll(/class="nav-btn[^"]*" data-page="([a-z]+)"/g)].map(m => m[1]);
  assert.deepEqual(pages, ['home', 'stats', 'budjet', 'ai', 'settings']);
  assert.deepEqual(i18nValues('navStat'), ['Hisobot', 'Отчёты', 'Reports']);
  assert.deepEqual(i18nValues('navSettings'), ['Profil', 'Профиль', 'Profile']);
});

test('PRO moves into the profile list and the menu follows the light theme', () => {
  assert.match(html, /class="settings-link[^"]*" id="btn-settings-pro" onclick="sahifa\('pro'\)"/);
  assert.equal(i18nValues('settingsPro').length, 3);
  assert.match(html, /body:not\(\.dark\) \.bottom-nav\s*\{[^}]*background/);
});

test('the add form lives in a bottom sheet opened by the floating button', () => {
  const sheet = section('<div class="sheet hidden" id="add-sheet"', '<!-- /add-sheet -->');
  for (const id of ['nomi', 'summa', 'tx-currency', 'kategoriya', 'btn-save', 'seg-expense', 'seg-income', 'category-chips']) {
    assert.ok(sheet.includes('id="' + id + '"'), id + ' is missing from the sheet');
    assert.equal(html.split('id="' + id + '"').length, 2, id + ' must exist once');
  }
  assert.match(html, /id="fab-add"/);
  for (const name of ['openAddSheet', 'closeAddSheet', 'renderCategoryChips']) {
    assert.match(html, new RegExp('function ' + name + '\\('));
  }
  for (const key of ['addButton', 'scanReceipt', 'voiceAdd']) assert.equal(i18nValues(key).length, 3, key);
});
