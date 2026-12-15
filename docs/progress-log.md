# Progress log

A dated record of what was built each day of the one-week PaySplit build.

## Wed 9 Dec 2026: plan and skeleton
- Read the brief and the Figma file (web User Flow page; mobile kept as reference).
- Wrote the tech stack and 7-day plan: Next.js on Vercel, Supabase (Postgres + Auth), Drizzle,
  Paystack test mode (dedicated virtual account + Transfers), Dojah sandbox (NIN/BVN + liveness), Brevo email.
- Wrote a Figma design review listing gaps (no type scale, missing error and loading states, copied labels).
- Scaffolded the Next.js 16 app and the folder structure (features, server modules, API routes).

## Wed 9 to Thu 10 Dec 2026: web screens on mock data
- Design tokens from the Figma style guide (brand blue #33A7F5, grays, status colours, Arimo + Inter).
- Built every user screen: sign up, OTP, sign in, password reset, KYC wizard (BVN/NIN, OTP, liveness),
  setup checklist, dashboard, destinations (wallets and beneficiaries), split rules, transactions,
  receipts, statements, notifications, profile and settings.
- Data is read through `src/server/data.ts` and written through server actions, so the backend can
  replace the mock fixtures without touching components. `?demo=empty|new|error` previews each state.
- Empty, loading and error states on every page; lint and production build clean.

## Thu 10 Dec 2026: Figma alignment pass
- Compared Destinations, Split Rules, Transactions and Profile & Setting against Figma and rebuilt them:
  table cards with search, filters and pagination; Transaction Details side sheet; Create Split Rule modal;
  wallet and beneficiary detail layouts; single Profile & Setting page.

## Fri 11 Dec 2026: backend
- Pushed the frontend to GitHub.
- Postgres schema with Drizzle migrations. Money is stored as kobo (bigint) in a double-entry ledger:
  every entry's lines sum to zero, enforced by a deferred database trigger, and lines are append-only.
- Split engine: rules run in priority order; percentages are of gross salary; a rule that doesn't fit is
  skipped, never part-paid; beneficiary payouts need verified KYC. One split per user per month
  (unique key), so webhooks, the cron and the "Run split now" button can't double-split.
- Paystack: signed webhook (HMAC-SHA512) for salary landing in the virtual account, transfers to
  beneficiaries with a state machine (pending, sending, success, failed, reversed) and a sweep for stuck
  payouts. Webhook events are stored once, so replays are ignored.
- Supabase Auth: sign up with email OTP, sign in, password reset, session refresh in `src/proxy.ts`.
- Every screen now reads and writes real data when keys are set, and falls back to demo data otherwise.
- KYC with Dojah: BVN/NIN lookup, then a selfie matched against the ID photo. Only the last 4 digits of
  the ID are stored. On approval the user's Paystack dedicated virtual account is opened.
- 28 tests (unit, plus integration tests against a real Postgres) run in CI.
- Tables on phones: Split Rules, Transactions/activity and Beneficiaries now show one stacked card per
  row below the tablet breakpoint instead of a table that is cut off and scrolls sideways.
- Next: create the Supabase, Paystack and Dojah sandbox accounts, run it end to end, deploy to Vercel.

## Mon 14 Dec 2026: deployment split
- Moved everything that moves money into a separate backend service (`src/backend`, Hono on Node) for
  Railway: Paystack webhook, split runs, payouts, a payout sweep every 5 minutes and an hourly payday
  job (Railway runs these on timers, so no external cron). Built from `Dockerfile.backend`.
- The Next.js app on Vercel keeps the screens, sign-in, KYC and everyday edits. "Run split now" calls
  the backend with the user's Supabase token. The webhook, sweep and cron routes were removed from it.
- Both deploys share the domain code in `src/server` and the Supabase database.
- 32 tests, including the backend's HTTP endpoints (signature check, secret-protected jobs, a signed
  salary webhook through to a sent payout, one manual split per month).
- Deployment guide for Supabase, Railway, Vercel and Paystack in `docs/deploy.md`.
- Database moved to Railway Postgres next to the backend (Railway Pro). The backend applies the
  migrations on start, so a new database is ready on first deploy. Supabase is kept for Auth only.
- Deployed: frontend on Vercel (https://paysplit-two-peach.vercel.app), backend and Postgres on Railway
  (https://backend-production-016a9917.up.railway.app). Demo mode until the Supabase, Paystack and
  Dojah sandbox keys are added.
- KYC provider is now pluggable. Added Youverify (NIN/BVN lookup and selfie match in one call),
  because Dojah's sign-up needs a work email. Dojah still works via `KYC_PROVIDER=dojah`.
- Branded Supabase email templates (`supabase/templates`), served logo at `/email-logo.png`.
- Youverify also needs a company email, so added Didit (accepts a personal email): NIN/BVN database
  validation, passive liveness on the selfie, and a face match against the registry photo when one is
  returned. Didit is now the default KYC provider; 40 tests.
- Paystack hasn't enabled Dedicated NUBAN on the test business yet, so added a test-mode fallback: the
  salary account is tied to the Paystack customer and salary is paid in through Paystack test checkout;
  the same webhook records it and runs the split. 43 tests.

## Tue 15 Dec 2026: live fixes and submission docs
- Didit BVN checks need the selfie in the same request; Nigerian checks need the profile name.
- Fixed a dialog left open in a hidden route that froze the page after KYC.
- Fixed the Paystack key on Vercel and made pasted keys tolerant of stray spaces and quotes.
- README, tool-choice writeup and architecture notes completed for submission.
- Branding polish: the PaySplit logo is now the browser favicon (icon.svg + apple-icon.png), and route loading plus blocking waits (Paystack checkout, opening the salary account, running a split, BVN/NIN check, selfie verification) show a pulsing logo overlay instead of a spinner.
- Fix: adding a beneficiary failed once Vercel had a real Paystack test key, because test keys can only resolve a few real accounts a day. In test mode a failed lookup now falls back to a sandbox name marked (TEST); live keys still require a real match.
- Fix: in setup, the split-rule step listed the just-added beneficiary as "New beneficiary · 0000" (and the wallet as "New wallet"). The forms now hand back what was saved, so the dropdown shows the real name and last 4 digits. Saved data was always correct; only the setup screen's label was wrong.
