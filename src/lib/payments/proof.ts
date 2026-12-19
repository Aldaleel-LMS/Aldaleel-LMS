/**
 * Receipt photo of a reported bank transfer. It lives in the private "payment-proofs"
 * bucket as <enrollment id>/<file id>.<ext>; the limits match the bucket settings.
 */
export const PROOF_BUCKET = "payment-proofs";
export const PROOF_MAX_BYTES = 5 * 1024 * 1024;
export const PROOF_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};
export const PROOF_ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";

export type ProofProblem = "empty" | "type" | "tooBig";

/** Why a picked file cannot be attached, or null when it can. */
export function proofProblem(file: { type: string; size: number }): ProofProblem | null {
  if (file.size <= 0) return "empty";
  if (!(file.type in PROOF_TYPES)) return "type";
  if (file.size > PROOF_MAX_BYTES) return "tooBig";
  return null;
}

/** Storage path of a new proof, the shape the database checks. */
export function proofPath(enrollmentId: string, fileId: string, mime: string): string | null {
  const ext = PROOF_TYPES[mime];
  return ext ? `${enrollmentId}/${fileId}.${ext}` : null;
}
