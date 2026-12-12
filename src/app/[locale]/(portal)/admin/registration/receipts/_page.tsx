import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { AdminHeader, StatusBadge, Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";

export default async function Page({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/registration/receipts">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const q =
    typeof sp.q === "string"
      ? sp.q
          .trim()
          .slice(0, 100)
          .replace(/[%,()]/g, "")
      : "";
  const supabase = await createClient();
  const [t, pm, format] = await Promise.all([
    getTranslations("Registrar"),
    getTranslations("Payments.methods"),
    getFormatter(),
  ]);
  let query = supabase
    .from("payment_receipts")
    .select(
      "id, receipt_no, issued_at, trainee_name_ar, trainee_name_en, course_title_ar, course_title_en, group_code, amount_paid_lyd, method, status",
    )
    .order("issued_at", { ascending: false })
    .limit(100);
  if (q) {
    // Phone and email live on the account, not on the receipt snapshot.
    const { data: people } = await supabase.rpc("registrar_list_trainees", { p_search: q, p_limit: 50 });
    const ids = (people ?? []).map((p) => p.id);
    query = query.or(
      [
        `receipt_no.ilike.%${q}%`,
        `trainee_name_ar.ilike.%${q}%`,
        `trainee_name_en.ilike.%${q}%`,
        `course_title_ar.ilike.%${q}%`,
        `course_title_en.ilike.%${q}%`,
        `group_code.ilike.%${q}%`,
        ...(ids.length > 0 ? [`trainee_id.in.(${ids.join(",")})`] : []),
      ].join(","),
    );
  }
  const { data } = await query;
  const rows = data ?? [];
  const money = (n: number) =>
    format.number(n, {
      style: "currency",
      currency: "LYD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });

  return (
    <>
      <AdminHeader title={t("receipts.title")} />
      <p className="max-w-3xl text-sm text-muted">{t("receipts.intro")}</p>
      <form role="search" className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm font-medium">
          {t("receipts.search")}
          <input
            name="q"
            defaultValue={q}
            className="min-h-11 rounded-lg border border-line bg-white px-3 font-normal"
            dir="auto"
          />
        </label>
        <button type="submit" className={buttonStyles.secondary}>
          {t("trainees.searchButton")}
        </button>
      </form>
      {rows.length === 0 ? (
        <EmptyState>{t("receipts.none")}</EmptyState>
      ) : (
        <Table
          head={[
            t("receipt.number"),
            t("receipt.date"),
            t("receipt.trainee"),
            t("receipt.course"),
            t("receipt.paid"),
            t("receipt.method"),
            t("receipt.status"),
          ]}
        >
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="px-4 py-3">
                <Link href={`/admin/registration/receipts/view?id=${r.id}`} className="font-semibold">
                  <bdi dir="ltr">{r.receipt_no}</bdi>
                </Link>
              </td>
              <td className="px-4 py-3">{format.dateTime(new Date(r.issued_at), { dateStyle: "medium" })}</td>
              <td className="px-4 py-3">{pick(r, "trainee_name", l) ?? "—"}</td>
              <td className="px-4 py-3">
                {pick(r, "course_title", l)}
                <div className="text-xs text-muted">
                  <bdi dir="ltr">{r.group_code}</bdi>
                </div>
              </td>
              <td className="px-4 py-3">
                <bdi dir="ltr">{money(Number(r.amount_paid_lyd))}</bdi>
              </td>
              <td className="px-4 py-3">{pm(r.method as "cash")}</td>
              <td className="px-4 py-3">
                <StatusBadge
                  status={r.status === "valid" ? "valid" : "revoked"}
                  label={t(`receipts.status.${r.status as "valid"}`)}
                />
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
