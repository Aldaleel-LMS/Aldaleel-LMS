import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRoleForAction, NotAllowedError } from "@/lib/auth/guard";
import { publicEnv } from "@/lib/env";
import { dbErrorKey, formToObject, zodToState, type FormState } from "@/lib/forms";
import { revalidatePath } from "@/lib/runtime/cache";
import { englishName } from "@/lib/validation/auth";
import { email, optionalPhone, uuid } from "@/lib/validation/common";
import { ENROLLMENT_STATUSES, USER_TYPES } from "./user-types";

// Admin → Users. Profile, type and enrolments are written with the admin's own session, so the
// database applies its rules. Creating, deleting and login details need the service key and
// go through the admin-only Edge Functions.

type Context = Awaited<ReturnType<typeof requireRoleForAction>>;

const isAdmin = (ctx: Context) => ctx.user.roles.includes("admin");

/**
 * Runs one form of the users screens: validated, then reload what is shown. Admin only, unless
 * the registration manager is let in; the database then limits them to trainee accounts.
 */
function adminAction<S extends z.ZodType>(
  schema: S,
  run: (ctx: Context, data: z.output<S>) => Promise<FormState | void>,
  registrarToo = false,
) {
  return async (_prev: FormState, formData: FormData): Promise<FormState> => {
    let ctx: Context;
    try {
      ctx = await requireRoleForAction(registrarToo ? ["admin", "registrar"] : ["admin"]);
    } catch (e) {
      if (e instanceof NotAllowedError) return { error: "notAllowed" };
      throw e;
    }
    const parsed = schema.safeParse(formToObject(formData));
    if (!parsed.success) return zodToState(parsed.error);
    const failed = await run(ctx, parsed.data);
    if (failed) return failed;
    revalidatePath("/", "layout");
    return { ok: true };
  };
}

type DbError = Parameters<typeof dbErrorKey>[0];

function failure(error: DbError): FormState {
  if (error.hint === "last_admin") return { error: "lastAdmin" };
  if (error.hint === "group_full") return { error: "groupFull" };
  return { error: dbErrorKey(error) };
}

/** Calls an Edge Function with the admin's session; nothing returned means it worked. */
async function callFunction(
  ctx: Context,
  name: "create-user" | "manage-user",
  body: object,
  onOk?: (reply: { email?: string }) => void,
): Promise<FormState | void> {
  const { data } = await ctx.supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return { error: "notAllowed" };
  try {
    const res = await fetch(`${publicEnv.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/${name}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        apikey: publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      onOk?.((await res.json().catch(() => ({}))) as { email?: string });
      return;
    }
    const { error } = (await res.json().catch(() => ({}))) as { error?: string };
    if (error === "emailTaken") return { fieldErrors: { email: error } };
    if (error === "passwordWeak" || error === "passwordShort") return { fieldErrors: { password: error } };
    if (error === "notSelf" || error === "userHasRecords") return { error };
    return { error: "generic" };
  } catch {
    return { error: "generic" };
  }
}

const password = z
  .string()
  .min(8, "passwordShort")
  .max(72, "passwordLong")
  .refine((v) => /\p{L}/u.test(v) && /\d/.test(v), "passwordWeak");

const userType = z.enum(USER_TYPES, { error: "invalid" });
const fullName = englishName;

export const createUser = adminAction(
  z.object({ fullName, email, password, phone: optionalPhone, role: userType, locale: z.enum(["ar", "en"]).catch("ar") }),
  async (ctx, { fullName: name, phone, ...rest }) => {
    if (!isAdmin(ctx) && rest.role !== "student") return { error: "notAllowed" };
    let emailed = "";
    const failed = await callFunction(ctx, "create-user", { name, ...rest }, (reply) => (emailed = reply.email ?? ""));
    if (failed) return failed;
    const done = (): FormState => {
      revalidatePath("/", "layout");
      return { ok: true, notice: emailed };
    };
    if (!phone) return done();
    // The account exists now; its phone is saved as a second step.
    const found = await ctx.supabase.rpc("admin_list_users", { p_search: rest.email });
    const made = found.data?.find((u) => u.email.toLowerCase() === rest.email.toLowerCase());
    const saved = !made
      ? null
      : isAdmin(ctx)
        ? await ctx.supabase.from("profiles").update({ phone }).eq("id", made.id)
        : await ctx.supabase.rpc("registrar_update_trainee", {
            p_user: made.id,
            p_full_name_ar: made.full_name_ar ?? "",
            p_full_name_en: made.full_name_en ?? "",
            p_phone: phone,
          });
    if (!saved || saved.error) {
      revalidatePath("/", "layout");
      return { error: "phoneNotSaved" };
    }
    return done();
  },
  true,
);

export const updateUser = adminAction(
  z.object({
    id: uuid,
    fullName,
    phone: optionalPhone,
    role: userType.optional(),
  }),
  async (ctx, { id, role, fullName: name, phone }) => {
    // One name, stored for both languages.
    const profile = { full_name_ar: name, full_name_en: name, phone };
    if (!isAdmin(ctx)) {
      // Name and phone of a trainee only; the type cannot be changed.
      const { error } = await ctx.supabase.rpc("registrar_update_trainee", {
        p_user: id,
        p_full_name_ar: name,
        p_full_name_en: name,
        p_phone: phone ?? "",
      });
      return error ? failure(error) : undefined;
    }
    const saved = await ctx.supabase.from("profiles").update(profile).eq("id", id);
    if (saved.error) return failure(saved.error);
    // An admin cannot change their own type, so the field is not sent for their own account.
    if (!role || id === ctx.user.id) return;
    // The new role first, then the others: the account is never left without one.
    const granted = await ctx.supabase.from("user_roles").insert({ user_id: id, role_code: role });
    if (granted.error && granted.error.code !== "23505") return failure(granted.error);
    const removed = await ctx.supabase.from("user_roles").delete().eq("user_id", id).neq("role_code", role);
    if (removed.error) return failure(removed.error);
  },
  true,
);

export const setUserActive = adminAction(
  z.object({ id: uuid, active: z.enum(["0", "1"]) }),
  async (ctx, { id, active }) => {
    const { error } = await ctx.supabase.rpc("admin_set_user_active", { p_user: id, p_active: active === "1" });
    if (error) return failure(error);
  },
);

export const setPassword = adminAction(z.object({ id: uuid, password }), (ctx, d) =>
  callFunction(ctx, "manage-user", { action: "set_password", userId: d.id, password: d.password }),
);

export const setEmail = adminAction(z.object({ id: uuid, email }), (ctx, d) =>
  callFunction(ctx, "manage-user", { action: "set_email", userId: d.id, email: d.email }),
);

export const deleteUser = adminAction(
  z.object({ id: uuid, confirm: z.literal("on", { error: "required" }), locale: z.enum(["ar", "en"]).catch("ar") }),
  async (ctx, { id, locale }) => {
    const failed = await callFunction(ctx, "manage-user", { action: "delete", userId: id });
    if (failed) return failed;
    revalidatePath("/", "layout");
    redirect(`/${locale}/admin/`);
  },
);

/**
 * Registrations in the database belong to a course group. The admin only picks the course:
 * the trainee joins its open group, or a general (unlisted) group made on first use.
 */
export const enrollUser = adminAction(z.object({ id: uuid, course_id: uuid }), async (ctx, { id, course_id }) => {
  const groups = await ctx.supabase
    .from("course_groups")
    .select("id, code, status, courses!inner(slug)")
    .eq("course_id", course_id)
    .order("created_at", { ascending: false });
  if (groups.error) return failure(groups.error);
  const course = await ctx.supabase.from("courses").select("slug").eq("id", course_id).single();
  if (course.error) return failure(course.error);
  const generalCode = `GEN-${course.data.slug}`.slice(0, 40);

  const mine = await ctx.supabase
    .from("enrollments")
    .select("id, status, group_id")
    .eq("user_id", id)
    .in("group_id", groups.data.map((g) => g.id));
  if (mine.error) return failure(mine.error);
  if (mine.data.some((e) => e.status !== "cancelled")) return { error: "alreadyEnrolled" };

  let groupId = (groups.data.find((g) => g.status === "open") ?? groups.data.find((g) => g.code === generalCode))?.id;
  if (!groupId) {
    const made = await ctx.supabase
      .from("course_groups")
      .insert({ course_id, code: generalCode, capacity: 1000, status: "draft" })
      .select("id")
      .single();
    if (made.error) return failure(made.error);
    groupId = made.data.id;
  }

  const earlier = mine.data.find((e) => e.group_id === groupId);
  const { error } = earlier
    ? await ctx.supabase.from("enrollments").update({ status: "confirmed" }).eq("id", earlier.id)
    : await ctx.supabase.from("enrollments").insert({ user_id: id, group_id: groupId, status: "confirmed" });
  if (error) return failure(error);
});

export const setTrainerCode = adminAction(
  z.object({ id: uuid, code: z.string().trim().toUpperCase().regex(/^[A-Z]{0,3}$/, "trainerCodeFormat") }),
  async (ctx, { id, code }) => {
    const { error } = await ctx.supabase.rpc("admin_set_trainer_code", { p_user: id, p_code: code });
    if (error) return error.code === "23505" ? { error: "trainerCodeTaken" } : failure(error);
  },
);

export const setEnrollmentTrainer = adminAction(
  z.object({ enrollment_id: uuid, trainer_id: uuid }),
  async (ctx, { enrollment_id, trainer_id }) => {
    const { error } = await ctx.supabase.rpc("set_enrollment_trainer", { p_enrollment: enrollment_id, p_trainer: trainer_id });
    if (error) return error.hint === "trainer_code_missing" ? { error: "trainerCode" } : failure(error);
  },
  true,
);

export const setEnrollmentStatus = adminAction(
  z.object({ enrollment_id: uuid, status: z.enum(ENROLLMENT_STATUSES, { error: "invalid" }) }),
  async (ctx, { enrollment_id, status }) => {
    const { error } = isAdmin(ctx)
      ? await ctx.supabase.from("enrollments").update({ status }).eq("id", enrollment_id)
      : await ctx.supabase.rpc("registrar_set_enrollment", { p_enrollment: enrollment_id, p_status: status });
    if (error) return failure(error);
  },
  true,
);
