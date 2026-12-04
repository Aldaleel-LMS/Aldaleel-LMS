"use server";

import { revalidatePath } from "next/cache";
import { NotAllowedError, requireRoleForAction } from "@/lib/auth/guard";
import { dbErrorKey, formToObject, zodToState, type FormState } from "@/lib/forms";
import { issueSchema, revokeSchema } from "@/lib/validation/certificates";

// The database functions check certificates.manage again and do the snapshot.

async function guard() {
  try {
    return await requireRoleForAction(["admin"]);
  } catch (e) {
    if (e instanceof NotAllowedError) return null;
    throw e;
  }
}

function refresh() {
  revalidatePath("/[locale]/admin", "layout");
  revalidatePath("/[locale]/learn", "layout");
  revalidatePath("/[locale]/verify", "layout");
}

export async function issueCertificate(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const parsed = issueSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodToState(parsed.error);
  const { error } = await ctx.supabase.rpc("issue_certificate", {
    p_enrollment_id: parsed.data.enrollment_id,
    p_type: parsed.data.type,
    ...(parsed.data.holder_name_ar ? { p_holder_name_ar: parsed.data.holder_name_ar } : {}),
    ...(parsed.data.holder_name_en ? { p_holder_name_en: parsed.data.holder_name_en } : {}),
  });
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true };
}

export async function revokeCertificate(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const parsed = revokeSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodToState(parsed.error);
  const { error } = await ctx.supabase.rpc("revoke_certificate", {
    p_certificate_id: parsed.data.id,
    p_reason: parsed.data.reason,
  });
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true };
}
