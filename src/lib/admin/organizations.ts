import { revalidatePath } from "@/lib/runtime/cache";
import { redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { NotAllowedError, requireRoleForAction } from "@/lib/auth/guard";
import { dbErrorKey, formToObject, zodToState, type FormState } from "@/lib/forms";
import { parseEmployeeCsv } from "@/lib/org/csv";
import { uuid } from "@/lib/validation/common";
import {
  importSchema,
  memberSchema,
  memberUpdateSchema,
  organizationSchema,
} from "@/lib/validation/organizations";

// Staff manage organizations and their employee lists. RLS requires
// organizations.manage for every write, so this guard is the first of two checks.

async function guard() {
  try {
    return await requireRoleForAction(["admin"]);
  } catch (e) {
    if (e instanceof NotAllowedError) return null;
    throw e;
  }
}

const refresh = () => revalidatePath("/", "layout");

export type ImportState = FormState & { added?: number; problems?: { line: number; reason: string }[] };

export async function saveOrganization(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const parsed = organizationSchema.safeParse(raw);
  if (!parsed.success) return zodToState(parsed.error);
  const id = uuid.safeParse(raw.id);
  if (id.success) {
    const { error } = await ctx.supabase.from("organizations").update(parsed.data).eq("id", id.data);
    if (error) return { error: dbErrorKey(error) };
    refresh();
    return { ok: true };
  }
  const { data, error } = await ctx.supabase.from("organizations").insert(parsed.data).select("id").single();
  if (error) return { error: dbErrorKey(error) };
  refresh();
  const locale = typeof raw.locale === "string" && hasLocale(routing.locales, raw.locale) ? raw.locale : "ar";
  redirect(`/${locale}/admin/organizations/edit/?id=${data.id}&created=1`);
}

export async function addMember(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const parsed = memberSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodToState(parsed.error);
  const { error } = await ctx.supabase.from("organization_members").insert(parsed.data);
  if (error) {
    if (error.code === "23505") return { fieldErrors: { employee_email: "duplicate" } };
    return { error: dbErrorKey(error) };
  }
  refresh();
  return { ok: true };
}

export async function updateMember(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const parsed = memberUpdateSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodToState(parsed.error);
  const { id, ...row } = parsed.data;
  const { error } = await ctx.supabase.from("organization_members").update(row).eq("id", id);
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true };
}

export async function removeMember(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const id = uuid.safeParse(formToObject(formData).id);
  if (!id.success) return { error: "invalid" };
  const { error } = await ctx.supabase.from("organization_members").delete().eq("id", id.data);
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true };
}

/** Pasted CSV: new emails are added, known emails get the new name and number. */
export async function importMembers(_prev: ImportState, formData: FormData): Promise<ImportState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const parsed = importSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodToState(parsed.error);
  const { rows, problems } = parseEmployeeCsv(parsed.data.rows);
  if (rows.length === 0) return { error: "importEmpty", problems };
  const { error } = await ctx.supabase.from("organization_members").upsert(
    rows.map((r) => ({ ...r, organization_id: parsed.data.organization_id })),
    { onConflict: "organization_id,employee_email" },
  );
  if (error) return { error: dbErrorKey(error), problems };
  refresh();
  return { ok: true, added: rows.length, problems };
}
