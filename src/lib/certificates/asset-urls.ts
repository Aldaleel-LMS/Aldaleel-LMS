"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export const ASSET_BUCKET = "certificate-assets";

/** Short-lived links to the private logo, stamp and signature images. */
export function useAssetUrls(paths: string[]): Record<string, string> {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const key = paths.join("|");
  useEffect(() => {
    if (!key) return;
    let live = true;
    createClient()
      .storage.from(ASSET_BUCKET)
      .createSignedUrls(key.split("|"), 3600)
      .then(({ data }) => {
        if (live) setUrls(Object.fromEntries((data ?? []).flatMap((x) => (x.path && x.signedUrl ? [[x.path, x.signedUrl]] : []))));
      });
    return () => {
      live = false;
    };
  }, [key]);
  return urls;
}
