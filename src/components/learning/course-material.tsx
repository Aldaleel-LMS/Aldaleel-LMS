import type { Locale } from "@/i18n/routing";
import { getTranslations } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { courseItem, lessonItems } from "@/lib/learning/playlist";
import { VideoPlayer } from "@/components/learning/video-player";
import { fileTitle, FILE_COLUMNS } from "@/components/training-files/shared";
import { OpenFile } from "@/components/learning/open-file";
import { EmptyState } from "@/components/ui/empty-state";

async function courseFiles(courseId: string, kind: "document" | "video") {
  const supabase = await createClient();
  const { data } = await supabase
    .from("course_files")
    .select(FILE_COLUMNS)
    .eq("course_id", courseId)
    .eq("kind", kind)
    .order("created_at");
  return data ?? [];
}

function FileList({ files, locale }: { files: Awaited<ReturnType<typeof courseFiles>>; locale: Locale }) {
  return (
    <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-white px-4">
      {files.map((f) => (
        <li key={f.id} className="py-3">
          <OpenFile title={fileTitle(f, locale) || "—"} url={f.url} path={f.storage_path} />
        </li>
      ))}
    </ul>
  );
}

/** The course's videos in one player: the units with their lessons, then the course's own videos. */
export async function CourseVideos({ courseId, locale }: { courseId: string; locale: Locale }) {
  const supabase = await createClient();
  const [t, { data }, videos] = await Promise.all([
    getTranslations("Trainee"),
    supabase
      .from("course_modules")
      .select(
        "id, title_ar, title_en, sort_order, lessons(id, title_ar, title_en, video_ref, duration_min, sort_order, lesson_resources(id, title_ar, title_en, url, storage_path, sort_order))",
      )
      .eq("course_id", courseId)
      .order("sort_order"),
    courseFiles(courseId, "video"),
  ]);
  const groups = (data ?? []).map((m) => ({
    id: m.id,
    title: pick(m, "title", locale) ?? "—",
    items: [...m.lessons]
      .sort((a, b) => a.sort_order - b.sort_order)
      .flatMap((lesson) =>
        lessonItems({
          id: lesson.id,
          title: pick(lesson, "title", locale) ?? "—",
          videoRef: lesson.video_ref,
          minutes: lesson.duration_min,
          resources: [...lesson.lesson_resources]
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((r) => ({ id: r.id, title: pick(r, "title", locale) ?? "", url: r.url, path: r.storage_path })),
        }),
      ),
  }));
  groups.push({
    id: "course",
    title: t("videos"),
    items: videos.map((f) =>
      courseItem({ id: f.id, title: fileTitle(f, locale) || "—", url: f.url, path: f.storage_path }),
    ),
  });
  const shown = groups.filter((g) => g.items.length > 0);
  return shown.length === 0 ? <EmptyState>{t("noVideos")}</EmptyState> : <VideoPlayer groups={shown} />;
}

export async function CourseDocuments({ courseId, locale }: { courseId: string; locale: Locale }) {
  const [t, files] = await Promise.all([getTranslations("Trainee"), courseFiles(courseId, "document")]);
  return files.length === 0 ? <EmptyState>{t("noFiles")}</EmptyState> : <FileList files={files} locale={locale} />;
}
