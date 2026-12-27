import Image from "next/image";
import { getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { Card } from "@/components/ui/card";
import { atpIsActive } from "@/lib/site/content";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** The PMI ATP seal as supplied by PMI: never recoloured, cropped or redrawn. */
export async function AtpSeal({ size }: { size: number }) {
  const t = await getTranslations("Site");
  if (!atpIsActive()) return null;
  return (
    <Image
      src={`${base}/brand/pmi-atp-seal.png`}
      alt={t("atpSealAlt")}
      width={size}
      height={size}
      className="shrink-0"
    />
  );
}

export async function AtpSection({ certificate = false }: { certificate?: boolean }) {
  const t = await getTranslations("Site");
  if (!atpIsActive()) {
    return certificate ? <p className="text-muted">{t("atpExpired")}</p> : null;
  }
  return (
    <section id="atp" aria-labelledby="atp-title" className="flex scroll-mt-48 lg:scroll-mt-28 flex-col gap-6">
      <Card className="flex flex-col items-center gap-6 sm:flex-row">
        <div className="p-3">
          <AtpSeal size={144} />
        </div>
        <div className="flex flex-col gap-2 text-center sm:text-start">
          <h2 id="atp-title" className="text-2xl font-bold text-brand">
            {t("atpTitle")}
          </h2>
          <p className="font-latin font-semibold" dir="ltr">
            {t("atpName")}
          </p>
          <p>{t("atpBody")}</p>
          <p className="text-muted">{t("atpPeriod")}</p>
          {certificate ? (
            <p className="text-muted">{t("atpHolder")}</p>
          ) : (
            <Link href="/about#atp" className="font-semibold">
              {t("atpMore")}
            </Link>
          )}
        </div>
      </Card>
      {certificate ? (
        <figure className="mx-auto flex w-full max-w-3xl flex-col items-center gap-3">
          {/* A certificate frame: gold mat inside a deep brand border. The image itself is untouched. */}
          <a
            href={`${base}/brand/pmi-atp-certificate.jpg`}
            target="_blank"
            rel="noopener"
            title={t("atpCertOpen")}
            className="group block w-full rounded-2xl bg-brand-deep p-2 shadow-[0_18px_40px_-12px_rgba(36,39,94,0.45)] transition-transform hover:-translate-y-0.5 sm:p-3"
          >
            <span className="block rounded-xl bg-gradient-to-br from-gold via-[#E6C77F] to-gold p-1.5 sm:p-2">
              <span className="block rounded-lg bg-white p-2 ring-1 ring-gold/40 sm:p-4">
                <Image
                  src={`${base}/brand/pmi-atp-certificate.jpg`}
                  alt={t("atpCertAlt")}
                  width={1600}
                  height={1236}
                  className="h-auto w-full rounded-sm"
                />
              </span>
            </span>
          </a>
          <figcaption className="flex flex-col items-center gap-0.5 text-center">
            <span className="font-semibold text-brand">{t("atpCertTitle")}</span>
            <span className="text-sm text-muted">{t("atpCertOpen")}</span>
          </figcaption>
        </figure>
      ) : null}
    </section>
  );
}
