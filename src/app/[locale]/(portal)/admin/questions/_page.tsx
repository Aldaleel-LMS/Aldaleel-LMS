import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { QUESTION_STATUSES } from "@/lib/validation/exams";
import { AdminHeader, StatusBadge, Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { BulkApproveQuestions } from "@/components/admin/bulk-approve";
import { canApprove } from "@/lib/exams/bank-picker";
import { CertificationBadge } from "@/components/content/certification-badge";

export default async function QuestionsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/questions">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const status = QUESTION_STATUSES.find((s) => s === sp.status);
  const track = typeof sp.track === "string" && /^[A-Za-z0-9-]{1,40}$/.test(sp.track) ? sp.track : undefined;
  const [t, s, supabase] = await Promise.all([
    getTranslations("Exams"),
    getTranslations("Admin.status"),
    createClient(),
  ]);
  let q = supabase
    .from("question_bank")
    .select("id, stem_ar, stem_en, status, certification_code, domain, question_answers(is_correct)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (status) q = q.eq("status", status);
  if (track) q = q.eq("certification_code", track);
  const [{ data }, { data: certs }] = await Promise.all([
    q,
    supabase.from("professional_certifications").select("code").order("sort_order"),
  ]);
  const rows = data ?? [];
  const pending = rows.filter((r) => r.status === "draft" || r.status === "review");
  const approvable = pending.filter((r) => canApprove(r.question_answers)).map((r) => r.id);
  const chip = (href: string, label: string, active: boolean) => (
    <Link
      key={href}
      href={href}
      aria-current={active ? "true" : undefined}
      className={`rounded-full border px-3 py-1 text-sm no-underline ${
        active ? "border-brand bg-brand text-white hover:text-white" : "border-line bg-white text-brand"
      }`}
    >
      {label}
    </Link>
  );
  const qs = (next: { status?: string; track?: string }) => {
    const p = new URLSearchParams();
    if (next.status) p.set("status", next.status);
    if (next.track) p.set("track", next.track);
    const str = p.toString();
    return `/admin/questions${str ? `?${str}` : ""}`;
  };

  return (
    <>
      <AdminHeader
        title={t("questionBank")}
        action={{ href: "/admin/questions/new", label: t("newQuestion") }}
      />
      <p className="text-sm text-muted">{t("bankNote")}</p>
      <p className="text-sm">
        <Link href="/admin/questions/transfer">{t("importExport")}</Link>
      </p>
      <div className="flex flex-wrap gap-2">
        {chip(qs({ track }), t("all"), !status)}
        {QUESTION_STATUSES.map((x) => chip(qs({ status: x, track }), s(x), status === x))}
      </div>
      {(certs ?? []).length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {chip(qs({ status }), t("allTracks"), !track)}
          {(certs ?? []).map((c) => chip(qs({ status, track: c.code }), c.code, track === c.code))}
        </div>
      ) : null}
      <BulkApproveQuestions ids={approvable} incomplete={pending.length - approvable.length} />
      {rows.length === 0 ? (
        <EmptyState>{t("noQuestions")}</EmptyState>
      ) : (
        <Table head={[t("fields.stem"), t("fields.certification"), t("fields.answers"), t("fields.status")]}>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="max-w-md px-4 py-3">
                <Link href={`/admin/questions/edit?id=${r.id}`} className="line-clamp-2">
                  {pick(r, "stem", l)}
                </Link>
              </td>
              <td className="px-4 py-3 font-latin text-muted">
                <span className="flex items-center gap-2">
                  <CertificationBadge code={r.certification_code} size={32} />
                  {[r.certification_code, r.domain].filter(Boolean).join(" · ") || "—"}
                </span>
              </td>
              <td className="px-4 py-3 font-latin">{r.question_answers.length}</td>
              <td className="px-4 py-3">
                <StatusBadge status={r.status} />
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
