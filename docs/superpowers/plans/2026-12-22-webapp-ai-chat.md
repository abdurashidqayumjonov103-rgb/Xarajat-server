# Mini-ilovada AI suhbat — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mini-ilovadagi AI chat xotirali suhbat bo'lsin, amallarni bajarsin, ovoz bilan kiritsin va javobni ovoz bilan o'qisin.

**Architecture:** Server: `requestAssistant` ga suhbat tarixi, ilovadan WAV qabul qiluvchi `/api/ai/assistant/voice` (multer), Gemini TTS uchun `/api/ai/speak`. Ilova: `index.html` dagi AI chat bo'limi pufakchali suhbatga aylanadi; ovoz Web Audio API bilan WAV qilib yoziladi; TTS PCM javobi WAV'ga o'ralib `<audio>` bilan ijro etiladi.

**Tech Stack:** Node.js, Express, multer, Gemini REST (generateContent + TTS), vanilla JS in `index.html`, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-22-webapp-ai-chat-design.md`

## Global Constraints
- Foydalanuvchi matnlari o'zbek (lotin).
- Yangi npm paket yo'q.
- History: ≤10 element, har biri `{role:'user'|'model', text ≤1000}`; noto'g'ri elementlar tashlanadi.
- Ilova ovozi: WAV, ≤5 MB, ≤60 s. TTS matni ≤1500 belgi.
- TTS modeli: `process.env.AI_TTS_MODEL || 'gemini-2.5-flash-preview-tts'`, ovoz `Kore`, javob PCM 24000 Hz mono 16-bit.
- PRO: mini-ilovadan kelgan AI suhbat so'rovlari `hasActiveReceiptPro(req.user)` bo'lmasa 403 `AI suhbat faqat PRO foydalanuvchilar uchun`; bot (`x-bot-secret`) so'rovlari ozod.
- Baseline: `npm test` da 3 ta eski yiqilish (server.test.js auth/initData/APP_ORIGIN).

## Review Focus
- History'da boshqa rol yoki juda uzun matn kelishi — kesiladi/tashlanadi, so'rov buzilmaydi.
- Multipart'da audio bo'lmasa yoki rasm yuborilsa — 400, limit sarflanmaydi.
- TTS xato bersa — matnli javob baribir ko'rinadi, faqat ovoz chiqmaydi.
- Mikrofon ruxsati rad etilsa yoki `AudioContext` yo'q bo'lsa — aniq xabar, yozish holati qotib qolmaydi.
- Bekor qilish 404 — "Allaqachon bekor qilingan", ro'yxat baribir sinxronlanadi.

---

### Task 1: Server — suhbat tarixi va ilovadan ovoz
**Files:** Modify `ai-assistant.js`, `server.js`; Test `test/ai-assistant.test.js`, `test/server.test.js`
**Interfaces:**
- Produces: `requireAssistantPro(req,res,next)` (server.js, export); `getTrustedIdentity` bot yo'lida `viaBot: true` qaytaradi; `sanitizeHistory(history) -> Array<{role,text}>` (ai-assistant.js, export); `requestAssistant(input, systemPrompt, signal)` — `input.history` ni `contents` boshiga `{role, parts:[{text}]}` qilib qo'yadi; `POST /api/ai/assistant` body'da `history`; `POST /api/ai/assistant/voice` multipart (`audio` fayl `audio/wav`|`audio/x-wav`|`audio/wave`, `history` JSON string) → `{ reply, undoIds, used, limit, isPro }`.
- [ ] Testlar: `requireAssistantPro blocks FREE web app users but not the bot` (middleware: `req.identity.viaBot` true → next; FREE web → 403 matn bilan; PRO web → next); `sanitizeHistory keeps last 10 valid items and trims text` (12 element, bitta `role:'system'`, bitta 2000 belgili → natija ≤10, system yo'q, matn 1000 belgi); `requestAssistant puts history before the new message` (fake fetch: `contents.length === 3`, `contents[0].role === 'user'`, `contents[1].role === 'model'`); `voice endpoint rejects missing audio with 400` (bo'sh multipart).
- [ ] RED → implement → GREEN (`npm test`, faqat 3 baseline yiqilish) → commit `Add chat history and web app voice upload to AI assistant`.

### Task 2: Server — Gemini TTS
**Files:** Modify `ai-assistant.js`, `server.js`; Test `test/ai-assistant.test.js`, `test/server.test.js`
**Interfaces:**
- Produces: `requestSpeech(text, signal) -> Promise<{ audio: base64, sampleRate: 24000 }>`; `POST /api/ai/speak` `{ text }` → `{ audio, sampleRate }`; 400 bo'sh/uzun matn; `requireDatabase, requireTelegram` bilan (limit sarflanmaydi).
- [ ] Testlar: `requestSpeech asks for AUDIO modality with voice Kore` (fake fetch: body `generationConfig.responseModalities[0]==='AUDIO'`, `speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName==='Kore'`, URL'da `AI_TTS_MODEL` qiymati; javobdan `inlineData.data` qaytadi); `speak endpoint rejects empty text with 400`.
- [ ] RED → implement → GREEN → commit `Add Gemini text-to-speech endpoint`.

### Task 3: Ilova — suhbat ekrani, xotira, Bekor qilish
**Files:** Modify `index.html` (AI chat markup ~660-664, `aiSend` ~2739); Test: `test/webapp-chat.test.js` (index.html'dan `<script>` matnini o'qib, `vm` da faqat sof funksiyalarni sinash)
**Interfaces:**
- Produces (index.html global): `loadChat() -> Array<{role,text,undoIds?}>`, `saveChat(list)` (localStorage `xarajat_ai_chat`, oxirgi 50), `chatHistoryForApi(list) -> Array<{role,text}>` (oxirgi 10, `role` 'user'|'model'), `renderChat()`, `aiSend()`, `aiUndo(id, button)`, `aiNewChat()`.
- [ ] Testlar: `chatHistoryForApi keeps last 10 and maps roles`; `saveChat keeps last 50`.
- [ ] Implement: `aiSend` → `/api/ai/assistant` `{text, history}`; javobdan keyin `syncTransactions()`; xato — pufakchada `⚠️ ` + xabar (offline tahlil olib tashlanadi, `generateAiAdvice` dagi fallback qoladi); "Yangi suhbat" tugmasi; `clientProIsActive()` false bo'lsa AI bo'limida qulf kartasi va PRO sotib olish tugmasi.
- [ ] GREEN → brauzerda Playwright bilan ekranni ochib, pufakchalar ko'rinishini tekshirish (API mock) → commit `Turn web app AI chat into a conversation with actions`.

### Task 4: Ilova — 🎙 va 🔊
**Files:** Modify `index.html`; Test `test/webapp-chat.test.js`
**Interfaces:**
- Consumes: Task 1 `/api/ai/assistant/voice`, Task 2 `/api/ai/speak`, Task 3 `loadChat/saveChat/renderChat`.
- Produces: `encodeWav(float32Samples, sampleRate) -> Uint8Array` (16-bit PCM WAV), `pcmToWav(base64Pcm, sampleRate) -> Blob`, `aiToggleRecording()`, `aiSpeak(text)`, `aiToggleVoice()` (localStorage `xarajat_ai_voice`, standart yoqilgan).
- [ ] Testlar: `encodeWav writes a valid RIFF header` (44 bayt sarlavha, `RIFF`/`WAVE`, sampleRate 16000, data uzunligi = 2 × namunalar); `pcmToWav wraps base64 PCM` (Blob turi `audio/wav`, hajm = 44 + PCM bayt).
- [ ] Implement: `getUserMedia({audio:true})` → `AudioContext` + `ScriptProcessorNode` → 16 kHz ga pasaytirish → 60 s da avtomatik to'xtash; ruxsat rad etilsa "Mikrofonga ruxsat yo'q, yozib yuboring"; AI javobidan keyin 🔊 yoqilgan bo'lsa `aiSpeak` (xato bo'lsa jim).
- [ ] GREEN → Playwright bilan tugmalar mavjudligi va holat o'zgarishini tekshirish → commit `Add voice input and spoken replies to web app AI chat`.
