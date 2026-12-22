# Dizayn sayqali — 4-bosqich (qolgan sahifalar, yorug' rejim, tarjima) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hisobot, Budjet, AI, Profil, PRO, Qarzlar, Oila, Bildirishnoma, Yordam va Skaner sahifalari bir xil uslubda, yorug' rejimda o'qiladi va ru/en tilida to'liq tarjima qilinadi.

**Architecture:** `PHRASES` lug'ati (kalit — o'zbekcha matn) va `tr()`; matn tugunlarini `translateTree()` o'giradi, yangi chizilgan bloklarni `MutationObserver` ushlaydi. Foydalanuvchi yozgan matn va admin sahifasi tegilmaydi.

**Spec:** `docs/superpowers/specs/2026-12-22-design-polish-design.md` (4-bosqich).

## Review Focus

- Foydalanuvchi matni (nom, izoh, shaxs, oila nomi, AI suhbati) hech qachon tarjima qilinmaydi.
- uz→ru→en→uz qaytishda asl matn tiklanadi; observer cheksiz aylanmaydi.
- Toifa qiymati (`value`, saqlanadigan `kategoriya`) o'zbekcha qoladi, faqat ko'rinishi o'giriladi.
- PRO, family, payment holatlari yorug' rejimda o'qiladi (kontrast ≥ 4.5).
- Admin sahifasi va oqimlari o'zgarmaydi.

### Task 1: Tarjima lug'ati — `tr`, `translateTree`; Task 2: ranglar, sarlavhalar, orqaga tugmasi

- [ ] Failing tests (`test/webapp-i18n.test.js`) → implement → PASS → Playwright (3 til, 2 mavzu) → commit.
