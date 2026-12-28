import { z } from "zod";
import { requireRoleForAction, NotAllowedError } from "@/lib/auth/guard";
import { dbErrorKey, formToObject, zodToState, type FormState } from "@/lib/forms";
import { revalidatePath } from "@/lib/runtime/cache";
import { uuid } from "@/lib/validation/common";

// Registering and collecting. The database checks the permission again.

type Context = Awaited<ReturnType<typeof requireRoleForAction>>;

function action<S extends z.ZodType>(
  schema: S,
  run: (ctx: Context, data: z.output<S>) => Promise<FormState>,
) {
  return async (_prev: FormState, formData: FormData): Promise<FormState> => {
    let ctx: Context;
    try {
      ctx = await requireRoleForAction(["admin", "registrar"]);
    } catch (e) {
      if (e instanceof NotAllowedError) return { error: "notAllowed" };
      throw e;
    }
    const parsed = schema.safeParse(formToObject(formData));
    if (!parsed.success) return zodToState(parsed.error);
    const state = await run(ctx, parsed.data);
    if (state.ok) revalidatePath("/", "layout");
    return state;
  };
}

const money = z.coerce.number({ error: "invalid" }).positive("invalid").max(1_000_000, "invalid");
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "invalid");

/** Adds the ticked users to a course; each then waits for payment. */
const ENROL_HINTS: Record<string, string> = {
  no_price: "noPrice",
  trainer_required: "trainerRequired",
  trainer_code_missing: "trainerCode",
  group_unavailable: "groupUnavailable",
  group_full: "groupFull",
};

export const addToCourse = action(
  z.object({
    users: z
      .string()
      .transform((v) => v.split(",").filter(Boolean))
      .pipe(z.array(uuid).min(1, "required").max(200, "invalid")),
    course_id: uuid,
    trainer_id: uuid.or(z.literal("")),
    group_id: uuid.or(z.literal("")).optional(),
    date: day,
    months: z.coerce.number({ error: "invalid" }).int().min(1).max(36).optional(),
  }),
  async (ctx, d) => {
    const { data, error } = await ctx.supabase.rpc("registration_enroll", {
      p_users: d.users,
      p_course: d.course_id,
      p_trainer: d.trainer_id || null,
      p_date: d.date,
      p_group: d.group_id || null,
      p_months: d.months ?? null,
    });
    if (error) return { error: ENROL_HINTS[error.hint ?? ""] ?? dbErrorKey(error) };
    return data ? { ok: true, counts: { added: data } } : { error: "noneAdded" };
  },
);

export const editSubscription = action(
  z.object({
    enrollment_id: uuid,
    trainer_id: uuid,
    date: day,
    months: z.coerce.number().int().min(0).max(36),
  }),
  async (ctx, d) => {
    const { error } = await ctx.supabase.rpc("subscription_edit", {
      p_enrollment: d.enrollment_id,
      p_trainer: d.trainer_id,
      p_date: d.date,
      // Nothing chosen keeps the length.
      p_months: d.months || null,
    });
    if (error) return { error: ENROL_HINTS[error.hint ?? ""] ?? dbErrorKey(error) };
    return { ok: true };
  },
);

const change = (rpc: "subscription_cancel" | "subscription_delete") =>
  action(z.object({ enrollment_id: uuid }), async (ctx, d) => {
    const { error } = await ctx.supabase.rpc(rpc, { p_enrollment: d.enrollment_id });
    return error ? { error: dbErrorKey(error) } : { ok: true };
  });

export const cancelSubscription = change("subscription_cancel");
export const deleteSubscription = change("subscription_delete");

const PAY_HINTS: Record<string, string> = {
  over_balance: "overBalance",
  second_payment: "secondPayment",
  full_only: "fullOnly",
  first_part: "firstPart",
  invalid_date: "invalidDate",
  fee_not_set: "feeNotSet",
};

/** Confirms money received; the database issues the receipt. */
export const collectPayment = action(
  z.object({
    enrollment_id: uuid,
    amount: money,
    method: z.enum(["cash", "bank_transfer"], { error: "invalid" }),
    paid_on: day,
  }),
  async (ctx, d) => {
    const { error } = await ctx.supabase.rpc("registrar_record_payment", {
      p_enrollment: d.enrollment_id,
      p_amount: d.amount,
      p_method: d.method,
      p_paid_on: d.paid_on,
    });
    if (error) return { error: PAY_HINTS[error.hint ?? ""] ?? dbErrorKey(error) };
    return { ok: true };
  },
);
