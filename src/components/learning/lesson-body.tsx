import { getTranslations } from "@/lib/runtime/intl-server";
import type { Locale } from "@/i18n/routing";
import { pick } from "@/lib/i18n/pick";
import { safeHttpsUrl, toEmbed } from "@/lib/learning/embed";
import type { getLesson } from "@/lib/learning/queries";
import { RichText } from "@/components/content/rich-text";
import { buttonStyles } from "@/components/ui/button";
import { VIDEO_SANDBOX, YouTubeStage } from "./youtube-stage";

type Lesson = NonNullable<Awaited<ReturnType<typeof getLesson>>>;

/** Video, text and resources of a lesson the reader is allowed to see. */
export async function LessonBody({ lesson, locale }: { lesson: Lesson; locale: Locale }) {
  const t = await getTranslations("Learning");
  const title = pick(lesson, "title", locale) ?? "";
  const embed = toEmbed(lesson.video_ref);
  // A YouTube address that cannot be played here is not offered as a way out either.
  const link = embed || /youtu\.?be/i.test(lesson.video_ref ?? "") ? null : safeHttpsUrl(lesson.video_ref);
  const body = pick(lesson, "body", locale);
  const resources = [...(lesson.lesson_resources ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  const empty = !embed && !link && !body && resources.length === 0;

  return (
    <div className="flex flex-col gap-6">
      {embed?.provider === "youtube" ? (
        <YouTubeStage src={embed.src} title={title} />
      ) : embed ? (
        <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
          <iframe
            src={embed.src}
            title={title}
            className="size-full"
            sandbox={VIDEO_SANDBOX}
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      ) : null}
      {link ? (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className={`${buttonStyles.secondary} self-start`}
        >
          {lesson.type === "video" ? t("watchVideo") : t("openLink")}
        </a>
      ) : null}
      {body ? <RichText text={body} /> : null}
      {resources.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold text-brand">{t("resources")}</h2>
          <ul className="flex flex-col gap-1 text-sm">
            {resources.map((r) => {
              const url = r.kind === "link" ? safeHttpsUrl(r.url) : null;
              return (
                <li key={r.id}>
                  {url ? (
                    <a href={url} target="_blank" rel="noopener noreferrer">
                      {pick(r, "title", locale)}
                    </a>
                  ) : (
                    <span>
                      {pick(r, "title", locale)} <span className="text-muted">· {t("fileFromTrainer")}</span>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {empty ? <p className="text-sm text-muted">{t("noContent")}</p> : null}
    </div>
  );
}
