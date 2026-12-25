"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";

const WIDTH = 1200;
const HEIGHT = 600;

/** A scratch board for working things out. Nothing drawn is saved or graded. */
export function Whiteboard() {
  const t = useTranslations("ExamPlayer");
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [erase, setErase] = useState(false);

  const at = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * WIDTH, y: ((e.clientY - r.top) / r.height) * HEIGHT };
  };

  const line = (to: { x: number; y: number }) => {
    const ctx = canvas.current?.getContext("2d");
    const from = last.current;
    if (!ctx || !from) return;
    ctx.globalCompositeOperation = erase ? "destination-out" : "source-over";
    ctx.strokeStyle = "#13283F";
    ctx.lineWidth = erase ? 36 : 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    last.current = to;
  };

  const tool = (label: string, on: boolean, click: () => void) => (
    <button
      type="button"
      aria-pressed={on}
      onClick={click}
      className={`min-h-11 rounded-lg border px-3 ${on ? "border-brand bg-brand-light" : "border-line bg-white"}`}
    >
      {label}
    </button>
  );

  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex flex-wrap gap-2 text-sm">
        {tool(t("pen"), !erase, () => setErase(false))}
        {tool(t("eraser"), erase, () => setErase(true))}
        <button
          type="button"
          onClick={() => canvas.current?.getContext("2d")?.clearRect(0, 0, WIDTH, HEIGHT)}
          className="min-h-11 rounded-lg border border-line bg-white px-3 text-danger"
        >
          {t("clearBoard")}
        </button>
      </div>
      <canvas
        ref={canvas}
        width={WIDTH}
        height={HEIGHT}
        role="img"
        aria-label={t("whiteboard")}
        className="aspect-[2/1] w-full touch-none cursor-crosshair rounded-lg border border-line bg-white"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          last.current = at(e);
          line(last.current);
        }}
        onPointerMove={(e) => {
          if (last.current) line(at(e));
        }}
        onPointerUp={() => (last.current = null)}
        onPointerCancel={() => (last.current = null)}
      />
    </div>
  );
}
