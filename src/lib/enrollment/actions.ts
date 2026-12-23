import { revalidatePath } from "@/lib/runtime/cache";
import { redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing, type Locale } from "@/i18n/routing";
import { getCurrentUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/email/send";
import { dbErrorKey, formToObject, type FormState } from "@/lib/forms";
import { uuid } from "@/lib/validation/common";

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
