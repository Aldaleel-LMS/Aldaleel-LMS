import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Portal" });
  return { title: t("admin") };
}

export default async function AdminPage({ params }: PageProps<"/[locale]/admin">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, a, o, common, format, supabase] = await Promise.all([
    getTranslations("Portal"),
    getTranslations("Admin"),
    getTranslations("Ops"),
    getTranslations("Common"),
    getFormatter(),
    createClient(),
  ]);
  const count = (table: "profiles" | "programs" | "courses" | "articles") =>
    supabase.from(table).select("id", { count: "exact", head: true });
  const newCount = (table: "contact_requests" | "registration_requests" | "quotation_requests") =>
    supabase.from(table).select("id", { count: "exact", head: true }).eq("status", "new");
  const [
    users,
    programs,
    courses,
    articles,
    contacts,
    interest,
    quotes,
    audit,
    openGroups,
    pendingPayments,
    pendingEnrollments,
  ] = await Promise.all([
    count("profiles"),
    count("programs"),
    count("courses"),
    count("articles"),
    newCount("contact_requests"),
    newCount("registration_requests"),
    newCount("quotation_requests"),
    supabase
      .from("audit_logs")
      .select("id, action, entity, entity_id, created_at")
      .order("created_at", { ascending: false })
      .limit(10),
    supabase.from("course_groups").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase.from("payments").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("enrollments").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);
  const tiles = [
    { label: t("adminUsers"), value: users.count, href: null },
    { label: a("programs"), value: programs.count, href: "/admin/programs" },
    { label: a("courses"), value: courses.count, href: "/admin/courses" },
    { label: a("articles"), value: articles.count, href: "/admin/articles" },
  ];
  const ops = [
    { label: a("groups"), value: openGroups.count, href: "/admin/groups" },
    {
      label: a("status.pending") + " · " + a("payments"),
      value: pendingPayments.count,
      href: "/admin/payments",
    },
    {
      label: a("status.pending") + " · " + o("enrollments"),
      value: pendingEnrollments.count,
      href: "/admin/groups",
    },
  ];
  const requests = [
    { label: a("requestKinds.contact"), value: contacts.count, kind: "contact" },
    { label: a("requestKinds.registration"), value: interest.count, kind: "registration" },
    { label: a("requestKinds.quotation"), value: quotes.count, kind: "quotation" },
  ];

  return (
    <>
      <h1 className="text-2xl font-bold text-brand">{t("admin")}</h1>
      <section aria-label={a("overviewCatalog")} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-xl border border-line bg-white p-4">
            <span className="text-sm text-muted">{tile.label}</span>
            <div className="font-latin text-2xl font-semibold text-brand">
              {tile.href ? (
                <Link href={tile.href} className="no-underline">
                  {tile.value ?? "—"}
                </Link>
              ) : (
                (tile.value ?? "—")
              )}
            </div>
          </div>
        ))}
      </section>
      <section aria-label={a("overviewOps")} className="flex flex-col gap-2">
        <h2 className="text-lg font-bold text-brand">{a("overviewOps")}</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {ops.map((r) => (
            <Link
              key={r.label}
              href={r.href}
              className="rounded-xl border border-line bg-white p-4 no-underline"
            >
              <span className="text-sm text-muted">{r.label}</span>
              <div className="font-latin text-2xl font-semibold text-brand">{r.value ?? "—"}</div>
            </Link>
          ))}
        </div>
      </section>
      <section aria-label={a("overviewRequests")} className="flex flex-col gap-2">
        <h2 className="text-lg font-bold text-brand">{a("overviewRequests")}</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {requests.map((r) => (
            <Link
              key={r.kind}
              href={`/admin/requests?kind=${r.kind}`}
              className="rounded-xl border border-line bg-white p-4 no-underline"
            >
              <span className="text-sm text-muted">{r.label}</span>
              <div className="font-latin text-2xl font-semibold text-brand">{r.value ?? "—"}</div>
            </Link>
          ))}
        </div>
      </section>
      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-brand">{t("adminAudit")}</h2>
        {audit.data && audit.data.length > 0 ? (
          <ul className="flex flex-col divide-y divide-line text-sm">
            {audit.data.map((row) => (
              <li key={row.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span dir="ltr" className="font-latin">
                  {row.entity} · {row.action} · {row.entity_id}
                </span>
                <time dateTime={row.created_at} className="text-muted">
                  {format.dateTime(new Date(row.created_at), { dateStyle: "medium", timeStyle: "short" })}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState>{common("noContentYet")}</EmptyState>
        )}
      </Card>
    </>
  );
}
