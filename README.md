# PaySplit

PaySplit splits a salary automatically. Each user gets a salary account. When salary lands, their split
rules move fixed amounts or percentages into savings wallets and pay out to beneficiaries' bank
accounts; whatever is left stays as spend balance. Built for the Talent Nation Full Stack Engineer
assessment.

- **Live app:** https://paysplit-two-peach.vercel.app
- **Backend service:** https://backend-production-016a9917.up.railway.app (`/health`)
- **Tool choices (required writeup):** [docs/tool-choices.md](docs/tool-choices.md)
- **Architecture:** [docs/architecture.md](docs/architecture.md)
- **Deployment guide:** [docs/deploy.md](docs/deploy.md)
- **Daily progress log:** [docs/progress-log.md](docs/progress-log.md)

## What it does

1. **Sign up** with email and a 6-digit code (Supabase Auth), sign in, reset password.
2. **KYC:** BVN or NIN checked against the Nigerian registry, plus a selfie with passive liveness and a
   face match (Didit sandbox). Only the last 4 digits of the ID are stored.
3. **Salary account:** on approval the user gets a Paystack customer and salary account.
4. **Setup:** income and payday, wallets (savings pockets), beneficiaries (Paystack resolves the account
   name), and split rules in priority order.
5. **Salary arrives** → Paystack webhook → double-entry ledger → split engine → wallet allocations and
   beneficiary transfers (Paystack Transfers) → notifications, transactions and receipts.

## Approach

- **Money is integers.** Amounts are kobo in `bigint`, percentages are basis points. No floats.
- **Double-entry ledger.** Every movement is a journal entry whose lines sum to zero, enforced in code
  and by a deferred Postgres trigger. Lines are append-only. Balances are derived, never stored.
- **Idempotent by design.** Each entry has a unique reference, webhook events are stored once, and a
  split runs once per user per month (unique key plus a row lock), so Paystack retries, double clicks
  and the payday job can overlap safely.
- **Split rules:** run in priority order; a percentage is of gross salary; a rule that doesn't fit is
  skipped, never part-paid; beneficiary rules need verified KYC (checked on the server).
- **Payouts** move forward only (pending → sending → success | failed | reversed). A sweep every
  5 minutes resends stuck payouts with the same reference and reconciles with Paystack; failures and
  reversals return money to the spend balance.
- **Two deploys, one repo.** Vercel serves the Next.js app (screens, sign-in, KYC, everyday edits).
  A separate backend service on Railway owns everything that moves money: the Paystack webhook, split
  runs, payouts, the payout sweep and the payday job. Both share `src/server` and Railway Postgres.
- **Pluggable KYC.** `src/server/kyc/provider.ts` defines lookup + selfie match; Didit (default),
  Youverify and Dojah adapters implement it.

### Paystack test-mode note

Paystack enables Dedicated Virtual Accounts (DVA) per business on request, and it isn't enabled on this
test business yet ("Dedicated NUBAN is not available for your business"). The code requests a real DVA
first. If Paystack refuses in test mode, the user still gets a Paystack customer and a `99…` test
account record, and the dashboard's **Pay in salary (test)** opens Paystack test checkout (card
`4084 0840 8408 4081`, CVV `408`, PIN `0000`, OTP `123456`). Its `charge.success` webhook is matched by
customer code and goes through exactly the same ledger and split path as a DVA transfer.

## Run it locally

Requirements: Node 22, Postgres 16 (local or Railway).

```bash
npm install
cp .env.example .env.local        # add keys; with none set, the app runs on demo data
npm run db:migrate                # needs DATABASE_URL
npm run dev                       # frontend on http://localhost:3000
npm run backend:dev               # backend service on http://localhost:4000 (reads .env.local)
```

Without Supabase and database variables the app runs in **demo mode** on fixtures, so every screen can
be reviewed. Add `?demo=empty|new|error` to a page URL to preview empty, new-user and error states.

## Tests

```bash
npm run lint
npm test          # Vitest: unit + integration against a real Postgres (TEST_DATABASE_URL)
npm run build
```

43 tests cover the allocation engine (including a 5,000-case property test), the ledger invariants,
split idempotency under concurrency, the KYC gate, payout state changes and the sweep, the Paystack
webhook (signature, replays, unknown accounts), each KYC provider adapter, and the backend's HTTP
endpoints. CI (GitHub Actions) runs lint, migrations, tests and build on every push.

## Project layout

```
src/
  app/(auth)/          sign-in, sign-up, verify-otp, forgot/reset password
  app/(app)/           dashboard, kyc, setup, transactions, destination (wallets, beneficiaries),
                       split-rules, notifications, settings, receipts
  app/api/health/kyc   operator check of the KYC provider (secret-protected)
  backend/             Railway service: Hono app, server entry, migrations on start
  components/          design system, layout, empty/loading/error states
  features/<domain>/   server actions, Zod schemas and components per domain
  server/              domain code shared by both deploys
    db/                Drizzle schema and migrations
    ledger/            double-entry posting and balances
    split-engine/      allocation (pure) and runSplit (locking, idempotency)
    payouts/           payout state machine and sweep
    payments/paystack/ customers, DVA, checkout, transfers, webhook
    kyc/               provider interface; Didit, Youverify, Dojah adapters
    jobs/              payday job
  lib/                 money (kobo, bigint), env validation, utils
  proxy.ts             session refresh and sign-in gate
supabase/templates/    branded auth emails
tests/                 unit and integration tests
```

## Design decisions where Figma was unclear

- Web nav says **Destination**; the page is **Destinations** (`/destination`).
- Sign-up asks for a password (Figma had none, but sign-in needs one).
- Create Wallet / Add Beneficiary modals have **Save** and **Create Rule**.
- Split rules are created and edited in a modal on `/split-rules`.
- Transaction rows open a details side sheet; Export goes to a printable receipt.
- Profile & Setting is one page, as in Figma. Notification toggles are per channel.
- The setup checklist has 4 steps; the card/bank linking step is left out because salary arrives in the
  salary account.
- On phones, tables become stacked cards.
- Admin console and Analytics are out of scope for the one-week timebox.
