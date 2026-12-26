import type { Locale } from "@/i18n/routing";
import { getTranslations } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { toEmbed } from "@/lib/learning/embed";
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

/** The units with their lessons, videos and attachments, then the course's own videos. */
export async function CourseVideos({ courseId, locale }: { courseId: string; locale: Locale }) {
  const supabase = await createClient();
  const [t, { data }, videos] = await Promise.all([
    getTranslations("Trainee"),
    supabase
      .from("course_modules")
      .select(
        "id, title_ar, title_en, sort_order, lessons(id, title_ar, title_en, video_ref, sort_order, lesson_resources(id, title_ar, title_en, url, storage_path, sort_order))",
      )
      .eq("course_id", courseId)
      .order("sort_order"),
    courseFiles(courseId, "video"),
  ]);
  const units = (data ?? []).filter((m) => m.lessons.length > 0);
  if (units.length === 0 && videos.length === 0) return <EmptyState>{t("noVideos")}</EmptyState>;

  return (
    <>
      {units.map((m) => (
        <section key={m.id} className="rounded-xl border border-line bg-white p-4">
          <h2 className="mb-2 text-lg font-bold text-brand">{pick(m, "title", locale)}</h2>
          <ul className="flex flex-col divide-y divide-line">
            {[...m.lessons]
              .sort((a, b) => a.sort_order - b.sort_order)
              .map((lesson) => {
                const title = pick(lesson, "title", locale) ?? "—";
                const embed = toEmbed(lesson.video_ref);
                const attached = [...lesson.lesson_resources].sort((a, b) => a.sort_order - b.sort_order);
                return (
                  <li key={lesson.id} className="flex flex-col gap-2 py-3">
                    <span className="font-semibold">
                      {!embed && lesson.video_ref ? <OpenFile title={title} url={lesson.video_ref} path={null} /> : title}
                    </span>
                    {embed ? (
                      <div className="aspect-video w-full max-w-2xl overflow-hidden rounded-xl bg-black">
                        <iframe
                          src={embed.src}
                          title={title}
                          className="size-full"
                          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                          allowFullScreen
                          loading="lazy"
                          referrerPolicy="strict-origin-when-cross-origin"
                        />
                      </div>
                    ) : null}
                    {attached.map((r) => (
                      <OpenFile key={r.id} title={pick(r, "title", locale) ?? "—"} url={r.url} path={r.storage_path} />
                    ))}
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
      {videos.length > 0 ? <FileList files={videos} locale={locale} /> : null}
    </>
  );
}

export async function CourseDocuments({ courseId, locale }: { courseId: string; locale: Locale }) {
  const [t, files] = await Promise.all([getTranslations("Trainee"), courseFiles(courseId, "document")]);
  return files.length === 0 ? <EmptyState>{t("noFiles")}</EmptyState> : <FileList files={files} locale={locale} />;
}
