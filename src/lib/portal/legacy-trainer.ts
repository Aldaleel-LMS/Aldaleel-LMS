import { redirect } from "next/navigation";
import type { PageProps } from "@/lib/runtime/types";

/**
 * The trainer portal (/trainer) was folded into the admin dashboard. Its old addresses stay as
 * redirects, query string kept, so bookmarks and links in old emails still land on the right page.
 */
export function legacyTrainerRedirect(target: string) {
  return async function LegacyTrainerPage({ params, searchParams }: PageProps) {
    const { locale } = await params;
    const sp = await searchParams;
    const q = new URLSearchParams();
    for (const [key, value] of Object.entries(sp)) {
      for (const v of [value].flat()) if (v !== undefined) q.append(key, v);
    }
    const qs = q.toString();
    redirect(`/${locale}${target}/${qs ? `?${qs}` : ""}`);
  };
}
