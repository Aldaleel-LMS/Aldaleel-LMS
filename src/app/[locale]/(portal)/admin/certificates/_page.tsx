import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { IssueForm, RevokeForm } from "@/components/admin/certificate-forms";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { formatCode } from "@/lib/certificates/code";
import { pick } from "@/lib/i18n/pick";
import { participantId } from "@/lib/admin/participant-id";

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
      "id, status, profiles!enrollments_user_id_fkey(full_name_ar, full_name_en, participant_no), course_groups(courses(title_ar, title_en)), issued_certificates(id, type, verification_code, revoked_at)",
    )
    .in("status", ["confirmed", "completed"])
    .order("created_at", { ascending: false })
    .limit(500);
  const rows = (data ?? []).filter((e) =>
    `${participantId(e.profiles?.participant_no)} ${e.profiles?.full_name_ar ?? ""} ${e.profiles?.full_name_en ?? ""}`.toLowerCase().includes(q),
  );

  return (
    <>
      <h1 className="text-xl font-bold text-brand">{t("title")}</h1>
      <form role="search" className="flex flex-wrap items-end gap-3">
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
                  {t("participantNo")}: <bdi dir="ltr">{participantId(e.profiles?.participant_no)}</bdi>
                </p>
                <p className="font-bold text-brand">
                  {(e.profiles && pick(e.profiles, "full_name", l)) ?? "—"}
                </p>
                <p className="text-sm text-muted">{(course && pick(course, "title", l)) ?? "—"}</p>
                {valid.map((c) => (
                  <div key={c.id} className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                    <span className="font-semibold">{t(c.type === "attendance" ? "attendance" : "completion")}</span>
                    <Link href={`/verify/result?code=${c.verification_code}`}>
                      <bdi dir="ltr">{formatCode(c.verification_code)}</bdi>
                    </Link>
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
  );
}
