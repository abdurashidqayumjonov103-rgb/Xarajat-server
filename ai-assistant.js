// AI yordamchi: botga yuborilgan matn yoki ovozli xabarni Gemini orqali tushunib,
// xarajat/daromad/qarz/hisobot amallarini bajaradi.

const MAX_AMOUNT = 2147483647;
const NOT_UNDERSTOOD = 'Tushunmadim, qaytadan ayting.';
const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;

const ASSISTANT_TOOLS = [
  {
    name: 'add_transaction',
    description: 'Foydalanuvchining xarajati yoki daromadini saqlaydi.',
    parameters: {
      type: 'object',
      properties: {
        type: { type: 'string', enum: ['expense', 'income'], description: 'expense — xarajat, income — daromad' },
        amount: { type: 'integer', description: 'Summa, butun son, UZS' },
        category: { type: 'string', description: 'Ro‘yxatdagi kategoriya nomi' },
        note: { type: 'string', description: 'Nima uchun (masalan: Red Bull)' }
      },
      required: ['type', 'amount', 'category', 'note']
    }
  },
  {
    name: 'delete_last_transaction',
    description: 'Foydalanuvchining eng oxirgi operatsiyasini o‘chiradi.'
  },
  {
    name: 'get_summary',
    description: 'Tanlangan davr uchun jami xarajat va daromadni hisoblaydi.',
    parameters: {
      type: 'object',
      properties: { period: { type: 'string', enum: ['today', 'week', 'month'] } },
      required: ['period']
    }
  },
  {
    name: 'add_debt',
    description: 'Qarz yozuvini qo‘shadi. lent — men qarz berdim, borrowed — men qarz oldim, credit — bank krediti.',
    parameters: {
      type: 'object',
      properties: {
        type: { type: 'string', enum: ['lent', 'borrowed', 'credit'] },
        person: { type: 'string', description: 'Shaxs yoki bank nomi' },
        amount: { type: 'number' },
        currency: { type: 'string', enum: ['UZS', 'USD', 'EUR', 'RUB', 'KZT'] }
      },
      required: ['type', 'person', 'amount']
    }
  },
  {
    name: 'list_debts',
    description: 'Foydalanuvchining to‘lanmagan qarzlarini ko‘rsatadi.'
  }
];

function buildAssistantPrompt(categories) {
  const list = items => (items || []).map(item => item.v).join(', ');
  return [
    'Siz "Xarajat AI" moliyaviy yordamchisiz. Foydalanuvchi o‘zbek, rus yoki ingliz tilida yozadi yoki gapiradi.',
    'Agar u xarid, to‘lov yoki daromad haqida aytsa, add_transaction funksiyasini chaqiring.',
    'Bir xabarda bir nechta xarid bo‘lsa, har biri uchun alohida add_transaction chaqiring.',
    'Summalarni UZS butun songa aylantiring: "68 ming" = 68000, "1,5 million" = 1500000, "yarim million" = 500000.',
    'Xarajat kategoriyalari: ' + list(categories && categories.expense) + '.',
    'Daromad kategoriyalari: ' + list(categories && categories.income) + '.',
    'Mos kategoriya bo‘lmasa, "Boshqa" (xarajat) yoki "Boshqa kirim" (daromad) ni tanlang.',
    '"Oxirgisini o‘chir" desa — delete_last_transaction. "Qancha sarfladim" desa — get_summary.',
    'Qarz haqida aytsa — add_debt yoki list_debts.',
    'Suhbat tarixidagi "✅ qo‘shildi" kabi javoblar faqat oldingi natijalarning qisqa bayoni. Yangi xarid, o‘chirish yoki hisobot so‘ralsa, har doim funksiyani chaqiring — hech qachon natijani o‘zingiz matn bilan yozmang.',
    'Boshqa savollarga (maslahat, tejash) funksiyasiz, qisqa va foydali javob bering, foydalanuvchi tilida.'
  ].join('\n');
}

function normalizeAmount(value) {
  const number = Math.round(Number(value));
  if (!Number.isSafeInteger(number) || number <= 0 || number > MAX_AMOUNT) return null;
  return number;
}

function formatAmount(amount) {
  return String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function pickCategory(categories, type, name) {
  const items = (categories && categories[type]) || [];
  const found = items.find(item => item.v.toLowerCase() === String(name || '').trim().toLowerCase());
  if (found) return found;
  const fallbackName = type === 'income' ? 'Boshqa kirim' : 'Boshqa';
  return items.find(item => item.v === fallbackName) || { v: fallbackName, e: type === 'income' ? '📥' : '📦' };
}

function periodStart(period, now) {
  const local = new Date(now.getTime() + TASHKENT_OFFSET_MS);
  let startLocal;
  if (period === 'week') {
    startLocal = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - 6);
  } else if (period === 'month') {
    startLocal = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1);
  } else {
    startLocal = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  }
  return new Date(startLocal - TASHKENT_OFFSET_MS);
}

const PERIOD_LABELS = { today: 'Bugun', week: 'Oxirgi 7 kun', month: 'Shu oy' };
const DEBT_LABELS = { lent: 'Qarz berdim', borrowed: 'Qarz oldim', credit: 'Kredit' };

async function addTransaction(args, context) {
  const type = args.type === 'income' ? 'income' : args.type === 'expense' ? 'expense' : null;
  const amount = normalizeAmount(args.amount);
  if (!type || !amount) return null;
  const category = pickCategory(context.categories, type, args.category);
  const note = String(args.note || '').trim().slice(0, 500);
  const { data, error } = await context.db.from('transactions')
    .insert({ user_id: context.user.id, type, amount, category: category.v, note, date: context.now.toISOString() })
    .select()
    .single();
  if (error || !data) throw new Error('Operatsiyani saqlab bo‘lmadi.');
  const title = type === 'income' ? '✅ Daromad qo‘shildi' : '✅ Xarajat qo‘shildi';
  return {
    text: title + '\n' + category.e + ' ' + (note || category.v) + ' — ' + formatAmount(amount) + ' so‘m\n📂 ' + category.v,
    undoId: data.id
  };
}

async function deleteLastTransaction(context) {
  const { data, error } = await context.db.from('transactions')
    .select('id, amount, note, category')
    .eq('user_id', context.user.id)
    .order('date', { ascending: false })
    .limit(1);
  if (error) throw new Error('Operatsiyalarni yuklab bo‘lmadi.');
  const last = Array.isArray(data) ? data[0] : null;
  if (!last) return { text: 'O‘chirish uchun operatsiya topilmadi.' };
  const result = await context.db.from('transactions').delete({ count: 'exact' })
    .eq('id', last.id).eq('user_id', context.user.id);
  if (result.error) throw new Error('Operatsiyani o‘chirib bo‘lmadi.');
  return { text: '🗑 Oxirgi operatsiya o‘chirildi: ' + (last.note || last.category || '') + ' — ' + formatAmount(last.amount) + ' so‘m' };
}

async function getSummary(args, context) {
  const period = ['today', 'week', 'month'].includes(args.period) ? args.period : 'today';
  const { data, error } = await context.db.from('transactions')
    .select('type, amount, category, date')
    .eq('user_id', context.user.id)
    .gte('date', periodStart(period, context.now).toISOString());
  if (error) throw new Error('Operatsiyalarni yuklab bo‘lmadi.');
  let expense = 0;
  let income = 0;
  const byCategory = {};
  for (const row of data || []) {
    const amount = Number(row.amount) || 0;
    if (row.type === 'income') income += amount;
    else {
      expense += amount;
      byCategory[row.category] = (byCategory[row.category] || 0) + amount;
    }
  }
  const top = Object.entries(byCategory).sort((a, b) => b[1] - a[1]).slice(0, 3)
    .map(([name, sum]) => '  • ' + name + ': ' + formatAmount(sum) + ' so‘m');
  return {
    text: ['📊 ' + PERIOD_LABELS[period],
      '🔻 Xarajat: ' + formatAmount(expense) + ' so‘m',
      '🔺 Daromad: ' + formatAmount(income) + ' so‘m']
      .concat(top.length ? ['Eng ko‘p:'].concat(top) : []).join('\n')
  };
}

async function addDebt(args, context) {
  const type = ['lent', 'borrowed', 'credit'].includes(args.type) ? args.type : null;
  const person = String(args.person || '').trim().slice(0, 100);
  const amount = Number(args.amount);
  if (!type || !person || !Number.isFinite(amount) || amount <= 0) return null;
  const currency = ['UZS', 'USD', 'EUR', 'RUB', 'KZT'].includes(args.currency) ? args.currency : 'UZS';
  let rate = 1;
  if (currency !== 'UZS' && context.getRates) {
    const rates = await context.getRates();
    rate = (rates && rates[currency] && Number(rates[currency].rate)) || 1;
  }
  const debt = {
    id: 'debt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    type, person, amount, currency,
    amountUzs: Math.round(amount * rate),
    dueDate: null, note: '', status: 'pending',
    createdAt: context.now.toISOString(), paidAt: null
  };
  const debts = await context.getDebts(context.user.telegram_id);
  debts.unshift(debt);
  await context.saveDebts(context.user.telegram_id, debts);
  return { text: '🤝 ' + DEBT_LABELS[type] + ': ' + person + ' — ' + formatAmount(amount) + ' ' + currency };
}

async function listDebts(context) {
  const debts = (await context.getDebts(context.user.telegram_id)).filter(debt => debt.status !== 'paid');
  if (!debts.length) return { text: '🤝 To‘lanmagan qarzlar yo‘q.' };
  return {
    text: ['🤝 To‘lanmagan qarzlar:'].concat(debts.slice(0, 10).map(debt =>
      '  • ' + (DEBT_LABELS[debt.type] || '') + ': ' + debt.person + ' — ' + formatAmount(debt.amount) + ' ' + (debt.currency || 'UZS')
    )).join('\n')
  };
}

async function runAssistantCalls(calls, context, fallbackText = '') {
  const texts = [];
  const undoIds = [];
  let failed = 0;
  let dropped = 0;
  for (const call of calls || []) {
    const args = (call && call.args) || {};
    let result = null;
    try {
      switch (call && call.name) {
        case 'add_transaction': result = await addTransaction(args, context); break;
        case 'delete_last_transaction': result = await deleteLastTransaction(context); break;
        case 'get_summary': result = await getSummary(args, context); break;
        case 'add_debt': result = await addDebt(args, context); break;
        case 'list_debts': result = await listDebts(context); break;
        default: result = null;
      }
    } catch (error) {
      failed += 1;
      continue;
    }
    if (!result) { dropped += 1; continue; }
    texts.push(result.text);
    if (result.undoId) undoIds.push(result.undoId);
  }
  if (texts.length) {
    if (failed) texts.push('⚠️ ' + failed + ' ta amalni saqlab bo‘lmadi. Uni qaytadan ayting.');
    if (dropped) texts.push('⚠️ Bir qismini tushunmadim, uni qaytadan ayting.');
    return { reply: texts.join('\n\n'), undoIds };
  }
  if (failed) return { reply: '⚠️ Saqlab bo‘lmadi. Birozdan keyin qaytadan urinib ko‘ring.', undoIds };
  if (!(calls && calls.length) && String(fallbackText || '').trim()) {
    return { reply: String(fallbackText).trim(), undoIds };
  }
  return { reply: NOT_UNDERSTOOD, undoIds };
}

const MAX_HISTORY_ITEMS = 10;
const MAX_HISTORY_TEXT = 1000;

// Mini-ilovadan kelgan suhbat tarixini tozalaydi: faqat user/model, oxirgi 10 ta, har biri 1000 belgigacha.
function sanitizeHistory(history) {
  if (!Array.isArray(history)) return [];
  return history
    .filter(item => item && (item.role === 'user' || item.role === 'model') && typeof item.text === 'string' && item.text.trim())
    .slice(-MAX_HISTORY_ITEMS)
    .map(item => ({ role: item.role, text: item.text.trim().slice(0, MAX_HISTORY_TEXT) }));
}

async function requestAssistant(input, systemPrompt, signal) {
  const configuredModel = String(process.env.AI_MODEL || '').trim();
  const primaryModel = !configuredModel || /^gemini-(?:1\.0|1\.5|pro(?:-|$))/i.test(configuredModel)
    ? 'gemini-3.6-flash'
    : configuredModel;
  const parts = [];
  if (input && input.audio) parts.push({ inlineData: { mimeType: input.audio.mimeType, data: input.audio.data } });
  if (input && input.text) parts.push({ text: input.text });
  let lastError = null;

  for (const model of [primaryModel, 'gemini-3.1-flash-lite']) {
    try {
      const response = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent',
        {
          method: 'POST',
          headers: { 'x-goog-api-key': process.env.AI_API_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: sanitizeHistory(input && input.history)
              .map(item => ({ role: item.role, parts: [{ text: item.text }] }))
              .concat([{ role: 'user', parts }]),
            tools: [{ functionDeclarations: ASSISTANT_TOOLS }],
            generationConfig: { maxOutputTokens: 700 }
          }),
          signal
        }
      );
      const result = await response.json().catch(() => ({}));
      if (response.ok) {
        const responseParts = (result.candidates && result.candidates[0] &&
          result.candidates[0].content && result.candidates[0].content.parts) || [];
        return {
          calls: responseParts.filter(part => part.functionCall)
            .map(part => ({ name: part.functionCall.name, args: part.functionCall.args || {} })),
          text: responseParts.map(part => typeof part.text === 'string' ? part.text : '').filter(Boolean).join('\n').trim()
        };
      }
      lastError = new Error((result.error && result.error.message) || 'Gemini API HTTP ' + response.status);
      lastError.status = response.status;
      if (response.status !== 503 && response.status !== 404) break;
    } catch (error) {
      lastError = error;
      if (error.name === 'AbortError') break;
    }
  }
  throw lastError || new Error('AI javob bermadi.');
}

const DEFAULT_TTS_MODEL = 'gemini-2.5-flash-preview-tts';
const TTS_VOICE = 'Kore';

// AI javobini Gemini TTS orqali ovozga aylantiradi. Javob: base64 PCM (16-bit, mono).
async function requestSpeech(text, signal) {
  const model = String(process.env.AI_TTS_MODEL || '').trim() || DEFAULT_TTS_MODEL;
  const response = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent',
    {
      method: 'POST',
      headers: { 'x-goog-api-key': process.env.AI_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: TTS_VOICE } } }
        }
      }),
      signal
    }
  );
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error((result.error && result.error.message) || 'Gemini TTS HTTP ' + response.status);
    error.status = response.status;
    throw error;
  }
  const parts = (result.candidates && result.candidates[0] && result.candidates[0].content &&
    result.candidates[0].content.parts) || [];
  const audioPart = parts.find(part => part.inlineData && part.inlineData.data);
  if (!audioPart) throw new Error('Gemini TTS ovoz qaytarmadi.');
  const rateMatch = String(audioPart.inlineData.mimeType || '').match(/rate=(\d+)/);
  return { audio: audioPart.inlineData.data, sampleRate: rateMatch ? Number(rateMatch[1]) : 24000 };
}

module.exports = {
  ASSISTANT_TOOLS,
  buildAssistantPrompt,
  normalizeAmount,
  requestAssistant,
  requestSpeech,
  runAssistantCalls,
  sanitizeHistory
};
