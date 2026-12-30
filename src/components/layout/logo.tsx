import Image from "next/image";
import { getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";

export async function Logo() {
  const t = await getTranslations("Meta");
  return (
    <Link
      href="/"
      className="flex shrink-0 items-center gap-2 text-white no-underline sm:gap-3 hover:text-white"
    >
      <Image
        src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/brand/logo-mark.png`}
        alt=""
        width={44}
        height={30}
        priority
        className="h-6 w-auto brightness-0 invert sm:h-[30px]"
      />
      <span className="text-base font-bold leading-tight sm:text-lg">{t("siteName")}</span>
    </Link>
  );
}
