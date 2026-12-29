import { z } from "zod";
import { invalidateCurrentUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { authErrorKey } from "@/lib/auth/actions";
import type { FormState } from "@/lib/forms";

const schema = z
  .object({
    current: z.string().min(1, "required").max(72, "passwordLong"),
    password: z
      .string()
      .min(8, "passwordShort")
      .max(72, "passwordLong")
      .refine((v) => /\p{L}/u.test(v) && /\d/.test(v), "passwordWeak"),
    confirm: z.string().min(1, "required"),
  })
  .refine((v) => v.password === v.confirm, { message: "passwordMismatch", path: ["confirm"] });

const get = (fd: FormData, k: string) => (typeof fd.get(k) === "string" ? (fd.get(k) as string) : "");

/** Changes the signed-in user's own password. The current password is checked first. */
export async function changeOwnPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = schema.safeParse({
    current: get(formData, "current"),
    password: get(formData, "password"),
    confirm: get(formData, "confirm"),
  });
  if (!parsed.success) {
    const out: Record<string, string> = {};
    for (const i of parsed.error.issues) {
      const key = String(i.path[0] ?? "form");
      if (!out[key]) out[key] = i.message;
    }
    return { fieldErrors: out };
  }
  if (parsed.data.current === parsed.data.password) return { fieldErrors: { password: "passwordSame" } };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = typeof data?.claims?.email === "string" ? data.claims.email : null;
  if (!email) return { error: "notAllowed" };

  // Proves it is the owner at the keyboard, not someone using a session left open.
  const check = await supabase.auth.signInWithPassword({ email, password: parsed.data.current });
  if (check.error) {
    const key = authErrorKey(check.error);
    return key === "invalidCredentials" ? { fieldErrors: { current: "currentWrong" } } : { error: key };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
    // The database service refuses a new password without the current one.
    current_password: parsed.data.current,
    data: { must_change_password: false },
  });
  if (error) {
    const key = authErrorKey(error);
    return key === "passwordRejected" || key === "passwordSame"
      ? { fieldErrors: { password: key } }
      : { error: key };
  }
  await supabase.auth.refreshSession();
  invalidateCurrentUser();
  return { ok: true };
}
