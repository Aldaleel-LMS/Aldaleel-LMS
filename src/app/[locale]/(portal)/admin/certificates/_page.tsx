import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { CertificateSettings } from "@/components/admin/certificate-settings";
import { CertificateTabs } from "@/components/admin/certificate-tabs";
import { EligibleList } from "@/components/admin/eligible-list";
import type { Design } from "@/lib/certificates/design";
import { CertificateRegistry } from "@/components/admin/certificate-registry";
import { IssueForm, ReplaceForm, RevokeForm } from "@/components/admin/certificate-forms";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { formatCode } from "@/lib/certificates/code";
import { pick } from "@/lib/i18n/pick";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/certificates">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Certificates" });
  return { title: t("title") };
}

/** Every trainee with an open or completed course, and the certificates issued for it. */
export default async function CertificatesPage({ params, searchParams }: PageProps<"/[locale]/admin/certificates">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase().slice(0, 100) : "";
  const [t, supabase] = await Promise.all([getTranslations("Certificates"), createClient()]);
  const { data } = await supabase
    .from("enrollments")
    .select(
      "id, status, trainee_code, reg_no, profiles!enrollments_user_id_fkey(full_name_ar, full_name_en), course_groups(courses(title_ar, title_en)), issued_certificates(id, type, cert_no, verification_code, holder_name_en, revoked_at)",
    )
    .in("status", ["confirmed", "completed"])
    .order("created_at", { ascending: false })
    .limit(500);
  const registry = await supabase
    .from("issued_certificates")
    .select(
      "id, cert_no, reg_no, trainer_name, verification_code, holder_name_en, course_title_ar, course_title_en, issued_at, revoked_at, replaces_id, enrollments(trainer_id, profiles!enrollments_user_id_fkey(member_code))",
    )
    .order("issued_at", { ascending: false })
    .limit(1000);
  const replaced = new Set((registry.data ?? []).map((c) => c.replaces_id));
  const records = (registry.data ?? []).map((c) => ({
    id: c.id,
    number: c.cert_no ?? "",
    name: c.holder_name_en ?? "",
    user: c.enrollments?.profiles?.member_code ?? "",
    course: pick(c, "course_title", l) ?? "",
    trainer: c.trainer_name ?? "",
    trainerId: c.enrollments?.trainer_id ?? "",
    reg: c.reg_no ?? "",
    issued: c.issued_at.slice(0, 10),
    status: replaced.has(c.id) ? ("replaced" as const) : c.revoked_at ? ("revoked" as const) : ("issued" as const),
    code: c.verification_code,
  }));
  const [eligible, courses, designs] = await Promise.all([
    supabase.rpc("certificate_eligible"),
    supabase.from("courses").select("id, code, title_ar, title_en, duration_hours").order("sort_order"),
    supabase.from("certificate_designs").select("course_id, enabled, auto_issue, require_domain_exams, show_verification, design"),
  ]);
  // The instructors a certificate can be signed by, as their names print on it (English).
  const trainerRoles = await supabase.from("user_roles").select("user_id").eq("role_code", "trainer");
  const trainerProfiles = await supabase
    .from("profiles")
    .select("id, full_name_en, trainer_code")
    .in("id", (trainerRoles.data ?? []).map((r) => r.user_id))
    .order("full_name_en");
  const trainerList = (trainerProfiles.data ?? []).map((p) => ({ id: p.id, name: p.full_name_en ?? "", code: p.trainer_code ?? "" }));
  const trainers = trainerList.map((p) => p.name).filter(Boolean);
  const settings = (courses.data ?? []).map((c) => {
    const d = designs.data?.find((x) => x.course_id === c.id);
    return {
      id: c.id,
      code: c.code ?? "",
      nameAr: c.title_ar,
      nameEn: c.title_en,
      hours: c.duration_hours,
      enabled: d?.enabled ?? true,
      autoIssue: d?.auto_issue ?? false,
      requireDomains: d?.require_domain_exams ?? false,
      showVerification: d?.show_verification ?? true,
      design: (d?.design ?? {}) as Partial<Design>,
    };
  });
  const tab = sp.tab === "issue" || q ? "issue" : "eligible";
  const rows = (data ?? []).filter((e) =>
    `${e.reg_no ?? e.trainee_code ?? ""} ${e.profiles?.full_name_ar ?? ""} ${e.profiles?.full_name_en ?? ""}`.toLowerCase().includes(q),
  );

  return (
    <>
      <h1 className="text-xl font-bold text-brand">{t("title")}</h1>
      <CertificateTabs
        initial={tab}
        tabs={[
          {
            id: "eligible",
            label: `${t("tabs.eligible")} (${eligible.data?.length ?? 0})`,
            content: <EligibleList rows={(eligible.data ?? []).map((e) => ({
              id: e.enrollment_id,
              name: e.name_en ?? "",
              course: (l === "ar" ? e.course_ar : e.course_en) ?? "",
              reg: e.reg_no ?? "",
            }))} />,
          },
          { id: "issued", label: t("tabs.issued"), content: <CertificateRegistry records={records} trainers={trainerList} /> },
          {
            id: "issue",
            label: t("tabs.issue"),
            content: (
              <>
      <form role="search" className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="tab" value="issue" />
        <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm font-medium">
          {t("search")}
          <input name="q" defaultValue={q} dir="auto" className="min-h-11 rounded-lg border border-line bg-white px-3 font-normal" />
        </label>
        <button type="submit" className={buttonStyles.secondary}>
          {t("searchButton")}
        </button>
      </form>
      {rows.length === 0 ? (
        <EmptyState>{t("none")}</EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((e) => {
            const course = e.course_groups?.courses;
            const valid = e.issued_certificates.filter((c) => !c.revoked_at);
            return (
              <li key={e.id} className="rounded-xl border border-line bg-white p-4">
                <p className="text-sm text-muted">
                  {t("regNo")}: <bdi dir="ltr">{e.reg_no ?? e.trainee_code}</bdi>
                </p>
                <p className="font-bold text-brand">
                  {(e.profiles && pick(e.profiles, "full_name", l)) ?? "—"}
                </p>
                <p className="text-sm text-muted">{(course && pick(course, "title", l)) ?? "—"}</p>
                {valid.map((c) => (
                  <div key={c.id} className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                    <span className="font-semibold">{t(c.type === "attendance" ? "attendance" : "completion")}</span>
                    <Link href={`/verify/result?code=${c.verification_code}`}>
                      <bdi dir="ltr">{c.cert_no ?? formatCode(c.verification_code)}</bdi>
                    </Link>
                    <ReplaceForm certificateId={c.id} holder={c.holder_name_en ?? ""} />
                    <RevokeForm certificateId={c.id} />
                  </div>
                ))}
                {valid.length < 2 ? (
                  <IssueForm
                    key={valid.length}
                    enrollmentId={e.id}
                    holder={e.profiles?.full_name_en ?? ""}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
              </>
            ),
          },
          { id: "settings", label: t("tabs.settings"), content: <CertificateSettings courses={settings} trainers={trainers} /> },
        ]}
      />
    </>
  );
}
