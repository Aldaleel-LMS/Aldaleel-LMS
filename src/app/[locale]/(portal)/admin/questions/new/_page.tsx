import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { certificationOptions } from "@/lib/admin/ops-queries";
import { AdminHeader } from "@/components/admin/ui";
import { QuestionForm } from "@/components/admin/exam-forms";
import { Card } from "@/components/ui/card";

export default async function NewQuestionPage({ params }: PageProps<"/[locale]/admin/questions/new">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, certs] = await Promise.all([getTranslations("Exams"), certificationOptions(locale as Locale)]);
  return (
    <>
      <AdminHeader title={t("newQuestion")} />
      <p className="text-sm text-muted">{t("bankNote")}</p>
      <Card>
        <QuestionForm certifications={certs} />
      </Card>
    </>
  );
}
