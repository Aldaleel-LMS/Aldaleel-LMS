import { getTranslations } from "@/lib/runtime/intl-server";
import { StatusBadge } from "@/components/admin/ui";
import type { Balance } from "@/lib/registrar/queries";

const STYLE = { unpaid: "rejected", partial: "pending", paid: "approved" } as const;

/** Unpaid / partly paid / paid in full, or "fee not set" when the course has no published price. */
export async function PayStatus({ balance }: { balance: Balance | undefined }) {
  const t = await getTranslations("Registrar.payStatus");
  if (!balance) return null;
  if (balance.amount_due_lyd == null && balance.payment_status === "unpaid") {
    return <StatusBadge status="draft" label={t("noFee")} />;
  }
  return <StatusBadge status={STYLE[balance.payment_status]} label={t(balance.payment_status)} />;
}
