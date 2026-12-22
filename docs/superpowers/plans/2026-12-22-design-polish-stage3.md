# Dizayn sayqali — 3-bosqich (bosh sahifa) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bosh sahifada faqat balans (ichida oylik budjet) va kunlarga bo'lingan so'nggi operatsiyalar qoladi (tanlangan B maketi).

**Architecture:** `index.html`. Sof `groupByDay()` bloki testlanadi; to'liq ro'yxat (filtr, o'chirish) yangi `#page-ops` ga, `dashboard-grid` `#page-stats` ga ko'chadi.

**Tech Stack:** vanilla JS/CSS, `node:test`, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-22-design-polish-design.md` (3-bosqich).

## Global Constraints

- Hech qaysi funksiya yo'qolmaydi: Qarzlar, Oila, Kurs → Profil; Skaner → ＋ oynasi; grafik va toifalar → Hisobot.
- Matnlar uz/ru/en. Bosh sahifada ko'pi bilan 8 operatsiya; kun jami to'liq kun bo'yicha.

## Review Focus

- Kun chegarasi mahalliy vaqt bo'yicha; tartibsiz, sanasi buzuq yozuvlar yo'qolmaydi.
- Budjet yo'q / oshib ketgan / 0 xarajat.
- Bo'sh ro'yxat; uzun nom va katta summa 360px da sig'adi.
- Ko'chirilgan bloklarning tarjimasi (selektorlar) ishlaydi.
- Qarz filtri va operatsiya filtri bir-birining tanlovini buzmaydi.

### Task 1: Bosh sahifa, Operatsiyalar sahifasi, ko'chirishlar

**Files:** Modify `index.html`; Test `test/webapp-home.test.js`, `test/webapp-format.test.js`.

**Interfaces:** `groupByDay(list, now, lang, limit) -> [{label, total, items}]`; `renderHomeOps(list)`; `renderHeroBudget(spent, limit)`; `monthSpent(list)`; `#page-ops`, `#home-ops`, `#hero-budget`, `#btn-settings-rates`.

- [ ] Failing tests → implement → PASS → Playwright (uz/ru, light/dark, 360px) → commit.
