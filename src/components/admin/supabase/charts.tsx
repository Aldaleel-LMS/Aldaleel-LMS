"use client";

import type { DailyPoint } from "@/lib/admin/supabase-monitor";

// Small dependency-free SVG charts in the brand palette. Time runs left to right in
// both languages (the usual convention for charts), so the SVGs are always LTR.

export const SERIES_COLORS = ["#3B3F96", "#0F8B8D", "#C8962E", "#4A4FB8", "#B42318"];

export function levelClass(percent: number | null): string {
  if (percent === null) return "bg-line";
  if (percent >= 95) return "bg-danger";
  if (percent >= 85) return "bg-gold";
  if (percent >= 70) return "bg-brand-2";
  return "bg-teal";
}

export function Meter({ percent, label }: { percent: number | null; label: string }) {
  const width = percent === null ? 0 : Math.min(Math.max(percent, 0), 100);
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent === null ? undefined : Math.round(percent)}
      className="h-2 w-full overflow-hidden rounded-full bg-canvas"
    >
      <div className={`h-full rounded-full ${levelClass(percent)}`} style={{ width: `${width}%` }} />
    </div>
  );
}

type Fmt = (n: number) => string;

const W = 640;
const H = 180;
const PAD = { top: 12, right: 12, bottom: 26, left: 56 };

function axis(max: number, fmt: Fmt) {
  const ticks = [0, max / 2, max];
  const ih = H - PAD.top - PAD.bottom;
  return ticks.map((v, i) => {
    const y = PAD.top + ih - (ih * v) / (max || 1);
    return (
      <g key={i}>
        <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} stroke="#E1E7EF" strokeWidth={1} />
        <text x={PAD.left - 6} y={y + 4} textAnchor="end" fontSize={11} fill="#465264">
          {fmt(v)}
        </text>
      </g>
    );
  });
}

function dayLabel(day: string, locale: string) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(locale === "ar" ? "ar-LY" : "en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function BarChart({
  points,
  fmt,
  label,
  locale,
  empty,
  color = SERIES_COLORS[0],
}: {
  points: DailyPoint[];
  fmt: Fmt;
  label: string;
  locale: string;
  empty: string;
  color?: string;
}) {
  if (!points.length) return <p className="py-8 text-center text-sm text-muted">{empty}</p>;
  const max = Math.max(...points.map((p) => p.value), 0);
  const iw = W - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const slot = iw / points.length;
  const bw = Math.max(Math.min(slot * 0.7, 28), 2);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} direction="ltr" className="h-auto w-full">
      <title>{label}</title>
      {axis(max, fmt)}
      {points.map((p, i) => {
        const h = max ? (ih * p.value) / max : 0;
        const x = PAD.left + i * slot + (slot - bw) / 2;
        return (
          <rect key={p.day} x={x} y={PAD.top + ih - h} width={bw} height={Math.max(h, 0)} rx={2} fill={color}>
            <title>{`${dayLabel(p.day, locale)}: ${fmt(p.value)}`}</title>
          </rect>
        );
      })}
      <text x={PAD.left} y={H - 6} fontSize={11} fill="#465264">
        {dayLabel(points[0].day, locale)}
      </text>
      <text x={W - PAD.right} y={H - 6} fontSize={11} fill="#465264" textAnchor="end">
        {dayLabel(points[points.length - 1].day, locale)}
      </text>
    </svg>
  );
}

export function LineChart({
  series,
  fmt,
  label,
  locale,
  empty,
}: {
  series: { name: string; points: DailyPoint[]; color?: string }[];
  fmt: Fmt;
  label: string;
  locale: string;
  empty: string;
}) {
  const all = series.flatMap((s) => s.points);
  if (!all.length) return <p className="py-8 text-center text-sm text-muted">{empty}</p>;
  const days = [...new Set(all.map((p) => p.day))].sort();
  const max = Math.max(...all.map((p) => p.value), 0);
  const iw = W - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const x = (day: string) => PAD.left + (days.length === 1 ? iw / 2 : (iw * days.indexOf(day)) / (days.length - 1));
  const y = (v: number) => PAD.top + ih - (max ? (ih * v) / max : 0);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} direction="ltr" className="h-auto w-full">
        <title>{label}</title>
        {axis(max, fmt)}
        {series.map((s, si) => {
          const color = s.color ?? SERIES_COLORS[si % SERIES_COLORS.length];
          const pts = [...s.points].sort((a, b) => a.day.localeCompare(b.day));
          return (
            <g key={s.name}>
              <polyline
                fill="none"
                stroke={color}
                strokeWidth={2}
                points={pts.map((p) => `${x(p.day)},${y(p.value)}`).join(" ")}
              />
              {pts.map((p) => (
                <circle key={p.day} cx={x(p.day)} cy={y(p.value)} r={3} fill={color}>
                  <title>{`${s.name} · ${dayLabel(p.day, locale)}: ${fmt(p.value)}`}</title>
                </circle>
              ))}
            </g>
          );
        })}
        <text x={PAD.left} y={H - 6} fontSize={11} fill="#465264">
          {dayLabel(days[0], locale)}
        </text>
        <text x={W - PAD.right} y={H - 6} fontSize={11} fill="#465264" textAnchor="end">
          {dayLabel(days[days.length - 1], locale)}
        </text>
      </svg>
      {series.length > 1 ? (
        <ul className="mt-2 flex flex-wrap gap-4 text-xs text-muted">
          {series.map((s, si) => (
            <li key={s.name} className="flex items-center gap-1.5">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ background: s.color ?? SERIES_COLORS[si % SERIES_COLORS.length] }}
              />
              {s.name}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
