import type { PageProps } from "@/lib/runtime/types";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { uuid } from "@/lib/validation/common";
import { attendanceRate, lessonPercent } from "@/lib/trainer/stats";
import { CERTIFICATE_TYPES } from "@/lib/validation/certificates";
import { AdminHeader, StatusBadge } from "@/components/admin/ui";
import { IssueForm } from "@/components/certificates/forms";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { CourseLogo } from "@/components/content/course-logo";

export default async function Page({ params }: PageProps<"/[locale]/admin/certificates/groups/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  if (!uuid.safeParse(id).success) notFound();
  const l = locale as Locale;
  const supabase = await createClient();
  const [t, { data: groups }, { data: people }, { data: results }] = await Promise.all([
    getTranslations("Certificates"),
    supabase.rpc("trainer_groups", { p_all: true }),
    supabase.rpc("trainer_group_roster", { p_group_id: id }),
    supabase.rpc("trainer_group_exam_results", { p_group_id: id }),
  ]);
  const group = (groups ?? []).find((g) => g.group_id === id);
  if (!group) notFound();
  const roster = people ?? [];
  const { data: certs } =
    roster.length === 0
      ? { data: [] }
      : await supabase
          .from("issued_certificates")
          .select("id, enrollment_id, type, revoked_at")
          .in(
            "enrollment_id",
            roster.map((r) => r.enrollment_id),
          );
  const finals = (results ?? []).filter((r) => r.type === "final");
  const pct = (v: number | null) => (v === null ? "—" : `${v}%`);

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href="/admin/certificates" className="text-sm">
          {t("adminTitle")}
        </Link>
        <AdminHeader
          title={`${pick(group, "course_title", l)} · ${group.code}`}
          logo={<CourseLogo title={pick(group, "course_title", l)} size="sm" />}
        />
      </div>
      <p className="text-sm text-muted">{t("criteriaNote")}</p>
      {roster.length === 0 ? (
        <EmptyState>{t("noTrainees")}</EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {roster.map((r) => {
            const mine = (certs ?? []).filter((c) => c.enrollment_id === r.enrollment_id);
            const held = new Set(mine.filter((c) => !c.revoked_at).map((c) => c.type));
            const open = CERTIFICATE_TYPES.filter((x) => !held.has(x));
            const final = finals.filter((f) => f.enrollment_id === r.enrollment_id);
            const name = pick(r, "full_name", l);
            return (
              <li key={r.enrollment_id}>
                <Card className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-semibold">{name ?? t("unnamed")}</h2>
                    <div className="flex flex-wrap gap-1">
                      {mine.map((c) => (
                        <Link
                          key={c.id}
                          href={`/admin/certificates/view?id=${c.id}`}
                          className="no-underline"
                        >
                          <StatusBadge
                            status={c.revoked_at ? "revoked" : "valid"}
                            label={`${t(`types.${c.type === "attendance" ? "attendance" : "completion"}`)} · ${t(c.revoked_at ? "revokedShort" : "validShort")}`}
                          />
                        </Link>
                      ))}
                    </div>
                  </div>
                  <dl className="grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
                    <div>
                      <dt className="text-muted">{t("attendance")}</dt>
                      <dd className="font-latin font-semibold">{pct(attendanceRate(r))}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">{t("progress")}</dt>
                      <dd className="font-latin font-semibold">{pct(lessonPercent(r))}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">{t("finalExam")}</dt>
                      <dd className="font-semibold">
                        {final.length === 0
                          ? "—"
                          : final.map((f) => (
                              <span key={f.exam_id} className="block">
                                <span className="font-latin">
                                  {f.best_score === null ? "—" : `${f.best_score}%`}
                                </span>{" "}
                                <StatusBadge status={f.passed ? "passed" : "failed"} />
                              </span>
                            ))}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">{t("registration")}</dt>
                      <dd>
                        <StatusBadge status={r.status} />
                      </dd>
                    </div>
                  </dl>
                  {open.length > 0 ? (
                    <details>
                      <summary className="cursor-pointer text-sm font-semibold text-brand">
                        {t("issue")}
                      </summary>
                      <div className="pt-3">
                        <IssueForm enrollmentId={r.enrollment_id} types={[...open]} needsName={!name} />
                      </div>
                    </details>
                  ) : null}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
