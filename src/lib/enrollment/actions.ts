import { revalidatePath } from "@/lib/runtime/cache";
import { redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing, type Locale } from "@/i18n/routing";
import { getCurrentUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/email/send";
import { dbErrorKey, formToObject, zodToState, type FormState } from "@/lib/forms";
import { uuid } from "@/lib/validation/common";
import { transferSchema } from "@/lib/validation/enrollment";

function localeOf(v: unknown): Locale {
  return typeof v === "string" && hasLocale(routing.locales, v) ? v : routing.defaultLocale;
}

/** Enroll the signed-in trainee in an open group. Seats are decided in the database. */
export async function enrollInGroup(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formToObject(formData);
  const locale = localeOf(raw.locale);
  const groupId = uuid.safeParse(raw.group_id);
  if (!groupId.success) return { error: "invalid" };
  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}/auth/login/?next=${encodeURIComponent(String(raw.back ?? `/${locale}`))}`);

  const supabase = await createClient();
  const { data: enrollmentId, error } = await supabase.rpc("enroll_in_group", { p_group_id: groupId.data });
  if (error || !enrollmentId) return { error: error ? dbErrorKey(error) : "generic" };

  if (user.email) {
    await sendEmail({
      to: user.email,
      subject: locale === "ar" ? "تم استلام طلب تسجيلك" : "Your enrollment request was received",
      text:
        locale === "ar"
          ? "استلمنا طلب تسجيلك. يمكنك متابعة حالته وتعليمات الدفع من بوابة المتدرب."
          : "We received your enrollment request. Follow its status and payment instructions in your learner portal.",
    });
  }
  revalidatePath("/", "layout");
  redirect(`/${locale}/learn/enrollments/view/?id=${enrollmentId}`);
}

/** The trainee reports a bank transfer; staff confirm it later. */
export async function reportTransfer(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "notAllowed" };
  const parsed = transferSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodToState(parsed.error);
  if (parsed.data.proof_path && !parsed.data.proof_path.startsWith(`${parsed.data.enrollment_id}/`)) {
    return { error: "invalid" };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("payments").insert({
    ...parsed.data,
    amount_lyd: parsed.data.amount_lyd as number,
    method: "bank_transfer",
    provider: "manual",
    recorded_by: user.id,
  });
  if (error) return { error: dbErrorKey(error) };
  revalidatePath(`/[locale]/learn/enrollments/view?id=${parsed.data.enrollment_id}`, "page");
  return { ok: true };
}

export async function markNotificationsRead(): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;
  const supabase = await createClient();
  await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("read_at", null);
  revalidatePath("/[locale]/learn", "page");
}

/** Staff clear their "new transfer reported" alerts. */
export async function markStaffAlertsRead(): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;
  const supabase = await createClient();
  await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .eq("kind", "payment_reported")
    .is("read_at", null);
  revalidatePath("/", "layout");
}

/** The trainee chooses the beginner or advanced path of their own registration (checked again in the database). */
export async function chooseLearningPath(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formToObject(formData);
  const id = uuid.safeParse(raw.enrollment_id);
  const path = raw.path === "beginner" || raw.path === "advanced" ? raw.path : null;
  if (!id.success || !path) return { error: "invalid" };
  const user = await getCurrentUser();
  if (!user) return { error: "notAllowed" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("choose_learning_path", { p_enrollment: id.data, p_path: path });
  if (error) return { error: dbErrorKey(error) };
  revalidatePath("/", "layout");
  return { ok: true };
}
