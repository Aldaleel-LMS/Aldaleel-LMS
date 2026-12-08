import { revalidatePath } from "@/lib/runtime/cache";
import { redirect } from "next/navigation";
import { NotAllowedError, requireRoleForAction } from "@/lib/auth/guard";
import { dbErrorKey, formToObject, zodToState, type FormState } from "@/lib/forms";
import { uuid } from "@/lib/validation/common";
import { materialSchema, parseAttendanceSheet } from "@/lib/validation/trainer";
import { bulkQuestionIdsSchema } from "@/lib/validation/exams";

// Every action re-checks the caller; RLS (private.can_manage_group) and the
// attendance trigger check assignment, membership and timing again.

async function guard() {
  try {
    return await requireRoleForAction(["trainer"]);
  } catch (e) {
    if (e instanceof NotAllowedError) return null;
    throw e;
  }
}

function refresh() {
  revalidatePath("/[locale]/trainer", "layout");
  revalidatePath("/[locale]/learn", "layout");
}

function safeRedirect(v: unknown): string | null {
  return typeof v === "string" && v.startsWith("/") && !v.startsWith("//") ? v : null;
}

/** Saves the whole attendance sheet of one session (insert or correct). */
export async function saveAttendance(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const sheet = parseAttendanceSheet(formToObject(formData));
  if (!sheet.ok) return sheet.error ? { error: sheet.error } : { fieldErrors: sheet.fieldErrors };
  const { error } = await ctx.supabase.from("attendance").upsert(
    sheet.entries.map((e) => ({ ...e, session_id: sheet.sessionId })),
    { onConflict: "session_id,enrollment_id" },
  );
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true };
}

export async function saveMaterial(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const parsed = materialSchema.safeParse(raw);
  if (!parsed.success) return zodToState(parsed.error);
  if (raw.id !== undefined) {
    const id = uuid.safeParse(raw.id);
    if (!id.success) return { error: "invalid" };
    const { group_id: _group, ...fields } = parsed.data;
    const { error } = await ctx.supabase.from("group_materials").update(fields).eq("id", id.data);
    if (error) return { error: dbErrorKey(error) };
  } else {
    const { error } = await ctx.supabase.from("group_materials").insert(parsed.data);
    if (error) return { error: dbErrorKey(error) };
  }
  refresh();
  return { ok: true };
}

/** Deletes a trainer's own row; RLS decides what each table allows. */
export async function trainerDelete(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const tables = ["group_materials", "question_bank", "question_answers"] as const;
  const table = tables.find((t) => t === raw.table);
  const id = uuid.safeParse(raw.id);
  if (!table || !id.success) return { error: "invalid" };
  const { data, error } = await ctx.supabase.from(table).delete().eq("id", id.data).select("id");
  if (error) return { error: dbErrorKey(error) };
  if (!data || data.length === 0) return { error: "notAllowed" };
  refresh();
  const back = safeRedirect(raw.redirect);
  if (back) redirect(back);
  return { ok: true };
}

/**
 * Deletes the ticked questions the trainer wrote that are still drafts (RLS
 * allows nothing else); the rest are counted as skipped.
 */
export async function trainerDeleteQuestions(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const ids = raw.question_ids === undefined ? [] : ([] as string[]).concat(raw.question_ids);
  const parsed = bulkQuestionIdsSchema.safeParse({ question_ids: ids });
  if (!parsed.success) return zodToState(parsed.error);
  const unique = [...new Set(parsed.data.question_ids)];
  const { data, error } = await ctx.supabase
    .from("question_bank")
    .delete()
    .in("id", unique)
    .eq("created_by", ctx.user.id)
    .eq("status", "draft")
    .select("id");
  if (error) return { error: dbErrorKey(error) };
  const done = data?.length ?? 0;
  refresh();
  return { ok: true, counts: { done, locked: unique.length - done, incomplete: 0, unchanged: 0 } };
}
