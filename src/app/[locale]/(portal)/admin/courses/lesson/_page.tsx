import type { PageProps } from "@/lib/runtime/types";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { toEmbed } from "@/lib/learning/embed";
import { uuid } from "@/lib/validation/common";
import { AdminHeader } from "@/components/admin/ui";
import { DeleteButton, LessonForm, ResourceForm } from "@/components/admin/forms";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";

export default async function EditLessonPage({
  params,
}: PageProps<"/[locale]/admin/courses/[id]/lessons/[lessonId]">) {
  const { locale, id, lessonId } = await params;
  setRequestLocale(locale as Locale);
  if (!uuid.safeParse(id).success || !uuid.safeParse(lessonId).success) notFound();
  const l = locale as Locale;
  const supabase = await createClient();
  const [t, { data: lesson }] = await Promise.all([
    getTranslations("Admin"),
    supabase
      .from("lessons")
      .select("*, course_modules!inner(course_id, title_ar, title_en), lesson_resources(*)")
      .eq("id", lessonId)
      .eq("course_modules.course_id", id)
      .maybeSingle(),
  ]);
  if (!lesson) notFound();
  const { course_modules: mod, lesson_resources: resources, ...row } = lesson;
  const sorted = [...resources].sort((a, b) => a.sort_order - b.sort_order);
  const back = `/${locale}/admin/courses/lesson?id=${id}&lessonId=${lessonId}`;
  const videoNotEmbeddable = row.video_ref && !toEmbed(row.video_ref);

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href={`/admin/courses/edit?id=${id}&tab=content`} className="text-sm">
          {pick(mod, "title", l)}
        </Link>
        <AdminHeader title={pick(row, "title", l) ?? ""} />
      </div>
      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand">{t("course.editLesson")}</h2>
        {videoNotEmbeddable ? <Alert tone="info">{t("course.videoAsLink")}</Alert> : null}
        <LessonForm moduleId={row.module_id} lesson={row} />
      </Card>
      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand">{t("course.resources")}</h2>
        {sorted.length === 0 ? (
          <p className="text-sm text-muted">{t("course.noResources")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line text-sm">
            {sorted.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 py-1.5">
                <span className="flex flex-col">
                  <span>{pick(r, "title", l)}</span>
                  <span className="font-latin text-xs text-muted" dir="ltr">
                    {r.url ?? r.storage_path}
                  </span>
                </span>
                <DeleteButton table="lesson_resources" id={r.id} redirectTo={back} />
              </li>
            ))}
          </ul>
        )}
        <ResourceForm lessonId={lessonId} nextOrder={(sorted.at(-1)?.sort_order ?? 0) + 1} />
      </Card>
      <Link href={`/admin/courses/edit?id=${id}`} className="text-sm">
        {t("course.backToCourse")}
      </Link>
    </>
  );
}
