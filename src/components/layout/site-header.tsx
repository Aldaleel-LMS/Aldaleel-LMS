import { getLocale, getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/dal";
import { homePortal } from "@/lib/auth/roles";
import { signOut } from "@/lib/auth/actions";
import { pick } from "@/lib/i18n/pick";
import { darkButtonStyles } from "@/components/ui/button";
import { Logo } from "./logo";
import { LocaleSwitcher } from "./locale-switcher";
import { NavMore } from "./nav-more";
import { BackButton } from "./back-button";
import { FeatureSearch } from "./feature-search";

const PRIMARY = [
  { href: "/courses", label: "programs" },
  { href: "/about", label: "about" },
  { href: "/contact", label: "contact" },
] as const;

// In the scrolling row on small screens, under "More" on wide ones.
const SECONDARY = [
  { href: "/corporate", label: "corporate" },
  { href: "/knowledge", label: "knowledge" },
] as const;

export async function SiteHeader() {
  const [t, locale, user] = await Promise.all([getTranslations("Nav"), getLocale(), getCurrentUser()]);
  const name = user ? (user.profile && pick(user.profile, "full_name", locale === "en" ? "en" : "ar")) || user.email : null;

  const code = user?.profile?.member_code;

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-brand-deep text-white shadow-lg">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-2 gap-y-3 px-4 py-3 sm:px-6">
        <Logo />
        <nav
          aria-label={t("main")}
          className="order-3 -mx-1 flex w-full gap-1 overflow-x-auto pb-1 xl:order-2 xl:mx-0 xl:w-auto xl:overflow-visible xl:pb-0"
        >
          {PRIMARY.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap rounded-lg px-3 py-2 text-white no-underline hover:bg-white/10 hover:text-white"
            >
              {t(item.label)}
            </Link>
          ))}
          {SECONDARY.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap rounded-lg px-3 py-2 text-white no-underline hover:bg-white/10 hover:text-white xl:hidden"
            >
              {t(item.label)}
            </Link>
          ))}
          <NavMore items={SECONDARY.map((item) => ({ href: item.href, label: t(item.label) }))} />
        </nav>
        <div className="order-2 flex items-center gap-1 sm:gap-2 xl:order-3">
          <FeatureSearch roles={user ? user.roles : null} />
          <LocaleSwitcher />
          {user ? (
            <>
              <Link href={homePortal(user.roles)} className={darkButtonStyles.outline}>
                {t("myPortal")}
              </Link>
              <form action={signOut}>
                <input type="hidden" name="locale" value={locale} />
                <button type="submit" className={darkButtonStyles.plain}>
                  {t("logout")}
                </button>
              </form>
            </>
          ) : (
            <>
              <Link
                href="/auth/login"
                className={darkButtonStyles.plain.replace("px-5", "px-2.5 text-sm sm:px-5 sm:text-base")}
              >
                {t("login")}
              </Link>
              <Link
                href="/auth/register"
                className={darkButtonStyles.accent.replace("inline-flex", "hidden sm:inline-flex")}
              >
                {t("register")}
              </Link>
            </>
          )}
        </div>
      </div>
      {/* The way back, and who is signed in, on every screen. */}
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-1 px-4 pb-2 empty:hidden sm:px-6">
        <BackButton />
        {name ? (
          <p className="font-semibold text-white">
            {t.rich("welcome", { name: () => <bdi>{name}</bdi> })}
            {code ? (
              <>
                {" - "}
                {t("userNumber")}: <bdi dir="ltr">{code}</bdi>
              </>
            ) : null}
          </p>
        ) : null}
      </div>
    </header>
  );
}
