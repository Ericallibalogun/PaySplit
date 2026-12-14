# Deploying PaySplit

Live (Dec 2026): frontend https://paysplit-two-peach.vercel.app · backend
https://backend-production-016a9917.up.railway.app (`/health`).

```
 Browser ──> Vercel: Next.js app (screens, sign-in, KYC, wallets/rules/beneficiaries)
                │  "Run split now" ──HTTPS + user's Supabase token──┐
                │                                                   v
 Paystack ──webhook──────────────────────────────> Railway: backend service (src/backend)
                                                   salary pay-ins, split runs, payouts,
                                                   payout sweep (every 5 min), payday job (hourly)
                \______________ both use Railway Postgres ______________/
                 Supabase is used for Auth only (sign-up codes, sessions, password reset)
```

The frontend and backend share the domain code in `src/server` (one repo, two deploys). Everything
that moves money runs only on Railway. Without env vars the Vercel app runs in demo mode on fixtures.

## 1. Supabase (Auth only)
1. Create a project (free tier). Its database is not used; only Authentication.
2. Authentication → URL Configuration: Site URL = the Vercel URL. Add `<vercel url>/auth/confirm`
   and `http://localhost:3000/auth/confirm` to Redirect URLs.
3. Authentication → Email Templates:
   - **Confirm signup**: include the code `{{ .Token }}` (the app asks for the 6-digit code).
   - **Reset password**: link to
     `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`.
4. Project Settings → API: copy the Project URL and the anon (publishable) key for steps 2 and 3.

## 2. Railway (database + backend)
1. New Project → **Database → PostgreSQL**.
2. In the same project: **New → GitHub Repo** → this repo (or `railway up --service backend` from a
   clone). Add the variable `RAILWAY_DOCKERFILE_PATH=Dockerfile.backend` so Railway builds the
   backend image rather than the Next.js app. (`railway.json` says the same, but Railway did not
   apply it to a CLI-created service.)
3. Backend service → Variables:

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (Railway's private network) |
   | `PAYSTACK_SECRET_KEY` | Paystack test secret key (`sk_test_…`) |
   | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | from Supabase (used to check user tokens) |
   | `BACKEND_SECRET` | a random string, 16+ characters (protects `/jobs/*`) |

4. Settings → Networking → **Generate Domain**. Railway sets `PORT` itself.
   Postgres → Settings → Networking: enable the **TCP proxy** so Vercel can reach the database.
5. On start the backend applies the database migrations (set `RUN_MIGRATIONS=false` to skip), so
   the empty Postgres is ready on the first deploy. Check `https://<railway domain>/health`
   returns `{"ok":true}` and the logs say `migrations up to date`.
6. Postgres service → Variables: copy `DATABASE_PUBLIC_URL` for Vercel (step 3) and for local work.

## 3. Vercel (frontend)
Import the GitHub repo and make sure Framework Preset is **Next.js** (`vercel link` may rewrite
`vercel.json` to a "services" setup; keep the repo's version). Environment variables:

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API |
| `DATABASE_URL` | Railway Postgres `DATABASE_PUBLIC_URL` |
| `PAYSTACK_SECRET_KEY` | same test key (bank list, account-name lookup, opening the virtual account) |
| `DIDIT_API_KEY` | Didit console (business.didit.me) → your application → API key. Used for KYC |
| `YOUVERIFY_SECRET_KEY` | optional alternative: Youverify workspace (cowork.youverify.co) → sandbox API key. Base URL defaults to `https://api.sandbox.youverify.co` |
| `DOJAH_APP_ID`, `DOJAH_SECRET_KEY` | optional alternative KYC provider (Dojah sign-up needs a work email) |
| `KYC_PROVIDER` | optional: `didit`, `youverify` or `dojah`; by default the first provider with keys set (in that order) |
| `BACKEND_URL` | the Railway domain, e.g. `https://paysplit-backend.up.railway.app` |
| `APP_URL` | the Vercel production URL |

## 4. Paystack
Settings → API Keys & Webhooks → Test Webhook URL: `https://<railway domain>/webhooks/paystack`.
Dedicated accounts use `preferred_bank: test-bank`, but Paystack enables Dedicated NUBAN per business
on request. Until it does (HTTP 403 "Dedicated NUBAN is not available for your business"), test mode
falls back: KYC still creates the Paystack customer and a `99…` test account record, and the dashboard's
**Pay in salary (test)** opens Paystack test checkout (card 4084 0840 8408 4081, CVV 408, PIN 0000,
OTP 123456). Its `charge.success` webhook is matched by customer code and runs the split exactly like a
transfer into the dedicated account. `PAYSTACK_DVA=off` forces this mode.

## 5. Run locally
```bash
cp .env.example .env.local      # fill in keys
npm run dev                     # frontend on :3000
npm run backend:dev             # backend on :4000, reads .env.local
```

## 6. Smoke test
1. Sign up and enter the emailed code.
2. KYC: any 11-digit BVN or NIN with a Didit sandbox key (it returns a fixed match), then a selfie. The dashboard shows the test-bank account.
3. Add income, a wallet, a beneficiary (Paystack resolves the account name) and a rule.
4. In the Paystack dashboard (test mode), pay into the dedicated account. Railway logs show the
   webhook, the split and the beneficiary transfer; the dashboard updates.
