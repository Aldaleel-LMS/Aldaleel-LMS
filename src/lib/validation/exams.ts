import { z } from "zod";
import { sameTitle } from "./catalog";
import {
  checkbox,
  optionalInt,
  optionalNumber,
  optionalText,
  optionalUuid,
  requiredText,
  uuid,
} from "./common";
import { libyaLocalToIso } from "./enrollment";

export const QUESTION_STATUSES = ["draft", "review", "approved", "archived"] as const;
/** The question types of the PMP Examination Content Outline. */
export const QUESTION_TYPES = [
  "single",
  "multiple",
  "case",
  "graphic",
  "matching",
  "enhanced_matching",
  "pulldown",
  "point_click",
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];
export const isMatching = (type: string) => type === "matching" || type === "enhanced_matching";
export const maxAnswers = (type: string) => (isMatching(type) || type === "point_click" ? 10 : 6);
/** Types that cannot be approved without a picture. */
export const needsImage = (type: string) => type === "graphic" || type === "enhanced_matching" || type === "point_click";

const imagePath = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^[0-9a-f-]{36}\.(png|jpg|webp)$/.test(v), "invalid");

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
/** A domain exam ("practice") or a comprehensive exam ("final": passing it is required for a completion certificate). */
export const EXAM_TYPES = ["practice", "final"] as const;
export const EXAM_STATUSES = ["draft", "published", "archived"] as const;

const optionalEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v): v is T[number] | null => v === null || (values as readonly string[]).includes(v), "invalid");

/** At least one language is required for text that trainees read. */
const eitherLanguage =
  <K extends string>(a: K, b: K) =>
  (v: Record<K, string | null>) =>
    Boolean(v[a] || v[b]);

export const questionSchema = z
  .object({
    /** The course bank. Left out = unchanged; "" = the shared bank. */
    course_id: z.union([uuid, z.literal("")]).optional(),
    type: z.enum(QUESTION_TYPES, { error: "invalid" }),
    case_id: z.union([uuid, z.literal("")]).optional(),
    case_title: optionalText(200),
    scenario_ar: optionalText(5000),
    scenario_en: optionalText(5000),
    image_path: imagePath,
    explanation_image_path: imagePath,
    domain: optionalText(120),
    topic: optionalText(200),
    difficulty: optionalEnum(DIFFICULTIES),
    stem_ar: optionalText(5000),
    stem_en: optionalText(5000),
    explanation_ar: optionalText(5000),
    explanation_en: optionalText(5000),
    author_note: optionalText(2000),
    source: optionalText(500),
  })
  .refine(eitherLanguage("stem_ar", "stem_en"), { path: ["stem_ar"], message: "required" });

export const answerSchema = z
  .object({
    question_id: uuid,
    label_ar: optionalText(1000),
    label_en: optionalText(1000),
    is_correct: checkbox,
    match_ar: optionalText(1000),
    match_en: optionalText(1000),
    /** "x,y,width,height" in percent of the picture. */
    area: z
      .string()
      .optional()
      .transform((v) => (v ? v.split(",").map(Number) : null))
      .refine((v) => v === null || (v.length === 4 && v.every((n) => n >= 0 && n <= 100)), "invalid"),
    sort_order: optionalInt(0, 100).transform((v) => v ?? 0),
  })
  .refine(eitherLanguage("label_ar", "label_en"), { path: ["label_ar"], message: "required" });

const optionalDateTime = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || !Number.isNaN(Date.parse(libyaLocalToIso(v))), "invalid")
  .transform((v) => (v ? libyaLocalToIso(v) : null));

export const examSchema = z.preprocess(sameTitle, z
  .object({
    course_id: uuid,
    group_id: optionalUuid,
    title_ar: requiredText(200),
    title_en: requiredText(200),
    instructions_ar: optionalText(5000),
    instructions_en: optionalText(5000),
    type: z.enum(EXAM_TYPES, { error: "invalid" }),
    question_count: optionalInt(1, 500),
    duration_min: optionalInt(1, 600),
    pass_score: optionalNumber(0, 100).refine((v) => v !== null, "required"),
    max_attempts: optionalInt(1, 100),
    shuffle_questions: checkbox,
    shuffle_answers: checkbox,
    allow_review: checkbox,
    opens_at: optionalDateTime,
    closes_at: optionalDateTime,
    status: z.enum(EXAM_STATUSES, { error: "invalid" }),
  })
  .refine((v) => !v.opens_at || !v.closes_at || v.closes_at > v.opens_at, {
    path: ["closes_at"],
    message: "dateOrder",
  }));

export const examQuestionsSchema = z.object({
  exam_id: uuid,
  question_ids: z.array(uuid).min(1, "required").max(500),
});

export const bulkQuestionIdsSchema = z.object({
  question_ids: z.array(uuid).min(1, "required").max(500),
});
