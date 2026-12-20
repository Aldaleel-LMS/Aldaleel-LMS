import { revalidatePath } from "@/lib/runtime/cache";
import { z } from "zod";
import { NotAllowedError, requireRoleForAction } from "@/lib/auth/guard";
import { email as emailSchema, uuid } from "@/lib/validation/common";
import { publicEnv } from "@/lib/env";
import type { FormState } from "@/lib/forms";

const passwordSchema = z
  .string()
  .min(8, "passwordShort")
  .max(72, "passwordLong")
  .refine((v) => /\p{L}/u.test(v) && /\d/.test(v), "passwordWeak");

const str = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
};

/**
 * An admin's control over ANOTHER account's login details, through the admin-only `manage-user`
 * Edge Function (the service-role key lives there). The function writes the audit record first.
 */
export async function manageUserCredentials(_prev: FormState, formData: FormData): Promise<FormState> {
  let ctx;
  try {
    ctx = await requireRoleForAction(["admin"]);
  } catch (e) {
    if (e instanceof NotAllowedError) return { error: "notAllowed" };
    throw e;
  }
  const action = str(formData, "action");
  const id = uuid.safeParse(str(formData, "id"));
  if (!id.success) return { error: "invalid" };
  if (id.data === ctx.user.id) return { error: "notSelf" };

  let body: Record<string, string>;
  if (action === "set_password") {
    const p = passwordSchema.safeParse(str(formData, "password"));
    if (!p.success) return { fieldErrors: { password: p.error.issues[0].message } };
    body = { action, userId: id.data, password: p.data };
  } else if (action === "set_email") {
    const e = emailSchema.safeParse(str(formData, "email"));
    if (!e.success) return { fieldErrors: { email: "email" } };
    body = { action, userId: id.data, email: e.data };
  } else if (action === "force_change") {
    body = { action, userId: id.data };
  } else {
    return { error: "invalid" };
  }

  try {
    const { data } = await ctx.supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return { error: "notAllowed" };
    const res = await fetch(`${publicEnv.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/manage-user`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        apikey: publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      },
      body: JSON.stringify(body),
    });
    const out = (await res.json().catch(() => ({}))) as { ok?: unknown; error?: unknown };
    if (res.ok && out.ok === true) {
      revalidatePath("/", "layout");
      return { ok: true };
    }
    if (out.error === "emailTaken") return { fieldErrors: { email: "emailTaken" } };
    if (out.error === "passwordWeak" || out.error === "passwordShort") {
      return { fieldErrors: { password: out.error } };
    }
    if (out.error === "notSelf") return { error: "notSelf" };
    if (res.status === 404 && out.error !== "notFound") return { error: "createUserNotEnabled" };
    return { error: "generic" };
  } catch {
    return { error: "createUserNotEnabled" };
  }
}
