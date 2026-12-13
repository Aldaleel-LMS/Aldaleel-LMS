"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { QuestionAssist, type AssistItem } from "@/components/admin/question-assist";
import {
  addExamQuestions,
  bulkQuestions,
  removeExamQuestions,
  transferExamQuestions,
} from "@/lib/exams/admin-actions";
import { trainerDeleteQuestions } from "@/lib/trainer/actions";
import type { FormState } from "@/lib/forms";

type Row = { id: string; cells: React.ReactNode[] };
type Op = "approve" | "archive" | "delete" | "addToExam";

const box = "size-5 accent-brand";

/** Ticks kept per list while the reader moves between its pages (until a full reload). */
const remembered = new Map<string, Set<string>>();

/**
 * `ids` are the rows on screen; `everyId` also covers the other pages of the
 * list, and `scope` names the list so its ticks survive a page change.
 */
function useSelection(ids: string[], everyId: string[] = ids, scope?: string) {
  const [picked, setState] = useState<Set<string>>(() => (scope && remembered.get(scope)) || new Set());
  const setPicked = (next: (s: Set<string>) => Set<string>) =>
    setState((s) => {
      const n = next(s);
      if (scope) remembered.set(scope, n);
      return n;
    });
  // Only ids still in the list count (deleted rows drop out by themselves).
  const selected = everyId.filter((id) => picked.has(id));
  const onPage = ids.filter((id) => picked.has(id)).length;
  const all = ids.length > 0 && onPage === ids.length;
  const every = everyId.length > 0 && selected.length === everyId.length;
  const set = (list: string[], on: boolean) =>
    setPicked((s) => {
      const n = new Set(s);
      for (const id of list) {
        if (on) n.add(id);
        else n.delete(id);
      }
      return n;
    });
  const toggle = (id: string, on: boolean) => set([id], on);
  const toggleAll = (on: boolean) => set(ids, on);
  const toggleEvery = (on: boolean) => setPicked(() => new Set(on ? everyId : []));
  const pickOnly = (only: string[]) => setPicked(() => new Set(only));
  return {
    selected,
    all,
    some: onPage > 0 && !all,
    every,
    someEvery: selected.length > 0 && !every,
    toggle,
    toggleAll,
    toggleEvery,
    pickOnly,
  };
}

function HeaderBox({
  all,
  some,
  onChange,
  label,
}: {
  all: boolean;
  some: boolean;
  onChange: (on: boolean) => void;
  label: string;
}) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      className={box}
      checked={all}
      ref={(el) => {
        if (el) el.indeterminate = some;
      }}
      onChange={(e) => onChange(e.target.checked)}
    />
  );
}

/** Two-step button: the first click asks, the second (a real submit) acts. */
function ConfirmBar({
  ops,
  count,
  confirming,
  setConfirming,
  exam = "",
}: {
  ops: Op[];
  count: number;
  confirming: Op | null;
  setConfirming: (op: Op | null) => void;
  exam?: string;
}) {
  const t = useTranslations("Exams.bulk");
  if (confirming) {
    return (
      <div
        role="alertdialog"
        aria-live="polite"
        className={`flex flex-wrap items-center gap-3 rounded-lg px-3 py-2 text-sm ${
          confirming === "delete" ? "bg-danger-light" : "bg-brand-light"
        }`}
      >
        <span className="font-semibold">{t(`confirm.${confirming}`, { count, exam })}</span>
        <Button
          type="submit"
          name="op"
          value={confirming}
          className={confirming === "delete" ? "bg-danger hover:bg-danger" : ""}
        >
          {t(`yes.${confirming}`, { count })}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setConfirming(null)}>
          {t("cancel")}
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted">{t("selected", { count })}</span>
      {ops.map((op) => (
        <Button
          key={op}
          type="button"
          variant={op === "delete" ? "ghost" : "secondary"}
          disabled={count === 0}
          className={op === "delete" ? "text-danger hover:bg-danger-light" : ""}
          onClick={() => setConfirming(op)}
        >
          {t(`op.${op}`)}
        </Button>
      ))}
    </div>
  );
}

/**
 * The question bank list with checkboxes and bulk actions. Staff can approve,
 * archive and delete; trainers can delete their own drafts.
 */
export function QuestionBulkTable({
  mode,
  head,
  rows,
  exams = [],
  defaultExam = "",
  assist,
  everyId,
  scope,
}: {
  mode: "admin" | "trainer";
  head: string[];
  rows: Row[];
  /** Exams the ticked questions can be added to (admin). */
  exams?: { id: string; title: string }[];
  defaultExam?: string;
  /** Translation and explanation requests for the ticked questions (admin). */
  assist?: AssistItem[];
  /** Every question of a paged list, not only the rows shown. */
  everyId?: string[];
  scope?: string;
}) {
  const t = useTranslations("Exams.bulk");
  const ta = useTranslations("Exams.assist");
  const sel = useSelection(
    rows.map((r) => r.id),
    everyId,
    scope,
  );
  const [confirming, setConfirming] = useState<Op | null>(null);
  const [examId, setExamId] = useState(exams.some((e) => e.id === defaultExam) ? defaultExam : "");
  const [lastOp, setLastOp] = useState<Op | null>(null);
  const ops: Op[] = mode === "admin" ? ["approve", "archive", "delete"] : ["delete"];
  const action = async (prev: FormState, fd: FormData) => {
    const op = fd.get("op") as Op;
    setLastOp(op);
    const res =
      op === "addToExam"
        ? await addExamQuestions(prev, fd)
        : mode === "admin"
          ? await bulkQuestions(prev, fd)
          : await trainerDeleteQuestions(prev, fd);
    setConfirming(null);
    return res;
  };
  const examTitle = exams.find((e) => e.id === examId)?.title ?? "";
  const message = (s: FormState) => {
    const c = s.counts ?? {};
    const parts = [
      lastOp === "addToExam"
        ? t("addedToExam", { count: c.done ?? 0, exam: examTitle })
        : t("done", { count: c.done ?? 0 }),
    ];
    if (c.locked) parts.push(t(mode === "admin" ? "skippedLocked" : "skippedTrainer", { count: c.locked }));
    if (c.incomplete) parts.push(t("skippedIncomplete", { count: c.incomplete }));
    if (c.unchanged) parts.push(t("skippedUnchanged", { count: c.unchanged }));
    return parts.join(" ");
  };

  return (
    <div className="flex flex-col gap-3">
      {assist ? (
        // Outside the bulk form: each draft below is a form of its own.
        <>
          <div className="flex flex-wrap gap-2">
            {(["translate", "explain"] as const).map((kind) => (
              <Button
                key={kind}
                variant="ghost"
                className="min-h-9 px-3 text-sm"
                onClick={() => sel.pickOnly(assist.filter((q) => q[kind]).map((q) => q.id))}
              >
                {ta(`pick.${kind}`, { count: assist.filter((q) => q[kind]).length })}
              </Button>
            ))}
          </div>
          <QuestionAssist questions={assist} selected={sel.selected} />
        </>
      ) : null}
    <ActionForm action={action} successMessage={message}>
      {sel.selected.map((id) => (
        <input key={id} type="hidden" name="question_ids" value={id} />
      ))}
      {mode === "admin" && exams.length > 0 ? (
        <div className="flex flex-wrap items-end gap-2 rounded-lg border border-line bg-white p-3 text-sm">
          <input type="hidden" name="approve" value="true" />
          <label className="flex min-w-60 flex-col gap-1">
            <span className="font-semibold">{t("toExam")}</span>
            <select
              name="exam_id"
              value={examId}
              onChange={(e) => setExamId(e.target.value)}
              className="min-h-11 rounded-lg border border-line bg-white px-3"
            >
              <option value="">{t("chooseExam")}</option>
              {exams.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </select>
          </label>
          <Button
            type="button"
            variant="secondary"
            disabled={!examId || sel.selected.length === 0}
            onClick={() => setConfirming("addToExam")}
          >
            {t("op.addToExam")}
          </Button>
        </div>
      ) : null}
      <ConfirmBar
        ops={ops}
        count={sel.selected.length}
        confirming={confirming}
        setConfirming={setConfirming}
        exam={examTitle}
      />
      <p className="text-xs text-muted">{t(mode === "admin" ? "rulesAdmin" : "rulesTrainer")}</p>
      {everyId && everyId.length > rows.length ? (
        <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
          <HeaderBox
            all={sel.every}
            some={sel.someEvery}
            onChange={sel.toggleEvery}
            label={t("selectAllPages", { count: everyId.length })}
          />
          {t("selectAllPages", { count: everyId.length })}
        </label>
      ) : null}
      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full min-w-[36rem] border-collapse text-sm">
          <thead>
            <tr className="text-muted">
              <th className="w-12 border-b border-line px-4 py-3 text-start">
                <HeaderBox all={sel.all} some={sel.some} onChange={sel.toggleAll} label={t("selectAll")} />
              </th>
              {head.map((h) => (
                <th key={h} className="border-b border-line px-4 py-3 text-start font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className={sel.selected.includes(r.id) ? "bg-brand-light/50" : undefined}>
                <td className="px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label={t("selectRow")}
                    className={box}
                    checked={sel.selected.includes(r.id)}
                    onChange={(e) => sel.toggle(r.id, e.target.checked)}
                  />
                </td>
                {r.cells.map((c, i) => (
                  <td key={i} className={`px-4 py-3 ${i === 0 ? "max-w-md" : ""}`}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ActionForm>
    </div>
  );
}

/** The exam's question list with checkboxes to remove several at once. */
export function ExamQuestionList({
  examId,
  rows,
  targets = [],
}: {
  examId: string;
  rows: { id: string; content: React.ReactNode; remove: React.ReactNode }[];
  /** Other exams the ticked questions can be copied or moved to. */
  targets?: { id: string; title: string }[];
}) {
  const t = useTranslations("Exams.bulk");
  const sel = useSelection(rows.map((r) => r.id));
  const [confirming, setConfirming] = useState(false);
  const action = async (prev: FormState, fd: FormData) => {
    const res = await removeExamQuestions(prev, fd);
    setConfirming(false);
    return res;
  };
  return (
    <div className="flex flex-col gap-2">
      <ActionForm action={action} successMessage={(s) => t("removed", { count: s.counts?.done ?? 0 })}>
        <input type="hidden" name="exam_id" value={examId} />
        {sel.selected.map((id) => (
          <input key={id} type="hidden" name="question_ids" value={id} />
        ))}
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label className="flex min-h-11 items-center gap-3 font-semibold">
            <HeaderBox all={sel.all} some={sel.some} onChange={sel.toggleAll} label={t("selectAll")} />
            {t("selectAllCount", { count: rows.length })}
          </label>
          {confirming ? (
            <span
              role="alertdialog"
              className="flex flex-wrap items-center gap-2 rounded-lg bg-danger-light px-3 py-1"
            >
              <span className="font-semibold">{t("confirm.remove", { count: sel.selected.length })}</span>
              <Button type="submit" className="bg-danger hover:bg-danger">
                {t("yes.remove", { count: sel.selected.length })}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>
                {t("cancel")}
              </Button>
            </span>
          ) : (
            <Button
              type="button"
              variant="ghost"
              disabled={sel.selected.length === 0}
              className="text-danger hover:bg-danger-light"
              onClick={() => setConfirming(true)}
            >
              {t("removeSelected", { count: sel.selected.length })}
            </Button>
          )}
        </div>
      </ActionForm>
      {targets.length > 0 ? (
        <TransferPanel examId={examId} selected={sel.selected} targets={targets} />
      ) : null}
      <ol className="flex flex-col divide-y divide-line text-sm">
        {rows.map((r, i) => (
          <li key={r.id} className="flex items-center justify-between gap-2 py-1.5">
            <span className="flex min-w-0 items-start gap-3">
              <input
                type="checkbox"
                aria-label={t("selectRow")}
                className={`${box} mt-0.5 shrink-0`}
                checked={sel.selected.includes(r.id)}
                onChange={(e) => sel.toggle(r.id, e.target.checked)}
              />
              <span className="font-latin text-muted">{i + 1}.</span>
              {r.content}
            </span>
            {r.remove}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Copies or moves the ticked exam questions to one or more other exams. */
function TransferPanel({
  examId,
  selected,
  targets,
}: {
  examId: string;
  selected: string[];
  targets: { id: string; title: string }[];
}) {
  const t = useTranslations("Exams.transfer");
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState<"copy" | "move">("copy");
  const [confirming, setConfirming] = useState(false);
  const picked = targets.filter((x) => chosen.has(x.id));
  const action = async (prev: FormState, fd: FormData) => {
    const res = await transferExamQuestions(prev, fd);
    setConfirming(false);
    return res;
  };
  const message = (s: FormState) => {
    const c = s.counts ?? {};
    const parts = [t("added", { count: c.added ?? 0, targets: c.targets ?? 0 })];
    if (c.duplicates) parts.push(t("duplicates", { count: c.duplicates }));
    if (c.skipped) parts.push(t("skipped", { count: c.skipped }));
    if (c.removed) parts.push(t("removedFromSource", { count: c.removed }));
    return parts.join(" ");
  };
  return (
    <details className="rounded-lg border border-line bg-white p-3 text-sm">
      <summary className="cursor-pointer font-semibold text-brand">
        {t("title", { count: selected.length })}
      </summary>
      <ActionForm action={action} successMessage={message} className="mt-3">
        <input type="hidden" name="exam_id" value={examId} />
        <input type="hidden" name="mode" value={mode} />
        {selected.map((id) => (
          <input key={id} type="hidden" name="question_ids" value={id} />
        ))}
        {picked.map((x) => (
          <input key={x.id} type="hidden" name="target_ids" value={x.id} />
        ))}
        <p className="text-muted">{t("intro")}</p>
        <fieldset className="flex max-h-56 flex-col gap-1 overflow-y-auto rounded-lg border border-line p-2">
          <legend className="px-1 font-semibold">{t("targets")}</legend>
          {targets.map((x) => (
            <label key={x.id} className="flex min-h-10 items-center gap-3 px-1">
              <input
                type="checkbox"
                className={box}
                checked={chosen.has(x.id)}
                onChange={(e) =>
                  setChosen((s) => {
                    const n = new Set(s);
                    if (e.target.checked) n.add(x.id);
                    else n.delete(x.id);
                    return n;
                  })
                }
              />
              {x.title}
            </label>
          ))}
        </fieldset>
        <div className="flex flex-wrap gap-4" role="radiogroup" aria-label={t("mode")}>
          {(["copy", "move"] as const).map((m) => (
            <label key={m} className="flex min-h-10 items-center gap-2">
              <input
                type="radio"
                className="size-5 accent-brand"
                checked={mode === m}
                onChange={() => setMode(m)}
              />
              <span>
                <span className="font-semibold">{t(`modes.${m}`)}</span>{" "}
                <span className="text-muted">{t(`modeHints.${m}`)}</span>
              </span>
            </label>
          ))}
        </div>
        {confirming ? (
          <div
            role="alertdialog"
            className="flex flex-wrap items-center gap-3 rounded-lg bg-brand-light px-3 py-2"
          >
            <span className="font-semibold">
              {t(`confirm.${mode}`, {
                count: selected.length,
                targets: picked.map((x) => x.title).join("، "),
              })}
            </span>
            <Button type="submit">{t(`yes.${mode}`)}</Button>
            <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>
              {t("cancel")}
            </Button>
          </div>
        ) : (
          <Button
            type="button"
            className="self-start"
            disabled={selected.length === 0 || picked.length === 0}
            onClick={() => setConfirming(true)}
          >
            {t(`button.${mode}`, { count: selected.length, targets: picked.length })}
          </Button>
        )}
        {selected.length === 0 ? <p className="text-xs text-muted">{t("tickFirst")}</p> : null}
      </ActionForm>
    </details>
  );
}
