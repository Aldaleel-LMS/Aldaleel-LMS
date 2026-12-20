"use client";

import { useLocale, useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { SelectInput, TextArea, TextInput } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import {
  addSession,
  createUser,
  assignTrainer,
  enrollByEmail,
  recordPayment,
  removeTrainer,
  reviewPayment,
  saveGroup,
  setUserActive,
  setUserRole,
  updateEnrollment,
} from "@/lib/admin/operations";
import { ENROLLMENT_STATUSES, ROLES, GROUP_STATUSES } from "@/lib/validation/enrollment";
import { DELIVERY_MODES } from "@/lib/validation/catalog";
import type { Tables } from "@/lib/supabase/database.types";
import { PAY_METHODS } from "@/lib/validation/registrar";

type Option = { value: string; label: string };

/** The course to preselect: the one the form was opened from, when it is in the list. */
const pickCourse = (courses: Option[], id?: string) =>
  (id && courses.some((c) => c.value === id) ? id : undefined) ?? courses[0]?.value;

function Pair({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-4 md:grid-cols-2">{children}</div>;
}

const small = "min-h-9 px-3 text-sm";

export function GroupForm({
  group,
  courses,
  mode,
  defaultCourseId,
}: {
  group?: Tables<"course_groups">;
  courses: Option[];
  /** The group's current delivery method, if any. */
  mode?: string | null;
  defaultCourseId?: string;
}) {
  const t = useTranslations("Ops.fields");
  const m = useTranslations("Catalog.modes");
  const s = useTranslations("Admin.status");
  const f = useTranslations("Forms");
  return (
    <ActionForm action={saveGroup}>
      <input type="hidden" name="locale" value={useLocale()} />
      {group ? <input type="hidden" name="id" value={group.id} /> : null}
      <div className="grid gap-4 md:grid-cols-3">
        <SelectInput
          name="course_id"
          label={t("course")}
          defaultValue={group?.course_id ?? pickCourse(courses, defaultCourseId)}
          options={courses}
        />
        <TextInput
          name="code"
          label={t("code")}
          hint={t("codeHint")}
          dir="auto"
          required
          defaultValue={group?.code}
        />
        <SelectInput
          name="status"
          label={t("status")}
          defaultValue={group?.status ?? "draft"}
          options={GROUP_STATUSES.map((x) => ({ value: x, label: s(x) }))}
        />
      </div>
      <div className="grid gap-4 md:grid-cols-4">
        <SelectInput
          name="delivery_mode"
          label={t("mode")}
          defaultValue={mode ?? ""}
          options={[
            { value: "", label: t("noMode") },
            ...DELIVERY_MODES.map((x) => ({ value: x, label: m(x) })),
          ]}
        />
        <TextInput
          name="starts_on"
          type="date"
          label={t("startsOn")}
          dir="ltr"
          defaultValue={group?.starts_on ?? ""}
        />
        <TextInput
          name="ends_on"
          type="date"
          label={t("endsOn")}
          dir="ltr"
          defaultValue={group?.ends_on ?? ""}
        />
        <TextInput
          name="capacity"
          type="number"
          min={1}
          max={1000}
          label={t("capacity")}
          required
          defaultValue={group?.capacity ?? ""}
        />
      </div>
      <Pair>
        <TextInput
          name="location_ar"
          label={t("locationAr")}
          dir="rtl"
          defaultValue={group?.location_ar ?? ""}
        />
        <TextInput
          name="location_en"
          label={t("locationEn")}
          dir="ltr"
          defaultValue={group?.location_en ?? ""}
        />
      </Pair>
      <Pair>
        <TextArea
          name="notes_ar"
          label={t("notesAr")}
          dir="rtl"
          rows={3}
          defaultValue={group?.notes_ar ?? ""}
        />
        <TextArea
          name="notes_en"
          label={t("notesEn")}
          dir="ltr"
          rows={3}
          defaultValue={group?.notes_en ?? ""}
        />
      </Pair>
      <Button type="submit" className="self-start">
        {f("save")}
      </Button>
    </ActionForm>
  );
}

export function SessionForm({ groupId }: { groupId: string }) {
  const t = useTranslations("Ops.fields");
  const o = useTranslations("Ops");
  return (
    <ActionForm action={addSession} resetOnSuccess>
      <input type="hidden" name="group_id" value={groupId} />
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput
          name="starts_at"
          type="datetime-local"
          label={t("startsAt")}
          hint={t("libyaTime")}
          dir="ltr"
          required
        />
        <TextInput name="ends_at" type="datetime-local" label={t("endsAt")} dir="ltr" required />
      </div>
      <Pair>
        <TextInput name="title_ar" label={t("titleAr")} dir="rtl" maxLength={200} />
        <TextInput name="title_en" label={t("titleEn")} dir="ltr" maxLength={200} />
      </Pair>
      <Pair>
        <TextInput name="location_ar" label={t("locationAr")} dir="rtl" />
        <TextInput name="location_en" label={t("locationEn")} dir="ltr" />
      </Pair>
      <TextInput name="meeting_url" type="url" label={t("meetingUrl")} hint={t("meetingHint")} dir="ltr" />
      <Button type="submit" variant="secondary" className="self-start">
        {o("addSession")}
      </Button>
    </ActionForm>
  );
}

export function TrainerAssignForm({ groupId, trainers }: { groupId: string; trainers: Option[] }) {
  const t = useTranslations("Ops");
  if (trainers.length === 0) return <p className="text-sm text-muted">{t("noTrainersToAssign")}</p>;
  return (
    <ActionForm action={assignTrainer} resetOnSuccess>
      <input type="hidden" name="group_id" value={groupId} />
      <div className="flex flex-wrap items-end gap-3">
        <SelectInput
          name="trainer_id"
          label={t("fields.trainer")}
          defaultValue={trainers[0].value}
          options={trainers}
        />
        <Button type="submit" variant="secondary">
          {t("assign")}
        </Button>
      </div>
    </ActionForm>
  );
}

export function TrainerRemoveButton({ groupId, trainerId }: { groupId: string; trainerId: string }) {
  const t = useTranslations("Ops");
  return (
    <ActionForm action={removeTrainer}>
      <input type="hidden" name="group_id" value={groupId} />
      <input type="hidden" name="trainer_id" value={trainerId} />
      <Button type="submit" variant="ghost" className={`${small} text-danger hover:bg-danger-light`}>
        {t("remove")}
      </Button>
    </ActionForm>
  );
}

export function EnrollmentForm({
  enrollment,
  orgs = [],
}: {
  enrollment: Tables<"enrollments">;
  /** Organizations the trainee belongs to; shown as the sponsor choice. */
  orgs?: Option[];
}) {
  const t = useTranslations("Ops");
  const s = useTranslations("Admin.status");
  const id = enrollment.id;
  const showSponsor = orgs.length > 0 || enrollment.organization_id !== null;
  return (
    <ActionForm action={updateEnrollment}>
      <input type="hidden" name="id" value={id} />
      {showSponsor ? (
        <SelectInput
          name="organization_id"
          id={`org-${id}`}
          label={t("fields.sponsor")}
          defaultValue={enrollment.organization_id ?? ""}
          options={[{ value: "", label: t("noSponsor") }, ...orgs]}
        />
      ) : null}
      <div className="grid gap-3 md:grid-cols-[10rem_10rem_1fr_auto] md:items-end">
        <SelectInput
          name="status"
          id={`status-${id}`}
          label={t("fields.status")}
          defaultValue={enrollment.status}
          options={ENROLLMENT_STATUSES.map((x) => ({ value: x, label: s(x) }))}
        />
        <TextInput
          name="amount_due_lyd"
          id={`due-${id}`}
          type="number"
          min={0}
          step="0.01"
          dir="ltr"
          label={t("fields.amountDue")}
          defaultValue={enrollment.amount_due_lyd ?? ""}
        />
        <TextInput
          name="staff_note"
          id={`note-${id}`}
          label={t("fields.staffNote")}
          maxLength={2000}
          defaultValue={enrollment.staff_note ?? ""}
        />
        <Button type="submit" variant="secondary">
          {t("update")}
        </Button>
      </div>
    </ActionForm>
  );
}

export function EnrollByEmailForm({ groupId }: { groupId: string }) {
  const t = useTranslations("Ops");
  return (
    <ActionForm action={enrollByEmail} resetOnSuccess successMessage={t("enrolled")}>
      <input type="hidden" name="group_id" value={groupId} />
      <div className="flex flex-wrap items-end gap-3">
        <TextInput name="email" type="email" label={t("fields.userEmail")} dir="ltr" required />
        <Button type="submit" variant="secondary">
          {t("enrollUser")}
        </Button>
      </div>
    </ActionForm>
  );
}

export function RecordPaymentForm({ enrollmentId, due }: { enrollmentId: string; due: number | null }) {
  const t = useTranslations("Ops");
  const p = useTranslations("Payments.methods");
  const id = enrollmentId;
  return (
    <ActionForm action={recordPayment} resetOnSuccess successMessage={t("paymentRecorded")}>
      <input type="hidden" name="enrollment_id" value={id} />
      <div className="grid gap-3 md:grid-cols-[9rem_10rem_1fr_10rem_auto] md:items-end">
        <TextInput
          name="amount_lyd"
          id={`amount-${id}`}
          type="number"
          min={0.01}
          step="0.01"
          dir="ltr"
          required
          label={t("fields.amount")}
          defaultValue={due ?? ""}
        />
        <SelectInput
          name="method"
          id={`method-${id}`}
          label={t("fields.method")}
          defaultValue="cash"
          options={PAY_METHODS.map((v) => ({ value: v, label: p(v) }))}
        />
        <TextInput
          name="reference"
          id={`ref-${id}`}
          label={t("fields.reference")}
          dir="ltr"
          maxLength={120}
        />
        <TextInput name="paid_on" id={`paid-${id}`} type="date" label={t("fields.paidOn")} dir="ltr" />
        <Button type="submit" variant="secondary">
          {t("recordPayment")}
        </Button>
      </div>
    </ActionForm>
  );
}

export function ReviewPaymentForm({ paymentId }: { paymentId: string }) {
  const t = useTranslations("Ops");
  return (
    <ActionForm action={reviewPayment}>
      <input type="hidden" name="id" value={paymentId} />
      <div className="flex flex-wrap items-end gap-3">
        <TextInput
          name="review_note"
          id={`review-${paymentId}`}
          label={t("fields.reviewNote")}
          hint={t("reviewHint")}
          maxLength={1000}
          className="min-w-64"
        />
        <Button type="submit" name="decision" value="approved">
          {t("approve")}
        </Button>
        <Button
          type="submit"
          name="decision"
          value="rejected"
          variant="ghost"
          className="text-danger hover:bg-danger-light"
        >
          {t("reject")}
        </Button>
      </div>
    </ActionForm>
  );
}

export function UserActiveToggle({ id, active }: { id: string; active: boolean }) {
  const t = useTranslations("Ops");
  return (
    <ActionForm action={setUserActive}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="active" value={active ? "0" : "1"} />
      <Button type="submit" variant="ghost" className={small}>
        {active ? t("deactivate") : t("activate")}
      </Button>
    </ActionForm>
  );
}

export function UserRoleToggle({ id, role, has }: { id: string; role: string; has: boolean }) {
  const r = useTranslations("Portal.role");
  return (
    <ActionForm action={setUserRole}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="role" value={role} />
      <input type="hidden" name="grant" value={has ? "0" : "1"} />
      <button
        type="submit"
        aria-pressed={has}
        className={`rounded-full border px-3 py-1 text-xs font-medium ${
          has ? "border-brand bg-brand text-white" : "border-line bg-white text-muted hover:border-brand-2"
        }`}
      >
        {r(role as "student")}
      </button>
    </ActionForm>
  );
}

export function AddUserForm() {
  const o = useTranslations("Ops");
  const r = useTranslations("Portal.role");
  const f = useTranslations("Forms");
  return (
    <details className="rounded-xl border border-line bg-white p-4">
      <summary className="cursor-pointer font-semibold text-brand">{o("addUser")}</summary>
      <div className="mt-4 flex flex-col gap-4">
        <p className="text-sm text-muted">{o("addUserIntro")}</p>
        <ActionForm action={createUser} successMessage={o("userCreated")} resetOnSuccess>
          <input type="hidden" name="locale" value={useLocale()} />
          <Pair>
            <TextInput name="name" label={o("userName")} required dir="auto" autoComplete="off" />
            <TextInput name="email" type="email" label={o("userEmail")} required dir="ltr" autoComplete="off" />
          </Pair>
          <Pair>
            <TextInput
              name="password"
              type="text"
              label={o("userPassword")}
              hint={o("userPasswordHint")}
              required
              dir="ltr"
              autoComplete="off"
            />
            <SelectInput
              name="role"
              label={o("userRole")}
              defaultValue="student"
              options={ROLES.map((x) => ({ value: x, label: r(x) }))}
            />
          </Pair>
          <div>
            <Button type="submit">{f("add")}</Button>
          </div>
        </ActionForm>
      </div>
    </details>
  );
}
