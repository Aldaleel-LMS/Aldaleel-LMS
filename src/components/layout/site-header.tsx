import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/dal";
import { homePortal } from "@/lib/auth/roles";
import { signOut } from "@/lib/auth/actions";
import { buttonStyles } from "@/components/ui/button";
import { Logo } from "./logo";
import { LocaleSwitcher } from "./locale-switcher";

export async function SiteHeader() {
  const [t, locale, user] = await Promise.all([getTranslations("Nav"), getLocale(), getCurrentUser()]);

  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Logo />
        <nav
          aria-label={t("main")}
          className="order-3 flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto"
        >
          <Link href="/programs" className="rounded-lg px-3 py-2 text-ink no-underline hover:bg-brand-light">
            {t("programs")}
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <LocaleSwitcher />
          {user ? (
            <>
              <Link href={homePortal(user.roles)} className={buttonStyles.secondary}>
                {t("myPortal")}
              </Link>
              <form action={signOut}>
                <input type="hidden" name="locale" value={locale} />
                <button type="submit" className={buttonStyles.ghost}>
                  {t("logout")}
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/auth/login" className={buttonStyles.ghost}>
                {t("login")}
              </Link>
              <Link
                href="/auth/register"
                className={buttonStyles.primary.replace("inline-flex", "hidden sm:inline-flex")}
              >
                {t("register")}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
