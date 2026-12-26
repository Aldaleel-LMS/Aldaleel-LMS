"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { PlayerIcon } from "./player-icons";
import { clock } from "./video-stage";

const ORIGIN = "https://www.youtube-nocookie.com";
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
/** No pop-ups and no navigating the page: nothing in the frame can open YouTube. */
export const VIDEO_SANDBOX = "allow-scripts allow-same-origin allow-presentation";
const control = "rounded p-1.5 hover:bg-white/15 disabled:opacity-40";

/**
 * A YouTube video watched here only. YouTube's own controls are off, a clear sheet over the
 * frame takes every click, and the platform's buttons drive the player by messages.
 */
export function YouTubeStage({
  src,
  title,
  autoPlay = false,
  onPrev,
  onNext,
}: {
  src: string;
  title: string;
  autoPlay?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
}) {
  const t = useTranslations("Player");
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [state, setState] = useState(-1);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [failed, setFailed] = useState(false);
  const playing = state === 1 || state === 3;

  const send = (message: object) => frame.current?.contentWindow?.postMessage(JSON.stringify(message), ORIGIN);
  const run = (func: string, ...args: unknown[]) => send({ event: "command", func, args });

  useEffect(() => {
    let heard = false;
    const hear = (e: MessageEvent) => {
      if (e.origin !== ORIGIN || e.source !== frame.current?.contentWindow) return;
      let data: { event?: string; info?: unknown };
      try {
        data = JSON.parse(e.data as string);
      } catch {
        return;
      }
      if (!heard) {
        heard = true;
        setReady(true);
        send({ event: "command", func: "addEventListener", args: ["onError"] });
      }
      if (data.event === "onError") setFailed(true);
      const info = data.info as { currentTime?: number; duration?: number; playerState?: number } | null;
      if (!info || typeof info !== "object") return;
      if (typeof info.currentTime === "number") setTime(info.currentTime);
      if (typeof info.duration === "number") setLength(info.duration);
      if (typeof info.playerState === "number") setState(info.playerState);
    };
    window.addEventListener("message", hear);
    // The player answers once it has loaded; keep asking until it does.
    const ask = window.setInterval(() => {
      if (heard) window.clearInterval(ask);
      else send({ event: "listening", id: 1, channel: "widget" });
    }, 500);
    return () => {
      window.removeEventListener("message", hear);
      window.clearInterval(ask);
    };
  }, []);

  const toggle = () => run(playing ? "pauseVideo" : "playVideo");
  const seek = (to: number) => {
    setTime(to);
    run("seekTo", Math.max(0, to), true);
  };
  const fullScreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void box.current?.requestFullscreen?.();
  };

  return (
    <div ref={box} className="flex flex-col overflow-hidden rounded-xl bg-black text-white" onContextMenu={(e) => e.preventDefault()}>
      <div className="relative flex aspect-video min-h-0 flex-1">
        <iframe
          ref={frame}
          src={`${src}&enablejsapi=1&controls=0&disablekb=1&fs=0&playsinline=1&iv_load_policy=3${autoPlay ? "&autoplay=1" : ""}`}
          title={title}
          className="size-full"
          sandbox={VIDEO_SANDBOX}
          allow="autoplay; encrypted-media; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
        />
        {ready ? (
          <button
            type="button"
            onClick={toggle}
            aria-label={t(playing ? "pause" : "play")}
            // Solid once finished, so YouTube's suggestions are not shown.
            className={`absolute inset-0 grid cursor-pointer place-items-center ${state === 0 ? "bg-black" : ""}`}
          >
            {playing ? null : <PlayerIcon name="play" className="size-14 drop-shadow-lg" />}
          </button>
        ) : null}
      </div>
      {failed ? <p className="px-3 py-2 text-sm">{t("failed")}</p> : null}
      <div dir="ltr" className="flex flex-wrap items-center gap-1 px-2 py-2">
        <button type="button" className={control} onClick={toggle} aria-label={t(playing ? "pause" : "play")}>
          <PlayerIcon name={playing ? "pause" : "play"} className="size-6" />
        </button>
        <button type="button" className={`${control} flex items-center gap-0.5 text-xs`} onClick={() => seek(time - 10)} aria-label={t("back10")}>
          <PlayerIcon name="back10" />
          10
        </button>
        <span className="px-1 text-xs tabular-nums">
          {clock(time)} / {clock(length)}
        </span>
        <input
          type="range"
          min={0}
          max={length || 0}
          step="any"
          value={time}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label={t("progress")}
          className="min-w-24 flex-1"
        />
        {onPrev || onNext ? (
          <>
            <button type="button" className={control} onClick={onPrev} disabled={!onPrev} aria-label={t("previous")}>
              <PlayerIcon name="prev" />
            </button>
            <button type="button" className={control} onClick={onNext} disabled={!onNext} aria-label={t("next")}>
              <PlayerIcon name="next" />
            </button>
          </>
        ) : null}
        <button
          type="button"
          className={control}
          onClick={() => {
            run(muted ? "unMute" : "mute");
            setMuted(!muted);
          }}
          aria-label={t(muted ? "unmute" : "mute")}
        >
          <PlayerIcon name={muted ? "muted" : "volume"} />
        </button>
        <select
          value={speed}
          onChange={(e) => {
            setSpeed(Number(e.target.value));
            run("setPlaybackRate", Number(e.target.value));
          }}
          aria-label={t("speed")}
          className="rounded bg-white/15 px-1 py-1 text-xs [&>option]:text-black"
        >
          {SPEEDS.map((s) => (
            <option key={s} value={s}>
              {s}x
            </option>
          ))}
        </select>
        <button type="button" className={control} onClick={fullScreen} aria-label={t("fullScreen")}>
          <PlayerIcon name="full" />
        </button>
      </div>
    </div>
  );
}
