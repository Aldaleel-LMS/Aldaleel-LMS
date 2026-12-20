"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { confirmMfaEnrollment, disableMfa, hasMfa, startMfaEnrollment } from "@/lib/account/mfa";

type Setup = { factorId: string; qr: string; secret: string };

/** Two-step sign-in for administrators: turn it on with an authenticator app, or off again. */
export function MfaCard() {
  const t = useTranslations("Account.mfa");
  const [on, setOn] = useState<boolean | null>(null);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    void hasMfa().then((v) => live && setOn(v));
    return () => {
      live = false;
    };
  }, []);

  async function start() {
    setBusy(true);
    setError(null);
    const r = await startMfaEnrollment();
    setBusy(false);
    if ("error" in r) return setError(r.error);
    setSetup(r);
  }

  async function confirm() {
    if (!setup) return;
    setBusy(true);
    setError(null);
    const r = await confirmMfaEnrollment(setup.factorId, code);
    setBusy(false);
    if ("error" in r) return setError(r.error);
    setSetup(null);
    setCode("");
    setOn(true);
  }

  async function turnOff() {
    if (!window.confirm(t("confirmOff"))) return;
    setBusy(true);
    setError(null);
    const r = await disableMfa();
    setBusy(false);
    if ("error" in r) return setError(r.error);
    setOn(false);
  }

  if (on === null) return null;
  return (
    <div className="flex flex-col gap-4">
      {error ? <Alert tone="error">{t(`errors.${error}` as "errors.mfaWrong")}</Alert> : null}
      {on ? (
        <>
          <Alert tone="success">{t("enabled")}</Alert>
          <div>
            <Button type="button" variant="secondary" onClick={turnOff} disabled={busy}>
              {t("turnOff")}
            </Button>
          </div>
        </>
      ) : setup ? (
        <div className="flex flex-col gap-4">
          <ol className="list-decimal ps-5 text-sm text-muted">
            <li>{t("step1")}</li>
            <li>{t("step2")}</li>
            <li>{t("step3")}</li>
          </ol>
          {/* eslint-disable-next-line @next/next/no-img-element -- a data: SVG from Supabase */}
          <img src={setup.qr} alt={t("qrAlt")} width={176} height={176} className="rounded-lg border border-line bg-white p-2" />
          <p className="text-sm text-muted">
            {t("secretLabel")} <code dir="ltr" className="select-all break-all font-latin">{setup.secret}</code>
          </p>
          <label className="flex max-w-xs flex-col gap-1 text-sm font-medium text-ink">
            {t("codeLabel")}
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              dir="ltr"
              className="min-h-11 rounded-lg border border-line bg-white px-3 text-ink focus:border-brand-2"
            />
          </label>
          <div className="flex gap-2">
            <Button type="button" onClick={confirm} disabled={busy || code.trim().length < 6}>
              {t("confirm")}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setSetup(null)} disabled={busy}>
              {t("cancel")}
            </Button>
          </div>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted">{t("intro")}</p>
          <div>
            <Button type="button" onClick={start} disabled={busy}>
              {t("turnOn")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
