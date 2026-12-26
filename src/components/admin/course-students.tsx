import { getFormatter, getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { pick } from "@/lib/i18n/pick";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge, Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";

/** Who is registered in the course, and how many of its lessons each has finished. */
import { participantId } from "@/lib/admin/participant-id";

export async function CourseStudents({ courseId, locale }: { courseId: string; locale: Locale }) {
  const [t, u, format, supabase] = await Promise.all([
    getTranslations("Admin.course"),
    getTranslations("Users.status"),
    getFormatter(),
    createClient(),
  ]);
  const [enrollments, lessons] = await Promise.all([
    supabase
      .from("enrollments")
      .select(
        "id, status, user_id, profiles!enrollments_user_id_fkey(full_name_ar, full_name_en, participant_no), course_groups!inner(course_id)",
      )
      .eq("course_groups.course_id", courseId)
      .neq("status", "cancelled")
      .order("created_at", { ascending: false }),
    supabase.from("lessons").select("id, course_modules!inner(course_id)").eq("course_modules.course_id", courseId),
  ]);
  const rows = enrollments.data ?? [];
  const lessonIds = (lessons.data ?? []).map((x) => x.id);
  const done =
    rows.length && lessonIds.length
      ? await supabase
          .from("lesson_progress")
          .select("user_id")
          .in("lesson_id", lessonIds)
          .in("user_id", rows.map((r) => r.user_id))
          .not("completed_at", "is", null)
      : { data: [] as { user_id: string }[] };
  const finished = new Map<string, number>();
  for (const p of done.data ?? []) finished.set(p.user_id, (finished.get(p.user_id) ?? 0) + 1);

  if (rows.length === 0) return <EmptyState>{t("noStudents")}</EmptyState>;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">{t("studentCount", { count: rows.length })}</p>
      <Table head={[t("participantNo"), t("student"), t("registration"), t("progress")]}>
        {rows.map((r) => {
          const n = finished.get(r.user_id) ?? 0;
          return (
            <tr key={r.id}>
              <td className="whitespace-nowrap px-4 py-3 font-semibold" dir="ltr">
                {participantId(r.profiles?.participant_no)}
              </td>
              <td className="px-4 py-3">
                <Link href={`/admin/users/edit?id=${r.user_id}`}>
                  {(r.profiles && pick(r.profiles, "full_name", locale)) ?? "—"}
                </Link>
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={r.status} label={u(r.status as "confirmed")} />
              </td>
              <td className="px-4 py-3">
                {lessonIds.length
                  ? `${format.number(n / lessonIds.length, { style: "percent" })} (${n}/${lessonIds.length})`
                  : t("noLessons")}
              </td>
            </tr>
          );
        })}
      </Table>
    </div>
  );
}
