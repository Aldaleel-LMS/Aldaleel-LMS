export function ProgressBar({ percent, label }: { percent: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-label={label}
      className="h-2 w-full overflow-hidden rounded-full bg-brand-light"
    >
      <div className="h-full rounded-full bg-teal" style={{ width: `${percent}%` }} />
    </div>
  );
}
