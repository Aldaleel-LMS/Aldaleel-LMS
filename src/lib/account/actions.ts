import { revalidatePath } from "@/lib/runtime/cache";
import { invalidateCurrentUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { profileSchema } from "@/lib/validation/profile";
import { fieldErrors, type FieldErrors } from "@/lib/validation/auth";

export type ProfileState = { ok?: boolean; error?: string; fieldErrors?: FieldErrors };

export async function updateProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const get = (k: string) => (typeof formData.get(k) === "string" ? (formData.get(k) as string) : "");
  const parsed = profileSchema.safeParse({
    full_name: get("full_name"),
    phone: get("phone"),
    locale: get("locale"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return { error: "generic" };

  // Only the columns granted to "authenticated" are sent; RLS limits the row to the caller.
  // One name, stored for both languages.
  const { full_name, ...rest } = parsed.data;
  const { error } = await supabase
    .from("profiles")
    .update({ ...rest, full_name_ar: full_name, full_name_en: full_name })
    .eq("id", userId);
  if (error) return { error: "generic" };

  invalidateCurrentUser();
  revalidatePath("/", "layout");
  return { ok: true };
}
