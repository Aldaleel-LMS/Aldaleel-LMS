"use client";

import { Suspense, useEffect, useRef } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { invalidateCurrentUser } from "@/lib/auth/dal";
import { safeNextPath, splitLocale } from "@/lib/auth/paths";
import { AuthCard } from "@/components/auth/auth-card";

const OTP_TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

/**
 * Target of the links in Supabase auth emails (sign-up confirmation, password reset).
 * The static site has no server, so the link is confirmed here, in the browser.
 * Supports both the token_hash template and the default PKCE "code" link.
 */
function Confirm() {
  const t = useTranslations("Auth");
  const router = useRouter();
  const query = useSearchParams();
  const { locale: routeLocale } = useParams<{ locale: string }>();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      const rawNext = query.get("next");
      const { locale } = splitLocale(rawNext ?? `/${routeLocale}`);
      const next = safeNextPath(rawNext, locale);
      const supabase = await createClient();
      const tokenHash = query.get("token_hash");
      const type = query.get("type") as EmailOtpType | null;
      const code = query.get("code");

      let ok = false;
      if (tokenHash && type && OTP_TYPES.includes(type)) {
        ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
      } else if (code) {
        ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
        // The client may already have exchanged the code on load; a session means it worked.
        if (!ok) ok = Boolean((await supabase.auth.getSession()).data.session);
      }
      invalidateCurrentUser();
      router.replace(ok ? next : `/${locale}/auth/login/?error=link`);
    })();
  }, [query, router, routeLocale]);

  return (
    <AuthCard title={t("confirmingTitle")}>
      <p role="status">{t("confirmingBody")}</p>
    </AuthCard>
  );
}

export default function ConfirmPage() {
  return (
    <Suspense fallback={null}>
      <Confirm />
    </Suspense>
  );
}
