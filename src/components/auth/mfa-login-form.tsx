"use client";

import { useActionState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { verifyMfaLogin } from "@/lib/account/mfa";
import { signOut, type AuthState } from "@/lib/auth/actions";
import { usePendingSignal } from "@/components/layout/loading-bar";
import { Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { useAuthErrorText } from "./use-auth-errors";

const initial: AuthState = {};

/** Second step of an administrator's sign-in: the 6-digit code from the authenticator app. */
export function MfaLoginForm() {
  const t = useTranslations("Auth");
  const err = useAuthErrorText();
  const locale = useLocale();
  const [state, action, pending] = useActionState(verifyMfaLogin, initial);
  usePendingSignal(pending);
  return (
    <>
      <form action={action} noValidate className="flex flex-col gap-4">
        <input type="hidden" name="locale" value={locale} />
        {state.error ? <Alert tone="error">{err(state.error)}</Alert> : null}
        <Field
          name="code"
          label={t("mfaCode")}
          hint={t("mfaHint")}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7}
          dir="ltr"
          required
          autoFocus
          error={err(state.fieldErrors?.code)}
        />
        <Button type="submit" disabled={pending}>
          {t("mfaSubmit")}
        </Button>
      </form>
      <form action={signOut} className="text-sm">
        <input type="hidden" name="locale" value={locale} />
        <button type="submit" className="text-brand underline">
          {t("mfaCancel")}
        </button>
      </form>
    </>
  );
}
