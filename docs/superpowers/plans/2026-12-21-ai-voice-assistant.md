# AI ovozli yordamchi — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Botga yuborilgan oddiy matn yoki ovozli xabarni Gemini tushunib, xarajat/daromad/qarz/hisobot amallarini bajaradi.

**Architecture:** Yangi `ai-assistant.js` moduli Gemini function calling so'rovini quradi, javobdagi funksiya chaqiruvini bajaradi (Supabase `db` inject qilinadi) va javob matnini shablondan yasaydi. `server.js` unga `POST /api/ai/assistant` orqali ulanadi; `bot.js` buyruq bo'lmagan matn va `voice` xabarlarni shu endpointga yuboradi. Ovoz faylini server Telegram'dan `BOT_TOKEN` bilan o'zi yuklaydi (32 KB JSON limitini chetlab o'tish uchun).

**Tech Stack:** Node.js, Express, Supabase JS, Gemini `generateContent` (REST, `tools.functionDeclarations`), `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-21-ai-voice-assistant-design.md`

## Global Constraints
- Foydalanuvchiga ko'rinadigan matnlar o'zbek tilida (lotin).
- Summalar butun son UZS, `1..2147483647` (mavjud `/api/transactions` qoidasi).
- Kategoriya faqat ro'yxatdagilardan: noma'lum bo'lsa `Boshqa` (xarajat) / `Boshqa kirim` (daromad).
- Har so'rov `consume_ai_request` RPC orqali kunlik limitdan hisoblanadi; `ai_enabled=false` bo'lsa 503.
- Ovoz: faqat `message.voice`, `duration <= 120` soniya.
- Yangi npm paket qo'shilmaydi.
- Baseline: `npm test` da 3 ta test oldindan yiqiladi (server.test.js: 26, 27, 30) — ularni tuzatish bu rejaga kirmaydi.

## Review Focus
- Summa so'z bilan aytilganda ("68 ming", "1,5 million") — Gemini promptida UZS butun songa aylantirish qoidasi; `normalizeAmount` 0/manfiy/haddan katta qiymatni rad etadi.
- Gemini funksiya chaqirmasdan matn qaytarsa — o'sha matn javob sifatida yuboriladi (maslahat).
- Gemini noma'lum funksiya nomi yoki noto'g'ri argument qaytarsa — "Tushunmadim, qaytadan ayting" javobi, hech narsa saqlanmaydi.
- Bir xabarda bir nechta xarajat ("non 5 ming, suv 3 ming") — har bir `functionCall` alohida bajariladi, hammasi bitta javobda.
- "Bekor qilish" tugmasini ikki marta bosish — ikkinchisida "Allaqachon bekor qilingan" (404 ni xato deb ko'rsatmaslik).

---

### Task 1: `ai-assistant.js` — Gemini so'rovi va amallarni bajarish

**Files:**
- Create: `ai-assistant.js`
- Test: `test/ai-assistant.test.js`

**Interfaces:**
- Produces:
  - `ASSISTANT_TOOLS` — Gemini `functionDeclarations` massivi: `add_transaction({type:'income'|'expense', amount:int, category:string, note:string})`, `delete_last_transaction()`, `get_summary({period:'today'|'week'|'month'})`, `add_debt({type:'lent'|'borrowed'|'credit', person:string, amount:number, currency:'UZS'|'USD'|'EUR'|'RUB'|'KZT'})`, `list_debts()`.
  - `buildAssistantPrompt(categories) -> string` — tizim prompti; kategoriyalar ro'yxati va "68 ming = 68000" qoidasi.
  - `requestAssistant({ text?, audio?: {data:base64, mimeType} }, systemPrompt, signal) -> Promise<{ calls: Array<{name, args}>, text: string }>` — `requestGemini` bilan bir xil model/fallback tartibi.
  - `runAssistantCalls(calls, ctx) -> Promise<{ reply: string, undoIds: string[] }>`; `ctx = { db, user, categories, getDebts(telegramId), saveDebts(telegramId, debts), now: Date }`.
  - `normalizeAmount(value) -> number|null`.

- [ ] **Step 1: Failing testlar** (`test/ai-assistant.test.js`, fake `db` — `bot.test.js` dagi `approvalDatabase` uslubida):
  - `add_transaction saves expense and returns undo id`: `calls=[{name:'add_transaction',args:{type:'expense',amount:68000,category:'Oziq-ovqat',note:'Red Bull'}}]` → db'ga `{type:'expense',amount:68000,category:'Oziq-ovqat',note:'Red Bull',user_id}` insert; `reply` ichida `'68 000'` va `'Red Bull'`; `undoIds` = insert qaytargan id.
  - `unknown category falls back to Boshqa`.
  - `two add calls produce two undo ids and one reply`.
  - `invalid amount saves nothing`: `amount:0` va `amount:-5` → insert chaqirilmaydi, `reply` = `'Tushunmadim, qaytadan ayting.'`.
  - `unknown function name saves nothing`.
  - `get_summary month sums expense and income`: db `[{type:'expense',amount:100},{type:'income',amount:300}]` → reply'da `'100'` va `'300'`.
  - `text-only answer is returned as reply`: `runAssistantCalls([], {...})` bilan `text` → `requestAssistant` natijasini birlashtiruvchi qism uchun: `calls` bo'sh bo'lsa reply = `text`.
  - `requestAssistant sends audio as inlineData and tools`: fake `fetch` → body'da `tools[0].functionDeclarations` va `contents[0].parts[0].inlineData.mimeType === 'audio/ogg'`; javobdagi `functionCall` larni `calls` ga ajratadi.

- [ ] **Step 2:** `node --test test/ai-assistant.test.js` → FAIL (`Cannot find module '../ai-assistant'`).
- [ ] **Step 3:** `ai-assistant.js` ni yozish. `get_summary`: `today` = mahalliy kun boshi (Asia/Tashkent, UTC+5), `week` = oxirgi 7 kun, `month` = joriy oy 1-sanasi; `transactions` dan `user_id` va `date >= start`. `delete_last_transaction`: `order('date',desc).limit(1)` keyin delete. Javob shabloni: `✅ Xarajat qo'shildi\n{emoji} {note} — {amount} so'm\n📂 {category}`.
- [ ] **Step 4:** `node --test test/ai-assistant.test.js` → PASS.
- [ ] **Step 5:** Commit `Add AI assistant module with Gemini function calling`.

### Task 2: `POST /api/ai/assistant` endpoint

**Files:**
- Modify: `server.js` (yangi route `/api/ai/chat` dan keyin; `module.exports` ga `downloadTelegramVoice`)
- Test: `test/server.test.js`

**Interfaces:**
- Consumes: Task 1 dagi `buildAssistantPrompt`, `requestAssistant`, `runAssistantCalls`; mavjud `getUserDebts`, `saveUserDebts`, `checkAiRateLimit`, `enqueueAiRequest`.
- Produces: `POST /api/ai/assistant` body `{ text?: string(1..4000), voiceFileId?: string, voiceMimeType?: string }` → `200 { reply, undoIds, used, limit, isPro }`; 400 (ikkalasi ham yo'q), 429 (limit), 503 (AI o'chirilgan/sozlanmagan). `downloadTelegramVoice(fileId) -> Promise<{data: base64, mimeType}>` (`getFile` → `https://api.telegram.org/file/bot<TOKEN>/<path>`, 5 MB dan katta bo'lsa xato).

- [ ] **Step 1: Failing testlar:** `assistant endpoint rejects empty body with 400` (`x-bot-secret` bilan); `assistant endpoint requires identity` → 401; `downloadTelegramVoice fetches getFile then file path` (fake fetch, URL'lar tekshiriladi).
- [ ] **Step 2:** `npm test` → yangi testlar FAIL.
- [ ] **Step 3:** Route: `/api/ai/chat` dagi `ai_enabled`, rate limit va `consume_ai_request` tekshiruvlarini qayta ishlatish uchun ularni `checkAiAccess(req, res) -> usage|null` yordamchisiga ajratib, ikkala route'da ishlatish. Kategoriyalar `app_settings.transaction_categories` dan, bo'lmasa `DEFAULT_CATEGORIES`. 20 s timeout.
- [ ] **Step 4:** `npm test` → yangi testlar PASS, baseline 3 ta yiqilish o'zgarmagan.
- [ ] **Step 5:** Commit `Add /api/ai/assistant endpoint`.

### Task 3: Bot — matn va ovozli xabarlar, "Bekor qilish"

**Files:**
- Modify: `bot.js` (`startBot` sikli, `handleCallbackQuery`, yangi `handleAssistantMessage`, `module.exports`)
- Test: `test/bot.test.js`

**Interfaces:**
- Consumes: `POST /api/ai/assistant`, mavjud `DELETE /api/transactions/:id` (bot `backend()` orqali).
- Produces: `handleAssistantMessage(message) -> Promise<void>`; callback data `aiundo:<transactionId>`.

- [ ] **Step 1: Failing testlar** (fake `global.fetch`):
  - `plain text goes to assistant and reply has undo button`: backend `{reply:'✅ ...', undoIds:['t1']}` → `sendMessage` payload'da `reply_markup.inline_keyboard[0][0].callback_data === 'aiundo:t1'`.
  - `voice message sends voiceFileId`: `message.voice={file_id:'F', duration:5, mime_type:'audio/ogg'}` → backend body `{voiceFileId:'F', voiceMimeType:'audio/ogg'}`.
  - `voice longer than 120s is refused without calling backend`.
  - `backend 429 shows limit message`.
  - `aiundo callback deletes transaction; 404 shows already-undone text`.
- [ ] **Step 2:** `node --test test/bot.test.js` → FAIL.
- [ ] **Step 3:** `handleAssistantMessage`: avval `sendChatAction('typing')`, so'ng backend. `startBot` siklida: `message.voice` → `handleAssistantMessage`; `/` bilan boshlanmaydigan `text` → `handleAssistantMessage`. `handleCallbackQuery` boshida `aiundo:` prefiksini tekshirish.
- [ ] **Step 4:** `npm test` → PASS (baseline 3 tadan tashqari).
- [ ] **Step 5:** Commit `Route bot text and voice messages to AI assistant`.

### Task 4: Yo'riqnoma — "Bosh ekranga qo'shish"

**Files:**
- Modify: `bot.js` (`TRANSLATIONS` uz/ru/en: start va help matnlari)
- Test: `test/bot.test.js`

- [ ] **Step 1: Failing test:** `start message explains voice usage and home screen shortcut` → uz matnida `'Bosh ekranga qo‘shish'` va `'ovozli xabar'` bor.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Uch tilda 3–4 qatorli blok: ovozli xabar yuborish misoli ("Red Bull oldim 68 ming") va ⋮ → "Bosh ekranga qo'shish".
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit `Explain voice assistant and home screen shortcut in start/help`.
