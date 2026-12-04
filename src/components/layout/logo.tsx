import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export async function Logo() {
  const t = await getTranslations("Meta");
  return (
    <Link href="/" className="flex items-center gap-3 text-brand no-underline hover:text-brand">
      <Image src="/brand/logo-mark.png" alt="" width={44} height={30} priority />
      <span className="text-lg font-bold leading-tight">{t("siteName")}</span>
    </Link>
  );
}
