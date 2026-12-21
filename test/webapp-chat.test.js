const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// index.html ichidagi "ai-chat-helpers" blokini alohida sinash uchun ajratib olamiz.
function loadHelpers() {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const match = html.match(/\/\* ai-chat-helpers:start \*\/([\s\S]*?)\/\* ai-chat-helpers:end \*\//);
  assert.ok(match, 'ai-chat-helpers block not found in index.html');
  const store = {};
  const context = {
    localStorage: {
      getItem: key => (key in store ? store[key] : null),
      setItem: (key, value) => { store[key] = String(value); },
      removeItem: key => { delete store[key]; }
    },
    Uint8Array, DataView, ArrayBuffer, Math, JSON, Blob: class { constructor(parts, opts) { this.parts = parts; this.type = opts.type; this.size = parts.reduce((n, p) => n + (p.byteLength || p.length), 0); } },
    atob: value => Buffer.from(value, 'base64').toString('binary')
  };
  vm.createContext(context);
  vm.runInContext(match[1], context);
  return { context, store };
}

test('chatHistoryForApi keeps last 10 and maps roles', () => {
  const { context } = loadHelpers();
  const list = [];
  for (let i = 0; i < 14; i++) list.push({ role: i % 2 ? 'ai' : 'user', text: 'm' + i, undoIds: ['x'] });
  list.push({ role: 'ai', text: '', error: true });
  const result = JSON.parse(JSON.stringify(context.chatHistoryForApi(list)));
  assert.equal(result.length, 10);
  assert.deepEqual(result[0], { role: 'user', text: 'm4' });
  assert.deepEqual(result[1], { role: 'model', text: 'm5' });
});

test('chatHistoryForApi skips error bubbles', () => {
  const { context } = loadHelpers();
  const result = context.chatHistoryForApi([
    { role: 'user', text: 'salom' },
    { role: 'ai', text: '⚠️ xato', error: true }
  ]);
  assert.equal(result.length, 1);
});

test('saveChat keeps last 50 and loadChat reads them back', () => {
  const { context } = loadHelpers();
  const list = [];
  for (let i = 0; i < 60; i++) list.push({ role: 'user', text: 't' + i });
  context.saveChat(list);
  const loaded = context.loadChat();
  assert.equal(loaded.length, 50);
  assert.equal(loaded[0].text, 't10');
  context.saveChat([]);
  assert.equal(context.loadChat().length, 0);
});

test('loadChat survives broken storage', () => {
  const { context, store } = loadHelpers();
  store.xarajat_ai_chat = '{broken';
  assert.equal(context.loadChat().length, 0);
});

test('encodeWav writes a valid RIFF header', () => {
  const { context } = loadHelpers();
  const samples = new Float32Array([0, 0.5, -0.5, 1, -1]);
  const bytes = context.encodeWav(samples, 16000);
  const view = new DataView(bytes.buffer);
  const text = (offset, len) => String.fromCharCode(...bytes.slice(offset, offset + len));
  assert.equal(bytes.length, 44 + samples.length * 2);
  assert.equal(text(0, 4), 'RIFF');
  assert.equal(text(8, 4), 'WAVE');
  assert.equal(view.getUint16(22, true), 1);
  assert.equal(view.getUint32(24, true), 16000);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(view.getUint32(40, true), samples.length * 2);
  assert.equal(view.getInt16(44 + 3 * 2, true), 32767);
  assert.equal(view.getInt16(44 + 4 * 2, true), -32768);
});

test('downsampleBuffer reduces 48k to 16k', () => {
  const { context } = loadHelpers();
  const input = new Float32Array(4800).fill(0.25);
  const output = context.downsampleBuffer(input, 48000, 16000);
  assert.equal(output.length, 1600);
  assert.ok(Math.abs(output[10] - 0.25) < 1e-6);
});

test('pcmToWav wraps base64 PCM', () => {
  const { context } = loadHelpers();
  const pcm = Buffer.from([1, 0, 2, 0, 3, 0, 4, 0]).toString('base64');
  const blob = context.pcmToWav(pcm, 24000);
  assert.equal(blob.type, 'audio/wav');
  assert.equal(blob.size, 44 + 8);
});

test('chatHistoryForApi skips local status bubbles and saveChat drops pending ones', () => {
  const { context } = loadHelpers();
  const history = context.chatHistoryForApi([
    { role: 'user', text: 'Red Bull 68 ming' },
    { role: 'ai', text: '✅ qo‘shildi' },
    { role: 'ai', text: '↩️ Bekor qilindi.', local: true }
  ]);
  assert.equal(history.length, 2);
  context.saveChat([{ role: 'user', text: 'a' }, { role: 'ai', text: 'O‘ylayapman…', pending: true }]);
  assert.equal(context.loadChat().length, 1);
});
