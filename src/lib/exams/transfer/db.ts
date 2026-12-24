import { NotAllowedError, requireRoleForAction } from "@/lib/auth/guard";
import { dbErrorKey } from "@/lib/forms";
import { revalidatePath } from "@/lib/runtime/cache";
import { DIFFICULTIES, QUESTION_STATUSES } from "@/lib/validation/exams";
import { uuid } from "@/lib/validation/common";
import type { TransferQuestion } from "./model";

// Writes and reads go through the signed-in user's Supabase session, so RLS and the
// question triggers apply as for one question typed by hand: trainers may only add
// drafts or questions sent for review, and only exam managers can approve.

export const IMPORT_STATUSES = ["draft", "review"] as const;
export type ImportStatus = (typeof IMPORT_STATUSES)[number];

const CHUNK = 100;

async function context() {
  try {
    // Trainers propose questions; admins pass this check too.
    return await requireRoleForAction(["trainer"]);
  } catch (e) {
    if (e instanceof NotAllowedError) return null;
    throw e;
  }
}

export type ImportOutcome = { added: number; error?: string };

/**
 * Adds the questions with their answers, in chunks. Ids are made here so the
 * answers can be written in one call per chunk. If a chunk's answers fail, that
 * chunk's questions are removed again, so no question is left without answers.
 */
export async function importQuestions(
  questions: TransferQuestion[],
  status: ImportStatus,
  courseId?: string,
): Promise<ImportOutcome> {
  if (!IMPORT_STATUSES.includes(status)) return { added: 0, error: "invalid" };
  if (courseId !== undefined && !uuid.safeParse(courseId).success) return { added: 0, error: "invalid" };
  const ctx = await context();
  if (!ctx) return { added: 0, error: "notAllowed" };
  let added = 0;
  for (let i = 0; i < questions.length; i += CHUNK) {
    const chunk = questions.slice(i, i + CHUNK).map((q) => ({ id: crypto.randomUUID(), q }));
    const { error } = await ctx.supabase.from("question_bank").insert(
      chunk.map(({ id, q }) => ({
        id,
        course_id: courseId ?? null,
        domain: q.domain,
        topic: q.topic,
        difficulty: q.difficulty,
        stem_ar: q.stem_ar,
        stem_en: q.stem_en,
        explanation_ar: q.explanation_ar,
        explanation_en: q.explanation_en,
        source: q.source,
        type: q.answers.filter((a) => a.is_correct).length > 1 ? "multiple" : "single",
        status,
      })),
    );
    if (error) return { added, error: dbErrorKey(error) };
    const answers = chunk.flatMap(({ id, q }) =>
      q.answers.map((a, n) => ({
        question_id: id,
        label_ar: a.label_ar,
        label_en: a.label_en,
        is_correct: a.is_correct,
        sort_order: n + 1,
      })),
    );
    const { error: answerError } = await ctx.supabase.from("question_answers").insert(answers);
    if (answerError) {
      await ctx.supabase
        .from("question_bank")
        .delete()
        .in(
          "id",
          chunk.map((c) => c.id),
        );
      return { added, error: dbErrorKey(answerError) };
    }
    added += chunk.length;
  }
  revalidatePath("/[locale]/admin", "layout");
  return { added };
}

export type ExportFilter = {
  status?: (typeof QUESTION_STATUSES)[number];
  /** Only this course's question bank. */
  course?: string;
};

const EXPORT_LIMIT = 5000;
const PAGE = 500;

/**
 * The questions the caller may read (all of them for exam managers, their own for
 * trainers), with answers in their saved order. Answer keys are readable only by
 * exam managers and by the author while the question is a draft or in review.
 */
export async function questionsForExport(filter: ExportFilter): Promise<TransferQuestion[] | null> {
  const ctx = await context();
  if (!ctx) return null;
  const out: TransferQuestion[] = [];
  for (let from = 0; from < EXPORT_LIMIT; from += PAGE) {
    let q = ctx.supabase
      .from("question_bank")
      .select(
        "domain, topic, difficulty, stem_ar, stem_en, explanation_ar, explanation_en, source, question_answers(label_ar, label_en, is_correct, sort_order, created_at)",
      )
      // Files carry choices only: matching, point and click, scenarios and pictures stay in the bank.
      .in("type", ["single", "multiple", "pulldown"])
      .is("image_path", null)
      .is("explanation_image_path", null)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (filter.status) q = q.eq("status", filter.status);
    if (filter.course) q = q.eq("course_id", filter.course);
    const { data, error } = await q;
    if (error) throw error;
    for (const row of data ?? []) {
      const answers = [...(row.question_answers ?? [])].sort(
        (a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at),
      );
      out.push({
        domain: row.domain,
        topic: row.topic,
        difficulty: DIFFICULTIES.find((d) => d === row.difficulty) ?? null,
        stem_ar: row.stem_ar,
        stem_en: row.stem_en,
        explanation_ar: row.explanation_ar,
        explanation_en: row.explanation_en,
        source: row.source,
        answers: answers.map((a) => ({
          label_ar: a.label_ar,
          label_en: a.label_en,
          is_correct: a.is_correct,
        })),
      });
    }
    if ((data ?? []).length < PAGE) break;
  }
  return out;
}
