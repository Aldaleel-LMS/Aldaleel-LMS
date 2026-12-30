import { Link } from "@/i18n/navigation";

/** The tabs inside a dashboard section. */
export function SubTabs({ label, tabs }: { label: string; tabs: { href: string; text: string; active: boolean }[] }) {
  return (
    <nav aria-label={label} className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold no-underline ${
            tab.active ? "border-brand text-brand" : "border-transparent text-muted hover:text-brand"
          }`}
        >
          {tab.text}
        </Link>
      ))}
    </nav>
  );
}
