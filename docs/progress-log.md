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

## Fri 11 Dec 2026: backend starts
- Pushed the frontend to GitHub.
- Next: database schema and migrations, double-entry ledger, split engine with tests.
