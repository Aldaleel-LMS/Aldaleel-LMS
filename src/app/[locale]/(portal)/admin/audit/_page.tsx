import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { changedFields, dashboardRange } from "@/lib/admin/dashboard";
import { personName } from "@/lib/admin/ops-queries";
import { requestTime, tripoliDay, TRIPOLI } from "@/lib/trainer/stats";
import { AdminHeader } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";

const ENTITIES = [
  "articles",
  "attendance",
  "course_groups",
  "course_pricing",
  "course_ratings",
  "courses",
  "enrollments",
  "exams",
  "group_materials",
  "group_trainers",
  "issued_certificates",
  "organization_members",
  "organizations",
  "payments",
  "profiles",
  "programs",
  "question_answers",
  "question_bank",
  "quotation_requests",
  "role_permissions",
  "site_settings",
  "trainer_profiles",
  "user_roles",
] as const;
const ACTIONS = ["insert", "update", "delete"] as const;
const PAGE = 50;

type Snapshot = Record<string, unknown> | null;

export default async function Page({ params, searchParams }: PageProps<"/[locale]/admin/audit">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const range = dashboardRange(sp.from, sp.to, tripoliDay(requestTime()));
  const entity = ENTITIES.find((e) => e === sp.entity) ?? null;
  const action = ACTIONS.find((a) => a === sp.action) ?? null;
  const page = Math.max(
    0,
    Math.min(1000, Number.parseInt(typeof sp.page === "string" ? sp.page : "0", 10) || 0),
  );
  const supabase = await createClient();
  // Tripoli is UTC+2 all year.
  let query = supabase
    .from("audit_logs")
    .select("id, actor_id, action, entity, entity_id, before, after, created_at")
    .gte("created_at", `${range.from}T00:00:00+02:00`)
    .lt("created_at", new Date(Date.parse(`${range.to}T00:00:00+02:00`) + 86_400_000).toISOString())
    .order("created_at", { ascending: false })
    .range(page * PAGE, page * PAGE + PAGE);
  if (entity) query = query.eq("entity", entity);
  if (action) query = query.eq("action", action);
  const [t, format, { data }] = await Promise.all([getTranslations("Audit"), getFormatter(), query]);
  const rows = (data ?? []).slice(0, PAGE);
  const more = (data ?? []).length > PAGE;
  const actorIds = [...new Set(rows.map((r) => r.actor_id).filter((v): v is string => !!v))];
  const { data: actors } = actorIds.length
    ? await supabase.from("profiles").select("id, full_name_ar, full_name_en").in("id", actorIds)
    : { data: [] };
  const actorName = new Map((actors ?? []).map((a) => [a.id, personName(a, l)]));
  const query_ = (p: number) => ({
    from: range.from,
    to: range.to,
    ...(entity ? { entity } : {}),
    ...(action ? { action } : {}),
    page: String(p),
  });

  return (
    <>
      <AdminHeader title={t("title")} />
      <p className="text-sm text-muted">{t("intro")}</p>
      <form
        method="get"
        className="grid gap-3 rounded-xl border border-line bg-white p-4 sm:grid-cols-[1fr_1fr_1fr_1fr_auto] sm:items-end"
      >
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">{t("from")}</span>
          <input
            type="date"
            name="from"
            defaultValue={range.from}
            dir="ltr"
            className="min-h-11 rounded-lg border border-line px-3"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">{t("to")}</span>
          <input
            type="date"
            name="to"
            defaultValue={range.to}
            dir="ltr"
            className="min-h-11 rounded-lg border border-line px-3"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">{t("entity")}</span>
          <select
            name="entity"
            defaultValue={entity ?? ""}
            className="min-h-11 rounded-lg border border-line bg-white px-3"
            dir="ltr"
          >
            <option value="">{t("all")}</option>
            {ENTITIES.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">{t("action")}</span>
          <select
            name="action"
            defaultValue={action ?? ""}
            className="min-h-11 rounded-lg border border-line bg-white px-3"
          >
            <option value="">{t("all")}</option>
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {t(`actions.${a}`)}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={buttonStyles.primary}>
          {t("apply")}
        </button>
      </form>

      {rows.length === 0 ? (
        <EmptyState>{t("none")}</EmptyState>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-white">
          {rows.map((r) => {
            const fields = changedFields(r.before as Snapshot, r.after as Snapshot);
            return (
              <li key={r.id} className="flex flex-col gap-1 p-4 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span>
                    <span className="font-semibold">{t(`actions.${r.action as "insert"}`)}</span>{" "}
                    <span dir="ltr" className="font-latin">
                      {r.entity}
                    </span>
                  </span>
                  <time dateTime={r.created_at} className="text-muted">
                    {format.dateTime(new Date(r.created_at), {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: TRIPOLI,
                    })}
                  </time>
                </div>
                <span className="text-muted">
                  {t("by")}: {r.actor_id ? (actorName.get(r.actor_id) ?? t("unnamed")) : t("system")}
                </span>
                {r.action === "update" && fields.length > 0 ? (
                  <span className="text-muted">
                    {t("changed")}:{" "}
                    <span dir="ltr" className="font-latin">
                      {fields.join(", ")}
                    </span>
                  </span>
                ) : null}
                <details>
                  <summary className="cursor-pointer text-brand">{t("details")}</summary>
                  <pre dir="ltr" className="mt-2 max-h-80 overflow-auto rounded-lg bg-canvas p-3 text-xs">
                    {JSON.stringify({ id: r.entity_id, before: r.before, after: r.after }, null, 2)}
                  </pre>
                </details>
              </li>
            );
          })}
        </ul>
      )}
      <nav aria-label={t("pages")} className="flex gap-3">
        {page > 0 ? (
          <Link
            href={{ pathname: "/admin/audit", query: query_(page - 1) }}
            className={buttonStyles.secondary}
          >
            {t("newer")}
          </Link>
        ) : null}
        {more ? (
          <Link
            href={{ pathname: "/admin/audit", query: query_(page + 1) }}
            className={buttonStyles.secondary}
          >
            {t("older")}
          </Link>
        ) : null}
      </nav>
    </>
  );
}
