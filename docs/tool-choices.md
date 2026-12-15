# Tool choices

Constraints from the brief: one week, free tools only, real sandboxes for KYC (Nigerian NIN/BVN plus
liveness) and payments (a dedicated virtual account), a free host, and a web app that matches the Figma.
The guiding rule was **a smaller slice that is correct with money** over a large one that isn't.

## Language and framework

| Choice | Why | Alternatives considered |
| --- | --- | --- |
| **TypeScript** everywhere | One language across UI, server and tests; types catch kobo/naira and nullability mistakes at build time. | Separate Go or Python backend: more ceremony for a one-week build. |
| **Next.js 16 (App Router), React 19** | Server Components and Server Actions let screens read and write data without a hand-written API layer, so the UI could be built on fixtures first and switched to real data function by function. Cache Components and streaming give fast first loads. | Vite SPA + separate API: more glue code and auth handling. |
| **Tailwind CSS 4** | Design tokens from the Figma style guide (brand blue `#33A7F5`, greys, type scale) live in one CSS file; fast to match pixel-level designs. | CSS modules: slower to iterate. |
| **Zod 4** | One schema validates each form on the client and again on the server. | Hand-written checks. |
| **Hono on Node** (backend service) | Tiny, fast HTTP framework with web-standard `Request`/`Response`, so the same domain code runs in Next.js and in the backend, and routes are testable in-process with `app.request()`. | Express: older API, no web-standard request objects. |
| **lucide-react** | Consistent, tree-shakeable icon set close to the Figma icons. | |

## Data

| Choice | Why |
| --- | --- |
| **PostgreSQL** (Railway) | Transactions, row locks (`FOR UPDATE`), unique keys and deferred constraint triggers are exactly what a ledger needs: the "lines sum to zero" rule and append-only lines are enforced by the database, not only by code. |
| **Drizzle ORM + postgres.js** | SQL-shaped, typed queries; schema and migrations in TypeScript; no heavy runtime. Custom SQL migrations hold the ledger triggers. The backend applies migrations on start, so a fresh database is ready on first deploy. |
| **Integers for money** | Kobo in `bigint`, percentages in basis points. No floating-point rounding anywhere in the money path. |

## Hosting

| Choice | Why |
| --- | --- |
| **Vercel (Hobby)** for the Next.js app | Free, zero-config for Next.js, preview deploys, edge network. |
| **Railway** for the backend service and Postgres | Money movement needs a long-running process: an always-on webhook receiver, a payout sweep every 5 minutes and an hourly payday job. Vercel Hobby only allows a once-a-day cron and serverless functions. Railway (Eric's Pro plan) runs the backend as a container (`Dockerfile.backend`) with in-process timers, and hosts Postgres next to it on the private network. |
| **One repo, two deploys** | The Next.js app and the backend share `src/server` (ledger, split engine, Paystack, KYC), so there is one implementation of every money rule. Only the backend receives Paystack webhooks or moves money; the web app asks it to run a split with the user's Supabase token. |

## Auth

**Supabase Auth** (free tier) provides email sign-up with a 6-digit code, sessions in cookies
(`@supabase/ssr`), password reset and email delivery, with branded templates in `supabase/templates`.
Building this in-house would have cost a day and added risk. Only Auth is used; the data lives in
Railway Postgres, and every query is scoped to the verified Supabase user id.

## Payments: Paystack (test mode)

- **Why Paystack:** the most widely used Nigerian gateway, free test mode, and it has every piece the
  brief asks for in one API: customers, **Dedicated Virtual Accounts** for salary pay-ins, **Transfers**
  for beneficiary payouts, account-name resolution and signed webhooks.
- **How it is used:** webhook signatures are verified with HMAC-SHA512 over the raw body; every event is
  stored once and handlers are idempotent, so retries are safe. Transfers use a deterministic reference
  per payout, so a resend can never pay twice.
- **The DVA gap and the fallback:** Paystack enables Dedicated Virtual Accounts per business on request,
  even in test mode, and it wasn't enabled for this account in time ("Dedicated NUBAN is not available
  for your business"). The app still asks for a real DVA first. When Paystack refuses in test mode, it
  creates the Paystack customer and a clearly labelled `99…` test account, and the dashboard's
  **Pay in salary (test)** opens **Paystack test checkout**. That payment's `charge.success` webhook is
  matched by customer code and follows exactly the same ledger and split path a DVA transfer would. Once
  Paystack enables DVA, new users get a real account number with no code change.

## KYC: Didit (sandbox)

- **Requirement:** NIN/BVN against the Nigerian registry plus liveness.
- **Order of attempts:** **Dojah** was the first choice (Nigeria-focused, good docs) and an adapter was
  built, but its sign-up requires a company email. **Youverify** was next (NIN/BVN with selfie match in
  one call); an adapter was built, but it also refused a personal email. **Smile ID** needs a sales call.
  **Didit** accepted a personal email and opens a sandbox instantly.
- **What Didit does here:** Database Validation checks the NIN or BVN with the user's name (Didit's BVN
  service also requires the selfie in the same request), **Passive Liveness** checks the selfie is a
  live person, and **Face Match** compares the selfie with the registry photo when one is returned.
- **Design:** `src/server/kyc/provider.ts` defines two calls (look up an ID, match a selfie). Didit,
  Youverify and Dojah all implement it; `KYC_PROVIDER` picks one, otherwise the first with keys set.
  Switching provider is a configuration change, not a rewrite.
- **Privacy:** only the last 4 digits of the ID and the provider outcome are stored.
- **Sandbox caveat:** Didit sandbox keys return a fixed "approved" result, so any 11-digit number passes
  in the demo; a live key does real registry and face checks with the same code.

## Quality and delivery

| Choice | Why |
| --- | --- |
| **Vitest** | Fast, TypeScript-native. Integration tests run against a real Postgres, because ledger rules, locks and triggers can't be trusted to mocks. 43 tests, including a 5,000-case property test of the allocation engine and concurrency tests for split idempotency. |
| **ESLint** | Next.js rules plus React hooks rules. |
| **GitHub Actions** | CI on every push: lint, migrations against a Postgres service, tests, production build. |
| **Git history + progress log** | Work was pushed daily with a dated entry in `docs/progress-log.md`, so the history shows how the build progressed. |
| **Figma** | The web "User Flow" frames are the source of truth; gaps are listed in the README. |
