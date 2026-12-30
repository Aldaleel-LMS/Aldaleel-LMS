import { getFormatter, getLocale, getTranslations } from "@/lib/runtime/intl-server";
import type { Locale } from "@/i18n/routing";
import { pick } from "@/lib/i18n/pick";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/admin/ui";
import { GroupCard } from "@/components/admin/group-card";
import { SendGroup } from "@/components/admin/send-group";
import { GroupForm } from "@/components/admin/group-form";
import { Card } from "@/components/ui/card";
import { GROUP_STATUSES } from "@/lib/validation/group";

/** One trainer's groups in a course: each one's dates and seats, with a form to add or change them. */
export async function CourseGroups({ courseId, trainerId: only }: { courseId: string; trainerId: string }) {
  const [t, u, format, supabase] = await Promise.all([
    getTranslations("Admin.groups"),
    getTranslations("Users.status"),
    getFormatter(),
    createClient(),
  ]);
  const l = (await getLocale()) as Locale;
  const [{ data }, staff] = await Promise.all([
    supabase
      .from("course_groups")
      .select(
        "id, code, starts_on, ends_on, capacity, status, sent_to_trainer_at, group_trainers(trainer_id), enrollments(id, status, reg_no, trainee_code, profiles!enrollments_user_id_fkey(full_name_ar, full_name_en))",
      )
      .eq("course_id", courseId)
      .order("created_at", { ascending: false }),
    supabase.from("course_trainers").select("trainer_id").eq("course_id", courseId),
  ]);
  const people = await supabase
    .from("profiles")
    .select("id, full_name_ar, full_name_en, trainer_code")
    .in("id", (staff.data ?? []).map((r) => r.trainer_id));
  const trainers = (people.data ?? []).map((p) => ({ value: p.id, label: pick(p, "full_name", l) || "—" }));
  const groups = (data ?? []).filter((g) => (g.group_trainers[0]?.trainer_id ?? "") === only);
  const day = (d: string | null) => (d ? format.dateTime(new Date(d), { dateStyle: "medium" }) : "—");
  return (
    <>
      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-brand">{t("add")}</h2>
        <GroupForm courseId={courseId} trainers={trainers} defaultTrainerId={only} />
      </Card>
      {groups.length === 0 ? <p className="text-sm text-muted">{t("empty")}</p> : null}
      {groups.map((g) => {
        // Cancelled trainees stay in the list with their numbers; they just do not take a seat.
        const members = [...g.enrollments].sort((a, b) =>
          (a.reg_no ?? a.trainee_code ?? "").localeCompare(b.reg_no ?? b.trainee_code ?? ""),
        );
        const taken = members.filter((e) => e.status !== "cancelled").length;
        const trainerId = g.group_trainers[0]?.trainer_id ?? "";
        const trainer = trainers.find((x) => x.value === trainerId)?.label ?? "—";
        const status = GROUP_STATUSES.find((s) => s === g.status) ?? "draft";
        return (
          <GroupCard
            key={g.id}
            courseId={courseId}
            group={{ ...g, trainerId }}
            trainers={trainers}
            deletable={g.enrollments.length === 0}
            details={`${t("startsOn")}: ${day(g.starts_on)} · ${t("endsOn")}: ${day(g.ends_on)} · ${t("seats", { taken, capacity: g.capacity })}`}
            heading={
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold text-brand" dir="ltr">
                  {g.code}
                </h3>
                <StatusBadge status={g.status} label={t(`state.${status}`)} />
              </div>
            }
          >
            <p className="text-sm font-semibold">
              {t("trainer")}: <bdi>{trainer}</bdi>
            </p>
            {members.length === 0 ? (
              <p className="text-sm text-muted">{t("noMembers")}</p>
            ) : (
              <ol className="list-inside list-decimal text-sm">
                {members.map((e) => (
                  <li key={e.id}>
                    <bdi>{(e.profiles && pick(e.profiles, "full_name", l)) || "—"}</bdi>{" "}
                    <bdi dir="ltr" className="text-muted">{e.reg_no ?? e.trainee_code}</bdi>
                    {e.status === "cancelled" ? <span className="ms-2 font-medium text-danger">{u("cancelled")}</span> : null}
                  </li>
                ))}
              </ol>
            )}
            {g.sent_to_trainer_at ? <p className="text-sm text-muted">{t("send.sentOn", { date: day(g.sent_to_trainer_at) })}</p> : null}
            <SendGroup
              groupId={g.id}
              count={members.filter((e) => e.status === "confirmed" || e.status === "completed").length}
              trainerId={trainerId}
              trainers={(people.data ?? []).map((p) => ({
                value: p.id,
                label: pick(p, "full_name", l) || "—",
                external: p.trainer_code === "A",
              }))}
            />
          </GroupCard>
        );
      })}
    </>
  );
}
