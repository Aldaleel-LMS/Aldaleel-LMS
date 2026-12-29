import { getFormatter, getTranslations } from "@/lib/runtime/intl-server";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { Table } from "@/components/admin/ui";
import { Card } from "@/components/ui/card";
import { AddToCourse } from "@/components/portal/add-to-course";
import { DeliverCertificate } from "@/components/portal/deliver-certificate";

type Sent = { course_id: string; title_ar: string; title_en: string; pending: boolean };
type Member = { id: string; no: string | null; status: string; name_ar: string | null; name_en: string | null };
type Group = Sent & { id: string; code: string; starts_on: string | null; ends_on: string | null; members: Member[] };
type Certificate = Sent & {
  id: string;
  cert_no: string | null;
  name_ar: string | null;
  name_en: string | null;
  issued_at: string;
  delivered_at: string | null;
};

/** What the administration sent. The database returns a trainer's own only. */
async function sentToTrainer() {
  const [t, u, format, supabase] = await Promise.all([
    getTranslations("TrainerPanel"),
    getTranslations("Users.status"),
    getFormatter(),
    createClient(),
  ]);
  const { data } = await supabase.rpc("trainer_inbox");
  const { groups, certificates } = (data as { groups: Group[]; certificates: Certificate[] } | null) ?? { groups: [], certificates: [] };
  const day = (d: string | null) => (d ? format.dateTime(new Date(d), { dateStyle: "medium" }) : "—");
  const name = (x: { name_ar: string | null; name_en: string | null }) => x.name_en || x.name_ar || "—";
  const member = (m: Member) => (
    <>
      <bdi>{name(m)}</bdi>{" "}
      <bdi dir="ltr" className="text-muted">
        {m.no}
      </bdi>
      {m.status === "cancelled" ? <span className="ms-2 font-medium text-danger">{u("cancelled")}</span> : null}
    </>
  );
  const groupCard = (g: Group) => (
    <Card key={g.id} className="flex flex-col gap-2">
      <p className="font-semibold text-brand">
        <bdi dir="ltr">{g.code}</bdi>
      </p>
      <p className="text-sm text-muted">{t("dates", { start: day(g.starts_on), end: day(g.ends_on) })}</p>
      <p className="text-sm font-semibold">{t("trainees")}</p>
      <ol className="list-inside list-decimal text-sm">
        {g.members.map((m) => (
          <li key={m.id}>{member(m)}</li>
        ))}
      </ol>
      {g.pending ? <AddToCourse kind="group" id={g.id} /> : null}
    </Card>
  );
  const certificateTable = (list: Certificate[]) => (
    <Table head={[t("number"), t("name"), t("issued"), t("view"), t("delivery")]}>
      {list.map((c) => (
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
            {c.pending ? (
              <AddToCourse kind="certificate" id={c.id} />
            ) : c.delivered_at ? (
              <span className="text-sm text-muted">{t("delivered", { date: day(c.delivered_at) })}</span>
            ) : (
              <DeliverCertificate id={c.id} name={name(c)} />
            )}
          </td>
        </tr>
      ))}
    </Table>
  );
  return { t, groups, certificates, member, groupCard, certificateTable };
}

/** On the trainer panel: what has arrived and is not yet added to its course. */
export async function TrainerInbox({ locale }: { locale: Locale }) {
  const { t, groups, certificates, groupCard, certificateTable } = await sentToTrainer();
  const waiting = { groups: groups.filter((g) => g.pending), certificates: certificates.filter((c) => c.pending) };
  const courses = new Map([...waiting.groups, ...waiting.certificates].map((x) => [x.course_id, pick(x, "title", locale) ?? ""]));
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-bold text-brand">{t("incoming")}</h2>
      {courses.size === 0 ? <p className="text-sm text-muted">{t("noIncoming")}</p> : null}
      {[...courses].map(([courseId, title]) => {
        const sent = waiting.certificates.filter((c) => c.course_id === courseId);
        return (
          <div key={courseId} className="flex flex-col gap-3">
            <h3 className="font-semibold text-brand">
              <bdi>{title}</bdi>
            </h3>
            {waiting.groups.filter((g) => g.course_id === courseId).map(groupCard)}
            {sent.length ? certificateTable(sent) : null}
          </div>
        );
      })}
    </section>
  );
}

/** A trainer's groups, trainees or certificates tab inside one course: arrivals first, then what was added. */
export async function TrainerCourseSection({ courseId, tab }: { courseId: string; tab: "groups" | "students" | "certificates" }) {
  const sent = await sentToTrainer();
  const { t, member, groupCard, certificateTable } = sent;
  const groups = sent.groups.filter((g) => g.course_id === courseId);
  const certificates = sent.certificates.filter((c) => c.course_id === courseId);
  if (tab === "certificates") {
    return certificates.length ? certificateTable(certificates) : <p className="text-sm text-muted">{t("noCertificates")}</p>;
  }
  const arrived = groups.filter((g) => g.pending);
  const added = groups.filter((g) => !g.pending);
  const trainees = added.flatMap((g) => g.members.map((m) => ({ ...m, group: g.code })));
  const none = tab === "groups" ? added.length === 0 : trainees.length === 0;
  return (
    <>
      {arrived.length ? (
        <>
          <h2 className="text-lg font-bold text-brand">{t("incoming")}</h2>
          {arrived.map(groupCard)}
        </>
      ) : null}
      {none ? <p className="text-sm text-muted">{t(tab === "groups" ? "noGroups" : "noTrainees")}</p> : null}
      {tab === "groups" ? added.map(groupCard) : null}
      {tab === "students" && trainees.length ? (
        <Table head={[t("name"), t("group")]}>
          {trainees.map((m) => (
            <tr key={m.id}>
              <td className="px-4 py-3">{member(m)}</td>
              <td className="px-4 py-3">
                <bdi dir="ltr">{m.group}</bdi>
              </td>
            </tr>
          ))}
        </Table>
      ) : null}
    </>
  );
}
