import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { uuid } from "@/lib/validation/common";
import { AdminHeader, StatusBadge } from "@/components/admin/ui";
import {
  AddMemberForm,
  ImportMembersForm,
  MemberRowForm,
  OrganizationForm,
  RemoveMemberButton,
} from "@/components/admin/org-forms";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export default async function Page({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/organizations/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  if (!uuid.safeParse(id).success) notFound();
  const sp = await searchParams;
  const supabase = await createClient();
  const [t, f, { data: org }, { data: members }] = await Promise.all([
    getTranslations("Orgs"),
    getTranslations("Forms"),
    supabase.from("organizations").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("organization_members")
      .select("*")
      .eq("organization_id", id)
      .order("is_manager", { ascending: false })
      .order("employee_name"),
  ]);
  if (!org) notFound();
  const rows = members ?? [];

  return (
    <>
      <AdminHeader title={pick(org, "name", locale as Locale) ?? ""} />
      {sp.created ? <Alert tone="success">{f("saved")}</Alert> : null}
      <p className="text-sm">
        <Link href="/admin/organizations">{t("backToList")}</Link>
      </p>

      <Card className="flex flex-col gap-3">
        <OrganizationForm org={org} />
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand">
          {t("employees")} <span className="font-latin text-base text-muted">({rows.length})</span>
        </h2>
        <p className="text-sm text-muted">{t("membersIntro")}</p>
        {rows.length === 0 ? <EmptyState>{t("noMembers")}</EmptyState> : null}
        <ul className="flex flex-col divide-y divide-line">
          {rows.map((m) => (
            <li key={m.id} className="flex flex-col gap-2 py-3">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span dir="ltr" className="font-latin text-muted">
                  {m.employee_email}
                </span>
                <StatusBadge
                  status={m.user_id ? "active" : "pending"}
                  label={m.user_id ? t("linked") : t("notLinked")}
                />
                {m.is_manager ? <StatusBadge status="completed" label={t("manager")} /> : null}
              </div>
              <MemberRowForm member={m} />
              <div>
                <RemoveMemberButton id={m.id} />
              </div>
            </li>
          ))}
        </ul>
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-brand">{t("addMember")}</summary>
          <div className="pt-3">
            <AddMemberForm orgId={id} />
          </div>
        </details>
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-brand">{t("importTitle")}</summary>
          <div className="pt-3">
            <ImportMembersForm orgId={id} />
          </div>
        </details>
      </Card>
    </>
  );
}
