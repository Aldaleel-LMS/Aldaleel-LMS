import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { Link } from "@/i18n/navigation";
import { formatCode } from "@/lib/certificates/code";
import { pick } from "@/lib/i18n/pick";
import { EmptyState } from "@/components/ui/empty-state";

/** The trainee's certificates for this course, each with its public verification page. */
export async function CourseCertificate({ courseId, userId, locale }: { courseId: string; userId: string; locale: Locale }) {
  const supabase = await createClient();
  const [t, format, { data }] = await Promise.all([
    getTranslations("Trainee"),
    getFormatter(),
    supabase
      .from("issued_certificates")
      .select(
        "id, type, cert_no, verification_code, holder_name_ar, holder_name_en, course_title_ar, course_title_en, issued_at, enrollments!inner(user_id, trainee_code, reg_no, course_groups!inner(course_id))",
      )
      .is("revoked_at", null)
      .eq("enrollments.user_id", userId)
      .eq("enrollments.course_groups.course_id", courseId),
  ]);
  if (!data?.length) return <EmptyState>{t("noCertificate")}</EmptyState>;

  return (
    <>
      {data.map((c) => (
        <article key={c.id} className="rounded-xl border-2 border-brand bg-white p-6 text-center">
          <p className="text-sm text-muted">{t(c.type === "attendance" ? "attendanceCertificate" : "completionCertificate")}</p>
          <h2 className="my-2 text-2xl font-bold text-brand">{pick(c, "holder_name", locale)}</h2>
          <p className="font-semibold">{pick(c, "course_title", locale)}</p>
          <p className="text-sm">
            {t("regNo")}: <bdi dir="ltr">{c.enrollments.reg_no ?? c.enrollments.trainee_code}</bdi>
          </p>
          <p className="mt-2 text-sm text-muted">{format.dateTime(new Date(c.issued_at), { dateStyle: "long" })}</p>
          <p className="mt-2 font-semibold">
            <bdi dir="ltr">{c.cert_no}</bdi>
          </p>
          <p className="mt-2 text-sm">
            <bdi dir="ltr">{formatCode(c.verification_code)}</bdi>
          </p>
          <Link href={`/learn/certificate?id=${c.id}`}>{t("viewCertificate")}</Link>
          {" · "}
          <Link href={`/verify/result?code=${c.verification_code}`}>{t("verifyCertificate")}</Link>
        </article>
      ))}
    </>
  );
}
