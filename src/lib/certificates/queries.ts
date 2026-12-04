import "server-only";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { verifyUrl } from "./code";
import { qrSvg } from "./qr";

/** One certificate the caller may read (the holder or staff; RLS decides). */
export async function getCertificate(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("issued_certificates").select("*").eq("id", id).maybeSingle();
  return data;
}

export async function myCertificates() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("issued_certificates")
    .select("id, type, course_title_ar, course_title_en, issued_at, revoked_at, verification_code")
    .order("issued_at", { ascending: false });
  return data ?? [];
}

/** The verification link and its QR code for a printed sheet. */
export async function sheetLink(locale: string, code: string) {
  const link = verifyUrl(publicEnv.NEXT_PUBLIC_SITE_URL, locale, code);
  return { link, qr: await qrSvg(link) };
}
