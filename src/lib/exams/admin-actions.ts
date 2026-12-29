import { revalidatePath } from "@/lib/runtime/cache";
import { redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing, type Locale } from "@/i18n/routing";
import { NotAllowedError, requireRoleForAction } from "@/lib/auth/guard";
import { dbErrorKey, formToObject, zodToState, type FormState } from "@/lib/forms";
import { uuid } from "@/lib/validation/common";
import { newAnswers } from "@/lib/exams/new-answers";
import { BULK_OPS, planAdd, planBulk, planTransfer } from "@/lib/exams/bank-picker";
import {
  answerSchema,
  isMatching,
  bulkQuestionIdsSchema,
  examQuestionsSchema,
  examSchema,
  QUESTION_STATUSES,
  questionSchema,
} from "@/lib/validation/exams";

// Every action re-checks the caller; RLS and the triggers check again (exams.manage).

// Also the presenting trainer's; the database decides for which course.
async function guard() {
  try {
    return await requireRoleForAction(["trainer"]);
  } catch (e) {
    if (e instanceof NotAllowedError) return null;
    throw e;
  }
}

/** Trainers may draft and propose questions; the triggers keep approval for exam managers. */
async function questionGuard() {
  try {
    return await requireRoleForAction(["trainer"]);
  } catch (e) {
    if (e instanceof NotAllowedError) return null;
    throw e;
  }
}

function localeFrom(raw: Record<string, unknown>): Locale {
  const v = raw.locale;
  return typeof v === "string" && hasLocale(routing.locales, v) ? v : routing.defaultLocale;
}

function refresh() {
  revalidatePath("/[locale]/admin", "layout");
  revalidatePath("/[locale]/learn", "layout");
}

/** Creates a question (then opens it to add answers) or updates one. */
export async function saveQuestion(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await questionGuard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const parsed = questionSchema.safeParse(raw);
  if (!parsed.success) return zodToState(parsed.error);
  const { course_id, case_id, case_title, scenario_ar, scenario_en, ...input } = parsed.data;
  const fields: typeof input & { case_id: string | null } = { ...input, case_id: null };
  const answers = raw.id === undefined ? newAnswers(raw, input.type) : [];
  if (!answers) return { error: isMatching(input.type) ? "pairIncomplete" : "invalid" };
  if (input.type === "case") {
    if (case_id) {
      fields.case_id = case_id;
    } else {
      if (!case_title) return { fieldErrors: { case_title: "required" } };
      if (!scenario_ar && !scenario_en) return { fieldErrors: { scenario_ar: "required", scenario_en: "required" } };
      const { data: made, error } = await ctx.supabase
        .from("question_cases")
        .insert({ title: case_title, scenario_ar, scenario_en })
        .select("id")
        .single();
      if (error || !made) return { error: error ? dbErrorKey(error) : "generic" };
      fields.case_id = made.id;
    }
  }
  // A form without the course field (the trainer's) keeps the question's course as it is.
  const row = course_id === undefined ? fields : { ...fields, course_id: course_id || null };
  if (raw.id !== undefined) {
    const id = uuid.safeParse(raw.id);
    if (!id.success) return { error: "invalid" };
    const { error } = await ctx.supabase.from("question_bank").update(row).eq("id", id.data);
    if (error) return { error: dbErrorKey(error) };
    refresh();
    return { ok: true };
  }
  const { data, error } = await ctx.supabase.from("question_bank").insert(row).select("id").single();
  if (error || !data) return { error: error ? dbErrorKey(error) : "generic" };
  if (answers.length > 0) {
    const { error: answerError } = await ctx.supabase
      .from("question_answers")
      .insert(answers.map((a) => ({ ...a, question_id: data.id })));
    if (answerError) {
      // No question is left behind without the answers typed with it.
      await ctx.supabase.from("question_bank").delete().eq("id", data.id);
      return { error: dbErrorKey(answerError) };
    }
  }
  refresh();
  redirect(`/${localeFrom(raw)}/admin/questions/edit/?id=${data.id}`);
}

/**
 * Saves a reviewed translation/explanation draft. Only fields that are still empty are
 * written, so nothing a person typed is ever replaced.
 */
export async function saveQuestionAssist(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const id = uuid.safeParse(raw.question_id);
  if (!id.success) return { error: "invalid" };
  const { data: q, error: readError } = await ctx.supabase
    .from("question_bank")
    .select("stem_ar, stem_en, explanation_ar, explanation_en, question_answers(id, label_ar, label_en)")
    .eq("id", id.data)
    .maybeSingle();
  if (readError || !q) return { error: readError ? dbErrorKey(readError) : "invalid" };

  const value = (key: string, max: number) => {
    const v = raw[key];
    return typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
  };
  // Answers first: a failure here leaves the question still listed as missing its translation.
  for (const a of q.question_answers) {
    const patch: { label_ar?: string; label_en?: string } = {};
    for (const lang of ["ar", "en"] as const) {
      const next = value(`answer_${lang}_${a.id}`, 1000);
      if (next && !a[`label_${lang}`]?.trim()) patch[`label_${lang}`] = next;
    }
    if (Object.keys(patch).length === 0) continue;
    const { error } = await ctx.supabase.from("question_answers").update(patch).eq("id", a.id);
    if (error) return { error: dbErrorKey(error) };
  }
  const row: Partial<Record<"stem_ar" | "stem_en" | "explanation_ar" | "explanation_en", string>> = {};
  for (const key of ["stem_ar", "stem_en", "explanation_ar", "explanation_en"] as const) {
    const next = value(key, 5000);
    if (next && !q[key]?.trim()) row[key] = next;
  }
  if (Object.keys(row).length > 0) {
    const { error } = await ctx.supabase.from("question_bank").update(row).eq("id", id.data);
    if (error) return { error: dbErrorKey(error) };
  }
  refresh();
  return { ok: true };
}

export async function addAnswer(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await questionGuard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const parsed = answerSchema.safeParse(raw);
  if (!parsed.success) return zodToState(parsed.error);
  if (raw.pair === "1" && !parsed.data.match_ar && !parsed.data.match_en)
    return { fieldErrors: { match_ar: "required", match_en: "required" } };
  const { error } = await ctx.supabase.from("question_answers").insert(parsed.data);
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true };
}

/** Marks an answer right or wrong (only while the question is not approved). */
export async function setAnswerCorrect(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await questionGuard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const id = uuid.safeParse(raw.id);
  if (!id.success) return { error: "invalid" };
  const { error } = await ctx.supabase
    .from("question_answers")
    .update({ is_correct: raw.is_correct === "true" })
    .eq("id", id.data);
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true };
}

export async function setQuestionStatus(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await questionGuard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const id = uuid.safeParse(raw.id);
  const status = QUESTION_STATUSES.find((s) => s === raw.status);
  if (!id.success || !status) return { error: "invalid" };
  const { error } = await ctx.supabase.from("question_bank").update({ status }).eq("id", id.data);
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true };
}

export async function saveExam(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const parsed = examSchema.safeParse(raw);
  if (!parsed.success) return zodToState(parsed.error);
  const fields = { ...parsed.data, pass_score: parsed.data.pass_score as number };
  if (raw.id !== undefined) {
    const id = uuid.safeParse(raw.id);
    if (!id.success) return { error: "invalid" };
    const { error } = await ctx.supabase.from("exams").update(fields).eq("id", id.data);
    if (error) return { error: dbErrorKey(error) };
    refresh();
    return { ok: true };
  }
  const { data, error } = await ctx.supabase.from("exams").insert(fields).select("id").single();
  if (error || !data) return { error: error ? dbErrorKey(error) : "generic" };
  refresh();
  redirect(`/${localeFrom(raw)}/admin/exams/edit/?id=${data.id}`);
}

/**
 * Adds the ticked bank questions to an exam, after the ones already in it, with
 * their answers (answers live on the question). With approve=true, ticked drafts
 * and questions in review that are complete are approved first; the database
 * trigger still checks the caller may approve and that each one is complete.
 */
export async function addExamQuestions(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const ids = raw.question_ids === undefined ? [] : ([] as string[]).concat(raw.question_ids);
  const parsed = examQuestionsSchema.safeParse({ exam_id: raw.exam_id, question_ids: ids });
  if (!parsed.success) return zodToState(parsed.error);
  const { data: rows, error: readError } = await ctx.supabase
    .from("question_bank")
    .select("id, status, type, image_path, question_answers(is_correct)")
    .in("id", parsed.data.question_ids);
  if (readError) return { error: dbErrorKey(readError) };
  const plan = planAdd(
    parsed.data.question_ids,
    (rows ?? []).map(({ question_answers, ...r }) => ({ ...r, answers: question_answers })),
    raw.approve === "true",
  );
  if (plan.add.length === 0) return { error: "questionNotApproved" };
  if (plan.approve.length > 0) {
    const { error } = await ctx.supabase
      .from("question_bank")
      .update({ status: "approved" })
      .in("id", plan.approve)
      .in("status", ["draft", "review"]);
    if (error) return { error: dbErrorKey(error) };
  }
  const { data: last } = await ctx.supabase
    .from("exam_questions")
    .select("sort_order")
    .eq("exam_id", parsed.data.exam_id)
    .order("sort_order", { ascending: false })
    .limit(1);
  const start = (last?.[0]?.sort_order ?? 0) + 1;
  const { error } = await ctx.supabase.from("exam_questions").upsert(
    plan.add.map((question_id, i) => ({
      exam_id: parsed.data.exam_id,
      question_id,
      sort_order: start + i,
    })),
    { onConflict: "exam_id,question_id", ignoreDuplicates: true },
  );
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true, counts: { done: plan.add.length, incomplete: plan.skipped.length } };
}

/**
 * Bulk action on ticked bank questions (staff only): approve the complete
 * drafts, archive, or delete drafts / questions in review. Approved and archived
 * questions are never deleted (they may be in exams and past attempts).
 */
export async function bulkQuestions(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const ids = raw.question_ids === undefined ? [] : ([] as string[]).concat(raw.question_ids);
  const parsed = bulkQuestionIdsSchema.safeParse({ question_ids: ids });
  const op = BULK_OPS.find((o) => o === raw.op);
  if (!parsed.success) return zodToState(parsed.error);
  if (!op) return { error: "invalid" };
  const { data: rows, error: readError } = await ctx.supabase
    .from("question_bank")
    .select("id, status, type, image_path, question_answers(is_correct)")
    .in("id", parsed.data.question_ids);
  if (readError) return { error: dbErrorKey(readError) };
  const plan = planBulk(
    op,
    (rows ?? []).map(({ question_answers, ...r }) => ({ ...r, answers: question_answers })),
  );
  const skipped = { locked: plan.locked, incomplete: plan.incomplete, unchanged: plan.unchanged };
  if (plan.apply.length === 0) return { ok: true, counts: { done: 0, ...skipped } };
  let done = 0;
  if (op === "delete") {
    const { data, error } = await ctx.supabase
      .from("question_bank")
      .delete()
      .in("id", plan.apply)
      .in("status", ["draft", "review"])
      .select("id");
    if (error) return { error: dbErrorKey(error) };
    done = data?.length ?? 0;
  } else {
    const q = ctx.supabase
      .from("question_bank")
      .update({ status: op === "approve" ? "approved" : "archived" })
      .in("id", plan.apply);
    const { data, error } = await (op === "approve" ? q.in("status", ["draft", "review"]) : q).select("id");
    if (error) return { error: dbErrorKey(error) };
    done = data?.length ?? 0;
  }
  refresh();
  return { ok: true, counts: { done, ...skipped } };
}

/** Removes the ticked questions from an exam (past attempts keep their own copy of the list). */
export async function removeExamQuestions(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const ids = raw.question_ids === undefined ? [] : ([] as string[]).concat(raw.question_ids);
  const parsed = examQuestionsSchema.safeParse({ exam_id: raw.exam_id, question_ids: ids });
  if (!parsed.success) return zodToState(parsed.error);
  const { data, error } = await ctx.supabase
    .from("exam_questions")
    .delete()
    .eq("exam_id", parsed.data.exam_id)
    .in("question_id", parsed.data.question_ids)
    .select("question_id");
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true, counts: { done: data?.length ?? 0 } };
}

/**
 * Copies or moves the ticked questions of an exam to one or more other exams,
 * after the questions already there. Duplicates are skipped; a move removes the
 * questions from the source exam once every target holds them.
 */
export async function transferExamQuestions(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const ids = raw.question_ids === undefined ? [] : ([] as string[]).concat(raw.question_ids);
  const targetsRaw = raw.target_ids === undefined ? [] : ([] as string[]).concat(raw.target_ids);
  const parsed = examQuestionsSchema.safeParse({ exam_id: raw.exam_id, question_ids: ids });
  if (!parsed.success) return zodToState(parsed.error);
  const targets = [...new Set(targetsRaw)].filter(
    (x) => uuid.safeParse(x).success && x !== parsed.data.exam_id,
  );
  if (targets.length === 0 || targets.length > 50) return { fieldErrors: { target_ids: "required" } };
  const mode = raw.mode === "move" ? "move" : "copy";

  const [{ data: qs, error: qErr }, { data: links, error: lErr }] = await Promise.all([
    ctx.supabase.from("question_bank").select("id, status").in("id", parsed.data.question_ids),
    ctx.supabase.from("exam_questions").select("exam_id, question_id, sort_order").in("exam_id", targets),
  ]);
  if (qErr || lErr) return { error: dbErrorKey((qErr ?? lErr)!) };
  const existing = new Map(targets.map((t) => [t, new Set<string>()]));
  const lastOrder = new Map<string, number>();
  for (const link of links ?? []) {
    existing.get(link.exam_id)?.add(link.question_id);
    lastOrder.set(link.exam_id, Math.max(lastOrder.get(link.exam_id) ?? 0, link.sort_order));
  }
  const plan = planTransfer(
    parsed.data.question_ids,
    new Map((qs ?? []).map((q) => [q.id, q.status])),
    existing,
  );
  const rows = [...plan.perTarget].flatMap(([exam_id, fresh]) =>
    fresh.map((question_id, i) => ({
      exam_id,
      question_id,
      sort_order: (lastOrder.get(exam_id) ?? 0) + 1 + i,
    })),
  );
  if (rows.length > 0) {
    const { error } = await ctx.supabase
      .from("exam_questions")
      .upsert(rows, { onConflict: "exam_id,question_id", ignoreDuplicates: true });
    if (error) return { error: dbErrorKey(error) };
  }
  let removed = 0;
  if (mode === "move" && plan.movable.length > 0) {
    const { data, error } = await ctx.supabase
      .from("exam_questions")
      .delete()
      .eq("exam_id", parsed.data.exam_id)
      .in("question_id", plan.movable)
      .select("question_id");
    if (error) return { error: dbErrorKey(error) };
    removed = data?.length ?? 0;
  }
  refresh();
  return {
    ok: true,
    counts: {
      added: rows.length,
      duplicates: plan.duplicates,
      skipped: plan.skipped,
      removed,
      targets: targets.length,
    },
  };
}

export async function removeExamQuestion(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const examId = uuid.safeParse(raw.exam_id);
  const questionId = uuid.safeParse(raw.question_id);
  if (!examId.success || !questionId.success) return { error: "invalid" };
  const { error } = await ctx.supabase
    .from("exam_questions")
    .delete()
    .eq("exam_id", examId.data)
    .eq("question_id", questionId.data);
  if (error) return { error: dbErrorKey(error) };
  refresh();
  return { ok: true };
}
