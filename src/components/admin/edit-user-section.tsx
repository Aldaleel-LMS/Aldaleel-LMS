import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { EditUserForms, EnrollmentSection, TrainerCodeForm } from "@/components/admin/user-forms";
import { userType } from "@/lib/admin/user-types";
import { pick } from "@/lib/i18n/pick";
import { uuid } from "@/lib/validation/common";
import { userCode } from "@/lib/admin/user-code";

/** One user's details and courses. */
export async function EditUserSection({
  locale,
  sp,
  base,
}: {
  locale: Locale;
  sp: Record<string, string | string[] | undefined>;
  base: "/admin" | "/registration";
}) {
  const l = locale;
  const id = uuid.safeParse(sp.id);
  if (!id.success) notFound();
  const [t, supabase, me] = await Promise.all([getTranslations("Users"), createClient(), getCurrentUser()]);
  const [profile, roles, email, courses, enrollments, trainers] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id.data).maybeSingle(),
    supabase.from("user_roles").select("role_code").eq("user_id", id.data),
    supabase.rpc("admin_user_email", { p_user: id.data }),
    supabase.from("courses").select("id, title_ar, title_en").order("sort_order"),
    supabase
      .from("enrollments")
      .select("id, status, trainee_code, reg_no, trainer_id, course_groups(courses(title_ar, title_en))")
      .eq("user_id", id.data)
      .order("created_at", { ascending: false }),
    supabase.rpc("registration_trainers"),
  ]);
  const p = profile.data;
  if (!p) notFound();
  const limited = !me?.roles.includes("admin");
  return (
    <>
      <Link href={base}>{t("back")}</Link>
      <h1 className="text-2xl font-bold text-brand">{pick(p, "full_name", l) ?? email.data ?? "—"}</h1>
      <p className="text-sm text-muted">
        {t("col.number")}: <bdi dir="ltr">{userCode(p.user_no)}</bdi>
      </p>
      <EditUserForms
        isSelf={me?.id === p.id}
        limited={limited}
        user={{
          id: p.id,
          email: email.data ?? null,
          full_name_ar: p.full_name_ar,
          full_name_en: p.full_name_en,
          phone: p.phone,
          active: p.is_active,
          type: userType((roles.data ?? []).map((r) => r.role_code)),
        }}
      />
      {!limited && (roles.data ?? []).some((r) => r.role_code === "trainer") ? (
        <TrainerCodeForm userId={p.id} code={p.trainer_code ?? ""} />
      ) : null}
      <EnrollmentSection
        userId={p.id}
        limited={limited}
        trainers={(trainers.data ?? []).map((x) => ({ value: x.id, label: pick(x, "name", l) ?? "" }))}
        courses={(courses.data ?? []).map((c) => ({ value: c.id, label: pick(c, "title", l) ?? "" }))}
        enrollments={(enrollments.data ?? []).map((e) => ({
          id: e.id,
          status: e.status,
          trainerId: e.trainer_id ?? "",
          course: [e.reg_no ?? e.trainee_code, e.course_groups?.courses && pick(e.course_groups.courses, "title", l)].filter(Boolean).join(" · ") || "—",
        }))}
      />
    </>
  );
}
