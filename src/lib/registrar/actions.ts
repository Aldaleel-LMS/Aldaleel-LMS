import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { revalidatePath } from "@/lib/runtime/cache";
import { routing, type Locale } from "@/i18n/routing";
import { publicEnv } from "@/lib/env";
import { NotAllowedError, requireRoleForAction } from "@/lib/auth/guard";
import { dbErrorKey, formToObject, zodToState, type FormState } from "@/lib/forms";
import {
  correctPaymentSchema,
  decideEnrollmentSchema,
  directPaymentSchema,
  enrollSchema,
  handleRequestSchema,
  installmentPlanSchema,
  registrarPaymentSchema,
  traineeAccountSchema,
  traineeUpdateSchema,
  voidReceiptSchema,
} from "@/lib/validation/registrar";
import type { Database } from "@/lib/supabase/database.types";

// Actions of the Registration & Payment Officer. Each one checks the role here and then
// calls a database function that checks the permission and every rule again, so nothing
// here can be skipped by calling the API directly.

async function guard() {
  try {
    return await requireRoleForAction(["registrar"]);
  } catch (e) {
    if (e instanceof NotAllowedError) return null;
    throw e;
  }
}

const localeOf = (v: unknown): Locale =>
  typeof v === "string" && hasLocale(routing.locales, v) ? v : routing.defaultLocale;

const refresh = () => revalidatePath("/", "layout");

type AuthErrorLike = { code?: string; status?: number; message?: string };

export function signupErrorKey(error: AuthErrorLike): string {
  if (
    error.status === 429 ||
    error.code === "over_email_send_rate_limit" ||
    error.code === "over_request_rate_limit"
  )
    return "signupRateLimited";
  if (error.code === "weak_password") return "passwordWeak";
  if (error.code === "email_address_invalid") return "email";
  if (error.code === "signup_disabled") return "signupDisabled";
  // 5xx, usually "unexpected_failure" when Auth cannot send the confirmation email (SMTP login).
  if (error.status !== undefined && error.status >= 500) return "signupEmailFailed";
  return "signupFailed";
}

/**
 * Creates the trainee's sign-in account with the publishable key on a separate client that
 * keeps no session, so the officer stays signed in. The sign-up trigger gives the account a
 * profile and the student role, exactly as when trainees register themselves. If Supabase asks
 * for email confirmation, the trainee confirms their email and then signs in with the password.
 */
async function signUpTrainee(input: {
  email: string;
  password: string;
  full_name_ar: string | null;
  full_name_en: string | null;
  locale: Locale;
}): Promise<{ error?: string }> {
  const temp = createSupabaseClient<Database>(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: "aldaleel-registrar-signup",
      },
    },
  );
  try {
    const { error } = await temp.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: {
          full_name_ar: input.full_name_ar ?? undefined,
          full_name_en: input.full_name_en ?? undefined,
          locale: input.locale,
        },
        emailRedirectTo: `${publicEnv.NEXT_PUBLIC_SITE_URL}/${input.locale}/auth/confirm/?next=${encodeURIComponent(`/${input.locale}/learn`)}`,
      },
    });
    if (error && error.code !== "user_already_exists") return { error: signupErrorKey(error) };
  } catch {
    return { error: "network" };
  } finally {
    await temp.auth.signOut({ scope: "local" }).catch(() => undefined);
  }
  return {};
}

// ------------------------------------------------------------------ trainees
/** New trainee account, optionally enrolled in a group straight away (accepting a request). */
export async function createTrainee(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const parsed = traineeAccountSchema.safeParse(raw);
  if (!parsed.success) return zodToState(parsed.error);
  const v = parsed.data;
  const locale = localeOf(raw.locale);

  // No second account for the same person: check the email AND the phone first.
  const { data: matches, error: findError } = await ctx.supabase.rpc("registrar_find_accounts", {
    p_email: v.email,
    p_phone: v.phone ?? undefined,
  });
  if (findError) return { error: dbErrorKey(findError) };
  const staff = (matches ?? []).filter((m) => !m.is_trainee);
  if (staff.length > 0) {
    return {
      fieldErrors: staff.some((m) => m.match_email) ? { email: "emailStaff" } : { phone: "phoneStaff" },
    };
  }
  const existing = (matches ?? []).find((m) => m.is_trainee && m.id);
  if (existing?.id) {
    const by = existing.match_email ? "email" : "phone";
    redirect(`/${locale}/admin/registration/trainees/?id=${existing.id}&existing=${by}`);
  }

  const signup = await signUpTrainee({ ...v, locale });
  if (signup.error) return { error: signup.error };
  const { data: after, error } = await ctx.supabase.rpc("registrar_find_accounts", { p_email: v.email });
  if (error) return { error: dbErrorKey(error) };
  const created = (after ?? []).find((m) => m.is_trainee && m.match_email && m.id);
  // The address belongs to a staff account, which the officer may not touch.
  if (!created?.id) return { fieldErrors: { email: "emailStaff" } };
  const trainee = { id: created.id };
  if (v.phone) {
    await ctx.supabase.rpc("registrar_update_trainee", {
      p_user: trainee.id,
      p_full_name_ar: v.full_name_ar ?? "",
      p_full_name_en: v.full_name_en ?? "",
      p_phone: v.phone,
    });
  }

  if (v.group_id) {
    const { error } = await ctx.supabase.rpc("registrar_enroll", {
      p_user: trainee.id,
      p_group: v.group_id,
      p_request: v.request_id ?? undefined,
    });
    if (error) return { error: dbErrorKey(error) };
  }
  refresh();
  redirect(`/${locale}/admin/registration/trainees/?id=${trainee.id}&created=1`);
}

export async function updateTrainee(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const parsed = traineeUpdateSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodToState(parsed.error);
  const v = parsed.data;
  const { error } = await ctx.supabase.rpc("registrar_update_trainee", {
    p_user: v.id,
    p_full_name_ar: v.full_name_ar ?? "",
    p_full_name_en: v.full_name_en ?? "",
    p_phone: v.phone ?? "",
  });
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true };
}

export async function enrollTrainee(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const parsed = enrollSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodToState(parsed.error);
  const v = parsed.data;
  const { error } = await ctx.supabase.rpc("registrar_enroll", {
    p_user: v.user_id,
    p_group: v.group_id,
    p_request: v.request_id ?? undefined,
    p_note: v.note ?? undefined,
  });
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true };
}

// ------------------------------------------------------------------ requests
export async function decideEnrollment(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const parsed = decideEnrollmentSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodToState(parsed.error);
  const v = parsed.data;
  if (v.decision === "cancelled" && !v.note) return { fieldErrors: { note: "reasonRequired" } };
  const { error } = await ctx.supabase.rpc("registrar_decide_enrollment", {
    p_enrollment: v.id,
    p_decision: v.decision,
    p_note: v.note ?? undefined,
  });
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true };
}

export async function handleRegistrationRequest(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const parsed = handleRequestSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodToState(parsed.error);
  const v = parsed.data;
  if (v.status === "closed" && !v.note) return { fieldErrors: { note: "reasonRequired" } };
  const { error } = await ctx.supabase.rpc("registrar_handle_request", {
    p_request: v.id,
    p_status: v.status,
    p_note: v.note ?? undefined,
  });
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true };
}

// ------------------------------------------------------------------ payments and receipts
export async function recordTraineePayment(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const parsed = registrarPaymentSchema.safeParse(raw);
  if (!parsed.success) return zodToState(parsed.error);
  const v = parsed.data;
  const { data: receiptId, error } = await ctx.supabase.rpc("registrar_record_payment", {
    p_enrollment: v.enrollment_id,
    p_amount: v.amount_lyd as number,
    p_method: v.method,
    p_paid_on: v.paid_on as string,
    p_reference: v.reference ?? undefined,
    p_note: v.note ?? undefined,
  });
  if (error) return { error: dbErrorKey(error) };
  refresh();
  redirect(`/${localeOf(raw.locale)}/admin/registration/receipts/view/?id=${receiptId}&issued=1`);
}

/** Cash in hand: registers the trainee in the group when needed and issues the receipt. */
export async function recordDirectPayment(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const parsed = directPaymentSchema.safeParse(raw);
  if (!parsed.success) return zodToState(parsed.error);
  const v = parsed.data;
  const { data: receiptId, error } = await ctx.supabase.rpc("registrar_direct_payment", {
    p_user: v.user_id,
    p_group: v.group_id,
    p_kind: v.kind,
    p_amount: v.amount_lyd as number,
    p_paid_on: v.paid_on as string,
    p_method: v.method,
    p_reference: v.reference ?? undefined,
    p_note: v.note ?? undefined,
  });
  if (error) return { error: dbErrorKey(error) };
  refresh();
  redirect(`/${localeOf(raw.locale)}/admin/registration/receipts/view/?id=${receiptId}&issued=1`);
}

export async function confirmReportedPayment(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const id = typeof raw.id === "string" ? raw.id : "";
  const { data: receiptId, error } = await ctx.supabase.rpc("registrar_confirm_payment", { p_payment: id });
  if (error) return { error: dbErrorKey(error) };
  refresh();
  redirect(`/${localeOf(raw.locale)}/admin/registration/receipts/view/?id=${receiptId}&issued=1`);
}

/**
 * Admins only (receipts.void): correct a recorded payment. The original receipt is kept,
 * marked voided with the reason, and the corrected payment gets a new receipt linked to it.
 */
export async function correctPayment(_prev: FormState, formData: FormData): Promise<FormState> {
  let ctx;
  try {
    ctx = await requireRoleForAction(["admin"]);
  } catch (e) {
    if (e instanceof NotAllowedError) return { error: "notAllowed" };
    throw e;
  }
  const raw = formToObject(formData);
  const parsed = correctPaymentSchema.safeParse(raw);
  if (!parsed.success) return zodToState(parsed.error);
  const v = parsed.data;
  const { data: receiptId, error } = await ctx.supabase.rpc("correct_payment", {
    p_receipt: v.id,
    p_amount: v.amount_lyd as number,
    p_method: v.method,
    p_paid_on: v.paid_on as string,
    p_reference: v.reference ?? undefined,
    p_note: v.note ?? undefined,
    p_reason: v.reason,
  });
  if (error) return { error: dbErrorKey(error) };
  refresh();
  redirect(`/${localeOf(raw.locale)}/admin/registration/receipts/view/?id=${receiptId}&issued=1`);
}

/** Admins only (receipts.void): the documented correction of a wrong receipt. */
export async function voidReceipt(_prev: FormState, formData: FormData): Promise<FormState> {
  let ctx;
  try {
    ctx = await requireRoleForAction(["admin"]);
  } catch (e) {
    if (e instanceof NotAllowedError) return { error: "notAllowed" };
    throw e;
  }
  const parsed = voidReceiptSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodToState(parsed.error);
  const { error } = await ctx.supabase.rpc("void_receipt", {
    p_receipt: parsed.data.id,
    p_reason: parsed.data.reason,
  });
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true };
}

// ------------------------------------------------------------------ installment plans
const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** Sets an equal-installment plan; the last installment takes the rounding remainder so the sum equals the fee. */
export async function setInstallmentPlan(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const parsed = installmentPlanSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodToState(parsed.error);
  const v = parsed.data;
  const { data: enrollment, error: readError } = await ctx.supabase
    .from("enrollments")
    .select("amount_due_lyd")
    .eq("id", v.enrollment_id)
    .maybeSingle();
  if (readError) return { error: dbErrorKey(readError) };
  if (!enrollment) return { error: "noEnrollment" };
  if (enrollment.amount_due_lyd == null) return { error: "feeNotSet" };
  const n = v.count as number;
  const cents = Math.round(Number(enrollment.amount_due_lyd) * 100);
  const base = Math.floor(cents / n);
  const amounts = Array.from({ length: n }, (_, i) => (i === n - 1 ? cents - base * (n - 1) : base) / 100);
  const dates = Array.from({ length: n }, (_, i) => addDays(v.first_due as string, i * (v.interval_days as number)));
  const { error } = await ctx.supabase.rpc("registrar_set_installment_plan", {
    p_enrollment: v.enrollment_id,
    p_amounts: amounts,
    p_due_dates: dates,
  });
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true };
}
