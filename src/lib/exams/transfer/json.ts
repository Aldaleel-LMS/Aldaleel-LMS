import { DIFFICULTIES } from "@/lib/validation/exams";
import { clean, parseDifficulty, type ParseResult, type TransferQuestion } from "./model";

export const JSON_FORMAT_ID = "aldaleel-questions";

/**
 * Full-fidelity format: both languages, every field. Accepts the exported object
 * ({ format, version, questions: [...] }) or a bare array of questions.
 */
export function parseJson(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^﻿/, ""));
  } catch {
    return { questions: [], problems: [{ item: 1, reason: "format" }] };
  }
  const list = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray((data as { questions?: unknown }).questions)
      ? (data as { questions: unknown[] }).questions
      : null;
  if (!list) return { questions: [], problems: [{ item: 1, reason: "format" }] };
  const result: ParseResult = { questions: [], problems: [] };
  list.forEach((raw, index) => {
    const item = index + 1;
    if (!raw || typeof raw !== "object") return void result.problems.push({ item, reason: "format" });
    const q = raw as Record<string, unknown>;
    const difficulty = parseDifficulty(clean(q.difficulty));
    if (difficulty === undefined) return void result.problems.push({ item, reason: "difficulty" });
    const answers = Array.isArray(q.answers) ? q.answers : [];
    result.questions.push({
      item,
      question: {
        certification_code: clean(q.certification_code),
        domain: clean(q.domain),
        topic: clean(q.topic),
        difficulty,
        stem_ar: clean(q.stem_ar),
        stem_en: clean(q.stem_en),
        explanation_ar: clean(q.explanation_ar),
        explanation_en: clean(q.explanation_en),
        source: clean(q.source),
        answers: answers.map((a) => {
          const x = (a && typeof a === "object" ? a : {}) as Record<string, unknown>;
          return {
            label_ar: clean(x.label_ar),
            label_en: clean(x.label_en),
            is_correct: x.is_correct === true || x.correct === true,
          };
        }),
      },
    });
  });
  return result;
}

export function toQuestionsJson(questions: TransferQuestion[]): string {
  const ordered = questions.map((q) => ({
    certification_code: q.certification_code,
    domain: q.domain,
    topic: q.topic,
    difficulty: q.difficulty as (typeof DIFFICULTIES)[number] | null,
    stem_ar: q.stem_ar,
    stem_en: q.stem_en,
    explanation_ar: q.explanation_ar,
    explanation_en: q.explanation_en,
    source: q.source,
    answers: q.answers.map((a) => ({ label_ar: a.label_ar, label_en: a.label_en, is_correct: a.is_correct })),
  }));
  return JSON.stringify({ format: JSON_FORMAT_ID, version: 1, questions: ordered }, null, 2) + "\n";
}
