import { getFormatter, getTranslations } from "@/lib/runtime/intl-server";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { Table } from "@/components/admin/ui";
import { Card } from "@/components/ui/card";
import { DeliverCertificate } from "@/components/portal/deliver-certificate";

type Course = { course_id: string; title_ar: string; title_en: string };
type Member = { id: string; no: string | null; status: string; name_ar: string | null; name_en: string | null };
type Inbox = {
  groups: (Course & { id: string; code: string; starts_on: string | null; ends_on: string | null; members: Member[] })[];
  certificates: (Course & { id: string; cert_no: string | null; name_ar: string | null; name_en: string | null; issued_at: string; delivered_at: string | null })[];
};

/** The groups and certificates the administration sent, under their course. The database returns a trainer's own only. */
export async function TrainerInbox({ locale }: { locale: Locale }) {
  const [t, u, format, supabase] = await Promise.all([
    getTranslations("TrainerPanel"),
    getTranslations("Users.status"),
    getFormatter(),
    createClient(),
  ]);
  const { data } = await supabase.rpc("trainer_inbox");
  const { groups, certificates } = (data as Inbox | null) ?? { groups: [], certificates: [] };
  const courses = new Map([...groups, ...certificates].map((x) => [x.course_id, pick(x, "title", locale) ?? ""]));
  const day = (d: string | null) => (d ? format.dateTime(new Date(d), { dateStyle: "medium" }) : "—");
  const name = (x: { name_ar: string | null; name_en: string | null }) => x.name_en || x.name_ar || "—";

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-bold text-brand">{t("groups")}</h2>
      {courses.size === 0 ? <p className="text-sm text-muted">{t("empty")}</p> : null}
      {[...courses].map(([courseId, title]) => {
        const sent = certificates.filter((c) => c.course_id === courseId);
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
                    {g.members.map((m) => (
                      <li key={m.id}>
                        <bdi>{name(m)}</bdi>{" "}
                        <bdi dir="ltr" className="text-muted">{m.no}</bdi>
                        {m.status === "cancelled" ? <span className="ms-2 font-medium text-danger">{u("cancelled")}</span> : null}
                      </li>
                    ))}
                  </ol>
                </Card>
              ))}
            {sent.length ? (
              <>
                <p className="text-sm font-semibold">{t("certificates")}</p>
                <Table head={[t("number"), t("name"), t("issued"), t("view"), t("delivery")]}>
                  {sent.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3">
                        <bdi dir="ltr">{c.cert_no}</bdi>
                      </td>
                      <td className="px-4 py-3">
                        <bdi>{name(c)}</bdi>
                      </td>
                      <td className="px-4 py-3">{day(c.issued_at)}</td>
                      <td className="px-4 py-3">
                        <Link href={`/learn/certificate?id=${c.id}`}>{t("view")}</Link>
                      </td>
                      <td className="px-4 py-3">
                        {c.delivered_at ? (
                          <span className="text-sm text-muted">{t("delivered", { date: day(c.delivered_at) })}</span>
                        ) : (
                          <DeliverCertificate id={c.id} name={name(c)} />
                        )}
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
