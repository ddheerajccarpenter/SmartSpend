# SmartSpend

**SmartSpend** is a student-focused, AI-assisted personal finance web application built for **MLH Hackdays 3.0** and deployed on **Cloudflare Workers**.

## Problem Statement

Students frequently struggle to track day-to-day spending across informal transactions, mixed English/Hindi/Hinglish expense notes, and recurring fixed commitments (rent, mess/subscriptions, fees), making it hard to know how much money is genuinely safe to spend before the end of the month.

## Objective

Provide a minimal, mobile-first web application that gives students clear **Safe-to-Spend** visibility, fast typed and voice natural-language expense capture, structured monthly budgets with atomic commitment accounting, and a strictly scoped **Gemini** financial assistant grounded in verified user data.

## Key Features & Gemini Integration

- **Natural-Language & Multi-Expense Entry (`/api/expenses/quick`, `/api/expenses/interpret`)**: Enter English, Hindi, or Hinglish phrases like `"₹84 bus and ₹45 cab"` or `"Maine kal 150 ka khana khaya"` and persist validated multi-item batches atomically with idempotency keys and 1-tap `Undo`.
- **Voice-to-Expense Pipeline (`/api/ai/transcribe`)**: Record up to 30 seconds in the browser (`MediaRecorder`), transcribe spoken English/Hindi/Hinglish via server-side Gemini multimodal audio input, and automatically extract and save structured expenses.
- **Grounded Spending Insights & `Ask SmartSpend` (`/api/ai/insights`)**: Generates monthly observations and answers budget questions strictly from anonymized, aggregated user data with out-of-scope refusal.
- **Safe-to-Spend & Reserved Commitments**: Integer-paise PostgreSQL accounting (`pay_commitment`, `unpay_commitment`) ensures fixed monthly obligations never double-count.
- **Dedicated Phone & Desktop Interfaces**: Sketch-aligned minimal black-and-white Material Design 3 UI with route-matched shimmer skeletons, tactile micro-interactions, snap-bump mobile navigation, and Light/Dark/System themes.
- **Strict Per-User Isolation**: Supabase Auth + PostgreSQL Row-Level Security (`auth.uid() = user_id`) on every user-owned table.

## Technology Stack

- **Framework:** Next.js App Router via [vinext](https://vinext.dev/) (React 19, TypeScript `strict: true`, Tailwind CSS v4)
- **Deployment Target:** Cloudflare Workers (`cf` CLI + `cloudflare.config.ts` + `@cloudflare/vite-plugin`)
- **Database & Auth:** Supabase PostgreSQL + Supabase Auth (`@supabase/ssr`, `@supabase/supabase-js`)
- **AI Provider:** Google Gemini Developer API (server-side only, structured JSON schemas + Zod validation + deterministic fallback)

## Project Structure

- `app/` — App Router pages, route `loading.tsx` skeletons, and authenticated API handlers (`app/api/*`)
- `components/` — Dedicated `mobile/*`, `desktop/*`, `expense/*`, `financial/*`, `ai/*`, `navigation/*`, and `ui/*` components
- `lib/` — Domain-separated `finance/*`, `gemini/*`, and `supabase/*` modules
- `test/` — Vitest unit and route integration tests

## Local Setup

Prerequisites: Node.js `>=22.23.0` (or `24.x` / `26.x`), `npm`, and `cf` CLI.

```bash
npm install
cp .env.example .env.local   # populate local credentials (never commit secrets)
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

- `GEMINI_API_KEY` (server-side secret)
- `GEMINI_MODEL` (server-side secret)
- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
