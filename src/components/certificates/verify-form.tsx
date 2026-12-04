import { getLocale, getTranslations } from "@/lib/runtime/intl-server";
import { buttonStyles } from "@/components/ui/button";

/** A plain GET form: works without JavaScript and keeps the code in the URL. */
export async function VerifyForm({ defaultValue = "" }: { defaultValue?: string }) {
  const [t, locale] = await Promise.all([getTranslations("Verify"), getLocale()]);
  return (
    <form method="get" action={`/${locale}/verify`} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <label className="flex flex-1 flex-col gap-1.5 text-sm font-medium">
        {t("codeLabel")}
        <input
          name="code"
          required
          maxLength={64}
          defaultValue={defaultValue}
          dir="ltr"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="XXXX-XXXX-XXXX-XXXX"
          className="min-h-11 rounded-lg border border-line bg-white px-3 font-latin text-base tracking-wider"
        />
      </label>
      <button type="submit" className={buttonStyles.primary}>
        {t("check")}
      </button>
    </form>
  );
}
