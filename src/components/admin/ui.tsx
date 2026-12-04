import { getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { buttonStyles } from "@/components/ui/button";

export function AdminHeader({ title, action }: { title: string; action?: { href: string; label: string } }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold text-brand">{title}</h1>
      {action ? (
        <Link href={action.href} className={buttonStyles.primary}>
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}

const STATUS_STYLES: Record<string, string> = {
  published: "bg-teal-light text-[#0B6466]",
  draft: "bg-gold-light text-gold-text",
  archived: "bg-canvas text-muted",
  open: "bg-teal-light text-[#0B6466]",
  confirmed: "bg-teal-light text-[#0B6466]",
  approved: "bg-teal-light text-[#0B6466]",
  completed: "bg-brand-light text-brand",
  pending: "bg-gold-light text-gold-text",
  closed: "bg-canvas text-muted",
  cancelled: "bg-danger-light text-danger",
  rejected: "bg-danger-light text-danger",
  review: "bg-brand-light text-brand",
  in_progress: "bg-gold-light text-gold-text",
  passed: "bg-teal-light text-[#0B6466]",
  failed: "bg-danger-light text-danger",
  valid: "bg-teal-light text-[#0B6466]",
  revoked: "bg-danger-light text-danger",
  active: "bg-teal-light text-[#0B6466]",
  inactive: "bg-canvas text-muted",
  att_present: "bg-teal-light text-[#0B6466]",
  att_late: "bg-gold-light text-gold-text",
  att_absent: "bg-danger-light text-danger",
  att_excused: "bg-brand-light text-brand",
};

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
