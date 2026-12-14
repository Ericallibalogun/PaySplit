# Deploying PaySplit

One Next.js app on Vercel (screens, server actions and API routes) with Supabase for Postgres and Auth.
Paystack and Dojah run in test/sandbox mode. Without the env vars below the app still deploys and runs
in demo mode on fixture data.

## 1. Supabase
1. Create a project (free tier, region close to Lagos, e.g. eu-west).
2. Project Settings → Database → Connection string:
   - **Transaction pooler** (port 6543) for `DATABASE_URL` on Vercel.
   - **Session pooler** (port 5432) for running migrations from your machine.
3. Run the migrations once from your machine:
   ```bash
   DATABASE_URL="<session pooler url>" npm run db:migrate
   ```
4. Authentication → URL Configuration: Site URL = your Vercel URL; add `<vercel url>/auth/confirm` to
   Redirect URLs (and `http://localhost:3000/auth/confirm` for local work).
5. Authentication → Email Templates:
   - **Confirm signup**: include the code `{{ .Token }}` (the app asks for the 6-digit code).
   - **Reset password**: link to
     `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`.

## 2. Vercel
Import the GitHub repo (framework: Next.js, no build settings to change). Add these environment
variables for Production (and Preview if you want previews to be live):

| Variable | Where it comes from |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API (anon / publishable key) |
| `DATABASE_URL` | Supabase transaction pooler URL (port 6543) |
| `PAYSTACK_SECRET_KEY` | Paystack dashboard → Settings → API Keys (test `sk_test_…`) |
| `PAYSTACK_PREFERRED_BANK` | `test-bank` (default; leave unset) |
| `DOJAH_APP_ID`, `DOJAH_SECRET_KEY` | Dojah dashboard → Developers → sandbox app |
| `DOJAH_BASE_URL` | `https://sandbox.dojah.io` |
| `CRON_SECRET` | any random string, 16+ characters (Vercel sends it to the daily cron) |
| `SWEEP_SECRET` | any random string, 16+ characters |
| `APP_URL` | the Vercel production URL |

`vercel.json` schedules `/api/cron/pay-cycle` daily at 06:00 UTC (07:00 Lagos). Hobby crons run once
a day, within the hour.

## 3. Paystack
Settings → API Keys & Webhooks → Test Webhook URL: `<vercel url>/api/webhooks/paystack`.
Test mode needs no business verification. Dedicated accounts use `preferred_bank: test-bank`.

## 4. Payout sweep (GitHub Actions)
Repo → Settings → Secrets and variables → Actions: add `APP_URL` (Vercel URL) and `SWEEP_SECRET`
(same value as on Vercel). `.github/workflows/sweep.yml` then calls `/api/jobs/sweep` every 15 minutes
to settle payouts whose webhook was missed. Without the secrets it skips.

## 5. Smoke test
1. Sign up, enter the emailed code.
2. KYC: BVN `22222222222` or NIN `70123456789`, then a selfie. The dashboard shows your test-bank account.
3. Add income, a wallet, a beneficiary (Paystack resolves the account name) and a rule.
4. Pay into the virtual account from the Paystack dashboard (Test mode → simulate a transfer to the
   dedicated account). The webhook records the salary and runs the split; beneficiary transfers
   follow.
