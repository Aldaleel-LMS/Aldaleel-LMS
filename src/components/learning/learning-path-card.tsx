"use client";

import { useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { chooseLearningPath } from "@/lib/enrollment/actions";

/** Beginner goes through the units in order; advanced takes the diagnostic and may start from unit 4. */
export function LearningPathCard({
  enrollmentId,
  path,
  startUnit,
}: {
  enrollmentId: string;
  path: string;
  startUnit: number;
}) {
  const t = useTranslations("Learning.path");
  return (
    <ActionForm action={chooseLearningPath} successMessage={t("saved")}>
      <input type="hidden" name="enrollment_id" value={enrollmentId} />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-lg font-bold text-brand">{t("title")}</legend>
        {(["beginner", "advanced"] as const).map((p) => (
          <label
            key={p}
            className="flex cursor-pointer flex-col gap-0.5 rounded-lg border border-line bg-white p-3 has-[:checked]:border-brand has-[:checked]:bg-brand-light"
          >
            <span className="flex items-center gap-2 font-semibold">
              <input
                type="radio"
                name="path"
                value={p}
                defaultChecked={path === p}
                className="accent-brand"
              />
              {t(p)}
            </span>
            <span className="text-sm text-muted">{t(`${p}Help`)}</span>
          </label>
        ))}
      </fieldset>
      {startUnit > 1 ? (
        <p className="text-sm font-semibold text-brand">{t("startFrom", { unit: startUnit })}</p>
      ) : null}
      <div>
        <Button type="submit">{t("save")}</Button>
      </div>
    </ActionForm>
  );
}
