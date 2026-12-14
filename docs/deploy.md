# Deploying PaySplit

```
 Browser ──> Vercel: Next.js app (screens, sign-in, KYC, wallets/rules/beneficiaries)
                │  "Run split now" ──HTTPS + user's Supabase token──┐
                │                                                   v
 Paystack ──webhook──────────────────────────────> Railway: backend service (src/backend)
                                                   salary pay-ins, split runs, payouts,
                                                   payout sweep (every 5 min), payday job (hourly)
                \_______________ both use Supabase Postgres + Auth _______________/
```

The frontend and backend share the domain code in `src/server` (one repo, two deploys). Everything
that moves money runs only on Railway. Without env vars the Vercel app runs in demo mode on fixtures.

## 1. Supabase (database + auth)
1. Create a project (free tier, region eu-west is closest to Lagos).
2. Project Settings → Database → Connection string:
   - **Transaction pooler** (port 6543): `DATABASE_URL` for Vercel (serverless).
   - **Session pooler** (port 5432): `DATABASE_URL` for Railway, and for running migrations.
3. Run the migrations once from your machine:
   ```bash
   DATABASE_URL="<session pooler url>" npm run db:migrate
   ```
4. Authentication → URL Configuration: Site URL = the Vercel URL. Add `<vercel url>/auth/confirm`
   and `http://localhost:3000/auth/confirm` to Redirect URLs.
5. Authentication → Email Templates:
   - **Confirm signup**: include the code `{{ .Token }}` (the app asks for the 6-digit code).
   - **Reset password**: link to
     `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`.

## 2. Railway (backend)
New Project → Deploy from GitHub repo → this repo. `railway.json` makes Railway build
`Dockerfile.backend` and health-check `/health`; no settings to change. Then Settings → Networking →
Generate Domain, and add these variables:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Supabase session pooler URL (port 5432) |
| `PAYSTACK_SECRET_KEY` | Paystack test secret key (`sk_test_…`) |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API (used to check user tokens) |
| `BACKEND_SECRET` | a random string, 16+ characters (protects `/jobs/*`) |

Railway sets `PORT` itself. Check `https://<railway domain>/health` returns `{"ok":true}`.

## 3. Vercel (frontend)
Import the GitHub repo (framework Next.js, defaults). Environment variables:

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API |
| `DATABASE_URL` | Supabase transaction pooler URL (port 6543) |
| `PAYSTACK_SECRET_KEY` | same test key (bank list, account-name lookup, opening the virtual account) |
| `DOJAH_APP_ID`, `DOJAH_SECRET_KEY` | Dojah dashboard → sandbox app |
| `DOJAH_BASE_URL` | `https://sandbox.dojah.io` |
| `BACKEND_URL` | the Railway domain, e.g. `https://paysplit-backend.up.railway.app` |
| `APP_URL` | the Vercel production URL |

## 4. Paystack
Settings → API Keys & Webhooks → Test Webhook URL: `https://<railway domain>/webhooks/paystack`.
Test mode needs no business verification. Dedicated accounts use `preferred_bank: test-bank`.

## 5. Run locally
```bash
cp .env.example .env.local      # fill in keys
npm run dev                     # frontend on :3000
npm run backend:dev             # backend on :4000, reads .env.local
```

## 6. Smoke test
1. Sign up and enter the emailed code.
2. KYC: BVN `22222222222` or NIN `70123456789`, then a selfie. The dashboard shows the test-bank account.
3. Add income, a wallet, a beneficiary (Paystack resolves the account name) and a rule.
4. In the Paystack dashboard (test mode), pay into the dedicated account. Railway logs show the
   webhook, the split and the beneficiary transfer; the dashboard updates.
