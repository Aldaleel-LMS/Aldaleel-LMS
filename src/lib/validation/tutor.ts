import { z } from "zod";

export const TUTOR_MAX_TURNS = 20;
export const TUTOR_MAX_CHARS = 4000;

const turn = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(TUTOR_MAX_CHARS),
});

/**
 * The conversation the browser sends with each question. It lives only in the
 * browser; the server forwards it to the model and stores none of it.
 */
export const tutorRequestSchema = z
  .object({
    locale: z.enum(["ar", "en"]).catch("ar"),
    messages: z.array(turn).min(1).max(TUTOR_MAX_TURNS),
  })
  .refine((v) => v.messages.every((m, i) => m.role === (i % 2 === 0 ? "user" : "assistant")), {
    message: "order",
    path: ["messages"],
  })
  .refine((v) => v.messages[v.messages.length - 1].role === "user", { message: "order", path: ["messages"] })
  .refine((v) => v.messages.reduce((n, m) => n + m.content.length, 0) <= 24_000, {
    message: "tooLong",
    path: ["messages"],
  });

export type TutorTurn = z.infer<typeof turn>;

/** Keeps the latest turns within the limit, always starting with a question. */
export function trimHistory(turns: TutorTurn[], max = TUTOR_MAX_TURNS): TutorTurn[] {
  let out = turns.slice(-max);
  while (out.length > 0 && out[0].role !== "user") out = out.slice(1);
  return out;
}
