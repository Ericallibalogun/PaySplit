# Supabase email templates

Branded to match the app (logo mark, brand blue #33A7F5, white card on the #FBFDFF canvas, Inter/Arimo
with Arial fallback). Email-safe: tables and inline CSS only. The logo is served by the app at
`/email-logo.png`, so Supabase's Site URL must be the deployed app URL.

Paste each file into Supabase → Authentication → Emails → Templates:

| Template | Subject | File |
| --- | --- | --- |
| Confirm signup | `Your Paysplit verification code` | `confirm-signup.html` |
| Reset password | `Reset your Paysplit password` | `reset-password.html` |

- Confirm signup shows `{{ .Token }}`, the code the app's verify screen asks for. Keep Authentication →
  Providers → Email → Email OTP Length at **6** to match the 6-box input.
- Reset password links to `/auth/confirm?token_hash=…&type=recovery&next=/reset-password`, which verifies
  the token on the server and opens the reset form.
