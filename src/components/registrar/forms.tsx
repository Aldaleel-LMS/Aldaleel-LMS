"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { SelectInput, TextArea, TextInput } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import {
  confirmReportedPayment,
  correctPayment,
  createTrainee,
  decideEnrollment,
  enrollTrainee,
  handleRegistrationRequest,
  recordTraineePayment,
  updateTrainee,
  voidReceipt,
} from "@/lib/registrar/actions";

export type GroupOption = {
  value: string;
  label: string;
  courseId: string;
  courseLabel: string;
  state: "open" | "full" | "closed";
  seatsLeft: number;
  fee: number | null;
};

const small = "min-h-9 px-3 text-sm";

function LocaleField() {
  return <input type="hidden" name="locale" value={useLocale()} />;
}

/**
 * Course first, then the course's groups with their state. Full and closed groups are
 * listed but cannot be picked; the database refuses them too.
 */
function CourseGroupPicker({
  groups,
  id,
  courseId,
  optional,
}: {
  groups: GroupOption[];
  id: string;
  courseId?: string;
  optional?: boolean;
}) {
  const t = useTranslations("Registrar.fields");
  const courses = [...new Map(groups.map((g) => [g.courseId, g.courseLabel])).entries()];
  const firstOpen = groups.find((g) => g.state === "open")?.courseId;
  const [course, setCourse] = useState(courseId ?? (optional ? "" : (firstOpen ?? courses[0]?.[0] ?? "")));
  const list = groups.filter((g) => g.courseId === course);
  const openCount = list.filter((g) => g.state === "open").length;
  const stateLabel = (g: GroupOption) =>
    g.state === "open" ? t("state.open", { seats: g.seatsLeft }) : t(`state.${g.state}`);
  return (
    <>
      <SelectInput
        name="course_pick"
        id={`${id}-course`}
        label={optional ? t("courseOptional") : t("course")}
        value={course}
        onChange={(e) => setCourse(e.target.value)}
        disabled={Boolean(courseId)}
        options={[
          ...(optional ? [{ value: "", label: t("noGroup") }] : []),
          ...courses.map(([value, label]) => ({ value, label })),
        ]}
      />
      {course ? (
        <SelectInput
          key={course}
          name="group_id"
          id={id}
          label={t("group")}
          hint={openCount === 0 ? t("noOpenGroups") : t("groupHint")}
          defaultValue={list.find((g) => g.state === "open")?.value ?? ""}
          required
          options={[
            ...(openCount === 0 ? [{ value: "", label: t("noOpenGroups") }] : []),
            ...list.map((g) => ({
              value: g.value,
              label: `${g.label} — ${stateLabel(g)}`,
              disabled: g.state !== "open",
            })),
          ]}
        />
      ) : (
        <input type="hidden" name="group_id" value="" />
      )}
    </>
  );
}

const hasOpen = (groups: GroupOption[], courseId?: string) =>
  groups.some((g) => g.state === "open" && (!courseId || g.courseId === courseId));

/** New trainee account; when a group is picked the trainee is enrolled at once. */
export function NewTraineeForm({
  groups,
  defaults,
  requestId,
  courseId,
  requireGroup,
}: {
  groups: GroupOption[];
  defaults?: { name?: string; email?: string; phone?: string | null };
  requestId?: string;
  courseId?: string;
  requireGroup?: boolean;
}) {
  const t = useTranslations("Registrar.fields");
  const a = useTranslations("Registrar.trainees");
  const key = requestId ?? "new";
  return (
    <ActionForm action={createTrainee}>
      <LocaleField />
      {requestId ? <input type="hidden" name="request_id" value={requestId} /> : null}
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput
          name="full_name_ar"
          id={`nar-${key}`}
          label={t("fullNameAr")}
          dir="rtl"
          maxLength={120}
          defaultValue={defaults?.name ?? ""}
        />
        <TextInput name="full_name_en" id={`nen-${key}`} label={t("fullNameEn")} dir="ltr" maxLength={120} />
        <TextInput
          name="email"
          id={`em-${key}`}
          type="email"
          label={t("email")}
          dir="ltr"
          required
          defaultValue={defaults?.email ?? ""}
        />
        <TextInput
          name="phone"
          id={`ph-${key}`}
          type="tel"
          label={t("phone")}
          dir="ltr"
          defaultValue={defaults?.phone ?? ""}
        />
        <TextInput
          name="password"
          id={`pw-${key}`}
          type="text"
          autoComplete="off"
          label={t("password")}
          hint={t("passwordHint")}
          dir="ltr"
          required
          minLength={8}
        />
        <CourseGroupPicker groups={groups} id={`gr-${key}`} courseId={courseId} optional={!requireGroup} />
      </div>
      <p className="text-sm text-muted">{a("createNote")}</p>
      <div>
        <Button type="submit" disabled={requireGroup && !hasOpen(groups, courseId)}>
          {requestId ? a("acceptAndCreate") : a("create")}
        </Button>
      </div>
    </ActionForm>
  );
}

export function EditTraineeForm({
  trainee,
}: {
  trainee: { id: string; full_name_ar: string | null; full_name_en: string | null; phone: string | null };
}) {
  const t = useTranslations("Registrar.fields");
  const a = useTranslations("Registrar.trainees");
  return (
    <ActionForm action={updateTrainee}>
      <input type="hidden" name="id" value={trainee.id} />
      <div className="grid gap-4 md:grid-cols-3">
        <TextInput
          name="full_name_ar"
          label={t("fullNameAr")}
          dir="rtl"
          maxLength={120}
          defaultValue={trainee.full_name_ar ?? ""}
        />
        <TextInput
          name="full_name_en"
          label={t("fullNameEn")}
          dir="ltr"
          maxLength={120}
          defaultValue={trainee.full_name_en ?? ""}
        />
        <TextInput name="phone" type="tel" label={t("phone")} dir="ltr" defaultValue={trainee.phone ?? ""} />
      </div>
      <div>
        <Button type="submit" variant="secondary">
          {a("save")}
        </Button>
      </div>
    </ActionForm>
  );
}

/** Enroll an existing trainee account in an open group. */
export function EnrollForm({
  userId,
  groups,
  requestId,
  courseId,
}: {
  userId: string;
  groups: GroupOption[];
  requestId?: string;
  courseId?: string;
}) {
  const a = useTranslations("Registrar.requests");
  const key = `${userId}-${requestId ?? ""}`;
  return (
    <ActionForm action={enrollTrainee} successMessage={a("enrolled")}>
      <input type="hidden" name="user_id" value={userId} />
      {requestId ? <input type="hidden" name="request_id" value={requestId} /> : null}
      <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
        <CourseGroupPicker groups={groups} id={`enr-${key}`} courseId={courseId} />
        <Button type="submit" className={small} disabled={!hasOpen(groups, courseId)}>
          {requestId ? a("acceptAndEnroll") : a("enroll")}
        </Button>
      </div>
    </ActionForm>
  );
}

/** Accept or reject a pending enrollment a trainee made from their account. */
export function DecideEnrollmentForm({ enrollmentId }: { enrollmentId: string }) {
  const t = useTranslations("Registrar.fields");
  const a = useTranslations("Registrar.requests");
  return (
    <ActionForm action={decideEnrollment}>
      <input type="hidden" name="id" value={enrollmentId} />
      <div className="flex flex-wrap items-end gap-3">
        <TextInput
          name="note"
          id={`dec-${enrollmentId}`}
          label={t("note")}
          hint={t("reasonHint")}
          maxLength={2000}
          className="min-w-64"
        />
        <Button type="submit" name="decision" value="confirmed" className={small}>
          {a("accept")}
        </Button>
        <Button
          type="submit"
          name="decision"
          value="cancelled"
          variant="ghost"
          className={`${small} text-danger hover:bg-danger-light`}
        >
          {a("reject")}
        </Button>
      </div>
    </ActionForm>
  );
}

/** Status of a request from the public registration form: under review or rejected. */
export function RequestStatusForm({ requestId, status }: { requestId: string; status: string }) {
  const t = useTranslations("Registrar.fields");
  const a = useTranslations("Registrar.requests");
  return (
    <ActionForm action={handleRegistrationRequest}>
      <input type="hidden" name="id" value={requestId} />
      <TextArea
        name="note"
        id={`rn-${requestId}`}
        label={t("adminNote")}
        hint={t("reasonHint")}
        rows={2}
        maxLength={2000}
      />
      <div className="flex flex-wrap gap-2">
        {status === "new" ? (
          <Button type="submit" name="status" value="contacted" variant="secondary" className={small}>
            {a("markReview")}
          </Button>
        ) : null}
        <Button
          type="submit"
          name="status"
          value="closed"
          variant="ghost"
          className={`${small} text-danger hover:bg-danger-light`}
        >
          {a("reject")}
        </Button>
      </div>
    </ActionForm>
  );
}

export function PaymentForm({
  enrollmentId,
  balance,
  today,
}: {
  enrollmentId: string;
  /** What is still owed. */
  balance: number;
  /** Today in Libya, YYYY-MM-DD: the latest allowed payment date. */
  today: string;
}) {
  const t = useTranslations("Registrar.fields");
  const a = useTranslations("Registrar.payments");
  const m = useTranslations("Payments.methods");
  const id = enrollmentId;
  return (
    <ActionForm action={recordTraineePayment}>
      <LocaleField />
      <input type="hidden" name="enrollment_id" value={id} />
      <div className="grid gap-3 md:grid-cols-4">
        <TextInput
          name="amount_lyd"
          id={`amt-${id}`}
          type="number"
          min={0.01}
          max={balance}
          step="0.01"
          dir="ltr"
          required
          label={t("amount")}
          hint={a("maxHint")}
          defaultValue={balance}
        />
        <SelectInput
          name="method"
          id={`mth-${id}`}
          label={t("method")}
          defaultValue="cash"
          options={[
            { value: "cash", label: m("cash") },
            { value: "bank_transfer", label: m("bank_transfer") },
          ]}
        />
        <TextInput
          name="paid_on"
          id={`pd-${id}`}
          type="date"
          label={t("paidOn")}
          dir="ltr"
          required
          max={today}
          defaultValue={today}
        />
        <TextInput name="reference" id={`ref-${id}`} label={t("reference")} dir="ltr" maxLength={120} />
      </div>
      <TextInput name="note" id={`pn-${id}`} label={t("paymentNote")} maxLength={1000} />
      <p className="text-sm text-muted">{a("confirmNote")}</p>
      <div>
        <Button type="submit">{a("recordAndIssue")}</Button>
      </div>
    </ActionForm>
  );
}

export function ConfirmPaymentForm({ paymentId }: { paymentId: string }) {
  const a = useTranslations("Registrar.payments");
  return (
    <ActionForm action={confirmReportedPayment}>
      <LocaleField />
      <input type="hidden" name="id" value={paymentId} />
      <div>
        <Button type="submit" className={small}>
          {a("confirmReceived")}
        </Button>
      </div>
    </ActionForm>
  );
}

/** Admins only; the database refuses anyone else. */
export function VoidReceiptForm({ receiptId }: { receiptId: string }) {
  const a = useTranslations("Registrar.receipts");
  return (
    <ActionForm action={voidReceipt} successMessage={a("voided")}>
      <input type="hidden" name="id" value={receiptId} />
      <TextArea
        name="reason"
        label={a("voidReason")}
        hint={a("voidHint")}
        rows={2}
        required
        minLength={5}
        maxLength={1000}
      />
      <div>
        <Button type="submit" variant="ghost" className="text-danger hover:bg-danger-light">
          {a("voidButton")}
        </Button>
      </div>
    </ActionForm>
  );
}

/** Admins only: void this receipt with a reason and record the corrected payment in one step. */
export function CorrectPaymentForm({
  receiptId,
  today,
  defaults,
}: {
  receiptId: string;
  today: string;
  defaults: { amount: number; method: string; paidOn: string | null };
}) {
  const t = useTranslations("Registrar.fields");
  const a = useTranslations("Registrar.receipts");
  const m = useTranslations("Payments.methods");
  const id = receiptId;
  return (
    <ActionForm action={correctPayment}>
      <LocaleField />
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-3 md:grid-cols-4">
        <TextInput
          name="amount_lyd"
          id={`camt-${id}`}
          type="number"
          min={0.01}
          step="0.01"
          dir="ltr"
          required
          label={t("amount")}
          defaultValue={defaults.amount}
        />
        <SelectInput
          name="method"
          id={`cmth-${id}`}
          label={t("method")}
          defaultValue={defaults.method === "bank_transfer" ? "bank_transfer" : "cash"}
          options={[
            { value: "cash", label: m("cash") },
            { value: "bank_transfer", label: m("bank_transfer") },
          ]}
        />
        <TextInput
          name="paid_on"
          id={`cpd-${id}`}
          type="date"
          label={t("paidOn")}
          dir="ltr"
          required
          max={today}
          defaultValue={defaults.paidOn ?? today}
        />
        <TextInput name="reference" id={`cref-${id}`} label={t("reference")} dir="ltr" maxLength={120} />
      </div>
      <TextInput name="note" id={`cpn-${id}`} label={t("paymentNote")} maxLength={1000} />
      <TextArea
        name="reason"
        id={`crs-${id}`}
        label={a("correctReason")}
        hint={a("voidHint")}
        rows={2}
        required
        minLength={5}
        maxLength={1000}
      />
      <div>
        <Button type="submit" variant="secondary">
          {a("correctButton")}
        </Button>
      </div>
    </ActionForm>
  );
}
