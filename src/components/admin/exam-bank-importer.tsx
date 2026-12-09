"use client";

import { useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/admin/status-pill";
import { addExamQuestions } from "@/lib/exams/admin-actions";
import {
  EMPTY_FILTER,
  distinct,
  examTotals,
  filterBank,
  isAddable,
  type BankFilter,
  type BankItem,
} from "@/lib/exams/bank-picker";

const control =
  "min-h-11 w-full rounded-lg border border-line bg-white px-3 text-sm focus:border-brand focus:outline-none";

/**
 * Adds questions from the question bank to an exam, answers included. Lists
 * approved questions and drafts; drafts that are complete are approved on add.
 */
export function BankQuestionImporter({
  examId,
  questions,
  inExam,
  perAttempt,
  exams = [],
}: {
  examId: string;
  questions: BankItem[];
  inExam: number;
  perAttempt: number | null;
  /** Other exams that hold questions, to copy from. */
  exams?: { id: string; title: string }[];
}) {
  const t = useTranslations("Exams.bankImport");
  const d = useTranslations("Exams.difficulty");
  const [filter, setFilter] = useState<BankFilter>(EMPTY_FILTER);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [approve, setApprove] = useState(true);

  const certs = useMemo(() => distinct(questions, "certification"), [questions]);
  const domains = useMemo(() => distinct(questions, "domain"), [questions]);
  const levels = useMemo(() => distinct(questions, "difficulty"), [questions]);
  const topics = useMemo(() => distinct(questions, "topic"), [questions]);
  const days = useMemo(() => distinct(questions, "addedOn").reverse(), [questions]);
  const format = useFormatter();
  const shown = useMemo(() => filterBank(questions, filter), [questions, filter]);
  const usable = (q: BankItem) => isAddable(q) && (q.status === "approved" || approve);
  const shownUsable = shown.filter(usable);
  const allShownTicked = shownUsable.length > 0 && shownUsable.every((q) => selected.has(q.id));
  const picked = questions.filter((q) => selected.has(q.id) && usable(q));
  const pendingPicked = picked.filter((q) => q.status !== "approved").length;
  const totals = examTotals(inExam, picked.length, perAttempt);
  const pendingCount = questions.filter((q) => q.status !== "approved").length;

  const set = (patch: Partial<BankFilter>) => setFilter((f) => ({ ...f, ...patch }));
  const toggle = (id: string, on: boolean) =>
    setSelected((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  const toggleShown = (on: boolean) =>
    setSelected((s) => {
      const n = new Set(s);
      for (const q of shownUsable) {
        if (on) n.add(q.id);
        else n.delete(q.id);
      }
      return n;
    });

  return (
    <ActionForm action={addExamQuestions} successMessage={t("added")}>
      <input type="hidden" name="exam_id" value={examId} />
      {approve ? <input type="hidden" name="approve" value="true" /> : null}
      {picked.map((q) => (
        <input key={q.id} type="hidden" name="question_ids" value={q.id} />
      ))}

      <div className="flex flex-col gap-1">
        <h3 className="font-bold text-brand">{t("title")}</h3>
        <p className="text-sm text-muted">{t("intro")}</p>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <label className="flex flex-col gap-1 text-sm md:col-span-2">
          <span className="font-semibold">{t("search")}</span>
          <input
            type="search"
            className={control}
            value={filter.search}
            onChange={(e) => set({ search: e.target.value })}
            placeholder={t("searchPlaceholder")}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">{t("status")}</span>
          <select
            className={control}
            value={filter.status}
            onChange={(e) => set({ status: e.target.value as BankFilter["status"] })}
          >
            <option value="all">{t("statusAll")}</option>
            <option value="approved">{t("statusApproved")}</option>
            <option value="pending">{t("statusPending")}</option>
          </select>
        </label>
        {certs.length > 0 ? (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-semibold">{t("certification")}</span>
            <select
              className={control}
              value={filter.certification}
              onChange={(e) => set({ certification: e.target.value })}
            >
              <option value="">{t("any")}</option>
              {certs.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {domains.length > 0 ? (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-semibold">{t("domain")}</span>
            <select
              className={control}
              value={filter.domain}
              onChange={(e) => set({ domain: e.target.value })}
            >
              <option value="">{t("any")}</option>
              {domains.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {levels.length > 0 ? (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-semibold">{t("difficulty")}</span>
            <select
              className={control}
              value={filter.difficulty}
              onChange={(e) => set({ difficulty: e.target.value })}
            >
              <option value="">{t("any")}</option>
              {levels.map((c) => (
                <option key={c} value={c}>
                  {d.has(c) ? d(c as "easy") : c}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {topics.length > 0 ? (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-semibold">{t("topic")}</span>
            <select className={control} value={filter.topic} onChange={(e) => set({ topic: e.target.value })}>
              <option value="">{t("any")}</option>
              {topics.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {exams.length > 0 ? (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-semibold">{t("fromExam")}</span>
            <select className={control} value={filter.exam} onChange={(e) => set({ exam: e.target.value })}>
              <option value="">{t("anyExam")}</option>
              {exams.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {days.length > 1 ? (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-semibold">{t("addedOn")}</span>
            <select
              className={control}
              value={filter.addedOn}
              onChange={(e) => set({ addedOn: e.target.value })}
            >
              <option value="">{t("any")}</option>
              {days.map((day) => (
                <option key={day} value={day}>
                  {`${format.dateTime(new Date(`${day}T12:00:00Z`), { dateStyle: "medium" })} (${questions.filter((q) => q.addedOn === day).length})`}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      {pendingCount > 0 ? (
        <label className="flex min-h-11 items-start gap-3 rounded-lg bg-brand-light px-3 py-2 text-sm">
          <input
            type="checkbox"
            checked={approve}
            onChange={(e) => setApprove(e.target.checked)}
            className="mt-0.5 size-5 accent-brand"
          />
          <span>
            <span className="font-semibold">{t("approveOnAdd", { count: pendingCount })}</span>
            <br />
            <span className="text-muted">{t("approveHint")}</span>
          </span>
        </label>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <label className="flex min-h-11 items-center gap-3 font-semibold">
          <input
            type="checkbox"
            checked={allShownTicked}
            disabled={shownUsable.length === 0}
            onChange={(e) => toggleShown(e.target.checked)}
            className="size-5 accent-brand"
          />
          {t("selectAllShown", { count: shownUsable.length })}
        </label>
        <span className="text-muted">{t("shownOf", { shown: shown.length, total: questions.length })}</span>
      </div>

      <ul className="flex max-h-[32rem] flex-col gap-1 overflow-y-auto rounded-lg border border-line p-2">
        {shown.length === 0 ? <li className="p-3 text-sm text-muted">{t("noMatch")}</li> : null}
        {shown.map((q) => {
          const ok = usable(q);
          return (
            <li key={q.id} className="rounded px-2 py-1.5 hover:bg-[#F7F8FC]">
              <div className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  aria-label={q.stem}
                  checked={ok && selected.has(q.id)}
                  disabled={!ok}
                  onChange={(e) => toggle(q.id, e.target.checked)}
                  className="mt-1 size-5 shrink-0 accent-brand"
                />
                <details className="min-w-0 flex-1">
                  <summary className="cursor-pointer list-none">
                    <span className="block" dir="auto">
                      {q.stem}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                      <StatusPill status={q.status} />
                      {[q.certification, q.domain, q.topic].filter(Boolean).join(" · ")}
                      <span>{t("answersCount", { count: q.answers.length })}</span>
                      {!isAddable(q) ? <span className="text-danger">{t("incomplete")}</span> : null}
                      {!q.explanation ? (
                        <span className="text-gold-text">{t("noExplanationShort")}</span>
                      ) : null}
                      <span className="text-brand underline">{t("preview")}</span>
                    </span>
                  </summary>
                  <ol dir="auto" className="mt-2 flex list-[upper-alpha] flex-col gap-1 ps-6">
                    {q.answers.map((a, i) => (
                      <li key={i} className={a.correct ? "font-semibold text-[#0F8B8D]" : ""}>
                        {a.label}
                        {a.correct ? ` ✓ ${t("correct")}` : ""}
                      </li>
                    ))}
                  </ol>
                  {q.explanation ? (
                    <p dir="auto" className="mt-2 rounded-lg bg-canvas p-2 text-sm">
                      <span className="font-semibold">{t("explanation")}: </span>
                      {q.explanation}
                    </p>
                  ) : (
                    <p className="mt-2 text-xs text-gold-text">{t("noExplanation")}</p>
                  )}
                </details>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={picked.length === 0}>
          {t("addButton", { count: picked.length })}
        </Button>
        <span className="text-sm text-muted">
          {totals.target !== null
            ? t("totalsTarget", { after: totals.after, target: totals.target })
            : t("totals", { after: totals.after })}
          {pendingPicked > 0 ? ` · ${t("willApprove", { count: pendingPicked })}` : ""}
        </span>
        {totals.target !== null && totals.short > 0 ? (
          <span className="text-sm text-[#8A6516]">{t("short", { short: totals.short })}</span>
        ) : null}
      </div>
    </ActionForm>
  );
}
