"use client";

import { createContext, useActionState, useContext, useRef, useState, startTransition } from "react";
import { useTranslations } from "next-intl";
import type { FormState } from "@/lib/forms";
import { Alert } from "./alert";
import { useReadOnly } from "./read-only";
import { usePendingSignal } from "@/components/layout/loading-bar";
import { translateText } from "@/lib/translate/client";
import { fillPairs, formPairs, type Pair } from "@/lib/translate/fill-pairs";

const FieldErrorContext = createContext<Record<string, string> | undefined>(undefined);

/** Field components read their server-side error from here. */
export function useFieldError(name: string): string | undefined {
  const t = useTranslations("Forms.errors");
  const key = useContext(FieldErrorContext)?.[name];
  if (!key) return undefined;
  return t.has(key) ? t(key as "generic") : t("invalid");
}

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  children: React.ReactNode;
  successMessage?: string | ((state: FormState) => string);
  /** Clear the inputs after a successful submit (public forms). */
  resetOnSuccess?: boolean;
  className?: string;
};

/**
 * Wraps a server action form. Unlike a plain `action` prop it keeps what the
 * person typed when the server rejects the input.
 */
export function ActionForm({ action, children, successMessage, resetOnSuccess, className = "" }: Props) {
  const t = useTranslations("Forms");
  const ref = useRef<HTMLFormElement>(null);
  const pairsOf = useRef(new WeakMap<FormData, Pair[]>());
  const [untranslated, setUntranslated] = useState(false);
  const [state, formAction, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const filled = await fillPairs(pairsOf.current.get(fd) ?? [], translateText);
    for (const [name, value] of Object.entries(filled.values)) fd.set(name, value);
    setUntranslated(filled.failed);
    const next = await action(prev, fd);
    if (next.ok && resetOnSuccess) ref.current?.reset();
    return next;
  }, {} as FormState);
  usePendingSignal(pending);
  const readOnly = useReadOnly();

  return (
    <form
      ref={ref}
      noValidate
      className={`flex flex-col gap-4 ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        if (submitter?.name) fd.set(submitter.name, submitter.value);
        pairsOf.current.set(fd, formPairs(e.currentTarget));
        startTransition(() => formAction(fd));
      }}
    >
      {state.ok ? (
        <Alert tone="success">
          {typeof successMessage === "function" ? successMessage(state) : (successMessage ?? t("saved"))}
        </Alert>
      ) : null}
      {state.error ? (
        <Alert tone="error">
          {t.has(`errors.${state.error}`)
            ? t(`errors.${state.error}` as "errors.generic")
            : t("errors.generic")}
        </Alert>
      ) : null}
      {state.fieldErrors && Object.keys(state.fieldErrors).length > 0 && !state.error ? (
        <Alert tone="error">{t("errors.checkFields")}</Alert>
      ) : null}
      {untranslated ? <Alert tone="info">{t("translationFailed")}</Alert> : null}
      <FieldErrorContext.Provider value={state.fieldErrors}>
        <fieldset
          disabled={pending || readOnly}
          className={`flex min-w-0 flex-col gap-4 ${readOnly ? "[&_button[type=submit]]:hidden" : ""}`}
        >
          {children}
        </fieldset>
      </FieldErrorContext.Provider>
    </form>
  );
}
