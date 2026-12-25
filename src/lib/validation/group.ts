import { z } from "zod";
import { uuid } from "@/lib/validation/common";

export const GROUP_STATUSES = ["draft", "open", "closed", "completed", "cancelled"] as const;

const day = z.union([z.literal("").transform(() => null), z.iso.date("invalid")]);

/** A training group of one course: a name code, its dates, its seats and whether it takes trainees. */
export const groupSchema = z
  .object({
    id: uuid.optional(),
    course_id: uuid,
    code: z.string().trim().regex(/^[A-Za-z0-9-]{2,40}$/, "groupCode"),
    starts_on: day,
    ends_on: day,
    capacity: z.coerce.number().int("invalid").min(1, "invalid").max(1000, "invalid"),
    status: z.enum(GROUP_STATUSES, { error: "invalid" }),
  })
  .refine((g) => !g.starts_on || !g.ends_on || g.ends_on >= g.starts_on, {
    path: ["ends_on"],
    message: "endBeforeStart",
  });
