export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-[#B7C3D3] p-6 text-center text-sm text-muted">
      {children}
    </div>
  );
}
