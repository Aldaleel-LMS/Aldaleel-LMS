"use client";

import { useLocale, useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { SelectInput, TextInput } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import { CREATE_USER_ROLES, createUserAccount } from "@/lib/admin/create-user";

/** Add-user form for the users page: name, email, temporary password, role and language. */
export function CreateUserForm() {
  const t = useTranslations("Ops.addUser");
  const r = useTranslations("Portal.role");
  const locale = useLocale();
  return (
    <details className="rounded-xl border border-line bg-white p-4">
      <summary className="cursor-pointer text-sm font-semibold text-brand">{t("open")}</summary>
      <div className="mt-4 flex flex-col gap-4">
        <p className="text-sm text-muted">{t("intro")}</p>
        <ActionForm
          action={createUserAccount}
          resetOnSuccess
          successMessage={(state) => (state.counts?.roleFailed ? t("roleFailed") : t("created"))}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <TextInput name="fullName" label={t("fullName")} dir="auto" required autoComplete="off" />
            <TextInput name="email" type="email" label={t("email")} dir="ltr" required autoComplete="off" />
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <TextInput
              name="password"
              type="text"
              label={t("password")}
              hint={t("passwordHint")}
              dir="ltr"
              required
              autoComplete="new-password"
            />
            <SelectInput
              name="role"
              label={t("role")}
              defaultValue="student"
              options={CREATE_USER_ROLES.map((x) => ({ value: x, label: r(x) }))}
            />
            <SelectInput
              name="locale"
              label={t("language")}
              defaultValue={locale}
              options={[
                { value: "ar", label: "العربية" },
                { value: "en", label: "English" },
              ]}
            />
          </div>
          <div>
            <Button type="submit">{t("submit")}</Button>
          </div>
        </ActionForm>
      </div>
    </details>
  );
}
