import { z } from "zod";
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
export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
/** Bloom's taxonomy levels a question can be tagged with (reference document, phase 3). */
export const BLOOM_LEVELS = ["remember", "understand", "apply", "analyze", "evaluate"] as const;
export const EXAM_TYPES = ["practice", "quiz", "final", "mock"] as const;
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
    domain: optionalText(120),
    topic: optionalText(200),
    difficulty: optionalEnum(DIFFICULTIES),
    bloom_level: optionalEnum(BLOOM_LEVELS),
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
    sort_order: optionalInt(0, 100).transform((v) => v ?? 0),
  })
  .refine(eitherLanguage("label_ar", "label_en"), { path: ["label_ar"], message: "required" });

const optionalDateTime = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || !Number.isNaN(Date.parse(libyaLocalToIso(v))), "invalid")
  .transform((v) => (v ? libyaLocalToIso(v) : null));

export const examSchema = z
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
  });

export const examQuestionsSchema = z.object({
  exam_id: uuid,
  question_ids: z.array(uuid).min(1, "required").max(500),
});

export const bulkQuestionIdsSchema = z.object({
  question_ids: z.array(uuid).min(1, "required").max(500),
});
