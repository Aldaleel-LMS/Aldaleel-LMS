"use client";

import { useActionState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox, SelectInput, TextArea, TextInput } from "@/components/ui/form-fields";
import {
  addMember,
  importMembers,
  removeMember,
  saveOrganization,
  updateMember,
  type ImportState,
} from "@/lib/admin/organizations";
import { IMPORT_LIMIT } from "@/lib/org/csv";
import { ORG_STATUSES, ORG_TYPES } from "@/lib/validation/organizations";
import type { Tables } from "@/lib/supabase/database.types";

const small = "min-h-9 px-3 text-sm";

export function OrganizationForm({ org }: { org?: Tables<"organizations"> }) {
  const t = useTranslations("Orgs");
  const f = useTranslations("Forms");
  const locale = useLocale();
  const key = org?.id ?? "new";
  return (
    <ActionForm action={saveOrganization}>
      {org ? <input type="hidden" name="id" value={org.id} /> : null}
      <input type="hidden" name="locale" value={locale} />
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput
          name="name_ar"
          id={`oname_ar-${key}`}
          label={t("fields.nameAr")}
          dir="rtl"
          required
          maxLength={200}
          defaultValue={org?.name_ar}
        />
        <TextInput
          name="name_en"
          id={`oname_en-${key}`}
          label={t("fields.nameEn")}
          dir="ltr"
          required
          maxLength={200}
          defaultValue={org?.name_en}
        />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <SelectInput
          name="type"
          id={`otype-${key}`}
          label={t("fields.type")}
          defaultValue={org?.type ?? "company"}
          options={ORG_TYPES.map((x) => ({ value: x, label: t(`types.${x}`) }))}
        />
        <TextInput
          name="contact_email"
          id={`oemail-${key}`}
          type="email"
          dir="ltr"
          label={t("fields.contactEmail")}
          defaultValue={org?.contact_email ?? ""}
        />
        <SelectInput
          name="status"
          id={`ostatus-${key}`}
          label={t("fields.status")}
          defaultValue={org?.status ?? "active"}
          options={ORG_STATUSES.map((x) => ({ value: x, label: t(`status.${x}`) }))}
        />
      </div>
      <div>
        <Button type="submit">{org ? f("save") : t("create")}</Button>
      </div>
    </ActionForm>
  );
}

export function AddMemberForm({ orgId }: { orgId: string }) {
  const t = useTranslations("Orgs");
  return (
    <ActionForm action={addMember} resetOnSuccess successMessage={t("memberAdded")}>
      <input type="hidden" name="organization_id" value={orgId} />
      <div className="grid gap-3 md:grid-cols-[1fr_1fr_10rem] md:items-end">
        <TextInput name="employee_name" label={t("fields.employeeName")} required maxLength={200} />
        <TextInput name="employee_email" type="email" dir="ltr" label={t("fields.employeeEmail")} required />
        <TextInput name="employee_no" dir="ltr" label={t("fields.employeeNo")} maxLength={60} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Checkbox name="is_manager" label={t("fields.isManager")} />
        <Button type="submit" variant="secondary">
          {t("addMember")}
        </Button>
      </div>
    </ActionForm>
  );
}

export function MemberRowForm({ member }: { member: Tables<"organization_members"> }) {
  const t = useTranslations("Orgs");
  const id = member.id;
  return (
    <ActionForm action={updateMember}>
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-3 md:grid-cols-[1fr_10rem_auto_auto] md:items-end">
        <TextInput
          name="employee_name"
          id={`mname-${id}`}
          label={t("fields.employeeName")}
          required
          maxLength={200}
          defaultValue={member.employee_name}
        />
        <TextInput
          name="employee_no"
          id={`mno-${id}`}
          dir="ltr"
          label={t("fields.employeeNo")}
          maxLength={60}
          defaultValue={member.employee_no ?? ""}
        />
        <Checkbox name="is_manager" label={t("fields.isManager")} defaultChecked={member.is_manager} />
        <Button type="submit" variant="secondary" className={small}>
          {t("update")}
        </Button>
      </div>
    </ActionForm>
  );
}

export function RemoveMemberButton({ id }: { id: string }) {
  const t = useTranslations("Orgs");
  return (
    <ActionForm action={removeMember}>
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="ghost" className={`${small} text-danger hover:bg-danger-light`}>
        {t("removeMember")}
      </Button>
    </ActionForm>
  );
}

export function ImportMembersForm({ orgId }: { orgId: string }) {
  const t = useTranslations("Orgs");
  const f = useTranslations("Forms");
  const [state, action, pending] = useActionState(
    (prev: ImportState, fd: FormData) => importMembers(prev, fd),
    {} as ImportState,
  );
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="organization_id" value={orgId} />
      {state.ok ? <Alert tone="success">{t("imported", { count: state.added ?? 0 })}</Alert> : null}
      {state.error ? (
        <Alert tone="error">
          {f.has(`errors.${state.error}`)
            ? f(`errors.${state.error}` as "errors.generic")
            : f("errors.generic")}
        </Alert>
      ) : null}
      {state.problems && state.problems.length > 0 ? (
        <Alert tone="info">
          <p className="font-semibold">{t("importProblems", { count: state.problems.length })}</p>
          <ul className="list-inside list-disc text-sm">
            {state.problems.slice(0, 20).map((p) => (
              <li key={p.line}>
                {t("importLine", { line: p.line })}: {t(`importReasons.${p.reason}` as "importReasons.email")}
              </li>
            ))}
          </ul>
        </Alert>
      ) : null}
      <TextArea
        name="rows"
        label={t("importLabel")}
        hint={t("importHint", { limit: IMPORT_LIMIT })}
        rows={8}
        dir="ltr"
        required
        placeholder={"Name,email@example.com,1001"}
      />
      <div>
        <Button type="submit" variant="secondary" disabled={pending}>
          {t("import")}
        </Button>
      </div>
    </form>
  );
}
