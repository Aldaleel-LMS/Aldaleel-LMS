import { getTranslations } from "@/lib/runtime/intl-server";
import { EditOnly } from "@/components/ui/read-only";
import { Link } from "@/i18n/navigation";
import { buttonStyles } from "@/components/ui/button";
import { STATUS_STYLES } from "./status-styles";

export function AdminHeader({
  title,
  action,
  sub,
  logo,
}: {
  title: string;
  /** Shown before the title (a course logo). */
  logo?: React.ReactNode;
  action?: { href: string; label: string };
  /** A section heading inside another page (such as a course tab) instead of the page title. */
  sub?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        {logo}
        {sub ? (
          <h2 className="text-lg font-bold text-brand">{title}</h2>
        ) : (
          <h1 className="text-2xl font-bold text-brand">{title}</h1>
        )}
      </div>
      {action ? (
        <EditOnly>
          <Link href={action.href} className={buttonStyles.primary}>
            {action.label}
          </Link>
        </EditOnly>
      ) : null}
    </div>
  );
}

export async function StatusBadge({ status, label }: { status: string; label?: string }) {
  const t = await getTranslations("Admin.status");
  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[status] ?? "bg-canvas"}`}
    >
      {label ?? (t.has(status) ? t(status as "draft") : status)}
    </span>
  );
}

export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-white">
      <table className="w-full min-w-[36rem] border-collapse text-sm">
        <thead>
          <tr className="text-muted">
            {head.map((h) => (
              <th key={h} className="border-b border-line px-4 py-3 text-start font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}
