"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { PROOF_BUCKET } from "@/lib/payments/proof";

/** Opens the receipt photo of a reported transfer through a short-lived signed link. */
export function PaymentProofLink({ path }: { path: string }) {
  const t = useTranslations("Learn");
  const [failed, setFailed] = useState(false);
  async function open() {
    setFailed(false);
    const { data, error } = await createClient().storage.from(PROOF_BUCKET).createSignedUrl(path, 600);
    if (error || !data?.signedUrl) return setFailed(true);
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={open} className="text-sm font-semibold text-brand-2 underline">
        {t("proofView")}
      </button>
      {failed ? <span className="text-sm text-danger">{t("proofOpenFailed")}</span> : null}
    </span>
  );
}
