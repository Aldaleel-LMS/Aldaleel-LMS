import { byScript, clean, inLanguage, type ParseResult, type TransferQuestion } from "./model";

// Aiken is the simplest Moodle text format: the question, lettered answers, and an
// "ANSWER: X" line. One right answer only, one language, no explanation.

const OPTION = /^([A-Za-z]|[أبجدهو])\s*[.)]\s+(.+)$/;
const ANSWER = /^ANSWER\s*[:：]\s*(\S)/i;
const AR_LETTERS = ["أ", "ب", "ج", "د", "ه", "و"];

function letterIndex(l: string): number {
  const ar = AR_LETTERS.indexOf(l);
  return ar !== -1 ? ar : l.toUpperCase().charCodeAt(0) - 65;
}

export function parseAiken(input: string): ParseResult {
  const lines = input.replace(/^﻿/, "").split(/\r\n|\r|\n/);
  const result: ParseResult = { questions: [], problems: [] };
  let stem: string[] = [];
  let options: { letter: string; text: string }[] = [];
  let start = 0;

  const reset = () => {
    stem = [];
    options = [];
  };

  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const answer = ANSWER.exec(line);
    if (answer) {
      const item = start || i + 1;
      const right = letterIndex(answer[1]);
      const stemText = clean(stem.join(" "));
      if (!stemText || options.length === 0) {
        result.problems.push({ item, reason: "format" });
        return reset();
      }
      const indices = options.map((o) => letterIndex(o.letter));
      if (!indices.includes(right)) {
        result.problems.push({ item, reason: "correct" });
        return reset();
      }
      const s = byScript(stemText);
      result.questions.push({
        item,
        question: {
          certification_code: null,
          domain: null,
          topic: null,
          difficulty: null,
          stem_ar: s.ar,
          stem_en: s.en,
          explanation_ar: null,
          explanation_en: null,
          source: null,
          answers: options.map((o, k) => {
            const t = byScript(clean(o.text));
            const label =
              s.ar && !t.ar ? { label_ar: t.en, label_en: null } : { label_ar: t.ar, label_en: t.en };
            return { ...label, is_correct: indices[k] === right };
          }),
        },
      });
      start = 0;
      return reset();
    }
    const option = OPTION.exec(line);
    if (option && stem.length > 0) {
      options.push({ letter: option[1], text: option[2] });
      return;
    }
    if (options.length > 0) {
      // A new question started before the previous one had its ANSWER line.
      result.problems.push({ item: start, reason: "format" });
      reset();
    }
    if (stem.length === 0) start = i + 1;
    stem.push(line);
  });
  if (stem.length > 0) result.problems.push({ item: start, reason: "format" });
  return result;
}

const oneLine = (s: string) => s.replace(/\s*\r?\n\s*/g, " ").trim();

/** Questions with several right answers can't be written in Aiken; they are counted in `skipped`. */
export function toQuestionsAiken(
  questions: TransferQuestion[],
  lang: "ar" | "en",
): { text: string; skipped: number } {
  const out: string[] = [];
  let skipped = 0;
  for (const q of questions) {
    if (q.answers.filter((a) => a.is_correct).length !== 1 || q.answers.length > 26) {
      skipped++;
      continue;
    }
    out.push(oneLine(inLanguage(q.stem_ar, q.stem_en, lang)));
    q.answers.forEach((a, i) =>
      out.push(`${String.fromCharCode(65 + i)}. ${oneLine(inLanguage(a.label_ar, a.label_en, lang))}`),
    );
    out.push(`ANSWER: ${String.fromCharCode(65 + q.answers.findIndex((a) => a.is_correct))}`, "");
  }
  return { text: out.join("\n"), skipped };
}
