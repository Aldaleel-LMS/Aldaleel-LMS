import type { PageProps } from "@/lib/runtime/types";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { adminLists } from "@/lib/admin/queries";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { AdminHeader, StatusBadge } from "@/components/admin/ui";
import { DeleteButton, ProgramForm } from "@/components/admin/forms";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { uuid } from "@/lib/validation/common";

export default async function EditProgramPage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/programs/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  if (!uuid.safeParse(id).success) notFound();
  const sp = await searchParams;
  const supabase = await createClient();
  const [t, f, lists, { data: program }, { data: courses }] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Forms"),
    adminLists(),
    supabase.from("programs").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("courses")
      .select("id, title_ar, title_en, status")
      .eq("program_id", id)
      .order("sort_order"),
  ]);
  if (!program) notFound();
  const l = locale as Locale;
  return (
    <>
      <AdminHeader title={pick(program, "title", l) ?? ""} />
      {sp.created ? <Alert tone="success">{f("saved")}</Alert> : null}
      {program.status === "published" ? (
        <Link href={`/programs/view?slug=${program.slug}`} className="text-sm">
          {t("course.viewPublic")}
        </Link>
      ) : null}
      <Card>
        <ProgramForm
          program={program}
          categories={lists.categories.map((c) => ({ value: c.id, label: pick(c, "name", l) ?? "" }))}
          tracks={lists.tracks.map((c) => ({ value: c.code, label: c.code }))}
        />
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-brand">{t("courses")}</h2>
        {courses && courses.length > 0 ? (
          <ul className="flex flex-col divide-y divide-line text-sm">
            {courses.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 py-2">
                <Link href={`/admin/courses/view?slug=${c.id}`}>{pick(c, "title", l)}</Link>
                <StatusBadge status={c.status} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">{t("list.empty")}</p>
        )}
        <Link href={`/admin/courses/new?program=${program.id}`} className="text-sm">
          {t("newCourse")}
        </Link>
      </Card>
      <DeleteButton table="programs" id={program.id} redirectTo={`/${locale}/admin/programs`} />
    </>
  );
}
