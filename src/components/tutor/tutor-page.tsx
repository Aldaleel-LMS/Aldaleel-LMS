import { getTranslations } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { tutorConfigured } from "@/lib/tutor/config";
import { EmptyState } from "@/components/ui/empty-state";
import { TutorChat } from "./tutor-chat";

/** Shared by /learn/tutor and /trainer/tutor. */
export async function TutorPage() {
  const supabase = await createClient();
  const [t, { data }] = await Promise.all([getTranslations("Tutor"), supabase.rpc("ai_usage_today")]);
  const usage = data?.[0];
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold text-brand">{t("title")}</h1>
        <p className="text-sm text-muted">{t("intro")}</p>
      </div>
      {!tutorConfigured() ? (
        <EmptyState>{t("notEnabledYet")}</EmptyState>
      ) : !usage?.eligible ? (
        <EmptyState>{t("notEligible")}</EmptyState>
      ) : (
        <TutorChat
          initialRemaining={Math.max(0, usage.daily_limit - usage.used)}
          dailyLimit={usage.daily_limit}
        />
      )}
      <p className="text-xs text-muted">{t("disclaimer")}</p>
    </>
  );
}
