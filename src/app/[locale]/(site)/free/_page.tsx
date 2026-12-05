import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { PageContainer, PageHeader } from "@/components/content/page-header";
import { PlainText } from "@/components/content/plain-text";
import { Quiz } from "@/components/content/quiz";
import { Card } from "@/components/ui/card";
import { getPublicSettings } from "@/lib/catalog/queries";
import { pick } from "@/lib/i18n/pick";
import { parseQuiz, safeHttpsUrl, type QuizQuestion } from "@/lib/site/content";

const CONCEPTS = ["c1", "c2", "c3", "c4"] as const;
const ASSESSMENT = ["q1", "q2", "q3", "q4", "q5"] as const;
const SAMPLES = ["s1", "s2", "s3"] as const;
const heading = "text-2xl font-bold text-brand";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Free" });
  return { title: t("title") };
}

export default async function FreeLearningPage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, settings] = await Promise.all([getTranslations("Free"), getPublicSettings()]);
  const value = (key: string) => {
    const row = settings.get(key);
    return (row ? pick(row, "value", locale as Locale) : null)?.trim() || null;
  };

  // What staff wrote in Admin → Site content replaces the built-in introduction and questions.
  const lesson = value("page.free_lesson");
  const video = safeHttpsUrl(value("page.free_video"));
  const extra = value("page.free_content");
  const builtIn = (ids: readonly string[]): QuizQuestion[] =>
    parseQuiz(ids.map((id) => t(`questions.${id}` as "questions.q1")).join("\n\n"));
  const custom = (key: string) => parseQuiz(value(key) ?? "");
  const assessment = custom("page.free_quiz");
  const samples = custom("page.free_samples");

  return (
    <PageContainer>
      <PageHeader title={t("title")} intro={t("intro")} />

      <section aria-labelledby="lesson" className="flex flex-col gap-4">
        <h2 id="lesson" className={heading}>
          {t("lessonTitle")}
        </h2>
        <Card className="flex flex-col gap-4">
          {lesson ? (
            <PlainText text={lesson} />
          ) : (
            CONCEPTS.map((c) => (
              <div key={c}>
                <h3 className="font-bold">{t(`concepts.${c}.t`)}</h3>
                <p className="leading-8">{t(`concepts.${c}.b`)}</p>
              </div>
            ))
          )}
          {video ? (
            <a href={video} target="_blank" rel="noopener noreferrer" className="self-start font-semibold">
              {t("watch")}
            </a>
          ) : null}
        </Card>
      </section>

      <section aria-labelledby="assessment" className="flex flex-col gap-4">
        <h2 id="assessment" className={heading}>
          {t("assessmentTitle")}
        </h2>
        <p className="text-muted">{t("assessmentNote")}</p>
        <Quiz questions={assessment.length ? assessment : builtIn(ASSESSMENT)} />
      </section>

      <section aria-labelledby="samples" className="flex flex-col gap-4">
        <h2 id="samples" className={heading}>
          {t("samplesTitle")}
        </h2>
        <p className="text-muted">{t("samplesNote")}</p>
        <Quiz questions={samples.length ? samples : builtIn(SAMPLES)} />
      </section>

      {extra ? (
        <Card>
          <PlainText text={extra} />
        </Card>
      ) : null}

      <div className="flex flex-wrap gap-6">
        <Link href="/knowledge" className="font-semibold">
          {t("knowledge")}
        </Link>
        <Link href="/auth/register" className="font-semibold">
          {t("register")}
        </Link>
      </div>
    </PageContainer>
  );
}
