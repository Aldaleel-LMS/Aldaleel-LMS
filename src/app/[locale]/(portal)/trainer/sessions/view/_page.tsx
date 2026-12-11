import type { PageProps } from "@/lib/runtime/types";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/dal";
import { pick } from "@/lib/i18n/pick";
import { uuid } from "@/lib/validation/common";
import { attendanceFor, findGroup, getSession, roster } from "@/lib/trainer/queries";
import { attendanceOpen, requestTime, TRIPOLI } from "@/lib/trainer/stats";
import type { AttendanceStatus } from "@/lib/validation/trainer";
import { AttendanceSheet } from "@/components/trainer/attendance-sheet";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { CourseName } from "@/components/content/course-logo";

export default async function Page({ params }: PageProps<"/[locale]/trainer/sessions/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  if (!uuid.safeParse(id).success) notFound();
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/trainer/sessions/view?id=${id}`);
  const session = await getSession(id);
  if (!session) notFound();
  const group = await findGroup(user, session.group_id);
  if (!group) notFound();
  const [t, format, people, marks] = await Promise.all([
    getTranslations("Trainer"),
    getFormatter(),
    roster(group.group_id),
    attendanceFor([id]),
  ]);
  const byEnrollment = new Map(marks.map((m) => [m.enrollment_id, m]));
  const open = attendanceOpen(session, requestTime());

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href={`/trainer/groups/view?id=${group.group_id}`} className="text-sm">
          <CourseName id={group.course_id} slug={group.course_slug} title={pick(group, "course_title", l)} />{" "}
          · {group.code}
        </Link>
        <h1 className="text-2xl font-bold text-brand">
          {format.dateTime(new Date(session.starts_at), {
            dateStyle: "full",
            timeStyle: "short",
            timeZone: TRIPOLI,
          })}
        </h1>
        <p className="text-sm text-muted">
          {[pick(session, "title", l), pick(session, "location", l)].filter(Boolean).join(" · ") ||
            t("sessions.untitled")}
        </p>
      </div>

      {people.length === 0 ? (
        <EmptyState>{t("group.noTrainees")}</EmptyState>
      ) : !open ? (
        <Alert tone="info">{t("attendance.notOpen")}</Alert>
      ) : (
        <AttendanceSheet
          sessionId={id}
          rows={people.map((r) => ({
            enrollmentId: r.enrollment_id,
            name: pick(r, "full_name", l) ?? t("unnamed"),
            status: (byEnrollment.get(r.enrollment_id)?.status as AttendanceStatus | undefined) ?? null,
            note: byEnrollment.get(r.enrollment_id)?.note ?? null,
          }))}
        />
      )}
    </>
  );
}
