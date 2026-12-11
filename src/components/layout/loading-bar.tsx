"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { pendingCount, subscribePending, beginPending } from "@/lib/runtime/pending";

/** Shows a thin bar at the top while pages read or forms save, so a click never looks ignored. */
export function LoadingBar() {
  const t = useTranslations("Common");
  const busy = useSyncExternalStore(
    subscribePending,
    () => pendingCount() > 0,
    () => false,
  );
  // Very quick reads (kept copies) finish before the bar would flash.
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!busy) {
      const id = setTimeout(() => setVisible(false), 0);
      return () => clearTimeout(id);
    }
    const id = setTimeout(() => setVisible(true), 150);
    return () => clearTimeout(id);
  }, [busy]);

  if (!visible) return null;
  return (
    <div className="loading-bar" role="progressbar" aria-label={t("loading")}>
      <span />
    </div>
  );
}

/** Lights the loading bar while a form's action runs. */
export function usePendingSignal(pending: boolean) {
  useEffect(() => {
    if (!pending) return;
    return beginPending();
  }, [pending]);
}
