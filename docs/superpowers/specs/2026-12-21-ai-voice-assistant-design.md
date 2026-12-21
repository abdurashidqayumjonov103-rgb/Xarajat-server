# AI ovozli yordamchi (Telegram bot ichida) — dizayn

## Maqsad
Foydalanuvchi botga oddiy matn yoki ovozli xabar yuboradi ("Red Bull oldim 68 ming") va AI
uni o'zi bajaradi: xarajat qo'shadi, hisobot beradi va h.k. Mini-ilovani ochish shart emas.

## Yondashuvlar
- A) Android ilova + Quick Settings tugmasi — rad etildi (APK o'rnatish kerak).
- **B) Telegram bot ichida — tanlandi.** Tez ochish uchun Telegram'ning "Bosh ekranga qo'shish" funksiyasi.

## Maqsadlar
- Matn va ovozli xabarlar AI orqali bajariladi.
- Amallar: xarajat/daromad qo'shish, oxirgisini o'chirish, davr bo'yicha hisobot, qarz qo'shish/ko'rish, maslahat.
- Xarajat darhol saqlanadi, "↩️ Bekor qilish" tugmasi bilan.
- Har so'rov mavjud kunlik AI limitidan hisoblanadi (`consume_ai_request`).

## Maqsad emas
- Android ilova, Quick Settings tugmasi.
- Mini-ilovadagi AI chatni o'zgartirish.

## Tuzilma
- `server.js`: yangi `POST /api/ai/assistant` (bot `x-bot-secret` + `x-telegram-id` bilan chaqiradi).
  Kiruvchi: `{ text }` yoki `{ audio (base64), mimeType }`. Gemini function calling bilan
  amallarni tanlaydi, server ularni Supabase'da bajaradi, `{ reply, undo? }` qaytaradi.
- `bot.js`: buyruq bo'lmagan matn va `voice` xabarlarni shu endpointga yuboradi; `undo:<id>` callback.
- `/start` va `/help`ga "Bosh ekranga qo'shish" yo'riqnomasi.

## Builderga qoldirilgan
- Kategoriyalar ro'yxati — mavjud `/api/categories` dan.
- Gemini xatolarida foydalanuvchiga qisqa xato xabari.
