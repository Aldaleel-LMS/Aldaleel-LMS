"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, buttonStyles } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { mailtoLink, whatsappLink, whatsappNumber } from "@/lib/registrar/share";

/**
 * Opens a ready message in the officer's own WhatsApp or email app. The trainee's phone and
 * email are read here, when the receipt is on screen, and never stored in the receipt.
 */
export function ShareReceipt({
  traineeId,
  url,
  subject,
  message,
}: {
  traineeId: string;
  url: string;
  subject: string;
  message: string;
}) {
  const t = useTranslations("Registrar.share");
  const [contact, setContact] = useState<{ email: string | null; phone: string | null } | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let stale = false;
    (async () => {
      const { data } = await createClient().rpc("registrar_list_trainees", { p_id: traineeId, p_limit: 1 });
      if (!stale) setContact({ email: data?.[0]?.email ?? null, phone: data?.[0]?.phone ?? null });
    })();
    return () => {
      stale = true;
    };
  }, [traineeId]);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">{t("intro")}</p>
      {contact ? (
        <>
          <div className="flex flex-wrap gap-2">
            <a
              href={whatsappLink(contact.phone, message)}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonStyles.primary}
            >
              {t("whatsapp")}
            </a>
            <a href={mailtoLink(contact.email, subject, message)} className={buttonStyles.secondary}>
              {t("email")}
            </a>
            <Button
              variant="secondary"
              onClick={async () => {
                await navigator.clipboard.writeText(url);
                setCopied(true);
              }}
            >
              {t("copy")}
            </Button>
            <a href={url} target="_blank" rel="noopener noreferrer" className={buttonStyles.ghost}>
              {t("open")}
            </a>
          </div>
          {!whatsappNumber(contact.phone) ? <p className="text-xs text-muted">{t("noPhone")}</p> : null}
          {!contact.email ? <p className="text-xs text-muted">{t("noEmail")}</p> : null}
          <p role="status" className="text-xs text-muted">
            {copied ? t("copied") : null}
          </p>
        </>
      ) : null}
    </div>
  );
}
