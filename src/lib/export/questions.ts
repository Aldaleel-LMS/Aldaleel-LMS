import type { TransferQuestion } from "@/lib/exams/transfer/model";
import type { TableReport } from "@/lib/export/report";

type Headings = { question: string; answer: (n: number) => string; correct: string; explanation: string };

/** The questions as a table for PDF and Word, in the page's language (the other one fills a gap). */
export function questionsReport(
  questions: TransferQuestion[],
  lang: "ar" | "en",
  title: string,
  headings: Headings,
): TableReport {
  const other = lang === "ar" ? "en" : "ar";
  const answers = Math.max(1, ...questions.map((q) => q.answers.length));
  const each = Array.from({ length: answers }, (_, i) => i);
  return {
    title,
    rightToLeft: lang === "ar",
    head: ["#", headings.question, ...each.map((i) => headings.answer(i + 1)), headings.correct, headings.explanation],
    rows: questions.map((q, n) => [
      String(n + 1),
      q[`stem_${lang}`] || q[`stem_${other}`] || "",
      ...each.map((i) => q.answers[i]?.[`label_${lang}`] || q.answers[i]?.[`label_${other}`] || ""),
      q.answers.flatMap((a, i) => (a.is_correct ? [String(i + 1)] : [])).join(", "),
      q[`explanation_${lang}`] || q[`explanation_${other}`] || "",
    ]),
  };
}
