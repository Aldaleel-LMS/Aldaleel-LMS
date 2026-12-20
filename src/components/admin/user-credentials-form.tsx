"use client";

import { useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { TextInput } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import { manageUserCredentials } from "@/lib/admin/credentials";

/** An admin's control over one other account's login details (password, email, forced change). */
export function UserCredentialsForm({ id, email }: { id: string; email: string | null }) {
  const t = useTranslations("Ops.credentials");
  return (
    <details className="w-full rounded-lg border border-line bg-canvas p-3 md:basis-full">
      <summary className="cursor-pointer text-xs font-semibold text-brand">{t("open")}</summary>
      <div className="mt-3 grid gap-4 md:grid-cols-3">
        <ActionForm action={manageUserCredentials} resetOnSuccess successMessage={t("doneSetPassword")}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="action" value="set_password" />
          <TextInput
            name="password"
            label={t("newPassword")}
            hint={t("newPasswordHint")}
            dir="ltr"
            autoComplete="off"
            required
          />
          <div>
            <Button type="submit" variant="secondary" className="min-h-9 px-3 text-sm">
              {t("setPassword")}
            </Button>
          </div>
        </ActionForm>
        <ActionForm action={manageUserCredentials} successMessage={t("doneEmail")}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="action" value="set_email" />
          <TextInput
            name="email"
            type="email"
            label={t("newEmail")}
            dir="ltr"
            autoComplete="off"
            defaultValue={email ?? ""}
            required
          />
          <div>
            <Button type="submit" variant="secondary" className="min-h-9 px-3 text-sm">
              {t("setEmail")}
            </Button>
          </div>
        </ActionForm>
        <ActionForm action={manageUserCredentials} successMessage={t("doneForce")}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="action" value="force_change" />
          <p className="text-sm text-muted">{t("forceHint")}</p>
          <div>
            <Button type="submit" variant="secondary" className="min-h-9 px-3 text-sm">
              {t("forceChange")}
            </Button>
          </div>
        </ActionForm>
      </div>
    </details>
  );
}
