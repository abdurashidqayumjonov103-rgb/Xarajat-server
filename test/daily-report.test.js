const test = require('node:test');
const assert = require('node:assert/strict');
const { buildDailyReport, runDailyReports, tashkentDay, setReportEnabled } = require('../daily-report');

// 25 December 2026 is a Friday; 21:05 in Tashkent is 16:05 UTC.
const NOW = new Date('2026-12-25T16:05:00Z');
const row = (user_id, amount, category, date, type = 'expense') => ({ id: Math.random(), user_id, amount, category, date, type });

// A small in-memory stand-in for the Supabase query builder.
function database(tables) {
  const db = { tables, from(name) {
    const rows = tables[name] = tables[name] || [];
    const filters = []; let action = 'select', values, range = null;
    const query = {
      select() { return this; }, order() { return this; },
      eq(k, v) { filters.push(r => r[k] === v); return this; },
      neq(k, v) { filters.push(r => r[k] !== v); return this; },
      in(k, v) { filters.push(r => v.includes(r[k])); return this; },
      gte(k, v) { filters.push(r => new Date(r[k]) >= new Date(v)); return this; },
      lt(k, v) { filters.push(r => new Date(r[k]) < new Date(v)); return this; },
      range(a, b) { range = [a, b]; return this; },
      update(v) { action = 'update'; values = v; return this; },
      insert(v) { action = 'insert'; values = v; return this; },
      upsert(v) { action = 'upsert'; values = v; return this; },
      run() {
        if (action === 'insert' || action === 'upsert') {
          const old = rows.find(r => r.key === values.key);
          if (old && action === 'insert') return { data: null, error: { code: '23505', message: 'duplicate' } };
          if (old) Object.assign(old, values); else rows.push({ ...values });
          return { data: [values], error: null };
        }
        let found = rows.filter(r => filters.every(f => f(r)));
        if (action === 'update') found.forEach(r => Object.assign(r, values));
        found = range ? found.slice(range[0], range[1] + 1) : found.slice(0, 1000);
        return { data: found, error: null };
      },
      maybeSingle() { const r = this.run(); return Promise.resolve({ data: (r.data || [])[0] || null, error: r.error }); },
      then(resolve, reject) { return Promise.resolve(this.run()).then(resolve, reject); }
    };
    return query;
  } };
  return db;
}
const setup = () => database({
  users: [{ id: 'a', telegram_id: 1 }, { id: 'b', telegram_id: 2 }, { id: 'c', telegram_id: 3 }],
  transactions: [
    row('a', 35000, 'Oziq-ovqat', '2026-12-25T08:00:00Z'), row('a', 20000, 'Transport', '2026-12-25T09:00:00Z'),
    row('b', 5000, 'Kitob <b>', '2026-12-25T09:00:00Z'), row('c', 9000, 'Transport', '2026-12-24T09:00:00Z')
  ],
  app_settings: []
});
const run = (db, extra) => {
  const sent = [];
  return runDailyReports(Object.assign({ db, now: NOW, getLanguage: async id => (id === 2 ? 'ru' : 'uz'), send: async (id, text) => { sent.push({ id, text }); } }, extra)).then(done => ({ sent, done }));
};

test('the day follows Tashkent time', () => {
  assert.deepEqual(tashkentDay(new Date('2026-12-25T19:30:00Z')).key, '2026-12-26');
  assert.equal(tashkentDay(NOW).hour, 21);
});

test('the report shows totals, categories, the usual day and the month', () => {
  const rows = [
    row('a', 35000, 'Oziq-ovqat', '2026-12-25T08:00:00Z'), row('a', 20000, 'Transport', '2026-12-25T09:00:00Z'),
    row('a', 6000000, 'Ish haqi', '2026-12-25T09:00:00Z', 'income'),
    row('a', 70000, 'Kiyim', '2026-12-24T09:00:00Z'), row('a', 70000, 'Kiyim', '2026-12-22T09:00:00Z'), row('a', 70000, 'Kiyim', '2026-12-20T09:00:00Z'),
    row('a', 1000, 'Kiyim', '2026-11-30T09:00:00Z')
  ];
  const text = buildDailyReport(rows, 'uz', NOW);
  assert.match(text, /25-dekabr/);
  assert.match(text, /55 000 so‘m/);
  assert.match(text, /\+6 000 000 so‘m/);
  assert.ok(text.indexOf('Oziq-ovqat') < text.indexOf('Transport'));
  assert.match(text, /30 000 so‘m/); // 210 000 over the last seven days
  assert.match(text, /265 000 so‘m/); // December only
  assert.doesNotMatch(text, /hafta/i);
  assert.match(buildDailyReport(rows, 'ru', NOW), /Продукты/);
  assert.match(buildDailyReport(rows, 'en', NOW), /Food/);
});

test('Sunday adds the week against the previous one', () => {
  const sunday = new Date('2026-12-27T16:05:00Z');
  const text = buildDailyReport([
    row('a', 30000, 'Transport', '2026-12-27T08:00:00Z'), row('a', 50000, 'Transport', '2026-12-21T08:00:00Z'),
    row('a', 40000, 'Transport', '2026-12-20T08:00:00Z'), row('a', 30000, 'Transport', '2026-12-18T08:00:00Z'),
    row('a', 30000, 'Transport', '2026-12-16T08:00:00Z')
  ], 'uz', sunday);
  assert.match(text, /Shu hafta: 80 000 so‘m/);
  assert.match(text, /20% kam/);
});

test('no entries today means no report', () => {
  assert.equal(buildDailyReport([row('c', 9000, 'Transport', '2026-12-24T09:00:00Z')], 'uz', NOW), null);
});

test('only people with entries today hear from the bot, once a day, in their language', async () => {
  const db = setup();
  const first = await run(db);
  assert.deepEqual(first.sent.map(x => x.id).sort(), [1, 2]);
  assert.equal(first.done, true);
  assert.match(first.sent.find(x => x.id === 2).text, /Расход/);
  assert.match(first.sent.find(x => x.id === 2).text, /Kitob &lt;b&gt;/);
  assert.equal((await run(db)).sent.length, 0);
  const both = setup();
  const parallel = await Promise.all([run(both), run(both)]);
  assert.equal(parallel[0].sent.length + parallel[1].sent.length, 2);
});

test('nothing is sent before 21:00, after opting out or when notifications are off', async () => {
  assert.equal((await run(setup(), { now: new Date('2026-12-25T15:59:00Z') })).sent.length, 0);
  const db = setup();
  await setReportEnabled(db, 1, false);
  assert.deepEqual((await run(db)).sent.map(x => x.id), [2]);
  const off = setup();
  off.tables.app_settings.push({ key: 'notifications_enabled', value: 'false' });
  assert.equal((await run(off)).sent.length, 0);
});

test('one failed delivery does not stop the others', async () => {
  const sent = [];
  await run(setup(), { send: async id => { if (id === 1) throw new Error('blocked'); sent.push(id); } });
  assert.deepEqual(sent, [2]);
});

test('more than a thousand entries are all counted', async () => {
  const db = setup();
  for (let i = 0; i < 1500; i++) db.tables.transactions.push(row('a', 1000, 'Transport', '2026-12-25T07:00:00Z'));
  const { sent } = await run(db);
  assert.match(sent.find(x => x.id === 1).text, /1 555 000 so‘m/);
});

test('both apostrophe spellings are one category', () => {
  const text = buildDailyReport([row('a', 7000, "Sog'liq", '2026-12-25T08:00:00Z'), row('a', 5000, 'Sog‘liq', '2026-12-25T09:00:00Z')], 'ru', NOW);
  assert.match(text, /💊 Здоровье · 12 000/);
  assert.doesNotMatch(text, /liq/);
});

test('a new user is compared with the days they have used the app', () => {
  const rows = [22, 23, 24, 25].map(d => row('a', 100000, 'Transport', '2026-12-' + d + 'T08:00:00Z'));
  assert.doesNotMatch(buildDailyReport(rows, 'uz', NOW), /Odatdagi/);
  rows[3].amount = 40000;
  assert.match(buildDailyReport(rows, 'uz', NOW), /kam\. O‘rtacha kunlik xarajat: 100 000/);
});

test('a nearly empty last week gives no percentage', () => {
  const text = buildDailyReport([row('a', 50000, 'Transport', '2026-12-27T08:00:00Z'), row('a', 1000, 'Transport', '2026-12-16T08:00:00Z')], 'uz', new Date('2026-12-27T16:05:00Z'));
  assert.match(text, /Shu hafta: 50 000 so‘m/);
  assert.doesNotMatch(text, /%/);
});

test('a rate limit is waited out, any other failure is not repeated', async () => {
  let limited = 0, broken = 0;
  await run(setup(), { sleep: async () => {}, send: async id => {
    if (id === 1 && ++limited === 1) throw Object.assign(new Error('Too Many Requests'), { retryAfter: 3 });
    if (id === 2) { broken++; throw new Error('timeout'); }
  } });
  assert.deepEqual([limited, broken], [2, 1]);
});

test('nothing goes out after 23:00, even if the run started earlier', async () => {
  assert.equal((await run(setup(), { now: new Date('2026-12-25T18:01:00Z') })).sent.length, 0);
  let calls = 0;
  const late = await run(setup(), { clock: () => (++calls > 1 ? new Date('2026-12-25T18:01:00Z') : NOW) });
  assert.equal(late.sent.length, 1);
});

test('odd category names do not break the report', () => {
  assert.match(buildDailyReport([row('a', 5000, 'constructor', '2026-12-25T08:00:00Z')], 'en', NOW), /📦 constructor · 5 000/);
});
