import { z } from "zod";
import { optionalText, uuid } from "./common";

export const ratingSchema = z.object({
  enrollment_id: uuid,
  rating: z.coerce.number({ error: "required" }).int("invalid").min(1, "required").max(5, "invalid"),
  comment: optionalText(1000),
});
