# Supabase Auth settings (dashboard)

These live in the Supabase dashboard, not in migrations.

## URL configuration (Authentication → URL Configuration)

- **Site URL**: the deployed origin, e.g. the temporary Vercel URL
  `https://<project>.vercel.app` (switch to the real domain later).
- **Redirect URLs**: add
  - `http://localhost:3000/auth/confirm`
  - `https://<project>.vercel.app/auth/confirm`
  - `https://*-<team>.vercel.app/auth/confirm` (Vercel preview deployments)

## Email templates (Authentication → Email Templates)

The app's `/auth/confirm` route accepts both the default link (`?code=`) and the
recommended token-hash link. To use the token-hash link, set:

- **Confirm signup**:
  `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/ar/learn`
- **Reset password**:
  `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/ar/auth/reset-password`

Template wording (Arabic and English) is still to be written by the company.

## Recommended

- Keep **Confirm email** on.
- Enable **leaked password protection** (Authentication → Policies) when available on the plan.
- Configure a custom SMTP sender before launch; the built-in sender is rate-limited.

## Vercel environment variables

| Name | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://dztwkupcvjkvaqauvrsx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the `sb_publishable_…` key from Project Settings → API Keys |
| `NEXT_PUBLIC_SITE_URL` | the deployed origin |

No secret keys are needed in phase 1.
