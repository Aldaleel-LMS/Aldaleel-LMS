"use client";

import { useLocale, useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { enrollInGroup } from "@/lib/enrollment/actions";

export function EnrollButton({ groupId, back }: { groupId: string; back: string }) {
  const t = useTranslations("Groups");
  return (
    <ActionForm action={enrollInGroup}>
      <input type="hidden" name="group_id" value={groupId} />
      <input type="hidden" name="locale" value={useLocale()} />
      <input type="hidden" name="back" value={back} />
      <Button type="submit" className="w-full">
        {t("enroll")}
      </Button>
    </ActionForm>
  );
}
