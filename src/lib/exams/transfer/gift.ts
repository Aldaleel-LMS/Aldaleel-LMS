import { byScript, clean, inLanguage, type ParseResult, type TransferQuestion } from "./model";

// GIFT is Moodle's plain-text question format. Only multiple choice (one or several
// right answers) and true/false questions fit the question bank; other GIFT types
// (short answer, matching, numeric, essay) are reported, not imported.
// Text is single-language: it goes to the Arabic or English field by its script.

const SPECIAL = /[~=#{}:\\]/g;

export function escapeGift(s: string): string {
  return s.replace(SPECIAL, (c) => `\\${c}`).replace(/\r?\n/g, "\\n");
}

function unescapeGift(s: string): string {
  return s.replace(/\\(.)/g, (_, c: string) => (c === "n" ? "\n" : c));
}

/** Index of the first unescaped `ch` from `from`, or -1. */
function findUnescaped(s: string, ch: string, from = 0): number {
  for (let i = from; i < s.length; i++) {
    if (s[i] === "\\") i++;
    else if (s[i] === ch) return i;
  }
  return -1;
}

type Choice = { text: string; correct: boolean };

function parseAnswers(section: string): { choices: Choice[]; feedback: string | null } | "unsupported" {
  const body = section.trim();
  if (!body || body.startsWith("#")) return "unsupported"; // essay or numeric
  const tf = /^(T|TRUE|F|FALSE)\s*(#[\s\S]*)?$/i.exec(body);
  if (tf) {
    const isTrue = tf[1].toUpperCase().startsWith("T");
    return {
      choices: [
        { text: "\u0000true", correct: isTrue },
        { text: "\u0000false", correct: !isTrue },
      ],
      feedback: null,
    };
  }
  const items: { mark: string; text: string }[] = [];
  let feedback: string | null = null;
  let cur: { mark: string; text: string } | null = null;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === "\\") {
      if (cur) cur.text += body.slice(i, i + 2);
      i++;
      continue;
    }
    if (body.startsWith("####", i)) {
      feedback = unescapeGift(body.slice(i + 4)).trim() || null;
      break;
    }
    if (ch === "=" || ch === "~") {
      cur = { mark: ch, text: "" };
      items.push(cur);
    } else if (cur) cur.text += ch;
  }
  if (items.length === 0 || !items.some((x) => x.mark === "~")) return "unsupported"; // short answer
  if (items.some((x) => /(^|[^\\])->/.test(x.text))) return "unsupported"; // matching
  const choices = items.map(({ mark, text }) => {
    let t = text;
    const fb = findUnescaped(t, "#");
    if (fb !== -1) t = t.slice(0, fb); // per-answer feedback is not kept
    let weight = mark === "=" ? 100 : 0;
    const w = /^\s*%(-?\d+(?:\.\d+)?)%/.exec(t);
    if (w) {
      weight = Number(w[1]);
      t = t.slice(w[0].length);
    }
    return { text: unescapeGift(t).trim(), correct: weight > 0 };
  });
  return { choices, feedback };
}

function categoryFields(category: string | null, certifications: readonly string[]) {
  if (!category) return { certification_code: null, domain: null };
  const parts = category
    .split("/")
    .map((p) => p.trim())
    .filter((p) => p && !p.startsWith("$") && p.toLowerCase() !== "top");
  if (parts.length === 0) return { certification_code: null, domain: null };
  const known = certifications.find((c) => c.toLowerCase() === parts[0].toLowerCase());
  if (known) return { certification_code: known, domain: parts.slice(1).join("/") || null };
  return { certification_code: null, domain: parts[parts.length - 1] };
}

export function parseGift(input: string, certifications: readonly string[] = []): ParseResult {
  const lines = input.replace(/^﻿/, "").split(/\r\n|\r|\n/);
  const result: ParseResult = { questions: [], problems: [] };
  let category: string | null = null;
  let block: string[] = [];
  let start = 0;

  const flush = () => {
    const text = block.join("\n").trim();
    const item = start;
    block = [];
    if (!text) return;
    let s = text.replace(/^::[\s\S]*?::/, "").replace(/^\s*\[(html|moodle|plain|markdown)\]/i, "");
    const open = findUnescaped(s, "{");
    const close = open === -1 ? -1 : findUnescaped(s, "}", open + 1);
    if (open === -1 || close === -1) return void result.problems.push({ item, reason: "format" });
    const answers = parseAnswers(s.slice(open + 1, close));
    if (answers === "unsupported") return void result.problems.push({ item, reason: "unsupportedType" });
    const before = unescapeGift(s.slice(0, open)).trim();
    const after = unescapeGift(s.slice(close + 1)).trim();
    s = after ? `${before} _____ ${after}` : before;
    const stemText = clean(s.replace(/<[^>]+>/g, ""));
    const stem = byScript(stemText);
    const arabic = Boolean(stem.ar);
    const explanation = byScript(clean(answers.feedback));
    result.questions.push({
      item,
      question: {
        ...categoryFields(category, certifications),
        topic: null,
        difficulty: null,
        stem_ar: stem.ar,
        stem_en: stem.en,
        explanation_ar: explanation.ar,
        explanation_en: explanation.en,
        source: null,
        answers: answers.choices.map((c) => {
          const label =
            c.text === "\u0000true"
              ? arabic
                ? "صح"
                : "True"
              : c.text === "\u0000false"
                ? arabic
                  ? "خطأ"
                  : "False"
                : c.text;
          const l = byScript(clean(label));
          // Answers follow the question's language when their own script is neutral (numbers, codes).
          return arabic && !l.ar && l.en
            ? { label_ar: l.en, label_en: null, is_correct: c.correct }
            : { label_ar: l.ar, label_en: l.en, is_correct: c.correct };
        }),
      },
    });
  };

  lines.forEach((line, i) => {
    const trimmed = line.trim();
    if (/^\/\//.test(trimmed)) return;
    if (/^\$CATEGORY:/i.test(trimmed)) {
      flush();
      category = trimmed.replace(/^\$CATEGORY:/i, "").trim() || null;
      return;
    }
    if (!trimmed) {
      // A blank line ends a question, unless it is inside the answer braces.
      const joined = block.join("\n");
      const open = findUnescaped(joined, "{");
      if (open === -1 || findUnescaped(joined, "}", open + 1) !== -1) flush();
      else block.push(line);
      return;
    }
    if (block.length === 0) start = i + 1;
    block.push(line);
  });
  flush();
  return result;
}

const MOODLE_WEIGHTS: Record<number, string> = {
  1: "100",
  2: "50",
  3: "33.33333",
  4: "25",
  5: "20",
  6: "16.66667",
};

export function toQuestionsGift(questions: TransferQuestion[], lang: "ar" | "en"): string {
  const out: string[] = ["// Aldaleel LMS question bank export (GIFT format for Moodle)", ""];
  let lastCategory: string | null = null;
  questions.forEach((q, i) => {
    const category = [q.certification_code ?? "general", q.domain].filter(Boolean).join("/");
    if (category !== lastCategory) {
      out.push(`$CATEGORY: ${category.replace(/\r?\n/g, " ")}`, "");
      lastCategory = category;
    }
    const correct = q.answers.filter((a) => a.is_correct).length;
    const weight = MOODLE_WEIGHTS[correct] ?? (100 / Math.max(correct, 1)).toFixed(5);
    const lines = q.answers.map((a) => {
      const text = escapeGift(inLanguage(a.label_ar, a.label_en, lang));
      if (correct === 1) return a.is_correct ? `=${text}` : `~${text}`;
      return a.is_correct ? `~%${weight}%${text}` : `~%-100%${text}`;
    });
    const explanation = inLanguage(q.explanation_ar, q.explanation_en, lang);
    if (explanation) lines.push(`####${escapeGift(explanation)}`);
    out.push(`::Q${i + 1}:: ${escapeGift(inLanguage(q.stem_ar, q.stem_en, lang))} {`, ...lines, "}", "");
  });
  return out.join("\n");
}
