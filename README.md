# PaySplit

Splits incoming salary automatically into savings wallets and beneficiaries, on every pay cycle.
Built for the Talent Nation Full Stack Engineer assessment.

> Status: web UI built from the Figma "Web App design" page; backend (ledger, split engine, Paystack, Dojah KYC) built and tested. Runs on demo data until the env vars are set.

## Stack

Next.js (App Router, TypeScript, Tailwind) on Vercel · backend service (Hono on Node) and Postgres on
Railway · Supabase Auth · Drizzle ORM · Paystack test mode (dedicated virtual accounts, transfers) ·
Didit (NIN/BVN database check + passive liveness + face match; Youverify and Dojah supported as alternatives) · Vitest.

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

## Deploy

- Live app: https://paysplit-two-peach.vercel.app
- Backend: https://backend-production-016a9917.up.railway.app/health

Frontend on Vercel, backend service (`src/backend`) on Railway, Railway Postgres, Supabase Auth, Paystack test mode, Didit for KYC.
Step by step, including every environment variable: [docs/deploy.md](docs/deploy.md).

## UI status (mock data)

Every screen reads through `src/server/data.ts` and writes through the server actions in
`src/features/<domain>/actions.ts`. Today those use the fixtures in `src/server/mock/fixtures.ts`;
the backend swaps the function bodies without touching components.

Preview other states by adding `?demo=` to a page URL:

| Value | What you see |
| --- | --- |
| `empty` | Signed-up and verified user with no wallets, rules or transactions |
| `new` | Brand-new user (no KYC, no salary account) |
| `error` | Data load fails, shows the error boundary |

Demo inputs that trigger error states: sign in with password `wrong`; OTP `000000`;
BVN, NIN or account numbers starting `000`; sign up with an email starting `taken`.

Design decisions where Figma was unclear (see the design review doc):
- Web nav says **Destination** and the page is **Destinations** (Figma dashboard, transactions and settings frames; only the KYC frames say "My Wallet"). Route is `/destination`.
- Sign-up asks for a password (Figma had none, but sign-in needs one).
- Create Wallet / Add Beneficiary modals have **Save** and **Create Rule** (saves, then opens the Create Split Rule modal with that destination picked). Success messages are specific to what was created.
- Split rules are created and edited in a modal on `/split-rules` (`?new=1`, `?wallet=<id>`, `?beneficiary=<id>` open it). `/split-rules/new` and `/split-rules/<id>` still work as full pages.
- Transaction rows open the Transaction Details side sheet; `/transactions/<id>` is the full page and Export goes to the printable receipt.
- Profile & Setting is one page as in Figma; `/settings/notifications`, `/settings/security` and `/settings/virtual-account` redirect to its sections. Notification toggles are per channel (Push, SMS, Email).
- Wallet accent colour is picked from swatches rather than Figma's dropdown, so all options are visible at once.
- Setup checklist has 4 steps (Income, Wallets, Recipients, Rules). The "Link Account" card/bank step is left out, since salary arrives in the dedicated virtual account.
- Type scale: display 40/48, h1 32/40, h2 24/32, h3 20/28, body 16/24, small 14/20, caption 12/16. Arimo for headings, Inter for UI text.
