import { requireRoleForAction, NotAllowedError } from "@/lib/auth/guard";
import { dbErrorKey, formToObject, type FormState } from "@/lib/forms";
import { revalidatePath } from "@/lib/runtime/cache";
import { isSingle, SETTING_GROUPS, settingRow, type SettingGroup } from "./setting-keys";

/** Saves one group of the platform settings. */
export async function saveSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  let ctx: Awaited<ReturnType<typeof requireRoleForAction>>;
  try {
    ctx = await requireRoleForAction(["admin"]);
  } catch (e) {
    if (e instanceof NotAllowedError) return { error: "notAllowed" };
    throw e;
  }
  const form = formToObject(formData);
  const keys = SETTING_GROUPS[form.group as SettingGroup];
  if (!keys) return { error: "invalid" };
  if (Object.values(form).some((v) => String(v).length > 20_000)) return { error: "invalid" };
  const locale = form.locale === "en" ? "en" : "ar";
  // Rows of one request must carry the same columns, or the missing ones would be cleared.
  for (const single of [true, false]) {
    const rows = keys.filter((key) => isSingle(key) === single).map((key) => settingRow(key, form, locale));
    if (!rows.length) continue;
    const { error } = await ctx.supabase.from("site_settings").upsert(rows);
    if (error) return { error: dbErrorKey(error) };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
