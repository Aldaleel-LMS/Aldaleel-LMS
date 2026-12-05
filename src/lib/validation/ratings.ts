import { z } from "zod";
import { optionalText, uuid } from "./common";

const checkbox = z
  .literal("on")
  .optional()
  .transform((v) => v === "on");

export const ratingSchema = z.object({
  enrollment_id: uuid,
  rating: z.coerce.number({ error: "required" }).int("invalid").min(1, "required").max(5, "invalid"),
  comment: optionalText(1000),
  publish_consent: checkbox,
  show_name: checkbox,
});
