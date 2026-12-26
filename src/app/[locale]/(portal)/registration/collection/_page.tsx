import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { CollectForm } from "@/components/admin/collect-form";
import { participantId } from "@/lib/admin/participant-id";
import { EmptyState } from "@/components/ui/empty-state";
import { paymentState } from "@/lib/registration/state";
import { pick } from "@/lib/i18n/pick";

export async function generateMetadata({ params }: PageProps<"/[locale]/registration/collection">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Registration" });
  return { title: t("tab.collect") };
}

/** Every registration with its fee: who still has to pay, and who has paid. */
export default async function CollectionPage({ params, searchParams }: PageProps<"/[locale]/registration/collection">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const waiting = (await searchParams).show === "waiting";
  const [t, format, supabase] = await Promise.all([
    getTranslations("Registration"),
    getFormatter(),
    createClient(),
  ]);
  const { data } = await supabase.rpc("collection_list");
  const rows = (data ?? []).filter((r) => !waiting || Number(r.paid) < Number(r.fee));
  const money = (n: number) => format.number(n, { style: "currency", currency: "LYD" });

  return (
    <>
      <h1 className="sr-only">{t("tab.collect")}</h1>
      <div className="flex gap-4 text-sm">
        <Link href="/registration/collection" className={waiting ? "" : "font-bold"}>
          {t("all")}
        </Link>
        <Link href="/registration/collection?show=waiting" className={waiting ? "font-bold" : ""}>
          {t("waiting")}
        </Link>
      </div>
      {rows.length === 0 ? (
        <EmptyState>{t("none")}</EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => {
            const fee = Number(r.fee);
            const paid = Number(r.paid);
            const state = paymentState(fee, paid);
            const facts: [string, string][] = [
              [t("participantNo"), participantId(r.trainee_no)],
              [t("course"), (l === "en" ? r.course_en : r.course_ar) ?? "—"],
              [t("trainer"), r.trainer ?? "—"],
              [t("date"), r.subscribed_on],
              [t("fee"), money(fee)],
              [t("paid"), money(paid)],
            ];
            return (
              <li key={r.enrollment_id} className="rounded-xl border border-line bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-brand">
                    {pick({ name_ar: r.trainee_ar, name_en: r.trainee_en }, "name", l) ?? "—"}
                  </span>
                  <span className="rounded-full bg-brand-light px-3 py-1 text-sm font-semibold text-brand">
                    {t(`state.${state}`)}
                  </span>
                </div>
                <dl className="mt-2 grid gap-x-6 gap-y-1 text-sm md:grid-cols-3">
                  {facts.map(([label, value]) => (
                    <div key={label} className="flex gap-2">
                      <dt className="text-muted">{label}:</dt>
                      <dd>
                        <bdi>{value}</bdi>
                      </dd>
                    </div>
                  ))}
                </dl>
                {r.receipt_id ? (
                  <p className="mt-2 text-sm">
                    <Link href={`/registration/receipt?id=${r.receipt_id}`}>
                      {t("receipt")} <bdi dir="ltr">{r.receipt_no}</bdi>
                    </Link>
                  </p>
                ) : null}
                {state !== "paid" ? (
                  <CollectForm key={paid} enrollmentId={r.enrollment_id} balance={fee - paid} second={paid > 0} firstPart={r.first_part === null ? null : Number(r.first_part)} />
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
