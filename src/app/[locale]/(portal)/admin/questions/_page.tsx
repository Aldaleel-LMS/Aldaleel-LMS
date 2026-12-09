import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { listHref, scopedCourse } from "@/lib/admin/course-scope";
import { QUESTION_STATUSES } from "@/lib/validation/exams";
import { AdminHeader, StatusBadge } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { QuestionBulkTable } from "@/components/admin/question-selection";
import { CertificationBadge } from "@/components/content/certification-badge";

export default async function QuestionsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/questions">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const courseId = scopedCourse(sp);
  const status = QUESTION_STATUSES.find((s) => s === sp.status);
  const examParam = typeof sp.exam === "string" ? sp.exam : "";
  const noExpl = sp.noexpl === "1";
  const track = typeof sp.track === "string" && /^[A-Za-z0-9-]{1,40}$/.test(sp.track) ? sp.track : undefined;
  const [t, s, supabase] = await Promise.all([
    getTranslations("Exams"),
    getTranslations("Admin.status"),
    createClient(),
  ]);
  const COLS =
    "id, stem_ar, stem_en, status, certification_code, domain, explanation_ar, explanation_en, created_at, question_answers(is_correct)" as const;
  let q = supabase.from("question_bank").select(COLS).order("created_at", { ascending: false }).limit(200);
  if (status) q = q.eq("status", status);
  if (track) q = q.eq("certification_code", track);
  if (noExpl) q = q.is("explanation_ar", null).is("explanation_en", null);
  // Inside a course the bank stays shared: the tab lists the questions this course's exams use.
  let examQuery = supabase
    .from("exams")
    .select("id, title_ar, title_en")
    .order("created_at", { ascending: false });
  if (courseId) examQuery = examQuery.eq("course_id", courseId);
  const [{ data }, { data: used }, { data: certs }, { data: examRows }] = await Promise.all([
    courseId ? Promise.resolve({ data: null }) : q,
    courseId
      ? supabase
          .from("exam_questions")
          .select(`question_bank(${COLS}), exams!inner(course_id)`)
          .eq("exams.course_id", courseId)
      : Promise.resolve({ data: null }),
    supabase.from("professional_certifications").select("code").order("sort_order"),
    examQuery,
  ]);
  const exams = (examRows ?? []).map((e) => ({ id: e.id, title: pick(e, "title", l) ?? "" }));
  const forExam = exams.find((e) => e.id === examParam);
  type QRow = NonNullable<typeof data>[number];
  const scopedRows = () => {
    const seen = new Map<string, QRow>();
    for (const u of used ?? []) {
      const r = u.question_bank as QRow | null;
      if (!r || seen.has(r.id)) continue;
      if (status && r.status !== status) continue;
      if (track && r.certification_code !== track) continue;
      if (noExpl && (r.explanation_ar || r.explanation_en)) continue;
      seen.set(r.id, r);
    }
    return [...seen.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
  };
  const rows = courseId ? scopedRows() : (data ?? []);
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
  const qs = (next: { status?: string; track?: string; noexpl?: boolean }) => {
    const p = new URLSearchParams();
    if (forExam) p.set("exam", forExam.id);
    if (next.noexpl ?? noExpl) p.set("noexpl", "1");
    if (next.status) p.set("status", next.status);
    if (next.track) p.set("track", next.track);
    return listHref("/admin/questions", "questions", courseId, p);
  };

  return (
    <>
      <AdminHeader
        title={courseId ? t("courseQuestions") : t("questionBank")}
        sub={!!courseId}
        action={{ href: "/admin/questions/new", label: t("newQuestion") }}
      />
      {forExam ? (
        <p className="rounded-lg bg-brand-light px-3 py-2 text-sm">
          {t("pickingFor", { exam: forExam.title })}{" "}
          <Link href={`/admin/exams/edit?id=${forExam.id}`}>{t("backToExam")}</Link>
        </p>
      ) : null}
      {courseId ? <p className="text-sm text-muted">{t("courseQuestionsNote")}</p> : null}
      <p className="text-sm text-muted">{t("bankNote")}</p>
      {courseId ? (
        <p className="text-sm">
          <Link href="/admin/questions">{t("openFullBank")}</Link>
        </p>
      ) : null}
      <p className="text-sm">
        <Link href="/admin/questions/transfer">{t("importExport")}</Link>
      </p>
      <div className="flex flex-wrap gap-2">
        {chip(qs({ track }), t("all"), !status)}
        {QUESTION_STATUSES.map((x) => chip(qs({ status: x, track }), s(x), status === x))}
        {chip(qs({ status, track, noexpl: !noExpl }), t("noExplanationChip"), noExpl)}
      </div>
      {(certs ?? []).length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {chip(qs({ status }), t("allTracks"), !track)}
          {(certs ?? []).map((c) => chip(qs({ status, track: c.code }), c.code, track === c.code))}
        </div>
      ) : null}
      {rows.length === 0 ? (
        <EmptyState>{t("noQuestions")}</EmptyState>
      ) : (
        <QuestionBulkTable
          mode="admin"
          exams={exams}
          defaultExam={forExam?.id}
          head={[
            t("fields.stem"),
            t("fields.certification"),
            t("fields.answers"),
            t("explanationCol"),
            t("fields.status"),
          ]}
          rows={rows.map((r) => ({
            id: r.id,
            cells: [
              <Link key="s" href={`/admin/questions/edit?id=${r.id}`} className="line-clamp-2">
                {pick(r, "stem", l)}
              </Link>,
              <span key="c" className="flex items-center gap-2 font-latin text-muted">
                <CertificationBadge code={r.certification_code} size={32} />
                {[r.certification_code, r.domain].filter(Boolean).join(" · ") || "—"}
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
            ],
          }))}
        />
      )}
    </>
  );
}
