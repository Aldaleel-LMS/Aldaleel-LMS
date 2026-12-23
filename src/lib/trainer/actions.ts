import { revalidatePath } from "@/lib/runtime/cache";
import { redirect } from "next/navigation";
import { NotAllowedError, requireRoleForAction } from "@/lib/auth/guard";
import { dbErrorKey, formToObject, zodToState, type FormState } from "@/lib/forms";
import { uuid } from "@/lib/validation/common";
import { bulkQuestionIdsSchema } from "@/lib/validation/exams";

// Every action re-checks the caller; RLS limits a trainer to their own drafts.

async function guard() {
  try {
    return await requireRoleForAction(["trainer"]);
  } catch (e) {
    if (e instanceof NotAllowedError) return null;
    throw e;
  }
}

function refresh() {
  revalidatePath("/[locale]/admin", "layout");
  revalidatePath("/[locale]/learn", "layout");
}

function safeRedirect(v: unknown): string | null {
  return typeof v === "string" && v.startsWith("/") && !v.startsWith("//") ? v : null;
}

/** Deletes a trainer's own row; RLS decides what each table allows. */
export async function trainerDelete(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const tables = ["question_bank", "question_answers"] as const;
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
