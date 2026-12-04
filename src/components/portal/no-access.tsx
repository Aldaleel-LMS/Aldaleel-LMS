import { getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { homePortal, type Role } from "@/lib/auth/roles";

export async function NoAccess({ roles }: { roles: Role[] }) {
  const t = await getTranslations("Portal");
  return (
    <Card className="flex flex-col items-start gap-3" data-testid="no-access">
      <h1 className="text-xl font-bold text-brand">{t("noAccessTitle")}</h1>
      <p className="text-muted">{t("noAccessBody")}</p>
      <Link href={homePortal(roles)} className={buttonStyles.secondary}>
        {t("goToMyPortal")}
      </Link>
    </Card>
  );
}
