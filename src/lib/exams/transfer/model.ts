import { DIFFICULTIES } from "@/lib/validation/exams";

/**
 * The shape every import and export format maps to and from: one question with
 * its answers, in both languages where the format carries them. Status, authorship
 * and approval are never part of a file: imported questions always start as
 * drafts (or "sent for review") and go through the usual approval.
 */
export type TransferAnswer = { label_ar: string | null; label_en: string | null; is_correct: boolean };

export type TransferQuestion = {
  certification_code: string | null;
  domain: string | null;
  topic: string | null;
  difficulty: (typeof DIFFICULTIES)[number] | null;
  stem_ar: string | null;
  stem_en: string | null;
  explanation_ar: string | null;
  explanation_en: string | null;
  source: string | null;
  answers: TransferAnswer[];
};

export type ProblemReason =
  | "format"
  | "columns"
  | "stem"
  | "answers"
  | "correct"
  | "certification"
  | "difficulty"
  | "tooLong"
  | "tooMany"
  | "unsupportedType"
  | "duplicate";

/** `item` is the line (CSV, Excel, GIFT, Aiken) or position (JSON) the problem is at. */
export type ImportProblem = { item: number; reason: ProblemReason };

export type ParseResult = {
  questions: { item: number; question: TransferQuestion }[];
  problems: ImportProblem[];
};

export const IMPORT_LIMIT = 1000;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MIN_ANSWERS = 2;
export const MAX_ANSWERS = 6;

const LIMITS = {
  certification_code: 40,
  domain: 120,
  topic: 200,
  stem: 5000,
  explanation: 5000,
  source: 500,
  label: 1000,
} as const;

const ARABIC = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;

/** True when the text is written in Arabic script (used by single-language formats). */
export function isArabic(text: string): boolean {
  return ARABIC.test(text);
}

/** Puts single-language text in the Arabic or English field by its script. */
export function byScript(text: string | null): { ar: string | null; en: string | null } {
  if (!text) return { ar: null, en: null };
  return isArabic(text) ? { ar: text, en: null } : { ar: null, en: text };
}

/** Trims text; empty text is null. */
export function clean(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).replace(/\r\n?/g, "\n").trim();
  return s ? s : null;
}

const DIFFICULTY_ALIASES: Record<string, (typeof DIFFICULTIES)[number]> = {
  easy: "easy",
  medium: "medium",
  hard: "hard",
  سهل: "easy",
  متوسط: "medium",
  صعب: "hard",
};

export function parseDifficulty(v: string | null): (typeof DIFFICULTIES)[number] | null | undefined {
  if (!v) return null;
  return DIFFICULTY_ALIASES[v.trim().toLowerCase()];
}

/** Picks the text in the wanted language, or the other one when it is missing. */
export function inLanguage(ar: string | null, en: string | null, lang: "ar" | "en"): string {
  return (lang === "ar" ? (ar ?? en) : (en ?? ar)) ?? "";
}

/**
 * Checks one question against the same rules the database applies, so problems are
 * shown before anything is written. `certifications` is the list of known codes;
 * the code in the file is matched without regard to case and replaced by the known one.
 */
export function checkQuestion(
  q: TransferQuestion,
  certifications: readonly string[],
): { question: TransferQuestion } | { reason: ProblemReason } {
  if (!q.stem_ar && !q.stem_en) return { reason: "stem" };
  if (q.answers.length < MIN_ANSWERS || q.answers.length > MAX_ANSWERS) return { reason: "answers" };
  if (q.answers.some((a) => !a.label_ar && !a.label_en)) return { reason: "answers" };
  if (!q.answers.some((a) => a.is_correct)) return { reason: "correct" };
  let code = q.certification_code;
  if (code) {
    const known = certifications.find((c) => c.toLowerCase() === code!.toLowerCase());
    if (!known) return { reason: "certification" };
    code = known;
  }
  const tooLong =
    (q.domain?.length ?? 0) > LIMITS.domain ||
    (q.topic?.length ?? 0) > LIMITS.topic ||
    (q.stem_ar?.length ?? 0) > LIMITS.stem ||
    (q.stem_en?.length ?? 0) > LIMITS.stem ||
    (q.explanation_ar?.length ?? 0) > LIMITS.explanation ||
    (q.explanation_en?.length ?? 0) > LIMITS.explanation ||
    (q.source?.length ?? 0) > LIMITS.source ||
    q.answers.some(
      (a) => (a.label_ar?.length ?? 0) > LIMITS.label || (a.label_en?.length ?? 0) > LIMITS.label,
    );
  if (tooLong) return { reason: "tooLong" };
  return { question: { ...q, certification_code: code } };
}

/**
 * Runs checkQuestion on everything a parser read, drops repeats (same question text
 * in the same file) and stops at IMPORT_LIMIT. Problems keep their line numbers.
 */
export function finalize(read: ParseResult, certifications: readonly string[]): ParseResult {
  const problems = [...read.problems];
  const questions: ParseResult["questions"] = [];
  const seen = new Set<string>();
  for (const { item, question } of read.questions) {
    const checked = checkQuestion(question, certifications);
    if ("reason" in checked) {
      problems.push({ item, reason: checked.reason });
      continue;
    }
    const key = `${question.stem_ar ?? ""}\u0000${question.stem_en ?? ""}`.toLowerCase();
    if (seen.has(key)) {
      problems.push({ item, reason: "duplicate" });
      continue;
    }
    if (questions.length >= IMPORT_LIMIT) {
      problems.push({ item, reason: "tooMany" });
      continue;
    }
    seen.add(key);
    questions.push({ item, question: checked.question });
  }
  problems.sort((a, b) => a.item - b.item);
  return { questions, problems };
}
