import type { z } from "zod";

/** Result every form action returns. Messages are translation keys under "Forms". */
export type FormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** Numbers for a success message (e.g. how many rows a bulk action changed). */
  counts?: Record<string, number>;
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
export function dbErrorKey(error: { code?: string; hint?: string | null; message?: string }): string {
  if (error.hint === "rate_limited") return "rateLimited";
  if (error.hint === "group_full") return "groupFull";
  if (error.hint === "group_closed") return "groupClosed";
  if (error.hint === "already_enrolled") return "alreadyEnrolled";
  if (error.hint === "question_incomplete") return "questionIncomplete";
  if (error.hint === "question_locked") return "questionLocked";
  if (error.hint === "too_many_answers") return "tooManyAnswers";
  if (error.hint === "question_not_approved") return "questionNotApproved";
  if (error.hint === "exam_closed") return "examClosed";
  if (error.hint === "no_attempts_left") return "noAttemptsLeft";
  if (error.hint === "exam_empty") return "examEmpty";
  if (error.hint === "attempt_closed") return "attemptClosed";
  if (error.hint === "attendance_invalid") return "attendanceInvalid";
  if (error.hint === "session_not_started") return "sessionNotStarted";
  if (error.hint === "certificate_not_eligible") return "certificateNotEligible";
  if (error.hint === "certificate_requirements_unmet") return "certificateRequirementsUnmet";
  if (error.hint === "holder_name_missing") return "holderNameMissing";
  if (error.hint === "certificate_exists") return "certificateExists";
  if (error.hint === "revoke_reason_required") return "required";
  if (error.hint === "certificate_revoked") return "certificateRevoked";
  if (error.hint === "not_org_member") return "notOrgMember";
  if (error.hint === "rating_not_allowed") return "ratingNotAllowed";
  if (error.hint === "fee_not_set") return "feeNotSet";
  if (error.hint === "plan_invalid") return "planInvalid";
  if (error.hint === "plan_sum_mismatch") return "planSumMismatch";
  if (error.hint === "plan_locked") return "planLocked";
  if (error.hint === "over_balance") return "overBalance";
  if (error.hint === "already_paid") return "alreadyPaid";
  if (error.hint === "amount_changed") return "amountChanged";
  if (error.hint === "partial_not_less") return "partialNotLess";
  if (error.hint === "not_trainee") return "notTrainee";
  if (error.hint === "not_pending") return "notPending";
  if (error.hint === "reason_required") return "reasonRequired";
  if (error.hint === "invalid_date") return "invalidDate";
  if (error.hint === "invalid_amount") return "number";
  if (error.hint === "no_enrollment") return "noEnrollment";
  if (error.hint === "receipt_immutable") return "receiptImmutable";
  if (error.hint === "payment_has_receipt") return "paymentHasReceipt";
  if (error.hint === "not_valid") return "receiptAlreadyVoided";
  if (error.hint === "payment_final") return "paymentFinal";
  if (error.code === "23505") return "duplicate";
  if (error.code === "23503") return "inUse";
  if (error.code === "42501") return "notAllowed";
  if (error.code === "23514") return "invalid";
  return "generic";
}
