"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { revalidatePath } from "@/lib/runtime/cache";
import { createClient } from "@/lib/supabase/client";

/** The trainer publishes their course, or takes it back to draft. */
export function PublishCourse({ courseId, published }: { courseId: string; published: boolean }) {
  const t = useTranslations("TrainerPanel");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function toggle() {
    if (!window.confirm(t(published ? "confirmUnpublish" : "confirmPublish"))) return;
    setBusy(true);
    const { error } = await createClient().rpc("set_course_published", { p_course_id: courseId, p_published: !published });
    setFailed(!!error);
    setBusy(false);
    if (!error) revalidatePath("/", "layout");
  }

  return (
    <div className="flex flex-col gap-1">
      <Button type="button" variant="secondary" disabled={busy} onClick={toggle}>
        {t(published ? "unpublish" : "publish")}
      </Button>
      {failed ? <span className="text-xs text-danger">{t("publishFailed")}</span> : null}
    </div>
  );
}
