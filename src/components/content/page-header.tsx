export function PageHeader({
  title,
  intro,
  eyebrow,
}: {
  title: string;
  intro?: string | null;
  eyebrow?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      {eyebrow ? <div className="text-sm text-muted">{eyebrow}</div> : null}
      <h1 className="text-3xl font-bold leading-snug text-brand">{title}</h1>
      {intro ? <p className="max-w-3xl text-muted">{intro}</p> : null}
    </div>
  );
}

export function PageContainer({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-12 sm:px-6">{children}</div>;
}
