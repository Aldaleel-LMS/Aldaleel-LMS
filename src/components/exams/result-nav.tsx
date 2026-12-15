"use client";

import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Button, buttonStyles } from "@/components/ui/button";

/**
 * Navigation row shown at the top and bottom of an exam result: leave the
 * review (finish), go back one page, or return to the trainee's dashboard.
 */
export function ResultNav() {
  const t = useTranslations("ExamResult.nav");
  const router = useRouter();

  function previous() {
    // A result opened from a bookmark has no page behind it, so fall back to the exam list.
    if (window.history.length > 1) router.back();
    else router.push("/learn/exams");
  }

  return (
    <nav aria-label={t("label")} className="flex flex-wrap items-center gap-3">
      <Link href="/learn/exams" className={buttonStyles.primary}>
        {t("finish")}
      </Link>
      <Button variant="secondary" onClick={previous}>
        {t("previous")}
      </Button>
      <Link href="/learn" className={buttonStyles.secondary}>
        {t("dashboard")}
      </Link>
    </nav>
  );
}
