import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { AdminHeader } from "@/components/admin/ui";
import { TrainerForm } from "@/components/admin/trainer-forms";
import { DeleteButton } from "@/components/admin/forms";
import { Card } from "@/components/ui/card";

export default async function AdminTrainersPage({ params }: PageProps<"/[locale]/admin/trainers">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, supabase] = await Promise.all([getTranslations("Admin"), createClient()]);
  const [{ data }, { data: contacts }] = await Promise.all([
    supabase.from("trainer_profiles").select("*").order("sort_order").order("created_at"),
    // Admin-only table; before its migration runs this returns an error and no rows.
    supabase.from("trainer_contacts").select("trainer_id, phone, email"),
  ]);
  const contactOf = new Map((contacts ?? []).map((c) => [c.trainer_id, c]));
  return (
    <>
      <AdminHeader title={t("trainers")} />
      <p className="text-sm text-muted">{t("trainersIntro")}</p>
      {(data ?? []).map((trainer) => (
        <Card key={trainer.id}>
          <details>
            <summary className="min-h-8 cursor-pointer font-semibold">
              {trainer.name_ar} · {trainer.is_published ? t("trainerFields.published") : t("trainerDraft")}
            </summary>
            <div className="flex flex-col gap-3 pt-3">
              <TrainerForm trainer={trainer} contact={contactOf.get(trainer.id)} />
              <DeleteButton table="trainer_profiles" id={trainer.id} />
            </div>
          </details>
        </Card>
      ))}
      <Card id="new-trainer" className="flex scroll-mt-24 flex-col gap-3">
        <h2 className="text-lg font-bold text-brand">{t("newTrainer")}</h2>
        <TrainerForm />
      </Card>
    </>
  );
}
