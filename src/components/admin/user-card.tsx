"use client";

import { useEffect, useRef, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { UserRow } from "@/components/admin/users-table";
import { pick } from "@/lib/i18n/pick";
import type { Locale } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/client";
import { isoToLibyaLocal } from "@/lib/validation/enrollment";

// Only the card is printed, without the page behind it.
const PRINT_CSS = `@media print {
  @page { size: A4; margin: 12mm; }
  body * { visibility: hidden !important; }
  #user-card, #user-card * { visibility: visible !important; }
  #user-card-back { position: absolute !important; inset: 0 0 auto 0 !important; display: block !important; padding: 0 !important; background: none !important; }
  #user-card { max-width: none !important; max-height: none !important; overflow: visible !important; border: 0 !important; box-shadow: none !important; }
}`;

const day = (iso: string | null) => (iso ? isoToLibyaLocal(iso).slice(0, 10) : "");

/** What the signed-in account may read about one user beyond the row already in the list. */
async function load(id: string) {
  const supabase = createClient();
  const [enrollments, receipts, attempts, certificates] = await Promise.all([
    supabase
      .from("enrollments")
      .select("id, trainee_code, reg_no, status, subscribed_on, confirmed_at, expires_at, amount_due_lyd, course_groups(courses(title_ar, title_en))")
      .eq("user_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("payment_receipts")
      .select("enrollment_id, receipt_no, amount_paid_lyd, paid_on")
      .eq("trainee_id", id)
      .eq("status", "valid")
      .order("receipt_no"),
    supabase
      .from("exam_attempts")
      .select("id, score, passed, submitted_at, exams(title_ar, title_en)")
      .eq("user_id", id)
      .eq("status", "submitted")
      .order("submitted_at", { ascending: false })
      .limit(50),
    supabase
      .from("issued_certificates")
      .select("id, type, verification_code, issued_at, course_title_ar, course_title_en, enrollments!inner(user_id)")
      .eq("enrollments.user_id", id)
      .is("revoked_at", null),
  ]);
  return {
    enrollments: enrollments.data ?? [],
    receipts: receipts.data ?? [],
    attempts: attempts.data ?? [],
    certificates: certificates.data ?? [],
  };
}

/** Everything the system holds about one user, in a card that can be printed. */
export function UserCard({
  user,
  typeName,
  statusName,
  onClose,
}: {
  user: UserRow;
  typeName: (type: string) => string;
  statusName: (status: string) => string;
  onClose: () => void;
}) {
  const t = useTranslations("Users");
  const format = useFormatter();
  const locale = useLocale() as Locale;
  const [data, setData] = useState<Awaited<ReturnType<typeof load>> | null>(null);
  useEffect(() => {
    let live = true;
    void load(user.id).then((d) => {
      if (live) setData(d);
    });
    return () => {
      live = false;
    };
  }, [user.id]);
  // The card takes the focus and gives it back to the name when it closes.
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    card.current?.focus();
    return () => opener?.focus();
  }, []);

  const money = (n: number) => format.number(n, { style: "currency", currency: "LYD" });
  const facts = (rows: [string, string][]) => (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
      {rows
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <div key={label} className="col-span-2 grid grid-cols-subgrid">
            <dt className="text-muted">{label}</dt>
            <dd className="break-all font-medium">
              <bdi>{value}</bdi>
            </dd>
          </div>
        ))}
    </dl>
  );
  const section = (title: string) => <h3 className="mb-1 mt-3 border-b border-line pb-1 font-bold text-brand">{title}</h3>;

  return (
    <div
      id="user-card-back"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-2"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div
        id="user-card"
        ref={card}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={user.name || user.email}
        className="max-h-full w-full max-w-lg overflow-y-auto rounded-xl border border-line bg-white p-4 text-sm shadow-xl"
      >
        <style>{PRINT_CSS}</style>
        <p className="text-lg font-bold text-brand">{user.name || "—"}</p>
        {facts([
          [t("col.number"), user.code ?? ""],
          [t("col.email"), user.email],
          [t("col.phone"), user.phone],
          [t("col.country"), user.country ?? ""],
          [t("col.city"), user.city ?? ""],
          [t("col.type"), typeName(user.type)],
          [t("col.account"), user.active ? t("activeState") : t("inactive")],
          [t("col.registered"), user.registered],
        ])}

        {data === null ? <p className="mt-3 text-muted">{t("card.loading")}</p> : null}
        {data?.enrollments.length ? (
          <>
            {section(t("card.courses"))}
            {data.enrollments.map((e) => {
              const paid = data.receipts.filter((r) => r.enrollment_id === e.id);
              const total = paid.reduce((sum, r) => sum + Number(r.amount_paid_lyd), 0);
              const fee = e.amount_due_lyd === null ? null : Number(e.amount_due_lyd);
              const expired = e.status === "confirmed" && !!e.expires_at && e.expires_at < new Date().toISOString();
              return (
                <div key={e.id} className="mb-3 last:mb-0">
                  <p className="font-semibold">{(e.course_groups?.courses && pick(e.course_groups.courses, "title", locale)) || "—"}</p>
                  {facts([
                    [t("regNo"), e.reg_no ?? e.trainee_code ?? ""],
                    [t("col.status"), statusName(expired ? "expired" : e.status)],
                    [t("col.enrolled"), e.subscribed_on ?? ""],
                    [t("card.confirmed"), day(e.confirmed_at)],
                    [t("card.ends"), day(e.expires_at)],
                    [t("card.fee"), fee === null ? "" : money(fee)],
                    [t("card.paid"), fee === null ? "" : money(total)],
                    [t("card.balance"), fee === null ? "" : money(Math.max(fee - total, 0))],
                    [t("card.receipts"), paid.map((r) => `${r.receipt_no} (${r.paid_on ?? ""})`).join("، ")],
                  ])}
                </div>
              );
            })}
          </>
        ) : null}
        {data?.attempts.length ? (
          <>
            {section(t("card.exams"))}
            <ul>
              {data.attempts.map((a) => (
                <li key={a.id} className="flex justify-between gap-3">
                  <span>{a.exams ? pick(a.exams, "title", locale) : "—"}</span>
                  <span className="whitespace-nowrap font-medium">
                    <bdi dir="ltr">
                      {a.score === null ? "—" : `${format.number(a.score)}%`} · {day(a.submitted_at)}
                    </bdi>{" "}
                    {a.passed === null ? "" : a.passed ? t("card.passed") : t("card.failed")}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {data?.certificates.length ? (
          <>
            {section(t("card.certificates"))}
            <ul>
              {data.certificates.map((c) => (
                <li key={c.id} className="flex justify-between gap-3">
                  <span>{pick(c, "course_title", locale)}</span>
                  <bdi dir="ltr" className="whitespace-nowrap">
                    {day(c.issued_at)}
                  </bdi>
                </li>
              ))}
            </ul>
          </>
        ) : null}

        <div className="mt-4 flex gap-2 print:hidden">
          <Button
            type="button"
            disabled={data === null}
            onClick={() => window.print()}
          >
            {t("card.print")}
          </Button>
          <Button type="button" variant="secondary" onClick={onClose}>
            {t("card.close")}
          </Button>
        </div>
      </div>
    </div>
  );
}
