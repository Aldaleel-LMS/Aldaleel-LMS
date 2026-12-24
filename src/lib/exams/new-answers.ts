import { isMatching, maxAnswers } from "@/lib/validation/exams";

export type NewAnswer = {
  label_ar: string | null;
  label_en: string | null;
  match_ar: string | null;
  match_en: string | null;
  area: number[] | null;
  is_correct: boolean;
  sort_order: number;
};

/**
 * The answer rows of the new-question form: fields `a0_label_ar`, `a0_match_en`, `a0_area`,
 * `a0_correct`, or one `correct_one` radio. Empty rows are skipped. A half-filled pair, an
 * over-long text or too many rows returns null.
 */
export function newAnswers(raw: Record<string, unknown>, type: string): NewAnswer[] | null {
  const text = (key: string) => {
    const v = raw[key];
    return typeof v === "string" && v.trim() ? v.trim() : null;
  };
  const out: NewAnswer[] = [];
  for (let n = 0; n < 20; n++) {
    const label_ar = text(`a${n}_label_ar`);
    const label_en = text(`a${n}_label_en`);
    const match_ar = isMatching(type) ? text(`a${n}_match_ar`) : null;
    const match_en = isMatching(type) ? text(`a${n}_match_en`) : null;
    const hasLabel = Boolean(label_ar || label_en);
    const hasMatch = Boolean(match_ar || match_en);
    if (!hasLabel && !hasMatch) continue;
    if (isMatching(type) && !(hasLabel && hasMatch)) return null;
    if ([label_ar, label_en, match_ar, match_en].some((v) => (v?.length ?? 0) > 1000)) return null;
    let area: number[] | null = null;
    if (type === "point_click") {
      area = (text(`a${n}_area`) ?? "").split(",").map(Number);
      if (area.length !== 4 || !area.every((v) => v >= 0 && v <= 100)) return null;
    }
    out.push({
      label_ar,
      label_en,
      match_ar,
      match_en,
      area,
      is_correct: isMatching(type) || raw.correct_one === String(n) || raw[`a${n}_correct`] === "on",
      sort_order: out.length + 1,
    });
  }
  return out.length > maxAnswers(type) ? null : out;
}
