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
import { LessonForm } from "@/components/admin/forms";
import { LessonAttachments } from "@/components/admin/lesson-attachments";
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
        <LessonAttachments courseId={id} lessonId={lessonId} resources={sorted} />
      </Card>
      <Link href={`/admin/courses/edit?id=${id}`} className="text-sm">
        {t("course.backToCourse")}
      </Link>
    </>
  );
}
