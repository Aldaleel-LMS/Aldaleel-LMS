"use client";

import { useFormatter, useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { SelectInput, TextInput } from "@/components/ui/form-fields";
import { collectPayment } from "@/lib/registration/actions";

/** The amounts are fixed: the whole balance or, on a course that allows it, the first part. */
export function CollectForm({
  enrollmentId,
  balance,
  second,
  firstPart,
}: {
  enrollmentId: string;
  balance: number;
  second: boolean;
  firstPart: number | null;
}) {
  const t = useTranslations("Registration");
  const format = useFormatter();
  const today = new Date().toISOString().slice(0, 10);
  const money = (n: number) => format.number(n, { style: "currency", currency: "LYD" });
  const amounts = [{ value: String(balance), label: `${t(second ? "secondPart" : "fullAmount")}: ${money(balance)}` }];
  if (!second && firstPart !== null && firstPart < balance)
    amounts.push({ value: String(firstPart), label: `${t("firstPartOption")}: ${money(firstPart)}` });
  return (
    <details className="mt-3">
      <summary className="cursor-pointer font-semibold text-brand">{t("confirmPayment")}</summary>
      <ActionForm action={collectPayment} successMessage={t("collected")} className="mt-3">
        <input type="hidden" name="enrollment_id" value={enrollmentId} />
        <div className="grid gap-4 md:grid-cols-3">
          <SelectInput name="amount" label={t("amount")} options={amounts} />
          <SelectInput
            name="method"
            label={t("method")}
            options={[
              { value: "cash", label: t("methods.cash") },
              { value: "bank_transfer", label: t("methods.bank_transfer") },
            ]}
          />
          <TextInput name="paid_on" type="date" label={t("paidOn")} defaultValue={today} dir="ltr" required />
        </div>
        <div>
          <Button type="submit">{t("confirmPayment")}</Button>
        </div>
      </ActionForm>
    </details>
  );
}
