const test = require('node:test');
const assert = require('node:assert/strict');
const { startKeepAwake } = require('../keep-awake');
const { app } = require('../server');

test('the server pings its own public address every 10 minutes', async () => {
  const urls = [];
  let tick, every;
  startKeepAwake({
    url: 'https://example.onrender.com/',
    fetchImpl: async url => { urls.push(url); return { ok: true }; },
    schedule: (fn, ms) => { tick = fn; every = ms; }
  });
  await tick();
  assert.deepEqual(urls, ['https://example.onrender.com/ping']);
  assert.equal(every, 10 * 60 * 1000);
});

test('a failed ping does not throw', async () => {
  let tick;
  startKeepAwake({ url: 'https://example.onrender.com', fetchImpl: async () => { throw new Error('offline'); }, schedule: fn => { tick = fn; } });
  await tick();
});

test('nothing is pinged outside Render', () => {
  let scheduled = false;
  startKeepAwake({ url: '', schedule: () => { scheduled = true; } });
  assert.equal(scheduled, false);
});

test('/ping answers without touching the database', async () => {
  const server = app.listen(0);
  try {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/ping');
    assert.equal(response.status, 200);
    assert.equal(await response.text(), 'ok');
  } finally { server.close(); }
});
