import { categoryDomain, MOODLE_WEIGHTS } from "./gift";
import { byScript, clean, inLanguage, type ParseResult, type TransferQuestion } from "./model";

// Moodle XML is Moodle's own import and export format. As with GIFT, only multiple
// choice and true/false questions fit the question bank; other types, and questions
// that carry a picture or a file, are reported, not imported.
// Text is single-language: it goes to the Arabic or English field by its script.

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decode(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, code: string) => {
    if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? all;
    const n = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return n <= 0x10ffff ? String.fromCodePoint(n) : all;
  });
}

function escapeXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** The first `<tag>` element: its attributes and what is inside it. */
function element(xml: string, tag: string): { attrs: string; inner: string } | null {
  const m = new RegExp(`<${tag}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</${tag}>)`).exec(xml);
  return m ? { attrs: m[1] ?? "", inner: m[2] ?? "" } : null;
}

/** The text of an element's `<text>` child, as plain text. Moodle's default format is HTML. */
function plainText(el: { attrs: string; inner: string } | null): string | null {
  if (!el) return null;
  let s = decode(element(el.inner, "text")?.inner ?? "");
  const format = /format="([^"]*)"/.exec(el.attrs)?.[1] ?? "html";
  if (format === "html")
    s = decode(
      s
        .replace(/\s*\n\s*/g, " ")
        .replace(/<br\s*\/?>|<\/(p|div|li|h\d)>/gi, "\n")
        .replace(/<\/?[a-z][^>]*>/gi, "")
        .replace(/[ \t]*\n[ \t]*/g, "\n"),
    );
  return clean(s);
}

export function parseMoodleXml(input: string): ParseResult {
  const result: ParseResult = { questions: [], problems: [] };
  // CDATA becomes ordinary escaped text and comments go, keeping the line numbers.
  const xml = input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, c: string) => escapeXml(c))
    .replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ""));
  if (!/<quiz[\s>]/.test(xml)) return { questions: [], problems: [{ item: 0, reason: "format" }] };

  let category: string | null = null;
  for (const m of xml.matchAll(/<question(\s[^>]*)?>([\s\S]*?)<\/question>/g)) {
    const item = xml.slice(0, m.index).split("\n").length;
    const type = /type="([^"]*)"/.exec(m[1] ?? "")?.[1];
    const body = m[2];
    if (type === "category") {
      category = plainText(element(body, "category"));
      continue;
    }
    if (type !== "multichoice" && type !== "truefalse") {
      result.problems.push({ item, reason: "unsupportedType" });
      continue;
    }
    if (/<file[\s>]|@@PLUGINFILE@@|&lt;img[\s/]/.test(body)) {
      result.problems.push({ item, reason: "unsupportedType" });
      continue;
    }
    const stem = byScript(plainText(element(body, "questiontext")));
    const arabic = Boolean(stem.ar);
    const explanation = byScript(plainText(element(body, "generalfeedback")));
    const answers = [...body.matchAll(/<answer(\s[^>]*)?>([\s\S]*?)<\/answer>/g)].map((a) => {
      const attrs = a[1] ?? "";
      // Per-answer feedback is not kept; drop it so its text is never read as the answer.
      let label = plainText({ attrs, inner: a[2].replace(/<feedback[\s\S]*?<\/feedback>/g, "") });
      if (type === "truefalse" && label)
        label =
          label.toLowerCase() === "true" ? (arabic ? "صح" : "True") : arabic ? "خطأ" : "False";
      const l = byScript(label);
      const is_correct = Number(/fraction="([^"]*)"/.exec(attrs)?.[1]) > 0;
      // Answers follow the question's language when their own script is neutral (numbers, codes).
      return arabic && !l.ar && l.en
        ? { label_ar: l.en, label_en: null, is_correct }
        : { label_ar: l.ar, label_en: l.en, is_correct };
    });
    result.questions.push({
      item,
      question: {
        ...categoryDomain(category),
        topic: null,
        difficulty: null,
        stem_ar: stem.ar,
        stem_en: stem.en,
        explanation_ar: explanation.ar,
        explanation_en: explanation.en,
        source: null,
        answers,
      },
    });
  }
  return result;
}

export function toQuestionsMoodleXml(questions: TransferQuestion[], lang: "ar" | "en"): string {
  const text = (ar: string | null, en: string | null) => `<text>${escapeXml(inLanguage(ar, en, lang))}</text>`;
  const out = ['<?xml version="1.0" encoding="UTF-8"?>', "<quiz>"];
  let lastCategory: string | null = null;
  questions.forEach((q, i) => {
    const category = ["$course$", "top", q.domain].filter(Boolean).join("/");
    if (category !== lastCategory) {
      out.push(`<question type="category"><category><text>${escapeXml(category)}</text></category></question>`);
      lastCategory = category;
    }
    const correct = q.answers.filter((a) => a.is_correct).length;
    const weight = MOODLE_WEIGHTS[correct] ?? (100 / Math.max(correct, 1)).toFixed(5);
    const wrong = correct === 1 ? "0" : "-100";
    out.push(
      '<question type="multichoice">',
      `<name><text>Q${i + 1}</text></name>`,
      `<questiontext format="plain_text">${text(q.stem_ar, q.stem_en)}</questiontext>`,
      `<generalfeedback format="plain_text">${text(q.explanation_ar, q.explanation_en)}</generalfeedback>`,
      `<single>${correct === 1}</single>`,
      ...q.answers.map(
        (a) =>
          `<answer fraction="${a.is_correct ? weight : wrong}" format="plain_text">${text(a.label_ar, a.label_en)}</answer>`,
      ),
      "</question>",
    );
  });
  out.push("</quiz>", "");
  return out.join("\n");
}
