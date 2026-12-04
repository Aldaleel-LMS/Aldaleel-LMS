"use client";

import { useLocale, useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, SelectInput, TextArea, TextInput } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import {
  addAnswer,
  addExamQuestions,
  removeExamQuestion,
  saveExam,
  saveQuestion,
  setAnswerCorrect,
  setQuestionStatus,
} from "@/lib/exams/admin-actions";
import { DIFFICULTIES, EXAM_STATUSES, EXAM_TYPES } from "@/lib/validation/exams";
import { isoToLibyaLocal } from "@/lib/validation/enrollment";
import type { Tables } from "@/lib/supabase/database.types";

type Option = { value: string; label: string };

function Pair({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-4 md:grid-cols-2">{children}</div>;
}

// ------------------------------------------------------------------ questions
export function QuestionForm({
  question,
  certifications,
  base = "admin",
}: {
  question?: Tables<"question_bank">;
  certifications: Option[];
  base?: "admin" | "trainer";
}) {
  const t = useTranslations("Exams.fields");
  const d = useTranslations("Exams.difficulty");
  const f = useTranslations("Forms");
  const locked = question?.status === "approved" || question?.status === "archived";
  return (
    <ActionForm action={saveQuestion}>
      <input type="hidden" name="locale" value={useLocale()} />
      <input type="hidden" name="base" value={base} />
      {question ? <input type="hidden" name="id" value={question.id} /> : null}
      <div className="grid gap-4 md:grid-cols-4">
        <SelectInput
          name="certification_code"
          label={t("certification")}
          defaultValue={question?.certification_code ?? ""}
          options={[{ value: "", label: t("none") }, ...certifications]}
        />
        <TextInput name="domain" label={t("domain")} maxLength={120} defaultValue={question?.domain ?? ""} />
        <TextInput name="topic" label={t("topic")} maxLength={200} defaultValue={question?.topic ?? ""} />
        <SelectInput
          name="difficulty"
          label={t("difficulty")}
          defaultValue={question?.difficulty ?? ""}
          options={[{ value: "", label: t("none") }, ...DIFFICULTIES.map((x) => ({ value: x, label: d(x) }))]}
        />
      </div>
      <Pair>
        <TextArea
          name="stem_ar"
          label={t("stemAr")}
          dir="rtl"
          rows={4}
          maxLength={5000}
          readOnly={locked}
          defaultValue={question?.stem_ar ?? ""}
        />
        <TextArea
          name="stem_en"
          label={t("stemEn")}
          dir="ltr"
          rows={4}
          maxLength={5000}
          readOnly={locked}
          defaultValue={question?.stem_en ?? ""}
        />
      </Pair>
      <Pair>
        <TextArea
          name="explanation_ar"
          label={t("explanationAr")}
          hint={t("explanationHint")}
          dir="rtl"
          rows={3}
          maxLength={5000}
          readOnly={locked}
          defaultValue={question?.explanation_ar ?? ""}
        />
        <TextArea
          name="explanation_en"
          label={t("explanationEn")}
          hint={t("explanationHint")}
          dir="ltr"
          rows={3}
          maxLength={5000}
          readOnly={locked}
          defaultValue={question?.explanation_en ?? ""}
        />
      </Pair>
      <Pair>
        <TextInput
          name="source"
          label={t("source")}
          hint={t("sourceHint")}
          maxLength={500}
          defaultValue={question?.source ?? ""}
        />
        <TextInput
          name="author_note"
          label={t("authorNote")}
          maxLength={2000}
          defaultValue={question?.author_note ?? ""}
        />
      </Pair>
      <Button type="submit" className="self-start">
        {question ? f("save") : t("createAndAddAnswers")}
      </Button>
    </ActionForm>
  );
}

export function AnswerForm({ questionId, nextOrder }: { questionId: string; nextOrder: number }) {
  const t = useTranslations("Exams.fields");
  return (
    <ActionForm action={addAnswer} resetOnSuccess>
      <input type="hidden" name="question_id" value={questionId} />
      <input type="hidden" name="sort_order" value={nextOrder} />
      <Pair>
        <TextInput name="label_ar" label={t("answerAr")} dir="rtl" maxLength={1000} />
        <TextInput name="label_en" label={t("answerEn")} dir="ltr" maxLength={1000} />
      </Pair>
      <Checkbox name="is_correct" label={t("isCorrect")} />
      <Button type="submit" variant="secondary" className="self-start">
        {t("addAnswer")}
      </Button>
    </ActionForm>
  );
}

export function AnswerCorrectToggle({ id, correct }: { id: string; correct: boolean }) {
  const t = useTranslations("Exams.fields");
  return (
    <ActionForm action={setAnswerCorrect}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="is_correct" value={correct ? "false" : "true"} />
      <Button type="submit" variant="ghost" className="min-h-9 px-3 text-sm">
        {correct ? t("markWrong") : t("markCorrect")}
      </Button>
    </ActionForm>
  );
}

export function QuestionStatusButtons({
  id,
  status,
  proposer = false,
}: {
  id: string;
  status: string;
  /** Trainers only move their own drafts between draft and review. */
  proposer?: boolean;
}) {
  const t = useTranslations("Exams.actions");
  const next: { status: string; label: string; primary?: boolean }[] = proposer
    ? status === "draft"
      ? [{ status: "review", label: t("sendToReview"), primary: true }]
      : status === "review"
        ? [{ status: "draft", label: t("backToDraft") }]
        : []
    : status === "draft"
      ? [
          { status: "review", label: t("sendToReview") },
          { status: "approved", label: t("approve"), primary: true },
        ]
      : status === "review"
        ? [
            { status: "draft", label: t("backToDraft") },
            { status: "approved", label: t("approve"), primary: true },
          ]
        : status === "approved"
          ? [{ status: "archived", label: t("archive") }]
          : [{ status: "approved", label: t("restore") }];
  return (
    <ActionForm action={setQuestionStatus} className="!flex-row flex-wrap items-center">
      <input type="hidden" name="id" value={id} />
      {next.map((n) => (
        <Button
          key={n.status}
          type="submit"
          name="status"
          value={n.status}
          variant={n.primary ? "primary" : "secondary"}
        >
          {n.label}
        </Button>
      ))}
    </ActionForm>
  );
}

// ------------------------------------------------------------------ exams
export function ExamForm({
  exam,
  courses,
  groups,
}: {
  exam?: Tables<"exams">;
  courses: Option[];
  groups: Option[];
}) {
  const t = useTranslations("Exams.fields");
  const ty = useTranslations("Exams.types");
  const s = useTranslations("Admin.status");
  const f = useTranslations("Forms");
  return (
    <ActionForm action={saveExam}>
      <input type="hidden" name="locale" value={useLocale()} />
      {exam ? <input type="hidden" name="id" value={exam.id} /> : null}
      <div className="grid gap-4 md:grid-cols-4">
        <SelectInput
          name="course_id"
          label={t("course")}
          defaultValue={exam?.course_id ?? courses[0]?.value}
          options={courses}
        />
        <SelectInput
          name="group_id"
          label={t("group")}
          hint={exam ? undefined : t("groupHint")}
          defaultValue={exam?.group_id ?? ""}
          options={[{ value: "", label: t("allGroups") }, ...groups]}
        />
        <SelectInput
          name="type"
          label={t("type")}
          defaultValue={exam?.type ?? "practice"}
          options={EXAM_TYPES.map((x) => ({ value: x, label: ty(x) }))}
        />
        <SelectInput
          name="status"
          label={t("status")}
          defaultValue={exam?.status ?? "draft"}
          options={EXAM_STATUSES.map((x) => ({ value: x, label: s(x) }))}
        />
      </div>
      <Pair>
        <TextInput
          name="title_ar"
          label={t("titleAr")}
          dir="rtl"
          required
          maxLength={200}
          defaultValue={exam?.title_ar}
        />
        <TextInput
          name="title_en"
          label={t("titleEn")}
          dir="ltr"
          required
          maxLength={200}
          defaultValue={exam?.title_en}
        />
      </Pair>
      <Pair>
        <TextArea
          name="instructions_ar"
          label={t("instructionsAr")}
          dir="rtl"
          rows={3}
          defaultValue={exam?.instructions_ar ?? ""}
        />
        <TextArea
          name="instructions_en"
          label={t("instructionsEn")}
          dir="ltr"
          rows={3}
          defaultValue={exam?.instructions_en ?? ""}
        />
      </Pair>
      <div className="grid gap-4 md:grid-cols-4">
        <TextInput
          name="question_count"
          type="number"
          min={1}
          label={t("questionCount")}
          hint={t("questionCountHint")}
          defaultValue={exam?.question_count ?? ""}
        />
        <TextInput
          name="duration_min"
          type="number"
          min={1}
          label={t("duration")}
          hint={t("durationHint")}
          defaultValue={exam?.duration_min ?? ""}
        />
        <TextInput
          name="pass_score"
          type="number"
          min={0}
          max={100}
          label={t("passScore")}
          required
          defaultValue={exam?.pass_score ?? 70}
        />
        <TextInput
          name="max_attempts"
          type="number"
          min={1}
          label={t("maxAttempts")}
          hint={t("maxAttemptsHint")}
          defaultValue={exam?.max_attempts ?? ""}
        />
      </div>
      <Pair>
        <TextInput
          name="opens_at"
          type="datetime-local"
          label={t("opensAt")}
          hint={t("libyaTime")}
          dir="ltr"
          defaultValue={isoToLibyaLocal(exam?.opens_at)}
        />
        <TextInput
          name="closes_at"
          type="datetime-local"
          label={t("closesAt")}
          hint={t("libyaTime")}
          dir="ltr"
          defaultValue={isoToLibyaLocal(exam?.closes_at)}
        />
      </Pair>
      <div className="flex flex-wrap gap-x-6">
        <Checkbox
          name="shuffle_questions"
          label={t("shuffleQuestions")}
          defaultChecked={exam?.shuffle_questions ?? true}
        />
        <Checkbox
          name="shuffle_answers"
          label={t("shuffleAnswers")}
          defaultChecked={exam?.shuffle_answers ?? true}
        />
        <Checkbox name="allow_review" label={t("allowReview")} defaultChecked={exam?.allow_review ?? true} />
      </div>
      <Button type="submit" className="self-start">
        {exam ? f("save") : t("createExam")}
      </Button>
    </ActionForm>
  );
}

export function ExamQuestionPicker({
  examId,
  questions,
}: {
  examId: string;
  questions: { id: string; stem: string; meta: string }[];
}) {
  const t = useTranslations("Exams.fields");
  return (
    <ActionForm action={addExamQuestions}>
      <input type="hidden" name="exam_id" value={examId} />
      <fieldset className="flex max-h-96 flex-col gap-1 overflow-y-auto rounded-lg border border-line p-2">
        <legend className="px-1 text-sm font-semibold">{t("pickQuestions")}</legend>
        {questions.map((q) => (
          <label
            key={q.id}
            className="flex min-h-11 items-start gap-3 rounded px-2 py-1.5 text-sm hover:bg-[#F7F8FC]"
          >
            <input type="checkbox" name="question_ids" value={q.id} className="mt-1 size-4 accent-brand" />
            <span className="flex flex-col">
              <span>{q.stem}</span>
              {q.meta ? <span className="text-xs text-muted">{q.meta}</span> : null}
            </span>
          </label>
        ))}
      </fieldset>
      <Button type="submit" variant="secondary" className="self-start">
        {t("addSelected")}
      </Button>
    </ActionForm>
  );
}

export function RemoveExamQuestion({ examId, questionId }: { examId: string; questionId: string }) {
  const f = useTranslations("Forms");
  return (
    <ActionForm action={removeExamQuestion}>
      <input type="hidden" name="exam_id" value={examId} />
      <input type="hidden" name="question_id" value={questionId} />
      <Button
        type="submit"
        variant="ghost"
        className="min-h-9 px-3 text-sm text-danger hover:bg-danger-light"
      >
        {f("remove")}
      </Button>
    </ActionForm>
  );
}
