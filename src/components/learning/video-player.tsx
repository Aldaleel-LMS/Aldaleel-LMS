"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { COURSE_FILE_BUCKET } from "@/lib/training-files/course-files";
import type { PlaylistGroup, PlaylistItem } from "@/lib/learning/playlist";
import { OpenFile } from "./open-file";
import { PlayerIcon } from "./player-icons";
import { VideoStage } from "./video-stage";
import { VIDEO_SANDBOX, YouTubeStage } from "./youtube-stage";

async function signed(path: string) {
  const { data } = await createClient().storage.from(COURSE_FILE_BUCKET).createSignedUrl(path, 3 * 3600);
  return data?.signedUrl ?? null;
}

const minutesLabel = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** The player with the course's units and lessons beside it. */
export function VideoPlayer({ groups }: { groups: PlaylistGroup[] }) {
  const t = useTranslations("Player");
  const all = groups.flatMap((g) => g.items);
  const [chosen, setChosen] = useState(all[0]?.id);
  const [picked, setPicked] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [lengths, setLengths] = useState<Record<string, number>>({});
  const at = Math.max(0, all.findIndex((i) => i.id === chosen));
  const item = all[at];
  const currentGroup = groups.find((g) => g.items.some((i) => i.id === item?.id))?.id;

  // The list shows each file's running time, read from the file itself.
  const files = JSON.stringify(
    all.flatMap((i) => (i.video?.kind === "file" ? [{ id: i.id, url: i.video.url, path: i.video.path }] : [])),
  );
  useEffect(() => {
    let live = true;
    const probes: HTMLVideoElement[] = [];
    for (const f of JSON.parse(files) as { id: string; url: string | null; path: string | null }[]) {
      void (async () => {
        const src = f.url ?? (f.path ? await signed(f.path) : null);
        if (!src || !live) return;
        const probe = document.createElement("video");
        probe.preload = "metadata";
        probe.onloadedmetadata = () => {
          if (live && Number.isFinite(probe.duration)) setLengths((l) => ({ ...l, [f.id]: probe.duration }));
        };
        probe.src = src;
        probes.push(probe);
      })();
    }
    return () => {
      live = false;
      for (const p of probes) p.removeAttribute("src");
    };
  }, [files]);

  if (!item) return null;
  const select = (id: string) => {
    setChosen(id);
    setPicked(true);
    const group = groups.find((g) => g.items.some((i) => i.id === id));
    if (group) setOpen((o) => ({ ...o, [group.id]: true }));
  };
  const step = (to: number) => (all[to] ? () => select(all[to]!.id) : undefined);

  return (
    <div className="flex flex-col-reverse gap-3 lg:flex-row lg:items-start">
      <aside className="shrink-0 overflow-hidden rounded-xl border border-line bg-white lg:w-80">
        <p className="bg-brand px-4 py-3 font-bold text-white">{t("contents")}</p>
        <div className="max-h-[32rem] overflow-y-auto">
          {groups.map((g) => {
            const expanded = open[g.id] ?? g.id === currentGroup;
            return (
              <section key={g.id} className="border-b border-line">
                <button
                  type="button"
                  onClick={() => setOpen((o) => ({ ...o, [g.id]: !expanded }))}
                  aria-expanded={expanded}
                  className="flex w-full items-center justify-between gap-2 bg-brand/5 px-4 py-2.5 text-start font-semibold text-brand"
                >
                  {g.title}
                  <span aria-hidden="true">{expanded ? "▴" : "▾"}</span>
                </button>
                {expanded ? (
                  <ol>
                    {g.items.map((i, n) => (
                      <li key={i.id}>
                        <button
                          type="button"
                          onClick={() => select(i.id)}
                          aria-current={i.id === item.id ? "true" : undefined}
                          className={`flex w-full items-start gap-3 border-s-4 px-3 py-2 text-start ${
                            i.id === item.id ? "border-brand bg-brand/10 font-semibold" : "border-transparent hover:bg-brand/5"
                          }`}
                        >
                          <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-brand text-white">
                            <PlayerIcon name="play" className={i.video ? "size-3.5" : "hidden"} />
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <span>
                              {n + 1}. {i.title}
                            </span>
                            <Length item={i} seconds={lengths[i.id]} />
                          </span>
                        </button>
                      </li>
                    ))}
                  </ol>
                ) : null}
              </section>
            );
          })}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <Stage key={item.id} item={item} autoPlay={picked} onPrev={step(at - 1)} onNext={step(at + 1)} />
        <h2 className="text-lg font-bold text-brand">{item.title}</h2>
        {item.files.length ? (
          <ul className="flex flex-col gap-1">
            {item.files.map((f) => (
              <li key={f.id}>
                <OpenFile title={f.title || "—"} url={f.url} path={f.path} />
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

function Length({ item, seconds }: { item: PlaylistItem; seconds?: number }) {
  const value = seconds ?? (item.minutes ? item.minutes * 60 : null);
  return value ? (
    <bdi dir="ltr" className="text-xs font-normal text-muted">
      {minutesLabel(value)}
    </bdi>
  ) : null;
}

/** What the chosen entry shows: our player for a file, the host's own for YouTube and the like. */
function Stage({
  item,
  autoPlay,
  onPrev,
  onNext,
}: {
  item: PlaylistItem;
  autoPlay: boolean;
  onPrev?: () => void;
  onNext?: () => void;
}) {
  const t = useTranslations("Player");
  const video = item.video;
  const [src, setSrc] = useState(video?.kind === "file" ? video.url : null);
  const [failed, setFailed] = useState(false);
  const path = video?.kind === "file" ? video.path : null;

  useEffect(() => {
    if (!path) return;
    let live = true;
    void signed(path).then((url) => {
      if (!live) return;
      if (url) setSrc(url);
      else setFailed(true);
    });
    return () => {
      live = false;
    };
  }, [path]);

  if (!video) return null;
  if (video.kind === "file" && src && !failed)
    return (
      <VideoStage src={src} title={item.title} autoPlay={autoPlay} onPrev={onPrev} onNext={onNext} onError={() => setFailed(true)} />
    );

  if (video.kind === "embed" && video.src.startsWith("https://www.youtube-nocookie.com/"))
    return <YouTubeStage src={video.src} title={item.title} autoPlay={autoPlay} onPrev={onPrev} onNext={onNext} />;

  const nav = "rounded-lg border border-line bg-white px-4 py-1.5 font-semibold text-brand disabled:opacity-40";
  return (
    <>
      <div className="grid aspect-video place-items-center overflow-hidden rounded-xl bg-black text-white">
        {video.kind === "embed" ? (
          <iframe
            src={video.src}
            title={item.title}
            className="size-full"
            sandbox={VIDEO_SANDBOX}
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : video.kind === "link" ? (
          <a href={video.url} target="_blank" rel="noopener noreferrer" className="text-white underline">
            {t("openLink")}
          </a>
        ) : (
          <p>{failed ? t("failed") : t("loading")}</p>
        )}
      </div>
      <div className="flex justify-between gap-2">
        <button type="button" className={nav} onClick={onPrev} disabled={!onPrev}>
          {t("previous")}
        </button>
        <button type="button" className={nav} onClick={onNext} disabled={!onNext}>
          {t("next")}
        </button>
      </div>
    </>
  );
}
