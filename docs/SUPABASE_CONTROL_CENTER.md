# Supabase Control Center

Admin > Site content > **SUPABASE** (`/[locale]/admin/settings/supabase/`). An admin-only
dashboard of the live Supabase project's usage, limits, performance, backups and plan.

## How it works

```
Browser (admin session JWT)
  ├─ reads supabase_usage_snapshots / supabase_usage_daily / supabase_monitor_settings (RLS: admin only)
  └─ POST /functions/v1/supabase-usage  ──►  Edge Function (server-side)
                                              ├─ admin_supabase_db_stats()  (Postgres, caller's JWT)
                                              ├─ Supabase Management API    (SUPABASE_MANAGEMENT_TOKEN)
                                              └─ Metrics API (Prometheus)   (same token, or SUPABASE_METRICS_SECRET)
```

- No privileged key ever reaches the browser. The function uses the caller's JWT for the
  database (no service_role key needed) and keeps the Management token as a secret.
- **Caching and rate limiting**: each sync is saved in `supabase_usage_snapshots`. A request
  within 5 minutes of the last sync returns the saved copy; "Refresh now" is allowed once a
  minute. The page refreshes itself every 5 minutes while open and visible. Snapshots older
  than 30 days are pruned.
- **History**: every sync upserts one row per day and metric in `supabase_usage_daily`, and the
  pg_cron job `supabase-usage-daily` (23:55 UTC) records database size, storage and user counts
  even on days nobody opens the page. Charts, trends and the "time until quota" forecast use it.
- **Alerts**: thresholds (default 70, 85, 95, 100 %) are set on the page. Active alerts show on the
  page and as a banner at the top of every Admin page (from the last sync).

## Labels on every figure

| Label | Meaning |
| --- | --- |
| Live | Read now from Postgres or a Supabase API |
| Calculated | Derived from live figures (e.g. MAU from last sign-in times, remaining quota) |
| Estimated | Partial source or projection (egress from log headers, end-of-cycle projections) |
| Published plan | Supabase's public price list, `supabase/functions/_shared/usage-model.ts` (checked 2026-12-06) |
| Entered by admin | Billing-cycle day or plan typed on the page |
| Unavailable | No supported API exposes it; open the Supabase Usage page |

Not available from any public Supabase API, so shown as Unavailable: billed egress totals,
realtime message counts and peak connections, backup size, log query usage. MAU is a lower bound
(Supabase also counts token refreshes). Included quotas are not returned by the API, so they come
from the published price list for the plan the API reports.

The LMS **cannot** change the Supabase subscription. The page links to Billing, Usage, Project
settings, Compute and disk, Backups and Pricing in the Supabase dashboard.

## Setup (owner)

1. Apply the migration `supabase/migrations/20261206200000_supabase_control_center.sql`
   (additive: three tables, two read-only functions, one daily pg_cron job).
2. Deploy the function: `supabase functions deploy supabase-usage`.
3. Set the secret (Supabase > Edge Functions > Secrets, or CLI):
   `supabase secrets set SUPABASE_MANAGEMENT_TOKEN=<token>`
   - A personal access token (Account > Access Tokens) works. A fine-grained token needs read
     access to: organization (`organization_admin_read`), analytics/usage and logs
     (`analytics_usage_read`, logs read), database backups, billing add-ons, Edge Functions,
     and project metadata.
   - Optional: `SUPABASE_METRICS_SECRET=<sb_secret_ key>` reads CPU, memory and disk from the
     Metrics API when no Management token is set.
   - `ALLOWED_ORIGIN` is shared with the other functions (the GitHub Pages origin).
4. Optional on the page: set the billing-cycle day so cycle dates and monthly totals are exact.

Without the token the page still works: database, storage, auth and query statistics are live,
and it says exactly which secret is missing.

## Cost of monitoring

Each sync makes about 10 Management API calls and up to 3 small log queries (today, yesterday
once per day, sources). Supabase bills log queries per GB scanned beyond a 1,000 GB quota; this
project's logs are megabytes per day, so the monitor's own usage is negligible.
