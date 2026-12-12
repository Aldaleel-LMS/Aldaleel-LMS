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

const STATE_STYLE = { open: "approved", full: "pending", closed: "draft" } as const;

/** A group as the officer sees it: open, full or closed. */
export async function GroupState({ state, seats }: { state: "open" | "full" | "closed"; seats?: number }) {
  const t = await getTranslations("Registrar.fields.state");
  const label = state === "open" && seats != null ? t("open", { seats }) : t(`${state}Short`);
  return <StatusBadge status={STATE_STYLE[state]} label={label} />;
}
