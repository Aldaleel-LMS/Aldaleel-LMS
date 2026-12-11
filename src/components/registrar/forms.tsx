"use client";

import { useLocale, useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { SelectInput, TextArea, TextInput } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import {
  confirmReportedPayment,
  createTrainee,
  decideEnrollment,
  enrollTrainee,
  handleRegistrationRequest,
  recordTraineePayment,
  updateTrainee,
  voidReceipt,
} from "@/lib/registrar/actions";

export type GroupOption = { value: string; label: string; courseId: string };

const small = "min-h-9 px-3 text-sm";

function LocaleField() {
  return <input type="hidden" name="locale" value={useLocale()} />;
}

function GroupSelect({ groups, id, courseId }: { groups: GroupOption[]; id: string; courseId?: string }) {
  const t = useTranslations("Registrar.fields");
  const list = courseId ? groups.filter((g) => g.courseId === courseId) : groups;
  return (
    <SelectInput
      name="group_id"
      id={id}
      label={t("group")}
      hint={list.length === 0 ? t("noOpenGroups") : t("groupHint")}
      options={list.map((g) => ({ value: g.value, label: g.label }))}
      required
    />
  );
}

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
  const list = courseId ? groups.filter((g) => g.courseId === courseId) : groups;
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
        {requireGroup ? (
          <GroupSelect groups={groups} id={`gr-${key}`} courseId={courseId} />
        ) : (
          <SelectInput
            name="group_id"
            id={`gr-${key}`}
            label={t("groupOptional")}
            options={[
              { value: "", label: t("noGroup") },
              ...list.map((g) => ({ value: g.value, label: g.label })),
            ]}
          />
        )}
      </div>
      <p className="text-sm text-muted">{a("createNote")}</p>
      <div>
        <Button type="submit" disabled={requireGroup && list.length === 0}>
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
  const list = courseId ? groups.filter((g) => g.courseId === courseId) : groups;
  return (
    <ActionForm action={enrollTrainee} successMessage={a("enrolled")}>
      <input type="hidden" name="user_id" value={userId} />
      {requestId ? <input type="hidden" name="request_id" value={requestId} /> : null}
      <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
        <GroupSelect groups={groups} id={`enr-${key}`} courseId={courseId} />
        <Button type="submit" className={small} disabled={list.length === 0}>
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
