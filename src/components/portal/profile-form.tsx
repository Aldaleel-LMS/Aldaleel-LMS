"use client";

import { useActionState } from "react";
import { usePendingSignal } from "@/components/layout/loading-bar";
import { useTranslations } from "next-intl";
import { updateProfile, type ProfileState } from "@/lib/account/actions";
import type { Tables } from "@/lib/supabase/database.types";
import { Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export function ProfileForm({ profile }: { profile: Tables<"profiles"> }) {
  const t = useTranslations("Account");
  const common = useTranslations("Common");
  const [state, action, pending] = useActionState(updateProfile, {} as ProfileState);
  usePendingSignal(pending);
  const err = (k?: string) => (k ? t(`errors.${k}` as "errors.generic") : undefined);

  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      {state.ok ? <Alert tone="success">{common("saved")}</Alert> : null}
      {state.error ? <Alert tone="error">{err(state.error)}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          name="full_name_ar"
          label={t("fullNameAr")}
          dir="rtl"
          maxLength={120}
          defaultValue={profile.full_name_ar ?? ""}
          error={err(state.fieldErrors?.full_name_ar)}
        />
        <Field
          name="full_name_en"
          label={t("fullNameEn")}
          dir="ltr"
          maxLength={120}
          defaultValue={profile.full_name_en ?? ""}
          error={err(state.fieldErrors?.full_name_en)}
        />
        <Field
          name="phone"
          type="tel"
          label={t("phone")}
          hint={t("phoneHint")}
          dir="ltr"
          autoComplete="tel"
          defaultValue={profile.phone ?? ""}
          error={err(state.fieldErrors?.phone)}
        />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="f-locale" className="text-sm font-medium">
            {t("preferredLanguage")}
          </label>
          <select
            id="f-locale"
            name="locale"
            defaultValue={profile.locale}
            className="min-h-11 rounded-lg border border-line bg-white px-3"
          >
            <option value="ar">{t("arabic")}</option>
            <option value="en">{t("english")}</option>
          </select>
        </div>
      </div>
      <Button type="submit" disabled={pending} className="self-start">
        {common("save")}
      </Button>
    </form>
  );
}
