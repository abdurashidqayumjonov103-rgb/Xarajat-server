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
const load = lang => {
  const context = { currentLang: lang };
  vm.runInNewContext(between('/* phrases:start */', '/* phrases:end */'), context);
  return context;
};

test('every phrase has a Russian and an English version', () => {
  const { PHRASES } = load('ru');
  for (const [key, value] of Object.entries(PHRASES)) {
    assert.equal(value.length, 2, key);
    assert.ok(value[0] && value[1], key);
    assert.doesNotMatch(value[0].replace(/PRO|FREE|Telegram|ID|JPG|PNG|WebP|Excel|PDF|CSV|Xarajat AI|XARAJAT AI|AI|OILA-\d+|HTTPS|Red Bull|Korzinka/g, ''), /[a-z]{4}/i, key);
  }
});

test('phrases, counts and prefixes are translated; unknown text is left alone', () => {
  const ru = load('ru'), en = load('en'), uz = load('uz');
  assert.equal(ru.tr('Oziq-ovqat'), 'Продукты');
  assert.equal(en.tr('Oziq-ovqat'), 'Food');
  assert.equal(uz.tr('Oziq-ovqat'), 'Oziq-ovqat');
  assert.equal(ru.tr('  ← Ortga '), '  ← Назад ');
  assert.equal(en.tr('3 ta faol'), '3 active');
  assert.equal(en.tr("Mashhur · 3 oy"), 'Popular · 3 mo');
  assert.equal(en.tr('🍔 Oziq-ovqat'), '🍔 Food');
  assert.equal(en.tr('Operatsiya saqlanmadi: xyz'), 'Transaction not saved: xyz');
  assert.equal(ru.tr('Red Bull'), 'Red Bull');
});

test('pages follow the theme and share one header', () => {
  assert.ok(!html.includes('#9333ea'));
  assert.ok(!html.includes('--text-muted'));
  assert.match(html, /body:not\(\.dark\) \.pro-plan[^{]*\{[^}]*var\(--card\)/);
  for (const page of ['ops', 'chek', 'pro', 'family', 'debts', 'notifications', 'help']) {
    assert.match(between('<div id="page-' + page + '"', '</h1>') + between('<div id="page-' + page + '"', '<!--').slice(0, 900), /class="page-back"/, page);
  }
});

test('light theme text colours reach 4.5:1 on white and on tinted tiles', () => {
  const css = between('body:not(.dark) {', '}');
  const lum = hex => {
    const [r, g, b] = hex.match(/\w\w/g).map(x => parseInt(x, 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const name of ['text-2', 'text-3', 'primary', 'success', 'danger', 'warning', 'info']) {
    const color = new RegExp('--' + name + ': #(\\w{6})').exec(css);
    assert.ok(color, name);
    for (const back of ['FFFFFF', 'ECF4EF', 'E3F7ED']) {
      const ratio = (lum(back) + 0.05) / (lum(color[1]) + 0.05);
      assert.ok(ratio >= 4.5, name + ' on ' + back + ' is ' + ratio.toFixed(2));
    }
  }
});
