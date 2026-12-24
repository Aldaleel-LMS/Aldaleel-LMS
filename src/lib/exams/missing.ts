type Pair = string | null | undefined;

const filled = (v: Pair) => Boolean(v?.trim());

type Question = {
  stem_ar: Pair;
  stem_en: Pair;
  explanation_ar: Pair;
  explanation_en: Pair;
  question_answers: { label_ar: Pair; label_en: Pair }[];
};

/** True when the question or one of its answers still lacks a language. */
export function needsTranslation(q: Question): boolean {
  return !(
    filled(q.stem_ar) &&
    filled(q.stem_en) &&
    q.question_answers.every((a) => filled(a.label_ar) && filled(a.label_en))
  );
}

/** True when the explanation is missing in either language. */
export function needsExplanation(q: Question): boolean {
  return !(filled(q.explanation_ar) && filled(q.explanation_en));
}
