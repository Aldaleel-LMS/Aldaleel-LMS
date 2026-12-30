"use client";

import { useTranslations } from "next-intl";
import { pick } from "@/lib/i18n/pick";
import type { Locale } from "@/i18n/routing";
import { PlainText } from "@/components/content/plain-text";
import { ExamPicture } from "@/components/exams/exam-picture";
import type { ReviewQuestion } from "@/components/exams/paper";

/** One marked question: what was chosen, what is right, and why. */
export function ReviewItem({ q, number, locale }: { q: ReviewQuestion; number: number; locale: Locale }) {
  const t = useTranslations("ExamResult");
  const answers = q.answers ?? [];
  const pairs = q.type === "matching" || q.type === "enhanced_matching";
  const scenario = pick(q, "scenario", locale);
  const explanation = pick(q, "explanation", locale);
  /** The chosen match text, shown in the page's language. */
  const shown = (value: string | undefined) => {
    const m = answers.find((a) => a.match_ar === value || a.match_en === value);
    return m ? (locale === "ar" ? (m.match_ar ?? m.match_en) : (m.match_en ?? m.match_ar)) : t("noAnswer");
  };

  return (
    <li className="exam-text flex flex-col gap-3 rounded-xl border border-line bg-white p-5">
      {scenario ? <p className="whitespace-pre-line rounded-lg bg-canvas p-3 text-sm">{scenario}</p> : null}
      <div className="flex items-start justify-between gap-3">
        <p className="exam-question whitespace-pre-line">
          <span className="font-latin text-muted">{number}.</span> {pick(q, "stem", locale)}
        </p>
        <span className={q.is_correct ? "shrink-0 text-teal" : "shrink-0 text-danger"}>
          {q.is_correct ? `✓ ${t("right")}` : `✗ ${t("wrong")}`}
        </span>
      </div>
      {q.image_path ? (
        <ExamPicture
          path={q.image_path}
          alt={t("picture")}
          areas={
            q.type === "point_click"
              ? answers.flatMap((a, i) =>
                  a.area
                    ? [{ area: a.area, label: String(i + 1), on: q.selected.includes(a.id), right: a.is_correct }]
                    : [],
                )
              : []
          }
        />
      ) : null}
      {q.type === "point_click" ? null : (
        <ul className="exam-answer flex flex-col gap-1.5">
          {answers.map((a) => {
            const mine = q.selected.includes(a.id);
            const chosen = q.matches[a.id];
            const ok = pairs ? chosen !== undefined && (chosen === a.match_ar || chosen === a.match_en) : a.is_correct;
            const bad = pairs ? !ok : mine && !a.is_correct;
            return (
              <li
                key={a.id}
                className={`flex flex-wrap items-start gap-2 rounded-lg border px-3 py-2 ${
                  ok ? "border-teal bg-teal-light" : bad ? "border-danger bg-danger-light" : "border-line"
                }`}
              >
                <span className="w-4 shrink-0">{ok ? "✓" : bad ? "✗" : ""}</span>
                <span className="flex-1">
                  {pick(a, "label", locale)}
                  {pairs ? ` ← ${shown(chosen)}` : ""}
                </span>
                {pairs && !ok ? (
                  <span className="text-xs">
                    {t("correctAnswer")}: {pick(a, "match", locale)}
                  </span>
                ) : null}
                {!pairs && mine ? <span className="text-xs text-muted">{t("yourAnswer")}</span> : null}
                {!pairs && a.is_correct ? <span className="text-xs text-[#0B6466]">{t("correctAnswer")}</span> : null}
              </li>
            );
          })}
        </ul>
      )}
      {explanation || q.explanation_image_path ? (
        <div className="flex flex-col gap-2 rounded-lg bg-canvas p-3 text-sm">
          <span className="font-semibold">{t("explanation")}</span>
          {explanation ? <PlainText text={explanation} /> : null}
          {q.explanation_image_path ? <ExamPicture path={q.explanation_image_path} alt={t("explanation")} /> : null}
        </div>
      ) : null}
    </li>
  );
}
