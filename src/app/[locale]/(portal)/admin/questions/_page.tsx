import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { isAdmin } from "@/lib/auth/dal";
import TrainerQuestions from "./_trainer";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { listHref, scopedCourse } from "@/lib/admin/course-scope";
import { QUESTION_STATUSES } from "@/lib/validation/exams";
import { AdminHeader, StatusBadge } from "@/components/admin/ui";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { QuestionBulkTable } from "@/components/admin/question-selection";
import { CourseName } from "@/components/content/course-logo";
import { needsExplanation, needsTranslation } from "@/lib/exams/missing";

const PAGE = 20;

export default async function QuestionsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/questions">) {
  const { locale } = await params;
  // A trainer without the admin role works on the questions they proposed (staff approve them).
  if (!(await isAdmin())) return <TrainerQuestions params={params} searchParams={searchParams} />;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const courseId = scopedCourse(sp);
  const status = QUESTION_STATUSES.find((s) => s === sp.status);
  const examParam = typeof sp.exam === "string" ? sp.exam : "";
  const noExpl = sp.noexpl === "1";
  // Zero-based; the first page has no `page` parameter.
  const page = Math.max(
    0,
    Math.min(1000, Number.parseInt(typeof sp.page === "string" ? sp.page : "0", 10) || 0),
  );
  const [t, s, supabase] = await Promise.all([
    getTranslations("Exams"),
    getTranslations("Admin.status"),
    createClient(),
  ]);
  let q = supabase
    .from("question_bank")
    .select(
      "id, stem_ar, stem_en, status, domain, explanation_ar, explanation_en, question_answers(is_correct, label_ar, label_en), courses(title_ar, title_en)",
      // The total tells us where the last page is.
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    // Imported questions can share a timestamp; a second key keeps pages from overlapping.
    .order("id")
    .range(page * PAGE, page * PAGE + PAGE - 1);
  if (courseId) q = q.eq("course_id", courseId);
  if (status) q = q.eq("status", status);
  if (noExpl) q = q.is("explanation_ar", null).is("explanation_en", null);
  // The ids on every page, for "select all". Bulk actions take at most 500 at once.
  let idQuery = supabase
    .from("question_bank")
    .select("id")
    .order("created_at", { ascending: false })
    .order("id")
    .limit(500);
  if (courseId) idQuery = idQuery.eq("course_id", courseId);
  if (status) idQuery = idQuery.eq("status", status);
  if (noExpl) idQuery = idQuery.is("explanation_ar", null).is("explanation_en", null);
  let examQuery = supabase
    .from("exams")
    .select("id, title_ar, title_en")
    .order("created_at", { ascending: false });
  if (courseId) examQuery = examQuery.eq("course_id", courseId);
  const [{ data, count }, { data: courseRows }, { data: examRows }, { data: idRows }] = await Promise.all([
    q,
    courseId
      ? Promise.resolve({ data: [] as { id: string; title_ar: string; title_en: string }[] })
      : supabase.from("courses").select("id, title_ar, title_en").order("sort_order").order("title_en"),
    examQuery,
    idQuery,
  ]);
  const listScope = [courseId, status, noExpl ? "noexpl" : ""].join("|");
  const exams = (examRows ?? []).map((e) => ({ id: e.id, title: pick(e, "title", l) ?? "" }));
  const forExam = exams.find((e) => e.id === examParam);
  const rows = data ?? [];
  const pages = Math.ceil((count ?? 0) / PAGE);
  const more = page < pages - 1;
  const chip = (href: string, label: string, active: boolean) => (
    <Link
      key={href}
      href={href}
      aria-current={active ? "true" : undefined}
      className={`rounded-full border px-3 py-1 text-sm no-underline ${
        active ? "border-brand bg-brand text-white hover:text-white" : "border-line bg-white text-brand"
      }`}
    >
      {label}
    </Link>
  );
  const qs = (next: { status?: string; noexpl?: boolean }) => {
    const p = new URLSearchParams();
    if (forExam) p.set("exam", forExam.id);
    if (next.noexpl ?? noExpl) p.set("noexpl", "1");
    if (next.status) p.set("status", next.status);
    return listHref("/admin/questions", "questions", courseId, p);
  };

  const pageHref = (n: number) => {
    const p = new URLSearchParams();
    if (forExam) p.set("exam", forExam.id);
    if (noExpl) p.set("noexpl", "1");
    if (status) p.set("status", status);
    if (n > 0) p.set("page", String(n));
    return listHref("/admin/questions", "questions", courseId, p);
  };

  return (
    <>
      <AdminHeader
        title={courseId ? t("courseQuestions") : t("questionBank")}
        sub={!!courseId}
        action={{
          href: courseId ? `/admin/questions/new?course=${courseId}` : "/admin/questions/new",
          label: t("newQuestion"),
        }}
      />
      {forExam ? (
        <p className="rounded-lg bg-brand-light px-3 py-2 text-sm">
          {t("pickingFor", { exam: forExam.title })}{" "}
          <Link href={`/admin/exams/edit?id=${forExam.id}`}>{t("backToExam")}</Link>
        </p>
      ) : null}
      {courseId ? <p className="text-sm text-muted">{t("courseQuestionsNote")}</p> : null}
      <p className="text-sm text-muted">{t("bankNote")}</p>
      <p className="text-sm">
        <Link href={courseId ? `/admin/questions/transfer?course=${courseId}` : "/admin/questions/transfer"}>
          {t("importExport")}
        </Link>
      </p>
      <div className="flex flex-wrap gap-2">
        {chip(qs({}), t("all"), !status)}
        {QUESTION_STATUSES.map((x) => chip(qs({ status: x }), s(x), status === x))}
        {chip(qs({ status, noexpl: !noExpl }), t("noExplanationChip"), noExpl)}
      </div>
      {!courseId && (courseRows ?? []).length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {(courseRows ?? []).map((c) =>
            chip(listHref("/admin/questions", "questions", c.id), pick(c, "title", l) ?? "", false),
          )}
        </div>
      ) : null}
      {rows.length === 0 ? (
        <EmptyState>{t("noQuestions")}</EmptyState>
      ) : (
        <QuestionBulkTable
          key={listScope}
          scope={listScope}
          everyId={(idRows ?? []).map((r) => r.id)}
          mode="admin"
          assist={rows
            .filter((r) => r.status !== "archived")
            .map((r) => ({
              id: r.id,
              title: pick(r, "stem", l) ?? "",
              translate: needsTranslation(r),
              explain: r.question_answers.some((a) => a.is_correct) && needsExplanation(r),
            }))}
          exams={exams}
          defaultExam={forExam?.id}
          head={[
            "#",
            t("fields.stemAr"),
            t("fields.stemEn"),
            t("fields.course"),
            t("fields.answers"),
            t("explanationCol"),
            t("fields.status"),
            t("editCol"),
          ]}
          rows={rows.map((r, i) => ({
            id: r.id,
            cells: [
              // Serial number in the list, continuing across pages.
              <span key="n" className="font-latin text-muted">
                {page * PAGE + i + 1}
              </span>,
              ...(["ar", "en"] as const).map((lang) =>
                r[`stem_${lang}`]?.trim() ? (
                  <Link
                    key={lang}
                    href={`/admin/questions/edit?id=${r.id}`}
                    lang={lang}
                    dir={lang === "ar" ? "rtl" : "ltr"}
                    className="line-clamp-3 min-w-48 max-w-xs"
                  >
                    {r[`stem_${lang}`]}
                  </Link>
                ) : (
                  <span key={lang} className="text-muted">
                    —
                  </span>
                ),
              ),
              <span key="c" className="text-muted">
                {r.courses ? <CourseName title={pick(r.courses, "title", l)} /> : null}
                {r.courses && r.domain ? " · " : null}
                {r.domain}
                {!r.courses && !r.domain ? "—" : null}
              </span>,
              <span key="a" className="font-latin">
                {r.question_answers.length}
              </span>,
              r.explanation_ar || r.explanation_en ? (
                <span key="e" className="text-[#0B6466]" title={t("hasExplanation")}>
                  ✓
                </span>
              ) : (
                <span key="e" className="rounded-full bg-gold-light px-2 py-0.5 text-xs text-gold-text">
                  {t("missingExplanation")}
                </span>
              ),
              <StatusBadge key="st" status={r.status} />,
              <Link
                key="ed"
                href={`/admin/questions/edit?id=${r.id}`}
                className={`${buttonStyles.secondary} min-h-9 whitespace-nowrap px-3 text-sm`}
              >
                {t("editCol")}
              </Link>,
            ],
          }))}
        />
      )}
      {page > 0 || more ? (
        <nav aria-label={t("paging.label")} className="flex flex-wrap items-center gap-3">
          {page > 0 ? (
            <>
              <Link href={pageHref(0)} className={buttonStyles.secondary}>
                {t("paging.first")}
              </Link>
              <Link href={pageHref(page - 1)} className={buttonStyles.secondary}>
                {t("paging.prev")}
              </Link>
            </>
          ) : null}
          <span className="text-sm text-muted">
            {t("paging.page", { n: page + 1, total: Math.max(pages, page + 1) })}
          </span>
          {more ? (
            <>
              <Link href={pageHref(page + 1)} className={buttonStyles.secondary}>
                {t("paging.next")}
              </Link>
              <Link href={pageHref(pages - 1)} className={buttonStyles.secondary}>
                {t("paging.last")}
              </Link>
            </>
          ) : null}
        </nav>
      ) : null}
    </>
  );
}
