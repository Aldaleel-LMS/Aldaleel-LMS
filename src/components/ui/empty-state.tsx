export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-[#b6c5d7] p-6 text-center text-sm text-muted">
      {children}
    </div>
  );
}
