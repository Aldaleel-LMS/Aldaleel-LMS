import { revalidatePath } from "@/lib/runtime/cache";
import { hasLocale } from "next-intl";
import { z } from "zod";
import { routing } from "@/i18n/routing";
import { NotAllowedError, requireRoleForAction } from "@/lib/auth/guard";
import { fieldErrors } from "@/lib/validation/auth";
import { email as emailSchema } from "@/lib/validation/common";
import { publicEnv } from "@/lib/env";
import type { FormState } from "@/lib/forms";

/** Roles an admin can give when creating an account. The admin role is granted from the list instead. */
export const CREATE_USER_ROLES = ["student", "trainer", "registrar"] as const;

const createUserSchema = z.object({
  fullName: z.string().trim().min(2, "nameShort").max(120, "nameLong"),
  email: emailSchema,
  password: z
    .string()
    .min(8, "passwordShort")
    .max(72, "passwordLong")
    .refine((v) => /\p{L}/u.test(v) && /\d/.test(v), "passwordWeak"),
  role: z.enum(CREATE_USER_ROLES, { error: "invalid" }),
});

const str = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
};

/**
 * Creates an account through the admin-only `create-user` Edge Function (the service-role
 * key lives there, never in the browser). The password goes straight from this form to Supabase Auth.
 */
export async function createUserAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  let ctx;
  try {
    ctx = await requireRoleForAction(["admin"]);
  } catch (e) {
    if (e instanceof NotAllowedError) return { error: "notAllowed" };
    throw e;
  }
  const parsed = createUserSchema.safeParse({
    fullName: str(formData, "fullName"),
    email: str(formData, "email"),
    password: str(formData, "password"),
    role: str(formData, "role"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const localeRaw = str(formData, "locale");
  const locale = hasLocale(routing.locales, localeRaw) ? localeRaw : routing.defaultLocale;

  try {
    const { data } = await ctx.supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return { error: "notAllowed" };
    const res = await fetch(`${publicEnv.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/create-user`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        apikey: publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      },
      body: JSON.stringify({
        name: parsed.data.fullName,
        email: parsed.data.email,
        password: parsed.data.password,
        role: parsed.data.role,
        locale,
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: unknown; error?: unknown };
    if (res.ok && typeof body.id === "string") {
      revalidatePath("/", "layout");
      return { ok: true };
    }
    if (body.error === "emailTaken") return { fieldErrors: { email: "emailTaken" } };
    if (body.error === "passwordWeak" || body.error === "passwordShort") {
      return { fieldErrors: { password: body.error } };
    }
    if (res.status === 404) return { error: "createUserNotEnabled" };
    return { error: "generic" };
  } catch {
    // A function that was never deployed can also fail its CORS preflight.
    return { error: "createUserNotEnabled" };
  }
}
