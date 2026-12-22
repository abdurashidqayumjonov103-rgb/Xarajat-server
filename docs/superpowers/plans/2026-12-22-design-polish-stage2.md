# Dizayn sayqali — 2-bosqich (yangi menyu + ＋ oynasi) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 7 bo'limli pastki menyuni 5 bo'limga tushirish va xarajat/kirim qo'shishni pastdan chiqadigan oynaga ko'chirish (foydalanuvchi tanlagan B maketi).

**Architecture:** `index.html` ichida. Mavjud forma (id lari bilan: `nomi`, `summa`, `tx-currency`, `kategoriya`, `btn-save`) bosh sahifadan `#add-sheet` ichiga ko'chadi, `qosh()` va `setType()` o'zgarmasdan ishlaydi; ustiga segment, toifa chiplari va suzuvchi `#fab-add` qo'shiladi.

**Tech Stack:** vanilla JS/CSS, `node:test`, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-22-design-polish-design.md` (2-bosqich). Maket: B variant — oddiy 5 bo'lim + o'ng pastda suzuvchi «＋ Qo‘shish».

## Global Constraints

- Menyu: Bosh (`home`) · Hisobot (`stats`) · Budjet (`budjet`) · AI (`ai`) · Profil (`settings`).
- PRO → Profil ro'yxatining birinchi qatori; Chek → ＋ oynasidagi tugma (bosh sahifadagi «Skaner» tez amali ham qoladi).
- Barcha matnlar uz/ru/en.
- FAB faqat `home`, `stats`, `budjet` sahifalarida ko'rinadi (AI va formali sahifalarda kiritish maydonini yopmasin).
- `npm test` ≤ 3 fail.

## Review Focus

- Saqlash muvaffaqiyatli → oyna yopiladi; xato (server/validatsiya) → oyna ochiq qoladi, yozilgan ma'lumot yo'qolmaydi.
- Til almashtirilganda va toifa qo'shilganda chiplar yangilanadi; tanlangan toifa saqlanadi.
- Oyna ochiq paytda fon scroll bo'lmaydi; tashqariga bosish / Escape yopadi.
- Yorug' rejimda menyu ham yorug' (hozir `background: rgba(7,19,15,.84)` qattiq yozilgan).
- Kichik ekranda (360×640) oyna to'liq ko'rinadi va scroll bo'ladi.

---

### Task 1: 5 bo'limli menyu va Profil

**Files:** Modify `index.html` (nav markup, `sahifa()` activeNav, I18N `navStat`/`navSettings`, nav i18n yozuvchi, `.bottom-nav` ranglari, sozlamalar ro'yxati); Test `test/webapp-nav.test.js`.

**Interfaces:** Produces: `settings-link` qatori `id="btn-settings-pro"` (I18N `settingsPro`: "PRO obuna" / "PRO подписка" / "PRO plan"); `.nav-btn` 5 ta.

- [ ] Failing test: `.bottom-nav` ichida aniq 5 ta `nav-btn`, `data-page` tartibi `home,stats,budjet,ai,settings`; `navStat` = Hisobot/Отчёты/Reports, `navSettings` = Profil/Профиль/Profile; `btn-settings-pro` bor; `body:not(.dark) .bottom-nav` qoidasi bor. (`webapp-format.test.js` dagi settings-link soni 9 ga yangilanadi.)
- [ ] Run → FAIL. Implement. `activeNav`: `chek`→`home`, `pro` va eski ro'yxat→`settings`. Run → PASS. Commit.

### Task 2: Suzuvchi tugma va qo'shish oynasi

**Files:** Modify `index.html`; Test `test/webapp-nav.test.js`.

**Interfaces:** Produces: `openAddSheet(type?)`, `closeAddSheet()`, `renderCategoryChips()`; `#fab-add`, `#add-sheet`, `#seg-expense`, `#seg-income`, `#category-chips`. `quickAdd(type)` → `openAddSheet(type)`.

- [ ] Failing test: `#add-sheet` markup ichida `nomi`, `summa`, `tx-currency`, `kategoriya`, `btn-save` id lari bor va `#page-home` ichida yo'q; `fab-add` bor; uchala funksiya aniqlangan; I18N `addButton`, `scanReceipt`, `voiceAdd` uz/ru/en da bor.
- [ ] Run → FAIL. Implement (maketdagi ko'rinish: tutqich, segment, katta summa, chiplar, Saqlash, Chekni skanerlash / Ovoz bilan). `qosh()` muvaffaqiyatda `closeAddSheet()` chaqiradi. Run → PASS.
- [ ] Playwright: ochish → summa+nom+chip → saqlash → ro'yxatda paydo bo'ladi va oyna yopiladi; bo'sh summa → oyna ochiq; Escape/fon bosish yopadi; 360×640; qorong'i/yorug'; JS xato yo'q. Commit.
