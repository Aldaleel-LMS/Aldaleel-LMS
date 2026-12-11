import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/auth/dal";
import TrainerPermissions from "./_trainer";
import { pick } from "@/lib/i18n/pick";
import { AdminHeader } from "@/components/admin/ui";
import { SectionCards } from "@/components/permissions/permission-views";
import {
  ADMIN_SECTIONS,
  MODULE_ORDER,
  REGISTRAR_SECTIONS,
  ROLE_ORDER,
  TRAINER_SECTIONS,
} from "@/lib/permissions/sections";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/permissions">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Permissions" });
  return { title: t((await isAdmin()) ? "adminTitle" : "trainerTitle") };
}

export default async function Page({ params, searchParams }: PageProps<"/[locale]/admin/permissions">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  // A trainer without the admin role sees only their own permissions.
  if (!(await isAdmin())) return <TrainerPermissions params={params} searchParams={searchParams} />;
  const l = locale as Locale;
  const supabase = await createClient();
  const [t, rolesRes, permsRes, grantsRes, holdersRes] = await Promise.all([
    getTranslations("Permissions"),
    supabase.from("roles").select("code, name_ar, name_en"),
    supabase.from("permissions").select("code, module, description_ar, description_en").order("code"),
    supabase.from("role_permissions").select("role_code, permission_code"),
    supabase.from("user_roles").select("role_code"),
  ]);

  const roleRows = rolesRes.data ?? [];
  const order = (code: string) => {
    const i = (ROLE_ORDER as readonly string[]).indexOf(code);
    return i === -1 ? ROLE_ORDER.length : i;
  };
  const roles = [...roleRows].sort((a, b) => order(a.code) - order(b.code));
  const perms = permsRes.data ?? [];
  const granted = new Set((grantsRes.data ?? []).map((g) => `${g.role_code}:${g.permission_code}`));
  const holders = new Map<string, number>();
  for (const h of holdersRes.data ?? []) holders.set(h.role_code, (holders.get(h.role_code) ?? 0) + 1);
  const permCount = (role: string) => perms.filter((p) => granted.has(`${role}:${p.code}`)).length;
  const modules = [
    ...MODULE_ORDER.filter((m) => perms.some((p) => p.module === m)),
    ...[...new Set(perms.map((p) => p.module))].filter(
      (m) => !(MODULE_ORDER as readonly string[]).includes(m),
    ),
  ];
  const knownRole = (code: string) => (ROLE_ORDER as readonly string[]).includes(code);
  const moduleName = (m: string) => (t.has(`modules.${m}`) ? t(`modules.${m}`) : m);

  return (
    <>
      <AdminHeader title={t("adminTitle")} action={{ href: "/admin/users", label: t("manageUsers") }} />
      <p className="max-w-3xl text-sm text-muted">{t("adminIntro")}</p>

      <nav aria-label={t("sectionsJump")} className="flex flex-wrap gap-2 text-sm">
        <a href="#roles">{t("rolesTitle")}</a>
        <span aria-hidden="true">·</span>
        <a href="#matrix">{t("matrixTitle")}</a>
        <span aria-hidden="true">·</span>
        <a href="#admin-sections">{t("adminSectionsTitle")}</a>
        <span aria-hidden="true">·</span>
        <a href="#registrar-sections">{t("registrarSectionsTitle")}</a>
        <span aria-hidden="true">·</span>
        <a href="#trainer-sections">{t("trainerSectionsTitle")}</a>
      </nav>

      <section aria-labelledby="roles" className="flex flex-col gap-3">
        <h2 id="roles" className="scroll-mt-24 text-lg font-bold text-brand">
          {t("rolesTitle")}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {roles.map((r) => (
            <li
              key={r.code}
              className="flex flex-col gap-2 rounded-xl border border-line bg-white p-4 text-sm"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-base font-bold text-brand">{pick(r, "name", l)}</span>
                <code dir="ltr" className="font-latin text-xs text-muted">
                  {r.code}
                </code>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-brand-light px-2 py-0.5 text-brand">
                  {t("accounts", { count: holders.get(r.code) ?? 0 })}
                </span>
                <span className="rounded-full bg-teal-light px-2 py-0.5 text-teal">
                  {t("permissionsCount", { count: permCount(r.code) })}
                </span>
              </div>
              {knownRole(r.code) ? (
                <>
                  <div>
                    <span className="text-muted">{t("portal")}: </span>
                    {t(`roles.${r.code}.portal`)}
                  </div>
                  <div>
                    <span className="text-muted">{t("howGranted")}: </span>
                    {t(`roles.${r.code}.grant`)}
                  </div>
                </>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="matrix" className="flex flex-col gap-3">
        <h2 id="matrix" className="scroll-mt-24 text-lg font-bold text-brand">
          {t("matrixTitle")}
        </h2>
        <p className="text-sm text-muted">{t("matrixIntro")}</p>
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full min-w-[40rem] border-collapse text-sm">
            <thead>
              <tr className="text-muted">
                <th scope="col" className="border-b border-line px-4 py-3 text-start font-medium">
                  {t("permission")}
                </th>
                {roles.map((r) => (
                  <th
                    key={r.code}
                    scope="col"
                    className="border-b border-line px-3 py-3 text-center font-medium"
                  >
                    {pick(r, "name", l)}
                  </th>
                ))}
              </tr>
            </thead>
            {modules.map((m) => (
              <tbody key={m} className="divide-y divide-line">
                <tr className="bg-canvas">
                  <th
                    scope="rowgroup"
                    colSpan={roles.length + 1}
                    className="px-4 py-2 text-start font-semibold text-brand"
                  >
                    {moduleName(m)}
                  </th>
                </tr>
                {perms
                  .filter((p) => p.module === m)
                  .map((p) => (
                    <tr key={p.code}>
                      <th scope="row" className="px-4 py-2.5 text-start font-normal">
                        <div>{pick(p, "description", l)}</div>
                        <code dir="ltr" className="font-latin text-xs text-muted">
                          {p.code}
                        </code>
                      </th>
                      {roles.map((r) => {
                        const on = granted.has(`${r.code}:${p.code}`);
                        return (
                          <td key={r.code} className="px-3 py-2.5 text-center">
                            {on ? (
                              <span
                                className="inline-flex size-7 items-center justify-center rounded-full bg-teal-light font-bold text-teal"
                                title={t("allowed")}
                              >
                                ✓<span className="sr-only">{t("allowed")}</span>
                              </span>
                            ) : (
                              <span className="text-muted" title={t("notAllowed")}>
                                —<span className="sr-only">{t("notAllowed")}</span>
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
              </tbody>
            ))}
          </table>
        </div>
      </section>

      <section aria-labelledby="admin-sections" className="flex flex-col gap-3">
        <h2 id="admin-sections" className="scroll-mt-24 text-lg font-bold text-brand">
          {t("adminSectionsTitle")}
        </h2>
        <SectionCards sections={ADMIN_SECTIONS} scope="admin" />
      </section>

      <section aria-labelledby="registrar-sections" className="flex flex-col gap-3">
        <h2 id="registrar-sections" className="scroll-mt-24 text-lg font-bold text-brand">
          {t("registrarSectionsTitle")}
        </h2>
        <SectionCards sections={REGISTRAR_SECTIONS} scope="registrar" />
      </section>

      <section aria-labelledby="trainer-sections" className="flex flex-col gap-3">
        <h2 id="trainer-sections" className="scroll-mt-24 text-lg font-bold text-brand">
          {t("trainerSectionsTitle")}
        </h2>
        <SectionCards sections={TRAINER_SECTIONS} scope="trainer" />
      </section>
    </>
  );
}
