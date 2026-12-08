import {
  byScript,
  clean,
  MAX_ANSWERS,
  parseDifficulty,
  type ImportProblem,
  type ParseResult,
  type TransferQuestion,
} from "./model";

/**
 * The columns of the spreadsheet formats (CSV and Excel). One row per question;
 * up to six answers in Arabic and English; `correct` holds the numbers (or letters)
 * of the right answers, such as "2" or "1,3".
 */
export const TABLE_COLUMNS = [
  "certification_code",
  "domain",
  "topic",
  "difficulty",
  "stem_ar",
  "stem_en",
  ...Array.from({ length: MAX_ANSWERS }, (_, i) => [`answer_${i + 1}_ar`, `answer_${i + 1}_en`]).flat(),
  "correct",
  "explanation_ar",
  "explanation_en",
  "source",
] as const;

const LETTERS_LATIN = ["a", "b", "c", "d", "e", "f"];
const LETTERS_ARABIC = ["أ", "ب", "ج", "د", "ه", "و"];

/** "1,3", "A;C", "ب" or "2 4" to answer positions (0-based). Unknown tokens make it invalid. */
export function parseCorrect(v: string | null): number[] | null {
  if (!v) return [];
  const out = new Set<number>();
  for (const raw of v.split(/[\s,;|،/]+/)) {
    const token = raw.trim().toLowerCase().replace(/[.)]$/, "").replace(/^هـ$/, "ه");
    if (!token) continue;
    let n: number;
    if (/^\d+$/.test(token)) n = Number(token) - 1;
    else if (LETTERS_LATIN.includes(token)) n = LETTERS_LATIN.indexOf(token);
    else if (LETTERS_ARABIC.includes(token)) n = LETTERS_ARABIC.indexOf(token);
    else return null;
    if (n < 0 || n >= MAX_ANSWERS) return null;
    out.add(n);
  }
  return [...out].sort((a, b) => a - b);
}

/**
 * Reads rows whose first non-empty row is the header. Columns are found by name
 * (any order, case ignored), so extra columns are ignored. A column named
 * `answer_1` (no language) is read as Arabic or English by its script.
 */
export function rowsToQuestions(rows: { line: number; cells: string[] }[]): ParseResult {
  const problems: ImportProblem[] = [];
  const questions: ParseResult["questions"] = [];
  const first = rows.findIndex((r) => r.cells.some((c) => c.trim()));
  if (first === -1) return { questions, problems };
  const header = rows[first].cells.map((c) =>
    c
      .replace(/^﻿/, "")
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_"),
  );
  const col = (name: string) => header.indexOf(name);
  if (col("stem_ar") === -1 && col("stem_en") === -1 && col("stem") === -1) {
    problems.push({ item: rows[first].line, reason: "columns" });
    return { questions, problems };
  }
  for (const { line, cells } of rows.slice(first + 1)) {
    if (!cells.some((c) => c.trim())) continue;
    const get = (name: string) => {
      const i = col(name);
      return i === -1 ? null : clean(cells[i]);
    };
    const correct = parseCorrect(get("correct"));
    const difficulty = parseDifficulty(get("difficulty"));
    if (correct === null) {
      problems.push({ item: line, reason: "correct" });
      continue;
    }
    if (difficulty === undefined) {
      problems.push({ item: line, reason: "difficulty" });
      continue;
    }
    const stem = byScript(get("stem"));
    const answers: TransferQuestion["answers"] = [];
    const positions: number[] = [];
    for (let i = 0; i < MAX_ANSWERS; i++) {
      const plain = byScript(get(`answer_${i + 1}`));
      const ar = get(`answer_${i + 1}_ar`) ?? plain.ar;
      const en = get(`answer_${i + 1}_en`) ?? plain.en;
      if (ar || en) {
        positions.push(i);
        answers.push({ label_ar: ar, label_en: en, is_correct: correct.includes(i) });
      }
    }
    // A "correct" number that points at an empty answer column is a mistake in the file.
    if (correct.some((i) => !positions.includes(i))) {
      problems.push({ item: line, reason: "correct" });
      continue;
    }
    questions.push({
      item: line,
      question: {
        certification_code: get("certification_code") ?? get("certification"),
        domain: get("domain"),
        topic: get("topic"),
        difficulty,
        stem_ar: get("stem_ar") ?? stem.ar,
        stem_en: get("stem_en") ?? stem.en,
        explanation_ar: get("explanation_ar"),
        explanation_en: get("explanation_en"),
        source: get("source"),
        answers,
      },
    });
  }
  return { questions, problems };
}

/** One row per question, in TABLE_COLUMNS order. */
export function questionsToRows(questions: TransferQuestion[]): string[][] {
  return questions.map((q) => {
    const answers = Array.from({ length: MAX_ANSWERS }, (_, i) => [
      q.answers[i]?.label_ar ?? "",
      q.answers[i]?.label_en ?? "",
    ]).flat();
    const correct = q.answers.flatMap((a, i) => (a.is_correct ? [String(i + 1)] : [])).join(",");
    return [
      q.certification_code ?? "",
      q.domain ?? "",
      q.topic ?? "",
      q.difficulty ?? "",
      q.stem_ar ?? "",
      q.stem_en ?? "",
      ...answers,
      correct,
      q.explanation_ar ?? "",
      q.explanation_en ?? "",
      q.source ?? "",
    ];
  });
}
