"use client";

import { useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { TextInput } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import { changeOwnPassword } from "@/lib/account/password";

/** Change your own password at any time: current password, then the new one twice. */
export function PasswordForm() {
  const t = useTranslations("Account.password");
  return (
    <ActionForm action={changeOwnPassword} resetOnSuccess successMessage={t("done")}>
      <TextInput name="current" type="password" label={t("current")} autoComplete="current-password" required />
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput
          name="password"
          type="password"
          label={t("new")}
          hint={t("hint")}
          autoComplete="new-password"
          required
        />
        <TextInput name="confirm" type="password" label={t("confirm")} autoComplete="new-password" required />
      </div>
      <div>
        <Button type="submit">{t("submit")}</Button>
      </div>
    </ActionForm>
  );
}
