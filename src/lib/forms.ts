import type { z } from "zod";

/** Result every form action returns. Messages are translation keys under "Forms". */
export type FormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** What a bulk action did, to tell the user. */
  counts?: Record<string, number>;
  /** More to say about a success. */
  notice?: string;
};

export function formToObject(formData: FormData): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value !== "string" || key.startsWith("$ACTION")) continue;
    const prev = out[key];
    if (prev === undefined) out[key] = value;
    else out[key] = Array.isArray(prev) ? [...prev, value] : [prev, value];
  }
  return out;
}

export function zodToState(error: z.ZodError): FormState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { fieldErrors };
}

/** Maps a Postgres/PostgREST error to a translation key. */
export function dbErrorKey(error: { code?: string; hint?: string | null }): string {
  if (error.hint === "rate_limited") return "rateLimited";
  if (error.hint === "question_incomplete" || error.hint === "too_many_answers") return error.hint;
  if (error.code === "23505") return "duplicate";
  if (error.code === "23514") return "invalid";
  if (error.code === "42501") return "notAllowed";
  return "generic";
}
