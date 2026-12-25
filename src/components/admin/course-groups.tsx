import { getFormatter, getTranslations } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/admin/ui";
import { DeleteButton } from "@/components/admin/forms";
import { GroupForm } from "@/components/admin/group-form";
import { Card } from "@/components/ui/card";
import { GROUP_STATUSES } from "@/lib/validation/group";

/** The course's training groups: each one's dates and seats, with a form to add or change them. */
export async function CourseGroups({ courseId }: { courseId: string }) {
  const [t, format, supabase] = await Promise.all([
    getTranslations("Admin.groups"),
    getFormatter(),
    createClient(),
  ]);
  const { data } = await supabase
    .from("course_groups")
    .select("id, code, starts_on, ends_on, capacity, status, enrollments(status)")
    .eq("course_id", courseId)
    .order("created_at", { ascending: false });
  const groups = data ?? [];
  const day = (d: string | null) => (d ? format.dateTime(new Date(d), { dateStyle: "medium" }) : "—");
  return (
    <>
      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-brand">{t("add")}</h2>
        <GroupForm courseId={courseId} />
      </Card>
      {groups.length === 0 ? <p className="text-sm text-muted">{t("empty")}</p> : null}
      {groups.map((g) => {
        const taken = g.enrollments.filter((e) => e.status !== "cancelled").length;
        const status = GROUP_STATUSES.find((s) => s === g.status) ?? "draft";
        return (
          <Card key={g.id} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-brand" dir="ltr">
                {g.code}
              </h3>
              <StatusBadge status={g.status} label={t(`state.${status}`)} />
            </div>
            <p className="text-sm text-muted">
              {t("startsOn")}: {day(g.starts_on)} · {t("endsOn")}: {day(g.ends_on)} ·{" "}
              {t("seats", { taken, capacity: g.capacity })}
            </p>
            <details>
              <summary className="cursor-pointer text-sm font-semibold text-brand">{t("edit")}</summary>
              <div className="pt-3">
                <GroupForm courseId={courseId} group={g} />
              </div>
            </details>
            {g.enrollments.length === 0 ? (
              <div className="self-end">
                <DeleteButton table="course_groups" id={g.id} />
              </div>
            ) : null}
          </Card>
        );
      })}
    </>
  );
}
