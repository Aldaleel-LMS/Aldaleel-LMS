import { revalidatePath } from "@/lib/runtime/cache";
import { redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing, type Locale } from "@/i18n/routing";
import { NotAllowedError, requireRoleForAction } from "@/lib/auth/guard";
import { sendEmail } from "@/lib/email/send";
import { dbErrorKey, formToObject, zodToState, type FormState } from "@/lib/forms";
import { email as emailSchema, uuid } from "@/lib/validation/common";
import type { DeliveryMode } from "@/lib/validation/catalog";
import {
  enrollmentUpdateSchema,
  groupSchema,
  libyaLocalToIso,
  recordPaymentSchema,
  reviewPaymentSchema,
  createUserSchema,
  ROLES,
  sessionSchema,
} from "@/lib/validation/enrollment";

// Staff actions for groups, enrollments, payments and users. Every action checks
// the caller here; RLS checks the matching permission again in the database.

async function guard() {
  try {
    return await requireRoleForAction(["admin"]);
  } catch (e) {
    if (e instanceof NotAllowedError) return null;
    throw e;
  }
}

const localeOf = (v: unknown): Locale =>
  typeof v === "string" && hasLocale(routing.locales, v) ? v : routing.defaultLocale;

const refresh = () => revalidatePath("/", "layout");

// ------------------------------------------------------------------ groups
/**
 * The course's delivery option for a method, added to the course when it is missing,
 * so a group can name any method and the course page lists it.
 */
async function deliveryOptionFor(
  supabase: NonNullable<Awaited<ReturnType<typeof guard>>>["supabase"],
  courseId: string,
  mode: DeliveryMode | null,
): Promise<{ id: string | null } | { error: string }> {
  if (!mode) return { id: null };
  const { data: found, error: readError } = await supabase
    .from("course_delivery_options")
    .select("id")
    .eq("course_id", courseId)
    .eq("mode", mode)
    .maybeSingle();
  if (readError) return { error: dbErrorKey(readError) };
  if (found) return { id: found.id };
  const { data, error } = await supabase
    .from("course_delivery_options")
    .insert({ course_id: courseId, mode })
    .select("id")
    .single();
  if (error) return { error: dbErrorKey(error) };
  return { id: data.id };
}

export async function saveGroup(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const parsed = groupSchema.safeParse(raw);
  if (!parsed.success) return zodToState(parsed.error);
  const { delivery_mode, ...fields } = parsed.data;
  const option = await deliveryOptionFor(ctx.supabase, fields.course_id, delivery_mode);
  if ("error" in option) return { error: option.error };
  const row = { ...fields, delivery_option_id: option.id, capacity: fields.capacity as number };
  const id = typeof raw.id === "string" && uuid.safeParse(raw.id).success ? raw.id : null;
  if (id) {
    const { error } = await ctx.supabase.from("course_groups").update(row).eq("id", id);
    if (error) return { error: dbErrorKey(error) };
    refresh();
    return { ok: true };
  }
  const { data, error } = await ctx.supabase.from("course_groups").insert(row).select("id").single();
  if (error) return { error: dbErrorKey(error) };
  refresh();
  redirect(`/${localeOf(raw.locale)}/admin/groups/edit/?id=${data.id}&created=1`);
}

export async function addSession(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const parsed = sessionSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodToState(parsed.error);
  const { error } = await ctx.supabase.from("group_sessions").insert({
    ...parsed.data,
    starts_at: libyaLocalToIso(parsed.data.starts_at),
    ends_at: libyaLocalToIso(parsed.data.ends_at),
  });
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true };
}

export async function assignTrainer(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const group = uuid.safeParse(raw.group_id);
  const trainer = uuid.safeParse(raw.trainer_id);
  if (!group.success || !trainer.success) return { fieldErrors: { trainer_id: "required" } };
  const { error } = await ctx.supabase
    .from("group_trainers")
    .insert({ group_id: group.data, trainer_id: trainer.data });
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true };
}

export async function removeTrainer(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const group = uuid.safeParse(raw.group_id);
  const trainer = uuid.safeParse(raw.trainer_id);
  if (!group.success || !trainer.success) return { error: "invalid" };
  const { error } = await ctx.supabase
    .from("group_trainers")
    .delete()
    .eq("group_id", group.data)
    .eq("trainer_id", trainer.data);
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true };
}

// ------------------------------------------------------------------ enrollments
export async function updateEnrollment(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const parsed = enrollmentUpdateSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodToState(parsed.error);
  const { id, organization_id, ...rest } = parsed.data;
  // The sponsor field is only shown when the trainee belongs to an organization.
  const row = formData.has("organization_id") ? { ...rest, organization_id } : rest;
  const { error } = await ctx.supabase.from("enrollments").update(row).eq("id", id);
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true };
}

/** Staff enroll someone by their sign-in email (e.g. a walk-in registration). */
export async function enrollByEmail(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const group = uuid.safeParse(raw.group_id);
  const mail = emailSchema.safeParse(raw.email);
  if (!group.success) return { error: "invalid" };
  if (!mail.success) return { fieldErrors: { email: "email" } };
  const { data: users, error: findError } = await ctx.supabase.rpc("admin_list_users", {
    p_search: mail.data,
    p_limit: 5,
  });
  if (findError) return { error: dbErrorKey(findError) };
  const match = (users ?? []).find((u) => u.email?.toLowerCase() === mail.data);
  if (!match) return { fieldErrors: { email: "noSuchUser" } };
  const { error } = await ctx.supabase
    .from("enrollments")
    .insert({ user_id: match.id, group_id: group.data });
  if (error) return { error: error.code === "23505" ? "alreadyEnrolled" : dbErrorKey(error) };
  refresh();
  return { ok: true };
}

// ------------------------------------------------------------------ payments
export async function recordPayment(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const parsed = recordPaymentSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodToState(parsed.error);
  // Money received in person is recorded as already confirmed by the staff member.
  const { error } = await ctx.supabase.from("payments").insert({
    ...parsed.data,
    amount_lyd: parsed.data.amount_lyd as number,
    provider: "manual",
    status: "approved",
  });
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true };
}

export async function reviewPayment(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const parsed = reviewPaymentSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodToState(parsed.error);
  if (parsed.data.decision === "rejected" && !parsed.data.review_note) {
    return { fieldErrors: { review_note: "reasonRequired" } };
  }
  const { data, error } = await ctx.supabase
    .from("payments")
    .update({ status: parsed.data.decision, review_note: parsed.data.review_note })
    .eq("id", parsed.data.id)
    .eq("status", "pending")
    .select("enrollment_id, enrollments(user_id)")
    .maybeSingle();
  if (error) return { error: dbErrorKey(error) };
  if (!data) return { error: "alreadyReviewed" };

  const userId = data.enrollments?.user_id;
  if (userId) {
    const { data: to } = await ctx.supabase.rpc("admin_user_email", { p_user: userId });
    if (to) {
      const approved = parsed.data.decision === "approved";
      await sendEmail({
        to,
        subject: approved
          ? "تم تأكيد دفعتك · Payment confirmed"
          : "لم يتم قبول الدفعة · Payment not confirmed",
        text: approved
          ? "تم تأكيد دفعتك. Your payment was confirmed."
          : `لم نتمكن من تأكيد دفعتك. We could not confirm your payment.\n\n${parsed.data.review_note ?? ""}`,
      });
    }
  }
  refresh();
  return { ok: true };
}

// ------------------------------------------------------------------ users
export async function setUserActive(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const id = uuid.safeParse(raw.id);
  if (!id.success) return { error: "invalid" };
  if (id.data === ctx.user.id) return { error: "notSelf" };
  const { error } = await ctx.supabase
    .from("profiles")
    .update({ is_active: raw.active === "1" })
    .eq("id", id.data);
  if (error) return { error: error.message.includes("last") ? "lastAdmin" : dbErrorKey(error) };
  refresh();
  return { ok: true };
}

export async function createUser(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const parsed = createUserSchema.safeParse(raw);
  if (!parsed.success) return zodToState(parsed.error);
  const { data, error } = await ctx.supabase.functions.invoke<{ id?: string; error?: string }>("create-user", {
    body: { ...parsed.data, locale: localeOf(raw.locale) },
  });
  if (error) {
    // A non-2xx answer carries the function's error code in its JSON body.
    const body = await (error as { context?: Response }).context?.json?.().catch(() => null);
    const code = typeof body?.error === "string" ? body.error : "generic";
    if (code === "emailTaken") return { fieldErrors: { email: "emailTaken" } };
    return { error: code };
  }
  if (!data?.id) return { error: "generic" };
  refresh();
  return { ok: true };
}

export async function setUserRole(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const id = uuid.safeParse(raw.id);
  const role = ROLES.find((r) => r === raw.role);
  if (!id.success || !role) return { error: "invalid" };
  if (id.data === ctx.user.id && role === "admin") return { error: "notSelf" };
  const { error } =
    raw.grant === "1"
      ? await ctx.supabase.from("user_roles").insert({ user_id: id.data, role_code: role })
      : await ctx.supabase.from("user_roles").delete().eq("user_id", id.data).eq("role_code", role);
  if (error) {
    if (error.code === "23505") return { ok: true };
    return { error: error.message.includes("last") ? "lastAdmin" : dbErrorKey(error) };
  }
  refresh();
  return { ok: true };
}
