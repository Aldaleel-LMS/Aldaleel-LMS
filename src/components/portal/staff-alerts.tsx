import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { markStaffAlertsRead } from "@/lib/enrollment/actions";
import { pick } from "@/lib/i18n/pick";
import { Card } from "@/components/ui/card";

/** New bank-transfer reports waiting for the signed-in staff member; hidden when there are none. */
export async function StaffAlerts({ locale }: { locale: Locale }) {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("id, title_ar, title_en, body_ar, body_en, link, created_at")
    .eq("user_id", user.id)
    .eq("kind", "payment_reported")
    .is("read_at", null)
    .order("created_at", { ascending: false })
    .limit(5);
  if (!data || data.length === 0) return null;
  const [lt, format] = await Promise.all([getTranslations("Learn"), getFormatter()]);
  return (
    <Card className="flex flex-col gap-3 border-brand-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-brand">{lt("staffAlerts")}</h2>
        <form action={markStaffAlertsRead}>
          <button type="submit" className="text-sm text-brand underline">
            {lt("markRead")}
          </button>
        </form>
      </div>
      <ul className="flex flex-col divide-y divide-line text-sm">
        {data.map((n) => (
          <li key={n.id} className="flex flex-col gap-0.5 py-2">
            <span className="font-semibold">{pick(n, "title", locale)}</span>
            {pick(n, "body", locale) ? <span className="text-muted">{pick(n, "body", locale)}</span> : null}
            <time dateTime={n.created_at} className="text-xs text-muted">
              {format.dateTime(new Date(n.created_at), { dateStyle: "medium", timeStyle: "short" })}
            </time>
          </li>
        ))}
      </ul>
      {data[0].link ? (
        <Link href={data[0].link} className="self-start text-sm font-semibold">
          {lt("staffAlertsOpen")}
        </Link>
      ) : null}
    </Card>
  );
}
