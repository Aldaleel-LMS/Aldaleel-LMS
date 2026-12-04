"use client";

import { useEffect, useReducer, useRef, useState, type ReactNode } from "react";

/**
 * GitHub Pages hosts static files only, so the server components of the
 * original app run in the visitor's browser instead. An async component
 * (a page, a layout or any async child) is rendered through this element:
 * it awaits the component function in an effect and shows the result.
 *
 * - redirect() and notFound() errors are rethrown during render, so Next.js's
 *   own redirect and not-found boundaries handle them as before.
 * - revalidatePath() (see ./cache) re-runs every async element, which is how
 *   a page refreshes after a form action.
 */
export const REVALIDATE_EVENT = "aldaleel:revalidate";

type Fn = (props: Record<string, unknown>) => Promise<ReactNode> | ReactNode;

function samePropsShallow(a: Record<string, unknown>, b: Record<string, unknown>) {
  const ak = Object.keys(a);
  const bk = Object.keys(b);
  return ak.length === bk.length && ak.every((k) => Object.is(a[k], b[k]));
}

export function AsyncElement({ fn, props }: { fn: Fn; props: Record<string, unknown> }) {
  const [node, setNode] = useState<ReactNode>(null);
  const [error, setError] = useState<unknown>(null);
  const [tick, bump] = useReducer((n: number) => n + 1, 0);
  /* Keeps props referentially stable so the effect only re-runs on real changes. */
  /* eslint-disable react-hooks/refs */
  const lastProps = useRef(props);
  if (!samePropsShallow(lastProps.current, props)) lastProps.current = props;
  const stable = lastProps.current;
  /* eslint-enable react-hooks/refs */

  useEffect(() => {
    const onRevalidate = () => bump();
    window.addEventListener(REVALIDATE_EVENT, onRevalidate);
    return () => window.removeEventListener(REVALIDATE_EVENT, onRevalidate);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const out = await fn(stable);
        if (!cancelled) {
          setNode(out);
          setError(null);
        }
      } catch (e) {
        if (cancelled) return;
        // Next's client router drops the query string of a redirect in a static export
        // (a signed-out visitor would lose ?next=), so redirects are plain navigations.
        const digest = (e as { digest?: unknown } | null)?.digest;
        if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT;")) {
          const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
          let target = digest.split(";")[2];
          if (target?.startsWith("/")) {
            // The portal layout redirects to plain sign-in; remember where the visitor was going.
            if (/^\/(ar|en)\/auth\/login\/?$/.test(target)) {
              const here = window.location.pathname.slice(base.length).replace(/\/$/, "") + window.location.search;
              target = `${target.replace(/\/?$/, "/")}?next=${encodeURIComponent(here)}`;
            }
            window.location.replace(`${base}${target}`);
            return;
          }
        }
        setError(e ?? new Error("async component failed"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fn, stable, tick]);

  if (error) throw error;
  return <>{node}</>;
}
