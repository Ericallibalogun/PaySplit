# Architecture

```
 Browser ──> Vercel: Next.js app ─────────────┐
   │          screens, sign-in (Supabase),    │  "Run split now"
   │          KYC (Didit), wallets, rules,    │  (user's Supabase token)
   │          beneficiaries (Paystack resolve)│
   │                                          v
 Paystack ──signed webhook──────────> Railway: backend service (Hono)
                                       pay-in → ledger → split → payouts
                                       sweep every 5 min, payday job hourly
              \_________ both read/write Railway Postgres _________/
```

## Money flow

1. Salary arrives (Paystack `charge.success`, from the dedicated account or test checkout).
2. The backend verifies the signature, stores the event once, and posts a `pay_in` entry:
   external → user's collection account.
3. If auto-split is on (default), `runSplit` takes a row lock on the collection account and checks the
   unique (user, month) key, then allocates rules in priority order:
   - wallet rule: collection → wallet account;
   - beneficiary rule: collection → payouts-in-flight, plus a `payouts` row.
4. Pending payouts are sent with Paystack Transfers using a deterministic reference.
5. `transfer.success` settles in-flight → external; `transfer.failed`/`reversed` returns the money to
   the collection (spend) balance. The sweep reconciles anything stuck in `sending`.

## Ledger rules

- Every entry's lines sum to zero (checked in code and by a deferred constraint trigger).
- Lines are append-only (update trigger raises).
- Entry `reference` is unique, so reposting is a no-op.
- Balances are sums of lines; nothing caches a balance.

## Security

- Webhook: HMAC-SHA512 of the raw body with the Paystack secret, constant-time compare; unsigned
  requests get 401, and 503 until the key is configured.
- Backend jobs are protected by a shared secret; manual splits need a valid Supabase access token.
- Every query is scoped to the verified user id; KYC gate for beneficiary payouts is enforced on the
  server.
- Only the last 4 digits of NIN/BVN are stored. Keys live only in host dashboards.
