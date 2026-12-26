"use client";

import { useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { SelectInput, TextInput } from "@/components/ui/form-fields";
import { collectPayment } from "@/lib/registration/actions";

/** A fee is collected at once or in two parts: the second part is the whole balance. */
export function CollectForm({ enrollmentId, balance, second }: { enrollmentId: string; balance: number; second: boolean }) {
  const t = useTranslations("Registration");
  const today = new Date().toISOString().slice(0, 10);
  return (
    <details className="mt-3">
      <summary className="cursor-pointer font-semibold text-brand">{t("confirmPayment")}</summary>
      <ActionForm action={collectPayment} successMessage={t("collected")} className="mt-3">
        <input type="hidden" name="enrollment_id" value={enrollmentId} />
        <div className="grid gap-4 md:grid-cols-3">
          <TextInput name="amount" type="number" min="0.01" max={balance} step="0.01" label={t(second ? "secondPart" : "amount")} hint={second ? undefined : t("twoParts")} readOnly={second} defaultValue={String(balance)} dir="ltr" required />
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
