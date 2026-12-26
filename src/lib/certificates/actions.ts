import { z } from "zod";
import { requireRoleForAction, NotAllowedError } from "@/lib/auth/guard";
import { dbErrorKey, formToObject, zodToState, type FormState } from "@/lib/forms";
import { revalidatePath } from "@/lib/runtime/cache";
import { englishName } from "@/lib/validation/auth";
import { uuid } from "@/lib/validation/common";

// Issuing and revoking certificates. The database checks the permission and the rules.

type Context = Awaited<ReturnType<typeof requireRoleForAction>>;
type DbError = { code?: string; hint?: string | null } | null;

const HINTS: Record<string, string> = {
  holder_name_missing: "holderName",
  certificate_exists: "certificateExists",
  certificate_not_eligible: "notEligible",
  certificate_requirements_unmet: "requirementsUnmet",
  certificate_disabled: "certificateDisabled",
};

function action<S extends z.ZodType>(schema: S, run: (ctx: Context, data: z.output<S>) => PromiseLike<{ error: DbError }>) {
  return async (_prev: FormState, formData: FormData): Promise<FormState> => {
    let ctx: Context;
    try {
      ctx = await requireRoleForAction(["admin"]);
    } catch (e) {
      if (e instanceof NotAllowedError) return { error: "notAllowed" };
      throw e;
    }
    const parsed = schema.safeParse(formToObject(formData));
    if (!parsed.success) return zodToState(parsed.error);
    const { error } = await run(ctx, parsed.data);
    if (error) return { error: HINTS[error.hint ?? ""] ?? dbErrorKey(error) };
    revalidatePath("/", "layout");
    return { ok: true };
  };
}

export const issueCertificate = action(
  z.object({
    enrollment_id: uuid,
    type: z.enum(["completion", "attendance"], { error: "invalid" }),
    holder: englishName,
  }),
  (ctx, d) =>
    ctx.supabase.rpc("issue_certificate", {
      p_enrollment_id: d.enrollment_id,
      p_type: d.type,
      p_holder_name_ar: d.holder,
      p_holder_name_en: d.holder,
    }),
);

export const revokeCertificate = action(
  z.object({ certificate_id: uuid, reason: z.string().trim().min(1, "required").max(500, "invalid") }),
  (ctx, d) => ctx.supabase.rpc("revoke_certificate", { p_certificate_id: d.certificate_id, p_reason: d.reason }),
);

export const replaceCertificate = action(
  z.object({
    certificate_id: uuid,
    reason: z.string().trim().min(1, "required").max(500, "invalid"),
    holder: englishName,
  }),
  (ctx, d) =>
    ctx.supabase.rpc("replace_certificate", {
      p_certificate_id: d.certificate_id,
      p_reason: d.reason,
      p_holder_name: d.holder,
    }),
);
