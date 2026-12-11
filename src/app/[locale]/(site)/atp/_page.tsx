import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import { getTranslations } from "@/lib/runtime/intl-server";
import { MovedTo } from "@/components/content/moved-to";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Site" });
  return { title: t("atpName"), robots: { index: false } };
}

/** The ATP details now live on the About page; old links land there. */
export default async function Page({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  return <MovedTo href={`/${locale}/about/#atp`} />;
}
