"use client";

import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { TUTOR_MAX_CHARS, trimHistory, type TutorTurn } from "@/lib/validation/tutor";

/**
 * The conversation exists only in this component's state: reloading the page
 * clears it, and the server keeps no copy.
 */
export function TutorChat({
  initialRemaining,
  dailyLimit,
}: {
  initialRemaining: number;
  dailyLimit: number;
}) {
  const t = useTranslations("Tutor");
  const locale = useLocale();
  const [turns, setTurns] = useState<TutorTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(initialRemaining);
  const endRef = useRef<HTMLDivElement>(null);

  async function send() {
    const question = draft.trim();
    if (!question || busy || remaining <= 0) return;
    setError(null);
    setBusy(true);
    const history = trimHistory([...turns, { role: "user", content: question }]);
    setTurns([...history, { role: "assistant", content: "" }]);
    setDraft("");
    try {
      const supabase = await createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("signed out");
      const res = await fetch(`${publicEnv.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/tutor`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          apikey: publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        },
        body: JSON.stringify({ locale, messages: history }),
      });
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (data.error === "dailyLimit") setRemaining(0);
        setError(
          data.error && t.has(`errors.${data.error}`)
            ? t(`errors.${data.error}` as "errors.generic")
            : t("errors.generic"),
        );
        setTurns(history.slice(0, -1));
        setDraft(question);
        return;
      }
      const left = Number(res.headers.get("X-Tutor-Remaining"));
      if (Number.isFinite(left)) setRemaining(left);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let answer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        setTurns([...history, { role: "assistant", content: answer }]);
        endRef.current?.scrollIntoView({ block: "nearest" });
      }
      if (!answer.trim()) setTurns(history.slice(0, -1));
    } catch {
      setError(t("errors.network"));
      setTurns(history.slice(0, -1));
      setDraft(question);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted" aria-live="polite">
        {t("remaining", { remaining, limit: dailyLimit })}
      </p>
      <div
        className="flex min-h-48 flex-col gap-3 rounded-xl border border-line bg-white p-4"
        aria-live="polite"
      >
        {turns.length === 0 ? <p className="text-sm text-muted">{t("empty")}</p> : null}
        {turns.map((m, i) => (
          <div
            key={i}
            className={`max-w-[90%] whitespace-pre-wrap rounded-xl px-4 py-3 text-sm leading-7 ${
              m.role === "user" ? "self-end bg-brand text-white" : "self-start bg-canvas text-ink"
            }`}
            dir="auto"
          >
            <span className="sr-only">{m.role === "user" ? t("you") : t("tutor")}: </span>
            {m.content || (busy && i === turns.length - 1 ? t("thinking") : "")}
          </div>
        ))}
        <div ref={endRef} />
      </div>
      {error ? <Alert tone="error">{error}</Alert> : null}
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <label htmlFor="tutor-q" className="text-sm font-semibold">
          {t("ask")}
        </label>
        <textarea
          id="tutor-q"
          rows={3}
          maxLength={TUTOR_MAX_CHARS}
          value={draft}
          dir="auto"
          disabled={remaining <= 0}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send();
            }
          }}
          placeholder={t("placeholder")}
          className="rounded-lg border border-line bg-white px-3 py-2 leading-7"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted">{t("privacy")}</span>
          <div className="flex gap-2">
            {turns.length > 0 ? (
              <Button type="button" variant="ghost" disabled={busy} onClick={() => setTurns([])}>
                {t("clear")}
              </Button>
            ) : null}
            <Button type="submit" disabled={busy || !draft.trim() || remaining <= 0}>
              {busy ? t("sending") : t("send")}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
