import { safeHttpsUrl, toEmbed } from "./embed";

/** One entry of the list beside the player. */
export type Attachment = { id: string; title: string; url: string | null; path: string | null };
export type Video =
  | { kind: "embed"; src: string }
  | { kind: "file"; url: string | null; path: string | null }
  | { kind: "link"; url: string }
  | null;
export type PlaylistItem = { id: string; title: string; minutes: number | null; video: Video; files: Attachment[] };
export type PlaylistGroup = { id: string; title: string; items: PlaylistItem[] };

export type LessonInput = {
  id: string;
  title: string;
  videoRef: string | null;
  minutes: number | null;
  resources: Attachment[];
};

const VIDEO_FILE = /\.(mp4|webm|mov)$/i;

function videoOf(url: string | null, path: string | null): Video {
  if (path) return VIDEO_FILE.test(path) ? { kind: "file", url: null, path } : null;
  const embed = toEmbed(url);
  if (embed) return { kind: "embed", src: embed.src };
  const safe = safeHttpsUrl(url);
  return safe && VIDEO_FILE.test(new URL(safe).pathname) ? { kind: "file", url: safe, path: null } : null;
}

/**
 * A lesson becomes one entry per video it has; its other attachments stay with the first.
 * A lesson with neither is left out.
 */
export function lessonItems(lesson: LessonInput): PlaylistItem[] {
  const videos: { id: string; title: string; video: Video }[] = [];
  const files: Attachment[] = [];
  const own = safeHttpsUrl(lesson.videoRef);
  if (own) videos.push({ id: lesson.id, title: lesson.title, video: videoOf(own, null) ?? { kind: "link", url: own } });
  for (const r of lesson.resources) {
    const video = videoOf(r.url, r.path);
    if (video) videos.push({ id: r.id, title: r.title || lesson.title, video });
    else files.push(r);
  }
  if (videos.length === 0) {
    return files.length ? [{ id: lesson.id, title: lesson.title, minutes: null, video: null, files }] : [];
  }
  return videos.map((v, i) => ({ ...v, minutes: i === 0 ? lesson.minutes : null, files: i === 0 ? files : [] }));
}

/** A video uploaded or linked on the course itself, not under a lesson. */
export function courseItem(file: Attachment): PlaylistItem {
  const safe = safeHttpsUrl(file.url);
  const video = videoOf(file.url, file.path) ?? (safe ? ({ kind: "link", url: safe } as const) : null);
  return { id: file.id, title: file.title, minutes: null, video, files: [] };
}
