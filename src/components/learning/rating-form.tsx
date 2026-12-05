"use client";

import { useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Checkbox, TextArea } from "@/components/ui/form-fields";
import { saveRating } from "@/lib/learning/rating-actions";

export function RatingForm({
  enrollmentId,
  current,
}: {
  enrollmentId: string;
  current: { rating: number; comment: string | null; publish_consent: boolean; show_name: boolean } | null;
}) {
  const t = useTranslations("Ratings");
  return (
    <ActionForm action={saveRating} successMessage={t("thanks")}>
      <input type="hidden" name="enrollment_id" value={enrollmentId} />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">{t("yourRating")}</legend>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <label
              key={n}
              className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-3 has-[:checked]:border-brand has-[:checked]:bg-brand-light"
            >
              <input
                type="radio"
                name="rating"
                value={n}
                defaultChecked={current?.rating === n}
                className="accent-brand"
                required
              />
              <span className="font-latin">{n}</span>
              <span aria-hidden="true" className="text-gold">
                ★
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <TextArea
        name="comment"
        label={t("comment")}
        hint={t("commentHint")}
        rows={3}
        maxLength={1000}
        defaultValue={current?.comment ?? ""}
      />
      <Checkbox name="publish_consent" label={t("consent")} defaultChecked={current?.publish_consent} />
      <Checkbox name="show_name" label={t("showName")} defaultChecked={current?.show_name} />
      <div>
        <Button type="submit" variant="secondary">
          {current ? t("update") : t("submit")}
        </Button>
      </div>
    </ActionForm>
  );
}
