type Pair = string | null | undefined;

const filled = (v: Pair) => Boolean(v?.trim());

/** True when a question still lacks a language or an explanation. */
export function needsAssist(q: {
  stem_ar: Pair;
  stem_en: Pair;
  explanation_ar: Pair;
  explanation_en: Pair;
  question_answers: { label_ar: Pair; label_en: Pair }[];
}): boolean {
  return !(
    filled(q.stem_ar) &&
    filled(q.stem_en) &&
    filled(q.explanation_ar) &&
    filled(q.explanation_en) &&
    q.question_answers.every((a) => filled(a.label_ar) && filled(a.label_en))
  );
}
