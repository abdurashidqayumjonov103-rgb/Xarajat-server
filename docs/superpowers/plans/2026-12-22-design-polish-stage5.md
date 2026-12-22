# Dizayn sayqali — 5-bosqich (sayqal) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Raqamlar sanab chiqadi, yuklanishda skelet ko'rinadi, tugmalar Telegram ichida yengil tebranadi, kontrast 4.5 dan past matn qolmaydi.

**Architecture:** `countTo(el, value, render)` va `haptic(kind)` bitta `motion` blokida; skelet `yangila()` ichida faqat `accountSyncState === "loading"` va ro'yxat bo'sh bo'lganda chiqadi.

**Spec:** `docs/superpowers/specs/2026-12-22-design-polish-design.md` (5-bosqich).

## Review Focus

- Raqam animatsiyasi har doim aniq oxirgi qiymatda tugaydi (fon rejimi, tez ketma-ket yangilanish, til almashishi).
- Skelet hech qachon qotib qolmaydi: xato, timeout, mehmon rejimi.
- Eski Telegram (6.0) va oddiy brauzerda tebranish xato bermaydi.
- `prefers-reduced-motion` da animatsiya yo'q.

- [ ] Failing tests (`test/webapp-motion.test.js`) → implement → PASS → Playwright → commit.
