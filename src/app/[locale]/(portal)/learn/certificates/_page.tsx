import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/dal";
import { myCertificates } from "@/lib/certificates/queries";
import { formatCode } from "@/lib/certificates/code";
import { pick } from "@/lib/i18n/pick";
import { TRIPOLI } from "@/lib/trainer/stats";
import { StatusBadge } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { CourseName } from "@/components/content/course-logo";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/learn/certificates">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Certificates" });
  return { title: t("mine") };
}

export default async function Page({ params }: PageProps<"/[locale]/learn/certificates">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  await requireUser(l, `/${locale}/learn/certificates`);
  const [t, format, rows] = await Promise.all([
    getTranslations("Certificates"),
    getFormatter(),
    myCertificates(),
  ]);

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href="/learn" className="text-sm">
          {t("back")}
        </Link>
        <h1 className="text-2xl font-bold text-brand">{t("mine")}</h1>
      </div>
      {rows.length === 0 ? (
        <EmptyState>{t("none")}</EmptyState>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((c) => (
            <li key={c.id} className="flex flex-col gap-2 rounded-xl border border-line bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <Link href={`/learn/certificates/view?id=${c.id}`} className="font-semibold">
                  <CourseName title={pick(c, "course_title", l)} size="sm" />
                </Link>
                <StatusBadge status={c.revoked_at ? "revoked" : "valid"} />
              </div>
              <span className="text-sm text-muted">
                {t(`types.${c.type === "attendance" ? "attendance" : "completion"}`)} ·{" "}
                {format.dateTime(new Date(c.issued_at), { dateStyle: "medium", timeZone: TRIPOLI })}
              </span>
              <span className="font-latin text-xs tracking-wider text-muted" dir="ltr">
                {formatCode(c.verification_code)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
