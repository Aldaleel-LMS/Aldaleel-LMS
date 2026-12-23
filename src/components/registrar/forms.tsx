"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { ActionForm, useFieldError } from "@/components/ui/action-form";
import { SelectInput, TextArea, TextInput } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { createClient } from "@/lib/supabase/client";
import {
  confirmReportedPayment,
  correctPayment,
  createTrainee,
  decideEnrollment,
  enrollTrainee,
  handleRegistrationRequest,
  setInstallmentPlan,
  recordDirectPayment,
  recordTraineePayment,
  updateTrainee,
  voidReceipt,
} from "@/lib/registrar/actions";
import { PAY_METHODS } from "@/lib/validation/registrar";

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
  onGroup,
}: {
  groups: GroupOption[];
  id: string;
  courseId?: string;
  optional?: boolean;
  /** Told which group is picked, for forms that depend on it. */
  onGroup?: (group: GroupOption | undefined) => void;
}) {
  const t = useTranslations("Registrar.fields");
  const courses = [...new Map(groups.map((g) => [g.courseId, g.courseLabel])).entries()];
  const firstOpen = groups.find((g) => g.state === "open")?.courseId;
  const [course, setCourse] = useState(courseId ?? (optional ? "" : (firstOpen ?? courses[0]?.[0] ?? "")));
  const list = groups.filter((g) => g.courseId === course);
  const openCount = list.filter((g) => g.state === "open").length;
  const picked = list.find((g) => g.state === "open");
  const [group, setGroup] = useState<{ course: string; id: string } | null>(null);
  const current = group?.course === course ? list.find((g) => g.value === group.id) : picked;
  useEffect(() => onGroup?.(current), [current, onGroup]);
  const stateLabel = (g: GroupOption) =>
    g.state === "open" ? t("state.open", { seats: g.seatsLeft }) : t(`state.${g.state}`);
  return (
    <>
      <SelectInput
        name="course_pick"
        id={`${id}-course`}
        label={optional ? t("courseOptional") : t("course")}
        value={course}
        onChange={(e) => {
          setCourse(e.target.value);
          setGroup(null);
        }}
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
          defaultValue={picked?.value ?? ""}
          onChange={(e) => setGroup({ course, id: e.target.value })}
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
          options={PAY_METHODS.map((v) => ({ value: v, label: m(v) }))}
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

type TraineeOption = { value: string; label: string };

/** Trainee accounts by name, phone or email; the newest ones before anything is typed. */
function TraineePicker({ onPick }: { onPick: (id: string) => void }) {
  const t = useTranslations("Registrar.direct");
  const locale = useLocale();
  const [search, setSearch] = useState("");
  const [options, setOptions] = useState<TraineeOption[] | null>(null);
  const [picked, setPicked] = useState("");
  useEffect(() => {
    let stale = false;
    const timer = setTimeout(async () => {
      const { data } = await createClient().rpc("registrar_list_trainees", {
        p_search: search.trim() || undefined,
        p_limit: 20,
      });
      if (stale) return;
      const next = (data ?? []).map((p) => ({
        value: p.id,
        label: [
          (locale === "ar" ? p.full_name_ar || p.full_name_en : p.full_name_en || p.full_name_ar) || p.email,
          p.phone || p.email,
        ].join(" — "),
      }));
      setOptions(next);
      // A search that leaves one person picks them; a pick that dropped out is cleared.
      setPicked((old) =>
        next.some((o) => o.value === old) ? old : search.trim() && next.length === 1 ? next[0]!.value : "",
      );
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [search, locale]);
  useEffect(() => onPick(picked), [picked, onPick]);
  return (
    <>
      <TextInput
        name="trainee_search"
        label={t("search")}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.preventDefault();
        }}
        maxLength={100}
        dir="auto"
      />
      <SelectInput
        name="user_id"
        label={t("trainee")}
        hint={options?.length === 0 ? t("noTrainee") : t("traineeHint")}
        value={picked}
        onChange={(e) => setPicked(e.target.value)}
        options={[{ value: "", label: t("chooseTrainee") }, ...(options ?? [])]}
      />
    </>
  );
}

type Kind = "" | "full" | "partial";

/** A drop-down holding the two payment types as check boxes; ticking one clears the other. */
function PaymentKindMenu({ value, onChange }: { value: Kind; onChange: (kind: Kind) => void }) {
  const t = useTranslations("Registrar.direct");
  const error = useFieldError("kind");
  const menu = useRef<HTMLDetailsElement>(null);
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-sm font-medium" id="pay-kind-label">
        {t("kind")}
      </span>
      <details ref={menu} className="relative">
        <summary
          aria-describedby="pay-kind-label"
          className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg border bg-white px-3 ${error ? "border-danger" : "border-line"}`}
        >
          {value ? t(value) : t("chooseKind")}
          <span aria-hidden="true">▾</span>
        </summary>
        <fieldset className="absolute inset-x-0 z-10 mt-1 flex flex-col rounded-lg border border-line bg-white p-2 shadow-lg">
          <legend className="sr-only">{t("kind")}</legend>
          {(["full", "partial"] as const).map((k) => (
            <label key={k} className="flex min-h-11 cursor-pointer items-center gap-3 px-2 text-sm">
              <input
                type="checkbox"
                checked={value === k}
                onChange={(e) => {
                  onChange(e.target.checked ? k : "");
                  if (e.target.checked && menu.current) menu.current.open = false;
                }}
                className="size-5 accent-brand"
              />
              {t(k)}
            </label>
          ))}
        </fieldset>
      </details>
      <input type="hidden" name="kind" value={value} />
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}

/** What is left to pay: the registration's balance, or the group's fee for a new one. */
type Due = { key: string; registered: boolean; balance: number | null };

/**
 * Direct / cash payment: pick the trainee and the group, choose full or partial. It
 * registers the trainee when needed, records the cash and issues the receipt.
 */
export function DirectPaymentForm({ groups, today }: { groups: GroupOption[]; today: string }) {
  const t = useTranslations("Registrar.fields");
  const d = useTranslations("Registrar.direct");
  const a = useTranslations("Registrar.payments");
  const m = useTranslations("Payments.methods");
  const format = useFormatter();
  const [trainee, setTrainee] = useState("");
  const [group, setGroup] = useState<GroupOption>();
  const [kind, setKind] = useState<Kind>("");
  const [found, setFound] = useState<Due | null>(null);
  const onGroup = useCallback((g: GroupOption | undefined) => setGroup(g), []);

  const groupId = group?.value;
  const fee = group?.fee ?? null;
  const key = trainee && groupId ? `${trainee}:${groupId}` : "";
  useEffect(() => {
    if (!key) return;
    let stale = false;
    (async () => {
      const supabase = createClient();
      const { data: enrollment } = await supabase
        .from("enrollments")
        .select("id")
        .eq("user_id", trainee)
        .eq("group_id", groupId!)
        .neq("status", "cancelled")
        .maybeSingle();
      const { data: balance } = enrollment
        ? await supabase
            .from("enrollment_balances")
            .select("balance_lyd")
            .eq("enrollment_id", enrollment.id)
            .maybeSingle()
        : { data: null };
      if (stale) return;
      const left = enrollment ? (balance?.balance_lyd ?? null) : fee;
      setFound({ key, registered: Boolean(enrollment), balance: left == null ? null : Number(left) });
    })();
    return () => {
      stale = true;
    };
  }, [key, trainee, groupId, fee]);

  const due = found && found.key === key ? found : null;
  const payable = due?.balance != null && due.balance > 0;
  const money = (n: number) =>
    format.number(n, {
      style: "currency",
      currency: "LYD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
  return (
    <ActionForm action={recordDirectPayment}>
      <LocaleField />
      <div className="grid gap-3 md:grid-cols-2">
        <TraineePicker onPick={setTrainee} />
        <CourseGroupPicker groups={groups} id="direct-group" onGroup={onGroup} />
      </div>
      {due && due.balance == null ? <Alert tone="info">{a("feeNotSetHelp")}</Alert> : null}
      {due && due.balance === 0 ? <Alert tone="info">{d("alreadyPaid")}</Alert> : null}
      {payable ? (
        <p className="text-sm font-medium">
          {due.registered ? d("registeredDue") : d("newDue")}: <bdi dir="ltr">{money(due.balance!)}</bdi>
        </p>
      ) : null}
      <div className="grid gap-3 md:grid-cols-3">
        <PaymentKindMenu value={kind} onChange={setKind} />
        <TextInput
          key={`${key}-${kind}-${due?.balance ?? ""}`}
          name="amount_lyd"
          id="direct-amount"
          type="number"
          min={0.01}
          max={payable ? due.balance! : undefined}
          step="0.01"
          dir="ltr"
          required
          label={t("amount")}
          hint={kind === "partial" ? d("partialHint") : d("fullHint")}
          readOnly={kind !== "partial"}
          defaultValue={kind === "full" && payable ? due.balance! : ""}
        />
        <SelectInput
          name="method"
          id="direct-method"
          label={t("method")}
          defaultValue="cash"
          options={PAY_METHODS.map((v) => ({ value: v, label: m(v) }))}
        />
        <TextInput
          name="paid_on"
          id="direct-date"
          type="date"
          label={t("paidOn")}
          dir="ltr"
          required
          max={today}
          defaultValue={today}
        />
        <TextInput
          name="reference"
          id="direct-ref"
          label={t("reference")}
          hint={d("referenceHint")}
          dir="ltr"
          maxLength={120}
        />
      </div>
      <TextInput name="note" id="direct-note" label={t("paymentNote")} maxLength={1000} />
      <p className="text-sm text-muted">{d("confirmNote")}</p>
      <div>
        <Button type="submit" disabled={!payable}>
          {a("recordAndIssue")}
        </Button>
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
          defaultValue={PAY_METHODS.find((v) => v === defaults.method) ?? "cash"}
          options={PAY_METHODS.map((v) => ({ value: v, label: m(v) }))}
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

/** Equal installments for one enrollment: how many, the first due date and the days between them. */
export function InstallmentPlanForm({ enrollmentId, today }: { enrollmentId: string; today: string }) {
  const t = useTranslations("Registrar.installments");
  const id = enrollmentId;
  return (
    <ActionForm action={setInstallmentPlan}>
      <input type="hidden" name="enrollment_id" value={id} />
      <div className="grid gap-3 md:grid-cols-3">
        <TextInput
          name="count"
          id={`ic-${id}`}
          type="number"
          min={1}
          max={24}
          step="1"
          dir="ltr"
          required
          label={t("count")}
          defaultValue={2}
        />
        <TextInput
          name="first_due"
          id={`fd-${id}`}
          type="date"
          dir="ltr"
          required
          label={t("firstDue")}
          defaultValue={today}
        />
        <TextInput
          name="interval_days"
          id={`iv-${id}`}
          type="number"
          min={1}
          max={366}
          step="1"
          dir="ltr"
          required
          label={t("interval")}
          defaultValue={30}
        />
      </div>
      <p className="text-sm text-muted">{t("planNote")}</p>
      <div>
        <Button type="submit">{t("save")}</Button>
      </div>
    </ActionForm>
  );
}
