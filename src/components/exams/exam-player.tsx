"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { saveResponse, submitAttempt } from "@/lib/exams/actions";
import { formatClock, remainingMs } from "@/lib/exams/timer";
import { Button } from "@/components/ui/button";
import { AnswerInput, isPairs } from "@/components/exams/answer-input";
import { Calculator } from "@/components/exams/calculator";
import { Whiteboard } from "@/components/exams/whiteboard";
import { usePlatform } from "@/lib/site/platform";
import { ExamPicture } from "@/components/exams/exam-picture";

export type PlayerQuestion = {
  id: string;
  type: string;
  stem: string;
  scenario: string | null;
  image: string | null;
  choose: number;
  answers: { id: string; label: string; area: number[] | null }[];
  targets: { value: string; label: string }[];
  matches: Record<string, string>;
  selected: string[];
  flagged: boolean;
};

type SaveState = "idle" | "saving" | "saved" | "error";

const isAnswered = (q: PlayerQuestion) => q.selected.length > 0 || Object.keys(q.matches).length > 0;

/**
 * One question per screen, a server-set deadline, an answer saved as soon as it
 * changes, a question map and a confirmation step before submitting. Correct
 * answers never reach this component; grading happens in the database.
 */
export function ExamPlayer({
  attemptId,
  title,
  questions: initial,
  deadline,
  serverNow,
  minutes,
}: {
  attemptId: string;
  title: string;
  questions: PlayerQuestion[];
  deadline: string | null;
  serverNow: string;
  minutes: number | null;
}) {
  const t = useTranslations("ExamPlayer");
  const locale = useLocale();
  const { control, isOn } = usePlatform();
  const warnMinutes = Number(control("exam.warn_minutes"));
  const tools = (["calculator", "whiteboard"] as const).filter((x) => isOn(`exam.${x}`));
  const [questions, setQuestions] = useState(initial);
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      initial.findIndex((q) => !isAnswered(q)),
    ),
  );
  const [save, setSave] = useState<SaveState>("idle");
  const [confirming, setConfirming] = useState(false);
  const [tool, setTool] = useState<"calculator" | "whiteboard" | null>(null);
  const [submitting, startSubmit] = useTransition();
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Difference between the server clock and this device, so a wrong device clock
  // can't add time. Measured once, on load.
  const skew = useRef<number | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const pending = useRef(new Map<string, PlayerQuestion>());
  const submitted = useRef(false);

  const q = questions[index];
  const answered = questions.filter(isAnswered).length;
  const flagged = questions.filter((x) => x.flagged).length;

  const [timeUp, setTimeUp] = useState(false);
  const resultUrl = `/${locale}/learn/exams/result?attemptId=${attemptId}`;

  const doSubmit = useCallback(() => {
    if (submitted.current) return;
    submitted.current = true;
    startSubmit(async () => {
      const res = await submitAttempt(attemptId, locale);
      // A successful submit redirects; we only get here on failure.
      if (res && !res.ok) {
        submitted.current = false;
        setSubmitError(res.error);
      }
    });
  }, [attemptId, locale]);

  // Time is up: submit, and if that hasn't moved us to the result within a few
  // seconds (lost connection, failed request), load the result page directly.
  // The server grades an expired attempt whenever it is read, so the result is
  // the same either way.
  const autoSubmit = useCallback(() => {
    setTimeUp(true);
    doSubmit();
  }, [doSubmit]);

  useEffect(() => {
    if (!timeUp) return;
    // A full page load on purpose: it works even when client navigation is stuck.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    const id = setTimeout(() => window.location.assign(resultUrl), 8000);
    return () => clearTimeout(id);
  }, [timeUp, resultUrl]);

  const flush = useCallback(async () => {
    const items = [...pending.current.values()];
    if (items.length === 0) return;
    setSave("saving");
    let failed = false;
    for (const item of items) {
      const res = await saveResponse({
        attemptId,
        questionId: item.id,
        selected: item.selected,
        matches: isPairs(item) ? item.matches : undefined,
        flagged: item.flagged,
      });
      if (res.ok) {
        if (pending.current.get(item.id) === item) pending.current.delete(item.id);
      } else if (res.error === "attemptClosed") {
        // Time ran out on the server: show the result.
        autoSubmit();
        return;
      } else {
        failed = true;
      }
    }
    setSave(failed ? "error" : "saved");
  }, [attemptId, autoSubmit]);

  const update = (next: PlayerQuestion) => {
    setQuestions((all) => all.map((x) => (x.id === next.id ? next : x)));
    pending.current.set(next.id, next);
    void flush();
  };

  // Retry unsaved answers every few seconds (slow or dropped connections).
  useEffect(() => {
    const id = setInterval(() => {
      if (pending.current.size > 0) void flush();
    }, 5000);
    return () => clearInterval(id);
  }, [flush]);

  // Countdown; submits by itself at zero. Also re-checks the moment the tab comes
  // back to the front, because browsers slow or pause timers in background tabs.
  useEffect(() => {
    if (!deadline) return;
    if (skew.current === null) skew.current = Date.parse(serverNow) - Date.now();
    const tick = () => {
      const ms = remainingMs(deadline, Date.now() + (skew.current ?? 0));
      setLeft(ms);
      if (ms <= 0) autoSubmit();
    };
    tick();
    const id = setInterval(tick, 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [deadline, serverNow, autoSubmit]);

  // Warn before leaving with unsaved answers.
  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (pending.current.size > 0 && !submitted.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, []);

  const lowTime = left !== null && left <= warnMinutes * 60 * 1000;
  const saveLabel = useMemo(
    () => ({ idle: "", saving: t("saving"), saved: t("saved"), error: t("notSaved") })[save],
    [save, t],
  );

  if (!q) return null;
  const multi = q.choose > 1;

  return (
    <div className="flex flex-col gap-4">
      {/* Header: title, timer, save status */}
      <div className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <span className="flex flex-col">
          <span className="font-semibold text-brand">{title}</span>
          <span className="text-xs text-muted">{minutes ? t("duration", { count: minutes }) : t("noDuration")}</span>
        </span>
        <span className="flex items-center gap-3 text-sm">
          <span role="status" aria-live="polite" className={save === "error" ? "text-danger" : "text-muted"}>
            {saveLabel}
          </span>
          {left !== null ? (
            <span
              role="timer"
              aria-label={t("timeLeft")}
              className={`rounded-lg px-2.5 py-1 font-latin font-semibold tabular-nums ${
                lowTime ? "bg-danger-light text-danger" : "bg-brand-light text-brand-deep"
              }`}
            >
              ⏱ {formatClock(left)}
            </span>
          ) : null}
        </span>
      </div>
      <div className="flex flex-wrap gap-2 text-sm empty:hidden">
        {tools.map((name) => (
          <button
            key={name}
            type="button"
            aria-expanded={tool === name}
            onClick={() => setTool(tool === name ? null : name)}
            className={`min-h-11 rounded-lg border px-3 ${
              tool === name ? "border-brand bg-brand-light text-brand-deep" : "border-line bg-white text-brand"
            }`}
          >
            {name === "calculator" ? "🧮" : "📝"} {t(name)}
          </button>
        ))}
      </div>
      <div hidden={tool !== "calculator"} className="rounded-xl border border-line bg-white p-4">
        <Calculator />
      </div>
      <div hidden={tool !== "whiteboard"} className="rounded-xl border border-line bg-white p-4">
        <Whiteboard />
      </div>
      {lowTime && left !== null && left > 0 ? (
        <p role="alert" className="text-sm text-danger">
          {t("lowTime", { count: warnMinutes })}
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
        {/* Question */}
        <section
          aria-labelledby="q-stem"
          className="exam-text flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-white p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
            <span>{isOn("exam.numbers") ? t("questionOf", { n: index + 1, total: questions.length }) : null}</span>
            <button
              type="button"
              aria-pressed={q.flagged}
              onClick={() => update({ ...q, flagged: !q.flagged })}
              className={`min-h-11 rounded-lg border px-3 ${
                q.flagged ? "border-gold bg-gold-light text-gold-text" : "border-line text-brand"
              }`}
            >
              ⚑ {q.flagged ? t("flagged") : t("flag")}
            </button>
          </div>
          {q.scenario ? (
            <p className="whitespace-pre-line rounded-lg bg-canvas p-4 exam-answer">{q.scenario}</p>
          ) : null}
          <p id="q-stem" className="exam-question whitespace-pre-line">
            {q.stem}
          </p>
          {q.image && q.type !== "point_click" ? <ExamPicture path={q.image} alt={t("picture")} /> : null}
          {multi && !isPairs(q) ? (
            <p className="text-sm font-semibold text-brand">{t("chooseN", { count: q.choose })}</p>
          ) : null}
          <AnswerInput key={q.id} q={q} letters={control("exam.letters")} onChange={(change) => update({ ...q, ...change })} />
          <div className="flex flex-wrap justify-between gap-2 pt-2">
            <Button variant="ghost" disabled={index === 0} onClick={() => setIndex(index - 1)}>
              {t("prev")}
            </Button>
            {index < questions.length - 1 ? (
              <Button variant="secondary" onClick={() => setIndex(index + 1)}>
                {t("next")}
              </Button>
            ) : (
              <Button onClick={() => setConfirming(true)}>{t("finish")}</Button>
            )}
          </div>
        </section>

        {/* Question map */}
        <aside className="flex flex-col gap-3 lg:self-start">
          <h2 className="text-sm font-semibold text-brand">{t("map")}</h2>
          <ol className="grid grid-cols-6 gap-1.5 sm:grid-cols-10 lg:grid-cols-5">
            {questions.map((x, i) => {
              const state = x.flagged ? "flagged" : isAnswered(x) ? "answered" : "empty";
              const symbol = x.flagged ? "⚑" : isAnswered(x) ? "●" : "○";
              return (
                <li key={x.id}>
                  <button
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-current={i === index ? "step" : undefined}
                    aria-label={t("mapItem", { n: i + 1, state: t(`state.${state}`) })}
                    className={`flex h-11 w-full flex-col items-center justify-center rounded-md border text-xs leading-tight ${
                      i === index ? "border-brand ring-2 ring-brand" : "border-line"
                    } ${state === "answered" ? "bg-brand-light" : state === "flagged" ? "bg-gold-light" : "bg-white"}`}
                  >
                    <span className="font-latin font-semibold">{i + 1}</span>
                    <span aria-hidden>{symbol}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="text-xs text-muted">
            ● {t("state.answered")} · ○ {t("state.empty")} · ⚑ {t("state.flagged")}
          </p>
          <p className="text-sm">{t("progress", { answered, total: questions.length })}</p>
          <Button variant="secondary" onClick={() => setConfirming(true)}>
            {t("finish")}
          </Button>
        </aside>
      </div>

      {timeUp ? (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="timeup-title"
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-xl bg-white p-6 text-center">
            <h2 id="timeup-title" className="text-lg font-bold text-brand">
              {t("timeUpTitle")}
            </h2>
            <p>{t("timeUpBody")}</p>
            <a href={resultUrl} className="text-sm">
              {t("timeUpLink")}
            </a>
          </div>
        </div>
      ) : null}

      {confirming && !timeUp ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          className="fixed inset-0 z-20 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="flex w-full max-w-md flex-col gap-4 rounded-xl bg-white p-6">
            <h2 id="confirm-title" className="text-lg font-bold text-brand">
              {t("confirmTitle")}
            </h2>
            <p>{t("confirmBody", { unanswered: questions.length - answered, flagged })}</p>
            {submitError ? (
              <p role="alert" className="text-sm text-danger">
                {t("submitFailed")}
              </p>
            ) : null}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={() => setConfirming(false)} disabled={submitting}>
                {t("keepGoing")}
              </Button>
              <Button
                onClick={async () => {
                  await flush();
                  doSubmit();
                }}
                disabled={submitting}
              >
                {submitting ? t("submitting") : t("submit")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
