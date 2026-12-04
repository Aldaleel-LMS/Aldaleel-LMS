import Image from "next/image";
import { getFormatter, getTranslations } from "@/lib/runtime/intl-server";
import { formatCode } from "@/lib/certificates/code";
import { TRIPOLI } from "@/lib/trainer/stats";

export type SheetData = {
  type: string;
  holder_name_ar: string | null;
  holder_name_en: string | null;
  course_title_ar: string;
  course_title_en: string;
  duration_hours: number | null;
  issued_at: string;
  revoked_at: string | null;
  verification_code: string;
};

/**
 * Bilingual A4 landscape certificate. Sizes use container units so the screen
 * preview and the printed page keep the same layout. Issued by Aldaleel, not PMI.
 */
export async function CertificateSheet({ cert, qr, link }: { cert: SheetData; qr: string; link: string }) {
  const [ar, en, fmtAr, fmtEn] = await Promise.all([
    getTranslations({ locale: "ar", namespace: "CertificateSheet" }),
    getTranslations({ locale: "en", namespace: "CertificateSheet" }),
    getFormatter({ locale: "ar" }),
    getFormatter({ locale: "en" }),
  ]);
  const kind = cert.type === "attendance" ? "attendance" : "completion";
  const date = new Date(cert.issued_at);
  const dateAr = fmtAr.dateTime(date, { dateStyle: "long", timeZone: TRIPOLI, numberingSystem: "latn" });
  const dateEn = fmtEn.dateTime(date, { dateStyle: "long", timeZone: TRIPOLI });

  return (
    <div className="certificate-print @container w-full">
      <article
        dir="ltr"
        className="relative flex aspect-[297/210] w-full flex-col overflow-hidden bg-white text-[#1B1D3A] shadow-sm print:shadow-none"
        aria-label={`${ar(`title.${kind}`)} · ${en(`title.${kind}`)}`}
      >
        <div className="absolute inset-[2.2cqw] rounded-[0.6cqw] border-[0.35cqw] border-brand" aria-hidden />
        <div className="absolute inset-[3cqw] rounded-[0.4cqw] border-[0.12cqw] border-gold" aria-hidden />
        {cert.revoked_at ? (
          <div
            className="absolute inset-0 z-10 flex items-center justify-center text-[9cqw] font-bold text-danger/25 [transform:rotate(-18deg)]"
            aria-hidden
          >
            {en("revoked")} · {ar("revoked")}
          </div>
        ) : null}

        <div className="relative flex h-full flex-col px-[6cqw] pt-[5cqw] pb-[4.5cqw]">
          <header className="flex items-center justify-between gap-[2cqw]">
            <div dir="ltr" className="font-latin text-[1.35cqw] leading-tight text-brand-deep">
              <div className="font-semibold">{en("company")}</div>
            </div>
            <Image src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/brand/logo-mark.png`} alt="" width={88} height={60} className="h-[4.5cqw] w-auto" />
            <div dir="rtl" className="text-end text-[1.45cqw] leading-tight text-brand-deep">
              <div className="font-semibold">{ar("company")}</div>
            </div>
          </header>

          <div className="flex flex-1 flex-col items-center justify-center gap-[1.1cqw] text-center">
            <h1 className="flex flex-col items-center gap-[0.4cqw] text-brand">
              <span dir="rtl" className="text-[4cqw] font-bold leading-none">
                {ar(`title.${kind}`)}
              </span>
              <span dir="ltr" className="font-latin text-[2.3cqw] font-semibold uppercase tracking-[0.3cqw]">
                {en(`title.${kind}`)}
              </span>
            </h1>
            <p className="text-[1.35cqw] text-muted">
              <span dir="rtl">{ar("certifies")}</span>
              {" · "}
              <span dir="ltr" className="font-latin">
                {en("certifies")}
              </span>
            </p>
            <div className="flex flex-col items-center gap-[0.3cqw]">
              {cert.holder_name_ar ? (
                <span dir="rtl" className="text-[3.3cqw] font-bold leading-tight text-brand-deep">
                  {cert.holder_name_ar}
                </span>
              ) : null}
              {cert.holder_name_en ? (
                <span
                  dir="ltr"
                  className="font-latin text-[2.4cqw] font-semibold leading-tight text-brand-deep"
                >
                  {cert.holder_name_en}
                </span>
              ) : null}
            </div>
            <p className="text-[1.35cqw] text-muted">
              <span dir="rtl">{ar(`body.${kind}`)}</span>
              {" · "}
              <span dir="ltr" className="font-latin">
                {en(`body.${kind}`)}
              </span>
            </p>
            <div className="flex flex-col items-center gap-[0.2cqw]">
              <span dir="rtl" className="text-[2.4cqw] font-bold text-brand">
                {cert.course_title_ar}
              </span>
              <span dir="ltr" className="font-latin text-[1.8cqw] font-semibold text-brand">
                {cert.course_title_en}
              </span>
            </div>
            {cert.duration_hours ? (
              <p className="text-[1.3cqw]">
                <span dir="rtl">{ar("hours", { hours: cert.duration_hours })}</span>
                {" · "}
                <span dir="ltr" className="font-latin">
                  {en("hours", { hours: cert.duration_hours })}
                </span>
              </p>
            ) : null}
          </div>

          <footer className="flex items-end justify-between gap-[2cqw]">
            <div className="flex flex-col gap-[0.3cqw] text-[1.15cqw]">
              <span dir="rtl" className="text-start">
                {ar("issued")}: {dateAr}
              </span>
              <span dir="ltr" className="font-latin">
                {en("issued")}: {dateEn}
              </span>
            </div>
            <div className="flex flex-col items-center gap-[0.4cqw]">
              <div className="h-[0.1cqw] w-[16cqw] bg-[#1B1D3A]" aria-hidden />
              <span className="text-[1.1cqw] text-muted">
                <span dir="rtl">{ar("signature")}</span> ·{" "}
                <span dir="ltr" className="font-latin">
                  {en("signature")}
                </span>
              </span>
            </div>
            <div className="flex items-end gap-[1cqw]">
              <div dir="ltr" className="flex flex-col items-end gap-[0.2cqw] font-latin text-[1cqw]">
                <span className="text-muted">
                  {en("verify")} · <span dir="rtl">{ar("verify")}</span>
                </span>
                <span
                  className="text-[1.3cqw] font-semibold tracking-wider text-brand-deep"
                  data-testid="cert-code"
                >
                  {formatCode(cert.verification_code)}
                </span>
                <span className="max-w-[32cqw] break-all text-muted">{link}</span>
              </div>
              <div
                className="size-[8.5cqw] shrink-0 [&_svg]:h-full [&_svg]:w-full"
                role="img"
                aria-label={en("qr")}
                dangerouslySetInnerHTML={{ __html: qr }}
              />
            </div>
          </footer>
          <p dir="ltr" className="mt-[1.2cqw] text-center font-latin text-[0.8cqw] leading-snug text-muted">
            {en("disclaimer")}
          </p>
          <p dir="rtl" className="text-center text-[0.85cqw] leading-snug text-muted">
            {ar("disclaimer")}
          </p>
        </div>
      </article>
    </div>
  );
}
