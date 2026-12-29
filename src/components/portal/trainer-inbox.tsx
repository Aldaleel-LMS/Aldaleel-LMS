import { getFormatter, getTranslations } from "@/lib/runtime/intl-server";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { Table } from "@/components/admin/ui";
import { Card } from "@/components/ui/card";

/** The groups and certificates the administration sent to a trainer, under their course; `trainerId` null shows all. */
export async function TrainerInbox({ locale, trainerId }: { locale: Locale; trainerId: string | null }) {
  const [t, u, format, supabase] = await Promise.all([
    getTranslations("TrainerPanel"),
    getTranslations("Users.status"),
    getFormatter(),
    createClient(),
  ]);
  const [groupRows, certRows] = await Promise.all([
    supabase
      .from("course_groups")
      .select(
        "id, code, course_id, starts_on, ends_on, courses(title_ar, title_en), group_trainers(trainer_id), enrollments(id, reg_no, trainee_code)",
      )
      .not("sent_to_trainer_at", "is", null)
      .order("code"),
    supabase
      .from("issued_certificates")
      .select(
        "id, cert_no, holder_name_en, holder_name_ar, course_title_ar, course_title_en, issued_at, enrollments(group_id, course_groups(course_id, group_trainers(trainer_id)))",
      )
      .not("sent_to_trainer_at", "is", null)
      .is("revoked_at", null)
      .order("holder_name_en"),
  ]);
  const own = (rows: { trainer_id: string }[] | undefined) => !trainerId || !!rows?.some((r) => r.trainer_id === trainerId);
  const groups = (groupRows.data ?? []).filter((g) => own(g.group_trainers));
  const certificates = (certRows.data ?? []).filter((c) => own(c.enrollments?.course_groups?.group_trainers));
  const rosters = new Map(
    await Promise.all(
      groups.map(async (g) => [g.id, (await supabase.rpc("trainer_group_roster", { p_group_id: g.id })).data ?? []] as const),
    ),
  );
  const courses = new Map<string, string>();
  for (const g of groups) if (g.courses) courses.set(g.course_id, pick(g.courses, "title", locale) ?? "");
  for (const c of certificates) {
    const id = c.enrollments?.course_groups?.course_id;
    if (id && !courses.has(id)) courses.set(id, pick(c, "course_title", locale) ?? "");
  }
  const day = (d: string | null) => (d ? format.dateTime(new Date(d), { dateStyle: "medium" }) : "—");

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-bold text-brand">{t("groups")}</h2>
      {courses.size === 0 ? <p className="text-sm text-muted">{t("empty")}</p> : null}
      {[...courses].map(([courseId, title]) => {
        const sent = certificates.filter((c) => c.enrollments?.course_groups?.course_id === courseId);
        return (
          <div key={courseId} className="flex flex-col gap-3">
            <h3 className="font-semibold text-brand">
              <bdi>{title}</bdi>
            </h3>
            {groups
              .filter((g) => g.course_id === courseId)
              .map((g) => (
                <Card key={g.id} className="flex flex-col gap-2">
                  <p className="font-semibold text-brand">
                    <bdi dir="ltr">{g.code}</bdi>
                  </p>
                  <p className="text-sm text-muted">{t("dates", { start: day(g.starts_on), end: day(g.ends_on) })}</p>
                  <p className="text-sm font-semibold">{t("trainees")}</p>
                  <ol className="list-inside list-decimal text-sm">
                    {(rosters.get(g.id) ?? []).map((m) => {
                      const e = g.enrollments.find((x) => x.id === m.enrollment_id);
                      return (
                        <li key={m.enrollment_id}>
                          <bdi>{pick(m, "full_name", locale) || "—"}</bdi>{" "}
                          <bdi dir="ltr" className="text-muted">{e?.reg_no ?? e?.trainee_code}</bdi>
                          {m.status === "cancelled" ? <span className="ms-2 font-medium text-danger">{u("cancelled")}</span> : null}
                        </li>
                      );
                    })}
                  </ol>
                </Card>
              ))}
            {sent.length ? (
              <>
                <p className="text-sm font-semibold">{t("certificates")}</p>
                <Table head={[t("number"), t("name"), t("issued"), t("view")]}>
                  {sent.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3">
                        <bdi dir="ltr">{c.cert_no}</bdi>
                      </td>
                      <td className="px-4 py-3">
                        <bdi>{c.holder_name_en ?? c.holder_name_ar}</bdi>
                      </td>
                      <td className="px-4 py-3">{day(c.issued_at)}</td>
                      <td className="px-4 py-3">
                        <Link href={`/learn/certificate?id=${c.id}`}>{t("view")}</Link>
                      </td>
                    </tr>
                  ))}
                </Table>
              </>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}
