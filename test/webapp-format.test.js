const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

// index.html ichidagi "format-helpers" blokini alohida sinash uchun ajratib olamiz.
function loadFormat(lang) {
  const match = html.match(/\/\* format-helpers:start \*\/([\s\S]*?)\/\* format-helpers:end \*\//);
  assert.ok(match, 'format-helpers block not found in index.html');
  const context = { Math, I18N: { uz: { currency: 'so‘m' }, ru: { currency: 'сум' } }, currentLang: lang };
  vm.createContext(context);
  vm.runInContext(match[1], context);
  return context;
}

const NB = '\u00a0';

test('fmt groups thousands with non-breaking spaces', () => {
  const { fmt } = loadFormat('uz');
  assert.equal(fmt(5397000), '5' + NB + '397' + NB + '000');
  assert.equal(fmt(0), '0');
  assert.equal(fmt(undefined), '0');
  assert.equal(fmt(999.6), '1' + NB + '000');
  assert.equal(fmt(-5000), '-5' + NB + '000');
  assert.equal(fmt(2147483647), '2' + NB + '147' + NB + '483' + NB + '647');
});

test('money adds the current language currency word', () => {
  assert.equal(loadFormat('uz').money(68000), '68' + NB + '000 so‘m');
  assert.equal(loadFormat('ru').money(68000), '68' + NB + '000 сум');
  assert.equal(loadFormat('xx').money(5), '5 so‘m');
});

test('visible amounts no longer end with a bare UZS code', () => {
  const lines = html.split('\n').filter(line => /fmt\([^)]*\)+\s*\+\s*["'] UZS/.test(line));
  // Faqat konvertor natijasi, kurs ko‘rinishi va chet el valyutasidagi qarz ostidagi "≈ … UZS" qoladi.
  assert.ok(lines.length <= 3, 'unexpected UZS amounts:\n' + lines.join('\n'));
});

test('quick action SVG icons are stroked with the icon colour', () => {
  const rule = html.match(/\.quick-btn-icon svg \{([^}]*)\}/);
  assert.ok(rule, '.quick-btn-icon svg rule missing');
  assert.match(rule[1], /stroke:\s*currentColor/);
});

test('settings labels carry no stray glyph prefixes', () => {
  const keys = ['settingsTheme', 'settingsCat', 'settingsFamily', 'settingsNotif', 'settingsHelp', 'settingsLangPrefix', 'adminPanel', 'debtsNav'];
  for (const key of keys) {
    const values = [...html.matchAll(new RegExp(key + ': "([^"]*)"', 'g'))].map(m => m[1]);
    assert.equal(values.length, 3, key + ' should exist in uz/ru/en');
    for (const value of values) assert.match(value, /^[\p{L}]/u, key + ' starts with a symbol: ' + value);
  }
  assert.equal((html.match(/class="settings-link[" ]/g) || []).length, 9);
});

test('app name is written as "Xarajat AI"', () => {
  assert.match(html, /<title>Xarajat AI<\/title>/);
  assert.match(html, /id="header-app-name">Xarajat AI</);
});
