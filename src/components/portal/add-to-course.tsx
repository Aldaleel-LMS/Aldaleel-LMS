"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { revalidatePath } from "@/lib/runtime/cache";
import { createClient } from "@/lib/supabase/client";

/** The trainer puts a group or a certificate the administration sent into its course. */
export function AddToCourse({ kind, id }: { kind: "group" | "certificate"; id: string }) {
  const t = useTranslations("TrainerPanel");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function add() {
    setBusy(true);
    const supabase = createClient();
    const { error } =
      kind === "group"
        ? await supabase.rpc("accept_group", { p_group_id: id })
        : await supabase.rpc("accept_certificate", { p_certificate_id: id });
    setFailed(!!error);
    setBusy(false);
    if (!error) revalidatePath("/", "layout");
  }

  return (
    <div className="flex flex-col gap-1">
      <Button type="button" disabled={busy} onClick={add} className="self-start">
        {t(kind === "group" ? "addGroup" : "addCertificate")}
      </Button>
      {failed ? <span className="text-xs text-danger">{t("publishFailed")}</span> : null}
    </div>
  );
}
