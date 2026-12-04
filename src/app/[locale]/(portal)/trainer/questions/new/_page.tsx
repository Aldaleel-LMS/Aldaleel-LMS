import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { certificationOptions } from "@/lib/admin/ops-queries";
import { AdminHeader } from "@/components/admin/ui";
import { QuestionForm } from "@/components/admin/exam-forms";
import { Card } from "@/components/ui/card";

export default async function Page({ params }: PageProps<"/[locale]/trainer/questions/new">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, e, certs] = await Promise.all([
    getTranslations("Trainer"),
    getTranslations("Exams"),
    certificationOptions(locale as Locale),
  ]);
  return (
    <>
      <Link href="/trainer/questions" className="text-sm">
        {t("nav.questions")}
      </Link>
      <AdminHeader title={e("newQuestion")} />
      <p className="text-sm text-muted">{e("bankNote")}</p>
      <Card>
        <QuestionForm certifications={certs} base="trainer" />
      </Card>
    </>
  );
}
