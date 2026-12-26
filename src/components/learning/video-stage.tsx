"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { PlayerIcon } from "./player-icons";

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function clock(seconds: number) {
  if (!Number.isFinite(seconds)) return "00:00";
  const s = Math.floor(seconds);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const time = `${mm}:${String(s % 60).padStart(2, "0")}`;
  return s >= 3600 ? `${Math.floor(s / 3600)}:${time}` : time;
}

const control = "rounded p-1.5 hover:bg-white/15 disabled:opacity-40";
const row = "flex items-center gap-2 rounded px-2 py-1.5 text-start hover:bg-white/15 disabled:opacity-40";

/** The platform's own controls over one video file. */
export function VideoStage({
  src,
  title,
  autoPlay,
  onPrev,
  onNext,
  onError,
}: {
  src: string;
  title: string;
  autoPlay: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  onError: () => void;
}) {
  const t = useTranslations("Player");
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [height, setHeight] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    if (!video.current) return;
    video.current.volume = volume;
    video.current.muted = muted;
    video.current.playbackRate = speed;
  }, [volume, muted, speed, length]);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => {});
    else v.pause();
  };
  const fullScreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (box.current?.requestFullscreen) void box.current.requestFullscreen();
    // iPhones only allow the video itself to fill the screen.
    else (video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null)?.webkitEnterFullscreen?.();
  };

  return (
    <div
      ref={box}
      className="relative flex flex-col overflow-hidden rounded-xl bg-black text-white"
      // No "save video as" from the right-click menu.
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="relative flex aspect-video min-h-0 flex-1 items-center justify-center overflow-hidden">
        <video
          ref={video}
          src={src}
          title={title}
          autoPlay={autoPlay}
          playsInline
          controlsList="nodownload"
          disablePictureInPicture
          preload="metadata"
          className="size-full transition-transform"
          style={{ transform: `scale(${zoom})` }}
          onClick={toggle}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => {
            setLength(e.currentTarget.duration);
            setHeight(e.currentTarget.videoHeight);
          }}
          onError={onError}
        />
        {menu ? (
          <div className="absolute end-2 bottom-2 flex max-h-[95%] w-64 flex-col overflow-y-auto rounded-xl bg-black/85 p-2 text-sm">
            <label className={row}>
              <PlayerIcon name="speed" />
              <span className="flex-1">{t("speed")}</span>
              <select
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                dir="ltr"
                className="rounded bg-white/15 px-2 py-1 [&>option]:text-black"
              >
                {SPEEDS.map((s) => (
                  <option key={s} value={s}>
                    {s}x
                  </option>
                ))}
              </select>
            </label>
            <label className={row}>
              <PlayerIcon name="volume" />
              <span>{t("volume")}</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  setVolume(Number(e.target.value));
                  setMuted(false);
                }}
                dir="ltr"
                className="min-w-0 flex-1"
              />
            </label>
            <p className={row}>
              <PlayerIcon name="gear" />
              <span className="flex-1">{t("quality")}</span>
              <bdi dir="ltr">{height ? `${height}p` : "—"}</bdi>
            </p>
            <button type="button" className={row} disabled={zoom >= 2} onClick={() => setZoom((z) => z + 0.25)}>
              <PlayerIcon name="zoomIn" />
              {t("zoomIn")}
            </button>
            <button type="button" className={row} disabled={zoom <= 1} onClick={() => setZoom((z) => z - 0.25)}>
              <PlayerIcon name="zoomOut" />
              {t("zoomOut")}
            </button>
            <button type="button" className={row} onClick={fullScreen}>
              <PlayerIcon name="full" />
              {t("fullScreen")}
            </button>
          </div>
        ) : null}
      </div>
      <div dir="ltr" className="flex flex-wrap items-center gap-1 px-2 py-2">
        <button type="button" className={control} onClick={toggle} aria-label={t(playing ? "pause" : "play")}>
          <PlayerIcon name={playing ? "pause" : "play"} className="size-6" />
        </button>
        <button
          type="button"
          className={`${control} flex items-center gap-0.5 text-xs`}
          onClick={() => video.current && (video.current.currentTime -= 10)}
          aria-label={t("back10")}
        >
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
          onChange={(e) => video.current && (video.current.currentTime = Number(e.target.value))}
          aria-label={t("progress")}
          className="min-w-24 flex-1"
        />
        <button type="button" className={control} onClick={onPrev} disabled={!onPrev} aria-label={t("previous")}>
          <PlayerIcon name="prev" />
        </button>
        <button type="button" className={control} onClick={onNext} disabled={!onNext} aria-label={t("next")}>
          <PlayerIcon name="next" />
        </button>
        <button type="button" className={control} onClick={() => setMuted((m) => !m)} aria-label={t(muted ? "unmute" : "mute")}>
          <PlayerIcon name={muted || volume === 0 ? "muted" : "volume"} />
        </button>
        <button type="button" className={control} onClick={fullScreen} aria-label={t("fullScreen")}>
          <PlayerIcon name="full" />
        </button>
        <button type="button" className={control} onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-label={t("settings")}>
          <PlayerIcon name="gear" />
        </button>
      </div>
    </div>
  );
}
