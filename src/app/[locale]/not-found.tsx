import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonStyles } from "@/components/ui/button";

export default async function NotFound() {
  const [t, common] = await Promise.all([getTranslations("NotFound"), getTranslations("Common")]);
  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 px-4"
    >
      <h1 className="text-3xl font-bold text-brand">{t("title")}</h1>
      <p className="text-muted">{t("body")}</p>
      <Link href="/" className={buttonStyles.primary}>
        {common("home")}
      </Link>
    </main>
  );
}
