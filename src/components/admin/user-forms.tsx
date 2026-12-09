"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { FieldErrorsProvider } from "@/components/ui/action-form";
import { SelectInput, TextInput } from "@/components/ui/form-fields";
import { Alert } from "@/components/ui/alert";
import { Button, buttonStyles } from "@/components/ui/button";
import { createUser, NEW_USER_ROLES, newSetupLink, type UserActionState } from "@/lib/admin/users";

function errorText(t: ReturnType<typeof useTranslations<"Forms">>, key?: string) {
  if (!key) return null;
  return t.has(`errors.${key}`) ? t(`errors.${key}` as "errors.generic") : t("errors.generic");
}

/** The password-setup link, with a copy button. */
function LinkBox({ link }: { link: string }) {
  const u = useTranslations("Ops.addUser");
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <p>{u("linkHelp")}</p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          readOnly
          value={link}
          dir="ltr"
          aria-label={u("linkLabel")}
          onFocus={(e) => e.currentTarget.select()}
          className="min-h-9 min-w-0 flex-1 rounded-lg border border-line bg-white px-3 text-xs text-ink"
        />
        <Button
          variant="secondary"
          className="min-h-9 px-3 text-sm"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? u("copied") : u("copy")}
        </Button>
      </div>
    </div>
  );
}

export function AddUserForm() {
  const t = useTranslations("Forms");
  const u = useTranslations("Ops.addUser");
  const r = useTranslations("Portal.role");
  const locale = useLocale() as Locale;
  const ref = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(async (_prev: UserActionState, fd: FormData) => {
    const next = await createUser(fd, locale);
    if (next.ok) ref.current?.reset();
    return next;
  }, {} as UserActionState);
  const today = new Date().toISOString().slice(0, 10);

  if (!open) {
    return (
      <div>
        <Button onClick={() => setOpen(true)}>{u("open")}</Button>
      </div>
    );
  }
  return (
    <section aria-labelledby="add-user-title" className="rounded-xl border border-line bg-white p-4">
      <h2 id="add-user-title" className="mb-3 text-lg font-bold text-brand">
        {u("title")}
      </h2>
      <form
        ref={ref}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(() => action(fd));
        }}
      >
        {state.ok ? (
          <Alert tone="success">
            <div className="flex flex-col gap-2">
              <p className="font-semibold">{u("created")}</p>
              {state.link ? <LinkBox link={state.link} /> : <p>{u("noLink")}</p>}
              {state.warnings?.length ? <p>{u("partial")}</p> : null}
            </div>
          </Alert>
        ) : null}
        {state.error && state.error !== "checkFields" ? (
          <Alert tone="error">{errorText(t, state.error)}</Alert>
        ) : null}
        {state.fieldErrors && Object.keys(state.fieldErrors).length > 0 && !state.error ? (
          <Alert tone="error">{t("errors.checkFields")}</Alert>
        ) : null}
        <FieldErrorsProvider value={state.fieldErrors}>
          <fieldset disabled={pending} className="flex min-w-0 flex-col gap-4">
            <div className="grid gap-4 md:grid-cols-2">
              <TextInput name="full_name_ar" label={u("nameAr")} hint={u("nameHint")} required maxLength={120} dir="auto" />
              <TextInput name="full_name_en" label={u("nameEn")} maxLength={120} dir="ltr" />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <TextInput name="email" type="email" label={u("email")} required maxLength={254} dir="ltr" autoComplete="off" />
              <TextInput name="phone" type="tel" label={u("phone")} hint={u("phoneHint")} maxLength={20} dir="ltr" />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <SelectInput
                name="role"
                label={u("role")}
                defaultValue="student"
                options={NEW_USER_ROLES.map((x) => ({ value: x, label: r(x) }))}
              />
              <TextInput name="joined_on" type="date" label={u("joinedOn")} hint={u("joinedHint")} max={today} defaultValue={today} dir="ltr" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit">{pending ? u("saving") : u("submit")}</Button>
              <Button variant="secondary" onClick={() => setOpen(false)}>
                {t("cancel")}
              </Button>
            </div>
          </fieldset>
        </FieldErrorsProvider>
      </form>
    </section>
  );
}

/** A new password-setup link for an account that was never used. */
export function SetupLinkButton({ id }: { id: string }) {
  const t = useTranslations("Forms");
  const u = useTranslations("Ops.addUser");
  const locale = useLocale() as Locale;
  const [state, action, pending] = useActionState(
    async () => newSetupLink(id, locale),
    {} as UserActionState,
  );
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(() => action())}
        className={`${buttonStyles.ghost} min-h-8 px-2 text-xs`}
      >
        {u("newLink")}
      </button>
      {state.link ? <LinkBox link={state.link} /> : null}
      {state.error ? <Alert tone="error">{errorText(t, state.error)}</Alert> : null}
    </div>
  );
}
