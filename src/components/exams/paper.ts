/** The shapes returned by attempt_paper() and attempt_result(). */
export type PaperAnswer = {
  id: string;
  label_ar: string | null;
  label_en: string | null;
  area: number[] | null;
  match_ar?: string | null;
  match_en?: string | null;
  is_correct?: boolean;
};

export type PaperQuestion = {
  id: string;
  type: string;
  stem_ar: string | null;
  stem_en: string | null;
  scenario_ar: string | null;
  scenario_en: string | null;
  image_path: string | null;
  answers: PaperAnswer[] | null;
  selected: string[];
  matches: Record<string, string>;
};

export type OpenQuestion = PaperQuestion & {
  choose: number;
  targets: { ar: string | null; en: string | null }[] | null;
  flagged: boolean;
};

export type ReviewQuestion = PaperQuestion & {
  explanation_ar: string | null;
  explanation_en: string | null;
  explanation_image_path: string | null;
  is_correct: boolean;
};
