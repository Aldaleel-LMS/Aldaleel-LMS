import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/dal";
import { pick } from "@/lib/i18n/pick";
import { SectionCards } from "@/components/permissions/permission-views";
import { REGISTRAR_SECTIONS, TRAINER_SECTIONS } from "@/lib/permissions/sections";
import { Alert } from "@/components/ui/alert";

/** /admin/permissions for a trainer or registration officer without the admin role: their own permissions only. */
export default async function TrainerPermissions({ params }: PageProps<"/[locale]/admin/permissions">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/admin/permissions`);
  const supabase = await createClient();
  const [t, permsRes, grantsRes] = await Promise.all([
    getTranslations("Permissions"),
    supabase.from("permissions").select("code, description_ar, description_en").order("code"),
    // Both tables are readable by every signed-in user; only the user's own roles count.
    supabase.from("role_permissions").select("role_code, permission_code").in("role_code", user.roles),
  ]);
  const trainer = user.roles.includes("trainer");
  const registrar = user.roles.includes("registrar");
  const mine = new Set((grantsRes.data ?? []).map((g) => g.permission_code));
  const perms = (permsRes.data ?? []).filter((p) => mine.has(p.code));

  return (
    <>
      <h1 className="text-2xl font-bold text-brand">{t("trainerTitle")}</h1>
      <p className="max-w-3xl text-sm text-muted">{trainer ? t("trainerIntro") : t("registrarIntro")}</p>

      <section
        aria-labelledby="my-perms"
        className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4"
      >
        <h2 id="my-perms" className="text-lg font-bold text-brand">
          {t("myRolesTitle")}
        </h2>
        <ul className="flex flex-wrap gap-2">
          {perms.map((p) => (
            <li key={p.code} className="rounded-full bg-teal-light px-3 py-1 text-sm text-teal">
              ✓ {pick(p, "description", l)}
            </li>
          ))}
        </ul>
      </section>

      {trainer ? <SectionCards sections={TRAINER_SECTIONS} scope="trainer" /> : null}
      {registrar ? <SectionCards sections={REGISTRAR_SECTIONS} scope="registrar" /> : null}

      <Alert tone="info">
        {trainer ? t("trainerNever") : null} {registrar ? t("registrarNever") : null} {t("contactAdmin")}
      </Alert>
    </>
  );
}
