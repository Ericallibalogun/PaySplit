# PaySplit

Splits incoming salary automatically into savings wallets and beneficiaries, on every pay cycle.
Built for the Talent Nation Full Stack Engineer assessment.

> Status: project skeleton. Setup, run instructions and approach overview will be filled in as features land.

## Stack

Next.js (App Router, TypeScript, Tailwind) on Vercel · Supabase Postgres + Auth · Drizzle ORM ·
Paystack test mode (dedicated virtual accounts, transfers) · Dojah sandbox (NIN/BVN + liveness) · Brevo email.

## Folder structure

```
src/
  app/
    (auth)/            sign-in, sign-up, verify-otp, forgot/reset password
    (app)/             signed-in pages: dashboard, kyc, setup, transactions,
                       destination (wallets, beneficiaries), split-rules,
                       notifications, settings, receipts, statements
    api/
      webhooks/        paystack, dojah
      cron/pay-cycle   Vercel daily cron
      jobs/sweep       payout retry sweep (GitHub Actions, every 15 min)
      statements       statement export
  components/          ui (design system), layout, feedback (empty/loading/error)
  features/<domain>/   server actions, Zod schemas and components per domain
  server/              server-only code
    db/                Drizzle client, schema, migrations
    ledger/            double-entry posting and balances
    split-engine/      allocation (pure) and runSplit (locking, idempotency)
    payments/paystack/ DVA, transfers, webhook handling
    kyc/ email/ notifications/ auth/ jobs/
  lib/                 money (kobo, bigint), env validation, utils
  proxy.ts             auth gate (Next 16 replacement for middleware)
tests/                 unit (Vitest), e2e (Playwright)
docs/                  architecture, tool-choice writeup
.github/workflows/     CI, payout sweep
```

## Local setup

```bash
cp .env.example .env.local   # fill in sandbox keys
npm install
npm run dev
```
