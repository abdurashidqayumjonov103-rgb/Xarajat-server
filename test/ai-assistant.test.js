const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ASSISTANT_TOOLS,
  buildAssistantPrompt,
  normalizeAmount,
  requestAssistant,
  runAssistantCalls
} = require('../ai-assistant');

const CATEGORIES = {
  expense: [{ v: 'Oziq-ovqat', e: '🍔' }, { v: 'Transport', e: '🚕' }, { v: 'Boshqa', e: '📦' }],
  income: [{ v: 'Ish haqi', e: '💰' }, { v: 'Boshqa kirim', e: '📥' }]
};

function fakeDb(rows = []) {
  const inserts = [];
  const deletes = [];
  let nextId = 1;
  return {
    inserts,
    deletes,
    from(table) {
      const filters = [];
      let pendingInsert = null;
      let isDelete = false;
      const query = {
        insert(value) { pendingInsert = value; return this; },
        delete() { isDelete = true; return this; },
        select() { return this; },
        eq(key, value) { filters.push(row => row[key] === value); return this; },
        gte(key, value) { filters.push(row => row[key] >= value); return this; },
        order() { return this; },
        limit() { return this; },
        single: async () => {
          const data = Object.assign({ id: 't' + nextId++ }, pendingInsert);
          inserts.push({ table, value: pendingInsert });
          return { data, error: null };
        },
        then(resolve, reject) {
          const matched = rows.filter(row => filters.every(fn => fn(row)));
          if (isDelete) {
            deletes.push({ table, matched });
            return Promise.resolve({ error: null, count: matched.length }).then(resolve, reject);
          }
          return Promise.resolve({ data: matched, error: null }).then(resolve, reject);
        }
      };
      return query;
    }
  };
}

function ctx(db, extra = {}) {
  return Object.assign({
    db,
    user: { id: 'u1', telegram_id: 77 },
    categories: CATEGORIES,
    getDebts: async () => [],
    saveDebts: async () => {},
    now: new Date('2026-12-21T10:00:00.000Z')
  }, extra);
}

test('add_transaction saves expense and returns undo id', async () => {
  const db = fakeDb();
  const result = await runAssistantCalls([
    { name: 'add_transaction', args: { type: 'expense', amount: 68000, category: 'Oziq-ovqat', note: 'Red Bull' } }
  ], ctx(db));
  assert.equal(db.inserts.length, 1);
  assert.deepEqual(
    { type: db.inserts[0].value.type, amount: db.inserts[0].value.amount, category: db.inserts[0].value.category,
      note: db.inserts[0].value.note, user_id: db.inserts[0].value.user_id },
    { type: 'expense', amount: 68000, category: 'Oziq-ovqat', note: 'Red Bull', user_id: 'u1' }
  );
  assert.match(result.reply, /68 000/);
  assert.match(result.reply, /Red Bull/);
  assert.deepEqual(result.undoIds, ['t1']);
});

test('unknown category falls back to Boshqa', async () => {
  const db = fakeDb();
  await runAssistantCalls([
    { name: 'add_transaction', args: { type: 'expense', amount: 1000, category: 'Kosmos', note: 'x' } },
    { name: 'add_transaction', args: { type: 'income', amount: 1000, category: 'Kosmos', note: 'y' } }
  ], ctx(db));
  assert.equal(db.inserts[0].value.category, 'Boshqa');
  assert.equal(db.inserts[1].value.category, 'Boshqa kirim');
});

test('two add calls produce two undo ids and one reply', async () => {
  const db = fakeDb();
  const result = await runAssistantCalls([
    { name: 'add_transaction', args: { type: 'expense', amount: 5000, category: 'Oziq-ovqat', note: 'Non' } },
    { name: 'add_transaction', args: { type: 'expense', amount: 3000, category: 'Oziq-ovqat', note: 'Suv' } }
  ], ctx(db));
  assert.deepEqual(result.undoIds, ['t1', 't2']);
  assert.match(result.reply, /Non/);
  assert.match(result.reply, /Suv/);
});

test('invalid amount saves nothing', async () => {
  for (const amount of [0, -5, 'abc', 3000000000]) {
    const db = fakeDb();
    const result = await runAssistantCalls([
      { name: 'add_transaction', args: { type: 'expense', amount, category: 'Oziq-ovqat', note: 'x' } }
    ], ctx(db));
    assert.equal(db.inserts.length, 0);
    assert.equal(result.reply, 'Tushunmadim, qaytadan ayting.');
    assert.deepEqual(result.undoIds, []);
  }
});

test('unknown function name saves nothing', async () => {
  const db = fakeDb();
  const result = await runAssistantCalls([{ name: 'drop_database', args: {} }], ctx(db));
  assert.equal(db.inserts.length, 0);
  assert.equal(result.reply, 'Tushunmadim, qaytadan ayting.');
});

test('get_summary month sums expense and income', async () => {
  const db = fakeDb([
    { user_id: 'u1', type: 'expense', amount: 100, category: 'Oziq-ovqat', date: '2026-12-05T00:00:00.000Z' },
    { user_id: 'u1', type: 'income', amount: 300, category: 'Ish haqi', date: '2026-12-06T00:00:00.000Z' }
  ]);
  const result = await runAssistantCalls([{ name: 'get_summary', args: { period: 'month' } }], ctx(db));
  assert.match(result.reply, /100/);
  assert.match(result.reply, /300/);
});

test('delete_last_transaction removes the newest row', async () => {
  const db = fakeDb([{ id: 'old', user_id: 'u1', type: 'expense', amount: 9, note: 'Choy', date: '2026-12-20T00:00:00.000Z' }]);
  const result = await runAssistantCalls([{ name: 'delete_last_transaction', args: {} }], ctx(db));
  assert.equal(db.deletes.length, 1);
  assert.match(result.reply, /o‘chirildi/);
});

test('add_debt and list_debts use the debt store', async () => {
  let saved = null;
  const db = fakeDb();
  const added = await runAssistantCalls([
    { name: 'add_debt', args: { type: 'lent', person: 'Ali', amount: 50000, currency: 'UZS' } }
  ], ctx(db, { saveDebts: async (id, debts) => { saved = { id, debts }; } }));
  assert.equal(saved.id, 77);
  assert.equal(saved.debts[0].person, 'Ali');
  assert.match(added.reply, /Ali/);

  const listed = await runAssistantCalls([{ name: 'list_debts', args: {} }],
    ctx(db, { getDebts: async () => saved.debts }));
  assert.match(listed.reply, /Ali/);
});

test('text-only answer is returned as reply', async () => {
  const result = await runAssistantCalls([], ctx(fakeDb()), 'Tejash uchun maslahat: ...');
  assert.equal(result.reply, 'Tejash uchun maslahat: ...');
});

test('normalizeAmount accepts positive integers only', () => {
  assert.equal(normalizeAmount(68000), 68000);
  assert.equal(normalizeAmount('68000'), 68000);
  assert.equal(normalizeAmount(1500.4), 1500);
  assert.equal(normalizeAmount(0), null);
  assert.equal(normalizeAmount(-1), null);
  assert.equal(normalizeAmount(2147483648), null);
});

test('prompt lists categories and the thousands rule', () => {
  const prompt = buildAssistantPrompt(CATEGORIES);
  assert.match(prompt, /Oziq-ovqat/);
  assert.match(prompt, /Ish haqi/);
  assert.match(prompt, /68000/);
});

test('requestAssistant sends audio as inlineData and tools', async () => {
  const originalFetch = global.fetch;
  const originalKey = process.env.AI_API_KEY;
  process.env.AI_API_KEY = 'k';
  let sentBody;
  global.fetch = async (url, options) => {
    sentBody = JSON.parse(options.body);
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [
          { functionCall: { name: 'add_transaction', args: { type: 'expense', amount: 68000, category: 'Oziq-ovqat', note: 'Red Bull' } } },
          { text: 'ok' }
        ] } }]
      })
    };
  };
  try {
    const result = await requestAssistant({ audio: { data: 'AAA', mimeType: 'audio/ogg' } }, 'sys');
    assert.deepEqual(sentBody.tools[0].functionDeclarations, ASSISTANT_TOOLS);
    assert.equal(sentBody.contents[0].parts[0].inlineData.mimeType, 'audio/ogg');
    assert.equal(result.calls[0].name, 'add_transaction');
    assert.equal(result.calls[0].args.amount, 68000);
    assert.equal(result.text, 'ok');
  } finally {
    global.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.AI_API_KEY;
    else process.env.AI_API_KEY = originalKey;
  }
});

test('functions without arguments omit empty parameters for Gemini', () => {
  for (const tool of ASSISTANT_TOOLS) {
    if (tool.parameters) assert.ok(Object.keys(tool.parameters.properties || {}).length > 0, tool.name);
  }
});

test('foreign-currency debt stores converted UZS amount', async () => {
  let saved = null;
  await runAssistantCalls([
    { name: 'add_debt', args: { type: 'lent', person: 'Alisher', amount: 100, currency: 'USD' } }
  ], ctx(fakeDb(), {
    saveDebts: async (id, debts) => { saved = debts; },
    getRates: async () => ({ USD: { rate: 12800 } })
  }));
  assert.equal(saved[0].amountUzs, 1280000);
});

test('a failing call keeps earlier saves and their undo ids', async () => {
  const db = fakeDb();
  const originalFrom = db.from.bind(db);
  let count = 0;
  db.from = table => {
    const query = originalFrom(table);
    const single = query.single;
    query.single = async () => (++count === 2 ? { data: null, error: { message: 'down' } } : single());
    return query;
  };
  const result = await runAssistantCalls([
    { name: 'add_transaction', args: { type: 'expense', amount: 5000, category: 'Oziq-ovqat', note: 'Non' } },
    { name: 'add_transaction', args: { type: 'expense', amount: 3000, category: 'Oziq-ovqat', note: 'Suv' } }
  ], ctx(db));
  assert.deepEqual(result.undoIds, ['t1']);
  assert.match(result.reply, /Non/);
  assert.match(result.reply, /⚠️/);
});

test('a dropped call is reported when others succeed', async () => {
  const result = await runAssistantCalls([
    { name: 'add_transaction', args: { type: 'expense', amount: 5000, category: 'Oziq-ovqat', note: 'Non' } },
    { name: 'add_transaction', args: { type: 'expense', amount: 0, category: 'Oziq-ovqat', note: 'Suv' } }
  ], ctx(fakeDb()));
  assert.match(result.reply, /Non/);
  assert.match(result.reply, /Bir qismini tushunmadim/);
});

test('sanitizeHistory keeps last 10 valid items and trims text', () => {
  const { sanitizeHistory } = require('../ai-assistant');
  const items = [];
  for (let i = 0; i < 12; i++) items.push({ role: i % 2 ? 'model' : 'user', text: 'm' + i });
  items.push({ role: 'system', text: 'hack' });
  items.push({ role: 'user', text: 'x'.repeat(2000) });
  const result = sanitizeHistory(items);
  assert.ok(result.length <= 10);
  assert.ok(result.every(item => item.role === 'user' || item.role === 'model'));
  assert.equal(result[result.length - 1].text.length, 1000);
  assert.deepEqual(sanitizeHistory('nonsense'), []);
});

test('requestAssistant puts history before the new message', async () => {
  const originalFetch = global.fetch;
  let sentBody;
  global.fetch = async (url, options) => {
    sentBody = JSON.parse(options.body);
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] }) };
  };
  try {
    await requestAssistant({
      text: 'yana non 5 ming',
      history: [{ role: 'user', text: 'Red Bull 68 ming' }, { role: 'model', text: '✅ qo‘shildi' }]
    }, 'sys');
    assert.equal(sentBody.contents.length, 3);
    assert.equal(sentBody.contents[0].role, 'user');
    assert.equal(sentBody.contents[1].role, 'model');
    assert.equal(sentBody.contents[2].parts[0].text, 'yana non 5 ming');
  } finally {
    global.fetch = originalFetch;
  }
});

test('requestSpeech asks for AUDIO modality with voice Kore', async () => {
  const { requestSpeech } = require('../ai-assistant');
  const originalFetch = global.fetch;
  const originalModel = process.env.AI_TTS_MODEL;
  process.env.AI_TTS_MODEL = 'test-tts-model';
  let sentUrl, sentBody;
  global.fetch = async (url, options) => {
    sentUrl = String(url);
    sentBody = JSON.parse(options.body);
    return { ok: true, status: 200, json: async () => ({
      candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;rate=24000', data: 'UENN' } }] } }]
    }) };
  };
  try {
    const result = await requestSpeech('Salom');
    assert.match(sentUrl, /test-tts-model:generateContent/);
    assert.equal(sentBody.generationConfig.responseModalities[0], 'AUDIO');
    assert.equal(sentBody.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, 'Kore');
    assert.equal(sentBody.contents[0].parts[0].text, 'Salom');
    assert.deepEqual(result, { audio: 'UENN', sampleRate: 24000 });
  } finally {
    global.fetch = originalFetch;
    if (originalModel === undefined) delete process.env.AI_TTS_MODEL;
    else process.env.AI_TTS_MODEL = originalModel;
  }
});

test('prompt tells the model to always call tools despite history summaries', () => {
  const prompt = buildAssistantPrompt(CATEGORIES);
  assert.match(prompt, /har doim funksiyani chaqiring/i);
});
