"use client";

import { useActionState } from "react";
import { usePendingSignal } from "@/components/layout/loading-bar";
import { useLocale, useTranslations } from "next-intl";
import { requestPasswordReset, signIn, signUp, updatePassword, type AuthState } from "@/lib/auth/actions";
import { Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { useAuthErrorText } from "./use-auth-errors";

const initial: AuthState = {};

function FormError({ state }: { state: AuthState }) {
  const err = useAuthErrorText();
  return state.error ? <Alert tone="error">{err(state.error)}</Alert> : null;
}

export function LoginForm({ next }: { next?: string }) {
  const t = useTranslations("Auth");
  const err = useAuthErrorText();
  const locale = useLocale();
  const [state, action, pending] = useActionState(signIn, initial);
  usePendingSignal(pending);
  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="locale" value={locale} />
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <FormError state={state} />
      <Field
        name="email"
        type="email"
        label={t("email")}
        autoComplete="email"
        dir="ltr"
        required
        defaultValue={state.values?.email}
        error={err(state.fieldErrors?.email)}
      />
      <Field
        name="password"
        type="password"
        label={t("password")}
        autoComplete="current-password"
        required
        error={err(state.fieldErrors?.password)}
      />
      <Button type="submit" disabled={pending}>
        {t("submitLogin")}
      </Button>
    </form>
  );
}

export function RegisterForm() {
  const t = useTranslations("Auth");
  const err = useAuthErrorText();
  const locale = useLocale();
  const [state, action, pending] = useActionState(signUp, initial);
  usePendingSignal(pending);
  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="locale" value={locale} />
      <FormError state={state} />
      <Field
        name="fullName"
        label={t("fullName")}
        hint={t("nameHint")}
        dir="ltr"
        autoComplete="name"
        required
        maxLength={120}
        defaultValue={state.values?.fullName}
        error={err(state.fieldErrors?.fullName)}
      />
      <Field
        name="email"
        type="email"
        label={t("email")}
        autoComplete="email"
        dir="ltr"
        required
        defaultValue={state.values?.email}
        error={err(state.fieldErrors?.email)}
      />
      <Field
        name="password"
        type="password"
        label={t("password")}
        autoComplete="new-password"
        required
        hint={t("passwordHint")}
        error={err(state.fieldErrors?.password)}
      />
      <Field
        name="phone"
        type="tel"
        label={t("phone")}
        autoComplete="tel"
        dir="ltr"
        required
        maxLength={20}
        defaultValue={state.values?.phone}
        error={err(state.fieldErrors?.phone)}
      />
      <Field
        name="country"
        label={t("country")}
        autoComplete="country-name"
        required
        maxLength={80}
        defaultValue={state.values?.country}
        error={err(state.fieldErrors?.country)}
      />
      <Field
        name="city"
        label={t("city")}
        autoComplete="address-level2"
        required
        maxLength={80}
        defaultValue={state.values?.city}
        error={err(state.fieldErrors?.city)}
      />
      <Button type="submit" disabled={pending}>
        {t("submitRegister")}
      </Button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const t = useTranslations("Auth");
  const err = useAuthErrorText();
  const locale = useLocale();
  const [state, action, pending] = useActionState(requestPasswordReset, initial);
  usePendingSignal(pending);
  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="locale" value={locale} />
      <FormError state={state} />
      <Field
        name="email"
        type="email"
        label={t("email")}
        autoComplete="email"
        dir="ltr"
        required
        defaultValue={state.values?.email}
        error={err(state.fieldErrors?.email)}
      />
      <Button type="submit" disabled={pending}>
        {t("submitForgot")}
      </Button>
    </form>
  );
}

/** `first`: the temporary password is being replaced, so it is asked for too. */
export function ResetPasswordForm({ first = false }: { first?: boolean }) {
  const t = useTranslations("Auth");
  const err = useAuthErrorText();
  const locale = useLocale();
  const [state, action, pending] = useActionState(updatePassword, initial);
  usePendingSignal(pending);
  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="locale" value={locale} />
      <FormError state={state} />
      {first ? (
        <Field
          name="current"
          type="password"
          label={t("temporaryPassword")}
          autoComplete="current-password"
          required
          error={err(state.fieldErrors?.current)}
        />
      ) : null}
      <Field
        name="password"
        type="password"
        label={t("newPassword")}
        autoComplete="new-password"
        required
        hint={t("passwordHint")}
        error={err(state.fieldErrors?.password)}
      />
      <Field
        name="confirm"
        type="password"
        label={t("confirmPassword")}
        autoComplete="new-password"
        required
        error={err(state.fieldErrors?.confirm)}
      />
      <Button type="submit" disabled={pending}>
        {t("submitReset")}
      </Button>
    </form>
  );
}
