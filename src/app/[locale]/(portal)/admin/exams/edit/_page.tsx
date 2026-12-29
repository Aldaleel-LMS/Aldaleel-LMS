import type { PageProps } from "@/lib/runtime/types";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { courseOptions, personName } from "@/lib/admin/ops-queries";
import { pick } from "@/lib/i18n/pick";
import { uuid } from "@/lib/validation/common";
import { AdminHeader, StatusBadge, Table } from "@/components/admin/ui";
import { DeleteButton } from "@/components/admin/forms";
import { ExamForm, RemoveExamQuestion } from "@/components/admin/exam-forms";
import { BankQuestionImporter } from "@/components/admin/exam-bank-importer";
import { ExamQuestionList } from "@/components/admin/question-selection";
import { QuestionPreview } from "@/components/admin/question-preview";
import { libyaDay, type BankItem } from "@/lib/exams/bank-picker";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";

export default async function ExamPage({ params }: PageProps<"/[locale]/admin/exams/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  if (!uuid.safeParse(id).success) notFound();
  const l = locale as Locale;
  const supabase = await createClient();
  const { data: exam } = await supabase.from("exams").select("*").eq("id", id).maybeSingle();
  if (!exam) notFound();
  const [
    t,
    format,
    courses,
    { data: inExam },
    { data: bank },
    { data: attempts },
    { data: otherExams },
    { data: otherLinks },
  ] = await Promise.all([
    getTranslations("Exams"),
    getFormatter(),
    courseOptions(l),
    supabase
      .from("exam_questions")
      .select(
        "question_id, sort_order, weight, question_bank(stem_ar, stem_en, status, domain, explanation_ar, explanation_en)",
      )
      .eq("exam_id", id)
      .order("sort_order"),
    supabase
      .from("question_bank")
      .select(
        "id, type, image_path, stem_ar, stem_en, status, domain, topic, difficulty, created_at, explanation_ar, explanation_en, question_answers(label_ar, label_en, match_ar, match_en, is_correct, sort_order)",
      )
      .in("status", ["approved", "draft", "review"])
      .order("domain")
      .order("created_at")
      .limit(1000),
    supabase
      .from("exam_attempts")
      .select(
        "id, user_id, attempt_no, status, score, passed, submitted_at, auto_submitted, profiles(full_name_ar, full_name_en)",
      )
      .eq("exam_id", id)
      .order("started_at", { ascending: false })
      .limit(200),
    supabase.from("exams").select("id, title_ar, title_en").neq("id", id).order("created_at"),
    supabase.from("exam_questions").select("exam_id, question_id").neq("exam_id", id).limit(5000),
  ]);
  // Each sitter's trainee number in this exam's course.
  const { data: registered } = await supabase
    .from("enrollments")
    .select("user_id, trainee_code, reg_no, course_groups!inner(courses!inner(exams!inner(id)))")
    .eq("course_groups.courses.exams.id", id)
    .limit(1000);
  const codes = new Map((registered ?? []).map((e) => [e.user_id, e.reg_no ?? e.trainee_code]));

  const usedBy = new Map<string, string[]>();
  for (const link of otherLinks ?? []) {
    usedBy.set(link.question_id, [...(usedBy.get(link.question_id) ?? []), link.exam_id]);
  }
  const chosen = new Set((inExam ?? []).map((q) => q.question_id));
  const available = (bank ?? [])
    .filter((q) => !chosen.has(q.id))
    .map((q): BankItem => ({
      id: q.id,
      stem: pick(q, "stem", l) ?? "",
      status: q.status as BankItem["status"],
      type: q.type,
      image_path: q.image_path,
      domain: q.domain,
      topic: q.topic,
      difficulty: q.difficulty,
      answers: [...q.question_answers]
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((a) => ({
          label: [pick(a, "label", l), pick(a, "match", l)].filter(Boolean).join(" ↔ "),
          correct: a.is_correct,
        })),
      exams: usedBy.get(q.id) ?? [],
      addedOn: libyaDay(q.created_at),
      explanation: pick(q, "explanation", l),
    }));
  const count = inExam?.length ?? 0;
  const missingExpl = (inExam ?? []).filter(
    (q) => q.question_bank && !pick(q.question_bank, "explanation", l),
  ).length;
  const drawn = exam.question_count ? Math.min(exam.question_count, count) : count;

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href="/admin/exams" className="text-sm">
          {t("exams")}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <AdminHeader title={pick(exam, "title", l) ?? ""} />
          <StatusBadge status={exam.status} />
        </div>
      </div>
      {exam.status === "published" && count === 0 ? <Alert tone="error">{t("publishedEmpty")}</Alert> : null}

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand">{t("settings")}</h2>
        <ExamForm exam={exam} courses={courses} />
      </Card>

      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-brand">{t("examQuestions")}</h2>
          <span className="text-sm text-muted">{t("drawnNote", { drawn, count })}</span>
        </div>
        <p className="text-sm">
          <Link href={`/admin/questions?exam=${id}`}>{t("openBankForExam")}</Link>
        </p>
        {count > 0 ? (
          <QuestionPreview ids={(inExam ?? []).map((q) => q.question_id)} label={t("preview.exam")} />
        ) : null}
        {missingExpl > 0 ? (
          <p className="text-sm text-gold-text">
            {t("examMissingExplanations", { count: missingExpl })}{" "}
            <Link href="/admin/questions?noexpl=1">{t("fillExplanations")}</Link>
          </p>
        ) : null}
        {count === 0 ? (
          <p className="text-sm text-muted">{t("noExamQuestions")}</p>
        ) : (
          <ExamQuestionList
            examId={id}
            targets={(otherExams ?? []).map((e) => ({ id: e.id, title: pick(e, "title", l) ?? "" }))}
            rows={(inExam ?? []).map((q) => ({
              id: q.question_id,
              content: (
                <span className="flex flex-col">
                  <Link href={`/admin/questions/edit?id=${q.question_id}`} className="line-clamp-2">
                    {q.question_bank ? pick(q.question_bank, "stem", l) : "—"}
                  </Link>
                  {q.question_bank && !pick(q.question_bank, "explanation", l) ? (
                    <span className="text-xs text-gold-text">{t("missingExplanation")}</span>
                  ) : null}
                  <QuestionPreview ids={[q.question_id]} label={t("preview.question")} />
                </span>
              ),
              remove: <RemoveExamQuestion examId={id} questionId={q.question_id} />,
            }))}
          />
        )}
        {available.length > 0 ? (
          <BankQuestionImporter
            examId={id}
            questions={available}
            inExam={count}
            perAttempt={exam.question_count}
            exams={(otherExams ?? [])
              .filter((e) => (otherLinks ?? []).some((x) => x.exam_id === e.id))
              .map((e) => ({ id: e.id, title: pick(e, "title", l) ?? "" }))}
          />
        ) : (
          <p className="text-sm text-muted">
            {t("noBankLeft")} <Link href="/admin/questions">{t("questionBank")}</Link>
          </p>
        )}
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand">{t("results")}</h2>
        {(attempts ?? []).length === 0 ? (
          <p className="text-sm text-muted">{t("noAttempts")}</p>
        ) : (
          <Table
            head={[
              t("fields.regNo"),
              t("fields.trainee"),
              t("fields.attempt"),
              t("fields.score"),
              t("fields.result"),
              t("fields.submitted"),
            ]}
          >
            {(attempts ?? []).map((a) => (
              <tr key={a.id}>
                <td className="whitespace-nowrap px-4 py-3 font-semibold">
                  <bdi dir="ltr">{codes.get(a.user_id) ?? "—"}</bdi>
                </td>
                <td className="px-4 py-3">{personName(a.profiles, l) ?? "—"}</td>
                <td className="px-4 py-3 font-latin">{a.attempt_no}</td>
                <td className="px-4 py-3 font-latin">
                  {a.score === null ? "—" : `${format.number(a.score)}%`}
                </td>
                <td className="px-4 py-3">
                  {a.status === "in_progress" ? (
                    <StatusBadge status="in_progress" />
                  ) : (
                    <StatusBadge status={a.passed ? "passed" : "failed"} />
                  )}
                </td>
                <td className="px-4 py-3 text-muted">
                  {a.submitted_at
                    ? format.dateTime(new Date(a.submitted_at), { dateStyle: "medium", timeStyle: "short" })
                    : "—"}
                  {a.auto_submitted ? ` · ${t("auto")}` : ""}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {(attempts ?? []).length === 0 ? (
        <DeleteButton table="exams" id={id} redirectTo={`/${locale}/admin/exams`} />
      ) : null}
    </>
  );
}
