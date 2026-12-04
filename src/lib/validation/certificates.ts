import { z } from "zod";
import { optionalText, requiredText, uuid } from "./common";

export const CERTIFICATE_TYPES = ["completion", "attendance"] as const;

export const issueSchema = z.object({
  enrollment_id: uuid,
  type: z.enum(CERTIFICATE_TYPES, { error: "invalid" }),
  holder_name_ar: optionalText(120),
  holder_name_en: optionalText(120),
});

export const revokeSchema = z.object({
  id: uuid,
  reason: requiredText(500),
});
