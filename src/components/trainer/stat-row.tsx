/** Figures from recorded rows only; null shows "—". */
export function StatRow({ items }: { items: { label: string; value: number | string | null }[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map((s) => (
        <div key={s.label} className="rounded-xl border border-line bg-white p-4">
          <span className="text-sm text-muted">{s.label}</span>
          <div className="font-latin text-2xl font-semibold text-brand">{s.value ?? "—"}</div>
        </div>
      ))}
    </div>
  );
}
