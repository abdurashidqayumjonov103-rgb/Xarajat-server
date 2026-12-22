# Dizayn sayqali — 1-bosqich (xatolar va izchillik) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mini appdagi ko'rinadigan xatolar va nomuvofiqliklarni tuzatish: bo'sh belgilar, raqam formati, valyuta yozuvi, sozlamalar ro'yxati, sarlavha.

**Architecture:** Hammasi `index.html` ichida. Raqam/valyuta uchun ikkita kichik helper (`fmt`, `money`) yagona manba bo'ladi; test ularni `index.html` dan ajratib olib `vm` da ishlatadi (mavjud `test/webapp-chat.test.js` usuli).

**Tech Stack:** vanilla JS/CSS, `node:test`, Playwright (skrinshot tekshiruvi).

**Spec:** `docs/superpowers/specs/2026-12-22-design-polish-design.md` (1-bosqich)

## Global Constraints

- Brend ranglari o'zgarmaydi; yangi funksiya qo'shilmaydi.
- uz / ru / en uchala til ishlashi kerak.
- `npm test`: hozir 69 pass / 3 fail (eski). Keyin ham 3 tadan ko'p fail bo'lmasligi kerak.
- Valyuta *tanlovlari*, konvertor, CSV/PDF eksport ustunlari va chet el valyutasidagi qarzlar `UZS`/kod bilan qoladi.

## Review Focus

- Manfiy, 0, `undefined`, kasr sonlar `fmt` da: `−` belgisi chaqiruvchi qo'shadi, `fmt` faqat modul bilan ishlaydi → `fmt(-5000)` `"-5 000"` qaytaradi (hozirgi xulq bilan bir xil), `fmt(undefined)` → `"0"`.
- Uzun summa (2 147 483 647) bir qatorda qolishi: bo'shliq — U+00A0.
- Til almashtirilganda sozlamalar tugmalaridagi SVG belgilar o'chib ketmasligi (label alohida `span` ga yoziladi).
- Ruscha/inglizcha tilda `money()` `сум`/`UZS` chiqarishi.
- Yorug' rejimda yangi sozlamalar ro'yxati o'qilishi.

---

### Task 1: `fmt` va `money` helperlari + UZS → so'm

**Files:**
- Modify: `index.html` (`function fmt` ~2057; I18N `currency` 1221/1367/1513; quyidagi ko'rinadigan ` UZS` joylari)
- Create: `test/webapp-format.test.js`

**Interfaces:**
- Produces: `fmt(n: number) -> string` — butun songa yaxlitlab, minglik bo'shliq U+00A0. `money(n: number) -> string` — `fmt(n) + ' ' + currencyLabel()`, bu yerda `currencyLabel()` joriy tilning `I18N[lang].currency` qiymati (`uz: "so‘m"`, `ru: "сум"`, `en: "UZS"`), topilmasa `"so‘m"`.
- `fmt`, `money`, `currencyLabel` `/* format-helpers:start */ … /* format-helpers:end */` belgilari orasida turadi (test shu blokni o'qiydi).

- [ ] **Step 1: Failing test** `test/webapp-format.test.js`: blokni `vm` da ishga tushirib (kontekstda `I18N = {uz:{currency:'so‘m'}, ru:{currency:'сум'}}`, `currentLang`):
  - `fmt(5397000) === '5\u00a0397\u00a0000'`, `fmt(0) === '0'`, `fmt(undefined) === '0'`, `fmt(999.6) === '1\u00a0000'`, `fmt(-5000) === '-5\u00a0000'`
  - `currentLang='uz'`: `money(68000) === '68\u00a0000 so‘m'`; `currentLang='ru'`: `money(68000) === '68\u00a0000 сум'`
  - `index.html` da `fmt(` dan keyin `+ " UZS"` / `+ ' UZS'` keladigan qatorlar faqat ruxsat etilganlar: konvertor (`resStr`, kurs preview), qarzdagi `≈ … UZS`, CSV/PDF. (Regex bilan sanash: ≤ 3.)
- [ ] **Step 2:** `node --test test/webapp-format.test.js` → FAIL (blok yo'q).
- [ ] **Step 3:** Helperlarni yozish (`toLocaleString` ishlatmasdan, regex `\B(?=(\d{3})+(?!\d))`). I18N `uz.currency` → `"so‘m"`. Ko'rinadigan joylarni `money()` ga o'tkazish: budjet (3359, 3511 `curr`), statistika toifalari (3544), oilaviy hamyon (4223–4225, 4238, 4257 meta → `currencyLabel()`), qarz KPI (4556–4562), UZS qarz qatori (4610 da `d.currency === 'UZS'` bo'lsa `money`), to'lov xulosasi (3783, 3789, 4014, 4154), oflayn maslahat matnlari (3195–3222), ulashish matni (3564). Forma yorliqlari `· UZS` → `· so‘m` (646, 659, 920) va toast (2458).
- [ ] **Step 4:** `node --test test/webapp-format.test.js` → PASS; `npm test` → 69+ pass, ≤3 fail.
- [ ] **Step 5:** Commit `Format money consistently in the mini app`.

### Task 2: Belgilar, sozlamalar ro'yxati, sarlavha

**Files:**
- Modify: `index.html` (CSS ~95–96; sozlamalar 736–741; I18N `settings*` uz/ru/en; label yozuvchi ~1789; 10, 512)
- Modify: `test/webapp-format.test.js`

**Interfaces:**
- Consumes: Task 1 dagi test fayli.
- Produces: sozlamalar tugmasi markup'i `<button class="settings-link" id="btn-settings-X"><span class="settings-link-ic">SVG</span><span class="settings-link-label">matn</span><span class="settings-link-chev">›</span></button>`; tarjima kodi `.settings-link-label` ga yozadi.

- [ ] **Step 1: Failing test** (o'sha faylga):
  - `.quick-btn-icon svg` qoidasi `stroke: currentColor` ni o'z ichiga oladi.
  - I18N dagi `settingsTheme|settingsCat|settingsNotif|settingsHelp|…` qiymatlarining hech biri `◐ ▦ ◉ ?` belgilari bilan boshlanmaydi.
  - `index.html` da `id="header-app-name">Xarajat AI<` bor va `<title>Xarajat AI</title>`.
- [ ] **Step 2:** Test → FAIL.
- [ ] **Step 3:** CSS'ga `stroke: currentColor` qo'shish. Sozlamalardagi barcha `btn btn-ghost` tugmalarini (id saqlangan holda) `settings-link` ro'yxatiga aylantirish: 20px chiziqli SVG (tema: oy/quyosh, toifalar: grid, oila: users, bildirishnoma: bell, yordam: help-circle, til: globe), matn chapga, o'ngda `›`, qatorlar orasida 1px ajratgich, yorug'/qorong'i ranglar `var(--…)` orqali. I18N matnlaridan belgilarni olib tashlash (3 til). Tarjima kodi label `span` iga yozadi. Sarlavha va `<title>` `Xarajat AI`.
- [ ] **Step 4:** Test → PASS; `npm test` → ≤3 fail. Playwright: home (qorong'i/yorug'), sozlamalar (uz/ru), budjet, qarzlar skrinshotlari; JS xato yo'q; 4 ta tez-amal belgisi ko'rinadi.
- [ ] **Step 5:** Commit `Fix quick-action icons, tidy settings list and app name`.
