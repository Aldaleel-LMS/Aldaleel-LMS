import type { PageProps } from "@/lib/runtime/types";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { uuid } from "@/lib/validation/common";
import { AdminHeader } from "@/components/admin/ui";
import { ArticleForm, DeleteButton } from "@/components/admin/forms";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";

export default async function EditArticlePage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/articles/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  if (!uuid.safeParse(id).success) notFound();
  const sp = await searchParams;
  const supabase = await createClient();
  const [t, f, { data: article }] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Forms"),
    supabase.from("articles").select("*").eq("id", id).maybeSingle(),
  ]);
  if (!article) notFound();
  const base = article.type === "news" ? "news" : "knowledge";
  return (
    <>
      <AdminHeader title={pick(article, "title", locale as Locale) ?? ""} />
      {sp.created ? <Alert tone="success">{f("saved")}</Alert> : null}
      {article.status === "published" ? (
        <Link href={`/${base}/view?slug=${article.slug}`} className="text-sm">
          {t("course.viewPublic")}
        </Link>
      ) : null}
      <Card>
        <ArticleForm article={article} />
      </Card>
      <DeleteButton table="articles" id={article.id} redirectTo={`/${locale}/admin/articles`} />
    </>
  );
}
