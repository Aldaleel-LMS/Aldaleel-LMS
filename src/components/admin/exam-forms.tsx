"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, SelectInput, TextInput } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import { LocalizedField } from "@/components/ui/localized-field";
import { AreaPicker, ImageField } from "@/components/admin/question-image";
import {
  addAnswer,
  removeExamQuestion,
  saveExam,
  saveQuestion,
  setAnswerCorrect,
  setQuestionStatus,
} from "@/lib/exams/admin-actions";
import {
  DIFFICULTIES,
  EXAM_STATUSES,
  EXAM_TYPES,
  isMatching,
  maxAnswers,
  needsImage,
  QUESTION_TYPES,
} from "@/lib/validation/exams";
import { isoToLibyaLocal } from "@/lib/validation/enrollment";
import type { Tables } from "@/lib/supabase/database.types";

type Option = { value: string; label: string };

/** The course to preselect: the one the form was opened from, when it is in the list. */
const pickCourse = (courses: Option[], id?: string) =>
  (id && courses.some((c) => c.value === id) ? id : undefined) ?? courses[0]?.value;

function Pair({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-4 md:grid-cols-2">{children}</div>;
}

// ------------------------------------------------------------------ questions
/** The answers typed with a new question, shaped by its type. */
function AnswerRows({ type, imagePath }: { type: string; imagePath: string }) {
  const t = useTranslations("Exams.fields");
  const kind = useTranslations("Exams.answerKind");
  const pairs = isMatching(type);
  const oneOnly = type === "single" || type === "pulldown";
  const [rows, setRows] = useState<{ key: number; area?: number[] }[]>(() =>
    type === "point_click" ? [] : Array.from({ length: pairs ? 3 : 4 }, (_, key) => ({ key })),
  );
  const add = (area?: number[]) =>
    setRows((now) =>
      now.length < maxAnswers(type) ? [...now, { key: (now.at(-1)?.key ?? -1) + 1, area }] : now,
    );

  return (
    <fieldset className="flex flex-col gap-3 rounded-xl border border-line p-4">
      <legend className="px-1 font-bold text-brand">{pairs || type === "point_click" ? t("answers") : t("options")}</legend>
      <p className="text-sm font-medium">{kind(type as "single")}</p>
      {type === "point_click" ? (
        imagePath ? (
          <AreaPicker
            path={imagePath}
            areas={rows.map((r, i) => ({ area: r.area ?? [], correct: true, label: String(i + 1) }))}
            alt={t("imageRequired")}
            draw
            onDrawn={add}
          />
        ) : (
          <p className="text-sm text-muted">{t("imageAbove")}</p>
        )
      ) : null}
      {rows.map((row, i) => (
        <div key={row.key} className="flex items-end gap-3">
          {pairs ? null : (
            <input
              type={oneOnly ? "radio" : "checkbox"}
              name={oneOnly ? "correct_one" : `a${row.key}_correct`}
              value={oneOnly ? row.key : "on"}
              defaultChecked={Boolean(row.area)}
              aria-label={`${t("isCorrect")} ${i + 1}`}
              className="mb-3 size-5 shrink-0 accent-brand"
            />
          )}
          {row.area ? (
            <>
              <span className="min-h-11 grow content-center text-sm">
                {t("area")} {i + 1}
              </span>
              <input type="hidden" name={`a${row.key}_area`} value={row.area.join()} readOnly />
              <input type="hidden" name={`a${row.key}_label_ar`} value={`منطقة ${i + 1}`} readOnly />
              <input type="hidden" name={`a${row.key}_label_en`} value={`Area ${i + 1}`} readOnly />
            </>
          ) : (
            <div className={`grid min-w-0 grow gap-3 ${pairs ? "md:grid-cols-2" : ""}`}>
              <LocalizedField
                kind="input"
                name={`a${row.key}_label`}
                label={`${pairs ? t("item") : t("option")} ${i + 1}`}
                maxLength={1000}
              />
              {pairs ? (
                <LocalizedField kind="input" name={`a${row.key}_match`} label={t("match")} maxLength={1000} />
              ) : null}
            </div>
          )}
          <Button
            variant="ghost"
            className="min-h-11 px-3 text-sm"
            onClick={() => setRows((now) => now.filter((r) => r.key !== row.key))}
          >
            {t("removeRow")}
          </Button>
        </div>
      ))}
      {type !== "point_click" && rows.length < maxAnswers(type) ? (
        <Button variant="secondary" className="self-start" onClick={() => add()}>
          {pairs ? t("addPair") : t("addOption")}
        </Button>
      ) : null}
    </fieldset>
  );
}

export function QuestionForm({
  question,
  courses,
  defaultCourseId,
  cases = [],
}: {
  question?: Tables<"question_bank">;
  /** Scenarios already written, for a case question. */
  cases?: Option[];
  /** Shows the course bank picker (admin). */
  courses?: Option[];
  defaultCourseId?: string;
}) {
  const t = useTranslations("Exams.fields");
  const d = useTranslations("Exams.difficulty");
  const f = useTranslations("Forms");
  const locked = question?.status === "approved" || question?.status === "archived";
  const ty = useTranslations("Exams.questionTypes");
  const help = useTranslations("Exams.typeHelp");
  const [type, setType] = useState(question?.type ?? "single");
  const [caseId, setCaseId] = useState(question?.case_id ?? "");
  const [imagePath, setImagePath] = useState(question?.image_path ?? "");
  return (
    <ActionForm action={saveQuestion}>
      <input type="hidden" name="locale" value={useLocale()} />
      {question ? <input type="hidden" name="id" value={question.id} /> : null}
      {locked ? <input type="hidden" name="type" value={type} /> : null}
      <SelectInput
        name={locked ? "type_shown" : "type"}
        label={t("type")}
        hint={question ? help(type as "single") : undefined}
        value={type}
        disabled={locked}
        onChange={(e) => setType(e.target.value)}
        options={QUESTION_TYPES.map((x) => ({ value: x, label: ty(x) }))}
      />
      {type === "case" ? (
        <>
          {locked ? <input type="hidden" name="case_id" value={caseId} /> : null}
          <SelectInput
            name={locked ? "case_shown" : "case_id"}
            label={t("case")}
            value={caseId}
            disabled={locked}
            onChange={(e) => setCaseId(e.target.value)}
            options={[{ value: "", label: t("newCase") }, ...cases]}
          />
          {caseId ? null : (
            <>
              <TextInput name="case_title" label={t("caseTitle")} maxLength={200} />
              <LocalizedField name="scenario" label={t("scenario")} rows={5} maxLength={5000} />
            </>
          )}
        </>
      ) : null}
      <LocalizedField
        name="stem"
        label={t("stem")}
        values={{ ar: question?.stem_ar, en: question?.stem_en }}
        rows={4}
        maxLength={5000}
        readOnly={locked}
      />
      <ImageField
        name="image_path"
        label={needsImage(type) ? t("imageRequired") : t("image")}
        defaultPath={question?.image_path}
        readOnly={locked}
        onChange={setImagePath}
      />
      {question ? null : <AnswerRows key={type} type={type} imagePath={imagePath} />}
      <LocalizedField
        name="explanation"
        label={t("explanation")}
        values={{ ar: question?.explanation_ar, en: question?.explanation_en }}
        rows={3}
        maxLength={5000}
        readOnly={question?.status === "archived"}
      />
      <ImageField
        name="explanation_image_path"
        label={t("explanationImage")}
        defaultPath={question?.explanation_image_path}
        readOnly={question?.status === "archived"}
      />
      <details className="rounded-xl border border-line p-4">
        <summary className="cursor-pointer font-medium">{t("moreDetails")}</summary>
        <div className="mt-4 flex flex-col gap-4">
          {courses ? (
            <SelectInput
              name="course_id"
              label={t("courseBank")}
              hint={t("courseBankHint")}
              defaultValue={question ? (question.course_id ?? "") : (defaultCourseId ?? "")}
              options={[{ value: "", label: t("sharedBank") }, ...courses]}
            />
          ) : null}
          <div className="grid gap-4 md:grid-cols-3">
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
        </div>
      </details>
      <Button type="submit" className="self-start">
        {question ? f("save") : t("saveQuestion")}
      </Button>
    </ActionForm>
  );
}

export function AnswerForm({
  questionId,
  nextOrder,
  type,
  imagePath,
  areas,
}: {
  questionId: string;
  nextOrder: number;
  type: string;
  imagePath: string | null;
  areas: { area: number[]; correct: boolean; label: string }[];
}) {
  const t = useTranslations("Exams.fields");
  const hidden = (
    <>
      <input type="hidden" name="question_id" value={questionId} />
      <input type="hidden" name="sort_order" value={nextOrder} />
    </>
  );
  const add = (label: string) => (
    <Button type="submit" variant="secondary" className="self-start">
      {label}
    </Button>
  );

  if (type === "point_click") {
    if (!imagePath) return <p className="text-sm text-muted">{t("imageFirst")}</p>;
    return (
      // A new key after each added area clears the drawn rectangle.
      <ActionForm key={nextOrder} action={addAnswer}>
        {hidden}
        <p className="text-sm">{t("drawArea")}</p>
        <AreaPicker path={imagePath} areas={areas} alt={t("image")} draw />
        <input type="hidden" name="label_en" value={`Area ${nextOrder}`} />
        <input type="hidden" name="label_ar" value={`منطقة ${nextOrder}`} />
        <Checkbox name="is_correct" label={t("correctArea")} defaultChecked />
        {add(t("addArea"))}
      </ActionForm>
    );
  }
  if (isMatching(type)) {
    return (
      <ActionForm action={addAnswer} resetOnSuccess>
        {hidden}
        <input type="hidden" name="is_correct" value="on" />
        <input type="hidden" name="pair" value="1" />
        <Pair>
          <LocalizedField kind="input" name="label" label={t("item")} maxLength={1000} />
          <LocalizedField kind="input" name="match" label={t("match")} maxLength={1000} />
        </Pair>
        {add(t("addPair"))}
      </ActionForm>
    );
  }
  return (
    <ActionForm action={addAnswer} resetOnSuccess>
      {hidden}
      <LocalizedField kind="input" name="label" label={t("answer")} maxLength={1000} />
      <Checkbox name="is_correct" label={t("isCorrect")} />
      {add(t("addAnswer"))}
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
  defaultCourseId,
  defaults,
}: {
  exam?: Tables<"exams">;
  /** What a new exam starts with (Platform settings). */
  defaults?: { count: string; minutes: string; pass: string; attempts: string };
  courses: Option[];
  defaultCourseId?: string;
}) {
  const t = useTranslations("Exams.fields");
  const ty = useTranslations("Exams.types");
  const s = useTranslations("Admin.status");
  const f = useTranslations("Forms");
  return (
    <ActionForm action={saveExam}>
      <input type="hidden" name="locale" value={useLocale()} />
      {exam ? <input type="hidden" name="id" value={exam.id} /> : null}
      <input type="hidden" name="group_id" value={exam?.group_id ?? ""} />
      <div className="grid gap-4 md:grid-cols-3">
        <SelectInput
          name="course_id"
          label={t("course")}
          defaultValue={exam?.course_id ?? pickCourse(courses, defaultCourseId)}
          options={courses}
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
      <LocalizedField
        kind="input"
        name="title"
        label={t("title")}
        maxLength={200}
        values={{ ar: exam?.title_ar, en: exam?.title_en }}
      />
      <LocalizedField
        name="instructions"
        label={t("instructions")}
        rows={3}
        values={{ ar: exam?.instructions_ar, en: exam?.instructions_en }}
      />
      <div className="grid gap-4 md:grid-cols-4">
        <TextInput
          name="question_count"
          type="number"
          min={1}
          label={t("questionCount")}
          hint={t("questionCountHint")}
          defaultValue={(exam ? exam.question_count : defaults?.count) ?? ""}
        />
        <TextInput
          name="duration_min"
          type="number"
          min={1}
          label={t("duration")}
          hint={t("durationHint")}
          defaultValue={(exam ? exam.duration_min : defaults?.minutes) ?? ""}
        />
        <TextInput
          name="pass_score"
          type="number"
          min={0}
          max={100}
          label={t("passScore")}
          required
          defaultValue={exam?.pass_score ?? defaults?.pass ?? 70}
        />
        <TextInput
          name="max_attempts"
          type="number"
          min={1}
          label={t("maxAttempts")}
          hint={t("maxAttemptsHint")}
          defaultValue={(exam ? exam.max_attempts : defaults?.attempts) ?? ""}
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
