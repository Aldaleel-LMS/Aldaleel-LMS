"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { revalidatePath } from "@/lib/runtime/cache";
import { createClient } from "@/lib/supabase/client";

/** The trainer puts a certificate in the trainee's account. */
export function DeliverCertificate({ id, name }: { id: string; name: string }) {
  const t = useTranslations("TrainerPanel");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function send() {
    if (!window.confirm(t("confirmDeliver", { name }))) return;
    setBusy(true);
    const { error } = await createClient().rpc("send_certificate_to_trainee", { p_certificate_id: id });
    setFailed(!!error);
    setBusy(false);
    if (!error) revalidatePath("/", "layout");
  }

  return (
    <div className="flex flex-col gap-1">
      <Button type="button" variant="secondary" disabled={busy} onClick={send}>
        {t("deliver")}
      </Button>
      {failed ? <span className="text-xs text-danger">{t("publishFailed")}</span> : null}
    </div>
  );
}
