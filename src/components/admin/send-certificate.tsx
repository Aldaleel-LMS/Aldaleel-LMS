"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { CertificateSheet } from "@/components/certificates/certificate-sheet";
import { ASSET_BUCKET } from "@/lib/certificates/asset-urls";
import { assetPaths, mergeDesign } from "@/lib/certificates/design";
import { elementToPdfBase64 } from "@/lib/certificates/pdf";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";

const KNOWN = ["no_key", "unauthorized", "not_configured", "wrong_trainer", "unknown_course", "number_used", "already_delivered", "too_large", "no_trainer", "network", "notAllowed"];

/** The certificate exactly as its view page shows it, as a PDF. */
async function certificatePdf(id: string) {
  const supabase = createClient();
  const { data: c } = await supabase
    .from("issued_certificates")
    .select("cert_no, type, verification_code, holder_name_en, holder_name_ar, course_title_en, duration_hours, issued_at, trainer_name, enrollments(course_groups(courses(id, code)))")
    .eq("id", id)
    .single();
  if (!c) throw new Error("read");
  const course = c.enrollments?.course_groups?.courses;
  const { data: settings } = await supabase
    .from("certificate_designs")
    .select("design, show_verification")
    .eq("course_id", course?.id ?? "")
    .maybeSingle();
  const design = mergeDesign(course?.code ?? "", settings?.design);
  const paths = assetPaths(design);
  const signed = paths.length ? await supabase.storage.from(ASSET_BUCKET).createSignedUrls(paths, 600) : null;
  const images = Object.fromEntries((signed?.data ?? []).flatMap((x) => (x.path && x.signedUrl ? [[x.path, x.signedUrl]] : [])));
  // A certificate with a missing logo, stamp or signature must not be sent.
  if (Object.keys(images).length < new Set(paths).size) throw new Error("asset");

  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-20000px;top:0;width:1754px";
  document.body.append(host);
  const root = createRoot(host);
  try {
    const base = `${window.location.host}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}`;
    flushSync(() =>
      root.render(
        <CertificateSheet
          design={design}
          images={images}
          data={{
            holder: c.holder_name_en ?? c.holder_name_ar ?? "",
            hours: c.duration_hours,
            courseTitle: c.course_title_en,
            issuedAt: c.issued_at,
            number: c.cert_no ?? "",
            trainer: c.trainer_name ?? "",
            attendance: c.type === "attendance",
            verify: settings?.show_verification === false ? "" : `Verify: ${base}/en/verify/?code=${c.verification_code}`,
          }}
        />,
      ),
    );
    await Promise.all(Array.from(host.querySelectorAll("img"), (img) => img.decode()));
    return await elementToPdfBase64(host.firstElementChild as HTMLElement);
  } finally {
    root.unmount();
    host.remove();
  }
}

/** Sends one certificate to its trainer's panel, and also, with its PDF, to the trainer's own platform when `external`. */
export function SendCertificate({ id, name, number, external = false }: { id: string; name: string; number: string; external?: boolean }) {
  const t = useTranslations("Certificates.send");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function send() {
    if (!window.confirm(t(external ? "confirm" : "confirmPanel", { name, number }))) return;
    setBusy(true);
    setResult(null);
    let panel = "";
    try {
      const sent = await createClient().rpc("send_certificate_to_trainer", { p_certificate_id: id });
      if (sent.error) {
        const { code, hint } = sent.error;
        setResult({ ok: false, text: t(`errors.${code === "42501" ? "notAllowed" : hint === "no_trainer" ? "no_trainer" : "network"}`) });
        setBusy(false);
        return;
      }
      panel = t("toPanel");
      if (!external) {
        setResult({ ok: true, text: panel });
        setBusy(false);
        return;
      }
      const pdf = await certificatePdf(id);
      const { data } = await createClient().auth.getSession();
      const res = await fetch(`${publicEnv.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/send-certificate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${data.session?.access_token ?? ""}`,
        },
        body: JSON.stringify({ certificateId: id, pdf }),
      });
      const reply = (await res.json()) as { ok?: boolean; error?: string };
      const code = reply.error ?? "";
      const outcome = reply.ok ? t("sent") : KNOWN.includes(code) ? t(`errors.${code}`) : t("failed", { code });
      setResult({ ok: !!reply.ok, text: `${panel} ${outcome}` });
    } catch {
      setResult({ ok: false, text: [panel, t("errors.network")].filter(Boolean).join(" ") });
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-1">
      <Button type="button" variant="secondary" disabled={busy} onClick={send}>
        {busy ? t("sending") : t("button")}
      </Button>
      {result ? (
        <span role="status" className={`max-w-56 text-xs whitespace-normal ${result.ok ? "text-brand" : "text-danger"}`}>
          {result.text}
        </span>
      ) : null}
    </div>
  );
}
