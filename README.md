# SmartSpend

**SmartSpend** is a student-focused, AI-powered personal finance assistant built for **MLH Hackdays 3.0**.

> **Status:** Phase 2 (Supabase Authentication, PostgreSQL Schema, Expense CRUD, Monthly Budgets, Commitments, and Safe-to-Spend Logic Implemented) — Gemini AI parsing and voice transcription remain deferred to Phase 3.

## Problem Statement

Students frequently struggle to track day-to-day spending across informal transactions, mixed English/Hinglish expense notes, and recurring fixed commitments (rent, mess/subscriptions, fees), making it hard to know how much money is genuinely safe to spend before the end of the month.

## Objective

Build a minimal, mobile-first, responsive web application that gives students clear Safe-to-Spend visibility, fast manual and natural-language expense entry, structured monthly budgets, and a strictly scoped Gemini financial assistant grounded in verified user data.

## Planned Technology Stack

- **Framework:** Next.js App Router via [vinext](https://vinext.dev/) (React 19, TypeScript, Tailwind CSS)
- **Deployment Target:** Cloudflare Workers (`cf` CLI + `cloudflare.config.ts` + `@cloudflare/vite-plugin`)
- **Database & Auth:** Supabase PostgreSQL + Supabase Auth (`@supabase/ssr`, `@supabase/supabase-js`)
- **AI Provider (Future Phase 3):** Google Gemini Developer API (server-side only)

## Local Setup (Phase 0)

Prerequisites: Node.js `>=22.23.0` (or `24.x` / `26.x`), `npm`, and `cf` CLI.

```bash
npm install
cp .env.example .env.local   # populate only when future integration phases begin
npm run typecheck
npm run check
npm run test
npm run build
npm run dev
```

Repository safety check (verifies Git exclusions and staged files before committing):

```bash
npm run check:repo
```

## Environment Variable Names

See [`.env.example`](.env.example) for the sanitized contract (no secret values are stored in the repository):

- `GEMINI_API_KEY` (server-side only)
- `GEMINI_MODEL` (server-side only)
- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
