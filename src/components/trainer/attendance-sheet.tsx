"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { ActionForm, useFieldError } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { saveAttendance } from "@/lib/trainer/actions";
import { ATTENDANCE_STATUSES, type AttendanceStatus } from "@/lib/validation/trainer";

export type SheetRow = {
  enrollmentId: string;
  name: string;
  status: AttendanceStatus | null;
  note: string | null;
};

const TONE: Record<AttendanceStatus, string> = {
  present: "peer-checked:border-teal peer-checked:bg-teal-light peer-checked:text-[#0B6466]",
  late: "peer-checked:border-gold peer-checked:bg-gold-light peer-checked:text-gold-text",
  absent: "peer-checked:border-danger peer-checked:bg-danger-light peer-checked:text-danger",
  excused: "peer-checked:border-brand-2 peer-checked:bg-brand-light peer-checked:text-brand",
};

function NoteInput({ row, label }: { row: SheetRow; label: string }) {
  const name = `note:${row.enrollmentId}`;
  const error = useFieldError(name);
  return (
    <div className="flex flex-col gap-1">
      <input
        name={name}
        defaultValue={row.note ?? ""}
        maxLength={500}
        aria-label={label}
        placeholder={label}
        aria-invalid={error ? true : undefined}
        className="min-h-10 w-full rounded-lg border border-line bg-white px-3 text-sm"
      />
      {error ? <span className="text-xs text-danger">{error}</span> : null}
    </div>
  );
}

export function AttendanceSheet({ sessionId, rows }: { sessionId: string; rows: SheetRow[] }) {
  const t = useTranslations("Trainer.attendance");
  const ref = useRef<HTMLDivElement>(null);

  function markAllPresent() {
    ref.current?.querySelectorAll<HTMLInputElement>('input[type="radio"][value="present"]').forEach((el) => {
      const group = ref.current?.querySelectorAll<HTMLInputElement>(`input[name="${el.name}"]:checked`);
      if (!group || group.length === 0) el.checked = true;
    });
  }

  return (
    <ActionForm action={saveAttendance} successMessage={t("saved")}>
      <input type="hidden" name="session_id" value={sessionId} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">{t("hint")}</p>
        <Button variant="secondary" onClick={markAllPresent} className="min-h-9 px-3 text-sm">
          {t("markRestPresent")}
        </Button>
      </div>
      <div ref={ref} className="flex flex-col divide-y divide-line rounded-xl border border-line bg-white">
        {rows.map((row) => (
          <fieldset key={row.enrollmentId} className="flex flex-col gap-2 p-3 md:flex-row md:items-center">
            <legend className="sr-only">{row.name}</legend>
            <span aria-hidden className="font-semibold md:w-48 md:shrink-0">
              {row.name}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ATTENDANCE_STATUSES.map((s) => (
                <label key={s} className="cursor-pointer">
                  <input
                    type="radio"
                    name={`status:${row.enrollmentId}`}
                    value={s}
                    defaultChecked={row.status === s}
                    className="peer sr-only"
                  />
                  <span
                    className={`inline-flex min-h-9 items-center rounded-full border border-line px-3 text-sm peer-focus-visible:outline-2 peer-focus-visible:outline-brand ${TONE[s]}`}
                  >
                    {t(`status.${s}`)}
                  </span>
                </label>
              ))}
            </div>
            <div className="md:flex-1">
              <NoteInput row={row} label={t("note")} />
            </div>
          </fieldset>
        ))}
      </div>
      <Button type="submit" className="self-start">
        {t("save")}
      </Button>
    </ActionForm>
  );
}
