# Mini-ilovada AI suhbat (matn + ovoz) — dizayn

## Maqsad
Mini-ilovadagi AI chat "Claude bilan gaplashgandek" ishlasin: suhbatni eslaydi, xarajat/daromad/qarz/hisobot
amallarini bajaradi (botdagi AI yordamchi bilan bir xil), ovoz bilan gapirish mumkin va AI javobni ovoz bilan o'qiydi.

## Yondashuvlar
- Ovoz yozish: **ilovada WAV (Web Audio API) — tanlandi**. Rad etildi: brauzer SpeechRecognition (Telegram Android
  webview'da yo'q), MediaRecorder (Android'da webm — Gemini rasman qabul qilmaydi).
- Ovozli javob: **Gemini TTS — tanlandi** (mavjud AI_API_KEY). Rad etildi: ElevenLabs (alohida pullik kalit),
  telefon speechSynthesis (o'zbekcha ovoz yo'q).

## Maqsadlar
- AI chat `/api/ai/assistant` dan foydalanadi; javobda ✅ natija va "↩️ Bekor qilish".
- Suhbat xotirasi: oxirgi ~10 xabar so'rov bilan yuboriladi; suhbat localStorage'da saqlanadi; "Yangi suhbat" tugmasi.
- Chat ko'rinishi: foydalanuvchi o'ngda, AI chapda.
- 🎙 tugmasi: bosish — yozish boshlanadi (qizil), qayta bosish — yuboriladi; 60 s da avtomatik to'xtaydi.
- 🔊 ovozli javob: AI javobi Gemini TTS orqali o'qiladi; 🔊 tugmasi bilan yoqish/o'chirish (holat saqlanadi).
- Qo'shilgan/bekor qilingan operatsiya ro'yxat va balansda darhol ko'rinadi.
- Xato yashirilmaydi (offline tahlil faqat AI umuman sozlanmagan holat uchun emas — aniq xato ko'rsatiladi).
- Mikrofonga ruxsat yo'q bo'lsa: "Mikrofonga ruxsat yo'q, yozib yuboring".
- Kunlik AI limiti botdagidek. Ovozli javob limitdan alohida hisoblanmaydi.

## PRO cheklovi (foydalanuvchi talabi, 2026-12-22)
- Mini-ilovadagi AI suhbat (matn amallari, 🎙, 🔊) faqat faol PRO uchun. Server: mini-ilovadan (initData) kelgan
  `/api/ai/assistant`, `/api/ai/assistant/voice`, `/api/ai/speak` so'rovlari PRO bo'lmasa 403
  "AI suhbat faqat PRO foydalanuvchilar uchun". Botdan (`x-bot-secret`) kelgan so'rovlar bu cheklovdan tashqari.
- Ilova: FREE foydalanuvchiga AI bo'limida qulf va PRO sotib olish tugmasi.

## Maqsad emas
- Botga suhbat xotirasi (keyinroq).
- ElevenLabs.

## Tuzilma
- `server.js`: `POST /api/ai/assistant` body'ga ixtiyoriy `history: [{role:'user'|'model', text}]` (≤10, har biri ≤1000 belgi).
  Yangi `POST /api/ai/assistant/voice` (multipart `audio` — WAV, ≤5 MB, + `history` JSON matn) — xuddi shu oqim.
  Yangi `POST /api/ai/speak` `{ text ≤1500 }` → `{ audio: base64 PCM, sampleRate: 24000 }` (Gemini TTS, model `AI_TTS_MODEL`).
- `ai-assistant.js`: `requestAssistant` history'ni `contents` ga qo'shadi; `requestSpeech(text)`.
- `index.html`: AI chat ekrani qayta yoziladi (pufakchalar, 🎙, 🔊, Yangi suhbat, Bekor qilish).

## Builderga qoldirilgan
- TTS modeli nomi `AI_TTS_MODEL` env bilan, standart qiymat builder tanlaydi.
- Ovoz nomi (voiceName) — neytral standart ovoz.
