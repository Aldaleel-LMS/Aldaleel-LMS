"use client";

import { useTranslations } from "next-intl";
import { ActionForm, useFieldError } from "@/components/ui/action-form";
import { TextInput } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import { reportTransfer } from "@/lib/enrollment/actions";
import type { FormState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/client";
import { PROOF_ACCEPT, PROOF_BUCKET, proofPath, proofProblem } from "@/lib/payments/proof";

/** Uploads the receipt photo first (when one is attached), then reports the transfer with its path. */
async function reportWithProof(prev: FormState, fd: FormData): Promise<FormState> {
  const file = fd.get("proof");
  fd.delete("proof");
  if (file instanceof File && file.size > 0) {
    const problem = proofProblem(file);
    if (problem) return { error: problem === "tooBig" ? "proofTooBig" : "proofType" };
    const path = proofPath(String(fd.get("enrollment_id")), crypto.randomUUID(), file.type);
    if (!path) return { error: "proofType" };
    const { error } = await createClient()
      .storage.from(PROOF_BUCKET)
      .upload(path, file, { contentType: file.type, cacheControl: "3600", upsert: false });
    if (error) return { error: "proofFailed" };
    fd.set("proof_path", path);
  }
  return reportTransfer(prev, fd);
}

function ProofInput() {
  const t = useTranslations("Learn");
  const error = useFieldError("proof_path");
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor="proof" className="text-sm font-medium">
        {t("proof")}
      </label>
      <input
        id="proof"
        name="proof"
        type="file"
        accept={PROOF_ACCEPT}
        className="min-h-11 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm"
      />
      <p className="text-xs text-muted">{t("proofHint")}</p>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}

export function TransferForm({
  enrollmentId,
  suggested,
}: {
  enrollmentId: string;
  suggested: number | null;
}) {
  const t = useTranslations("Learn");
  return (
    <ActionForm action={reportWithProof} resetOnSuccess successMessage={t("transferSent")}>
      <input type="hidden" name="enrollment_id" value={enrollmentId} />
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput
          name="amount_lyd"
          type="number"
          min={0.01}
          step="0.01"
          dir="ltr"
          required
          label={t("amount")}
          defaultValue={suggested ?? ""}
        />
        <TextInput name="paid_on" type="date" dir="ltr" label={t("paidOn")} />
      </div>
      <TextInput name="reference" dir="ltr" required maxLength={120} label={t("reference")} />
      <ProofInput />
      <TextInput name="payer_note" maxLength={1000} label={t("note")} />
      <Button type="submit" className="self-start">
        {t("submitTransfer")}
      </Button>
    </ActionForm>
  );
}
