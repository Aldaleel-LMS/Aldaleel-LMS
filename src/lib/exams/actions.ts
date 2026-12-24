import { redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { z } from "zod";
import { routing, type Locale } from "@/i18n/routing";
import { getCurrentUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { dbErrorKey, formToObject, type FormState } from "@/lib/forms";
import { uuid } from "@/lib/validation/common";

function localeOf(v: unknown): Locale {
  return typeof v === "string" && hasLocale(routing.locales, v) ? v : routing.defaultLocale;
}

/** Starts (or resumes) an attempt and opens the player. */
export async function startExam(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formToObject(formData);
  const locale = localeOf(raw.locale);
  const examId = uuid.safeParse(raw.exam_id);
  if (!examId.success) return { error: "invalid" };
  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}/auth/login`);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_exam_attempt", { p_exam_id: examId.data });
  if (error || !data) return { error: error ? dbErrorKey(error) : "generic" };
  redirect(`/${locale}/learn/exams/attempt/?attemptId=${data}`);
}

const responseSchema = z.object({
  attemptId: uuid,
  questionId: uuid,
  selected: z.array(uuid).max(10),
  /** Matching questions: item id to the chosen match text. */
  matches: z.record(uuid, z.string().max(1000)).optional(),
  flagged: z.boolean(),
});

export type SaveResult = { ok: true } | { ok: false; error: string };

/** Saves one answer. The database refuses it after the deadline. */
export async function saveResponse(input: z.input<typeof responseSchema>): Promise<SaveResult> {
  const parsed = responseSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { attemptId, questionId, selected, matches, flagged } = parsed.data;
  const base = { p_attempt_id: attemptId, p_question_id: questionId, p_flagged: flagged };
  const { error } = matches
    ? await supabase.rpc("save_exam_matches", { ...base, p_matches: matches })
    : await supabase.rpc("save_exam_response", { ...base, p_selected: selected });
  return error ? { ok: false, error: dbErrorKey(error) } : { ok: true };
}

/** Submits and grades the attempt, then shows the result. */
export async function submitAttempt(attemptId: string, locale: string): Promise<SaveResult> {
  const id = uuid.safeParse(attemptId);
  if (!id.success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_exam_attempt", { p_attempt_id: id.data });
  if (error) return { ok: false, error: dbErrorKey(error) };
  redirect(`/${localeOf(locale)}/learn/exams/result/?attemptId=${id.data}`);
}
