"use client";

import { isValidElement, useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { beginPending } from "./pending";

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
 * - The last result for the same address and props is kept for a while and shown at
 *   once when the visitor comes back, while fresh data loads behind it. Saving a form
 *   and signing in or out clear these copies (clearRenderedCache).
 */
export const REVALIDATE_EVENT = "aldaleel:revalidate";

type Fn = (props: Record<string, unknown>) => Promise<ReactNode> | ReactNode;

const RENDERED_MAX = 60;
const RENDERED_TTL_MS = 10 * 60_000;
const rendered = new Map<string, { at: number; node: ReactNode }>();
const fnIds = new WeakMap<Fn, number>();
let nextFnId = 1;

/** Forgets every kept page result. */
export function clearRenderedCache() {
  rendered.clear();
}

/**
 * Where and with what an async element renders, or null when its props can't be told
 * apart reliably (functions, React elements), in which case nothing is kept.
 */
function renderKey(fn: Fn, props: Record<string, unknown>): string | null {
  if (typeof window === "undefined") return null;
  let id = fnIds.get(fn);
  if (!id) {
    id = nextFnId++;
    fnIds.set(fn, id);
  }
  try {
    const json = JSON.stringify(props, (_k, v: unknown) => {
      if (typeof v === "function" || isValidElement(v)) throw new Error("uncacheable");
      // Page and layout props are promises of the address's own params, already in the key.
      if (v instanceof Promise) return "~";
      return v;
    });
    return `${id}|${window.location.pathname}${window.location.search}|${json}`;
  } catch {
    return null;
  }
}

function readRendered(key: string | null): ReactNode | undefined {
  if (!key) return undefined;
  const hit = rendered.get(key);
  if (!hit) return undefined;
  if (Date.now() - hit.at > RENDERED_TTL_MS) {
    rendered.delete(key);
    return undefined;
  }
  return hit.node;
}

function keepRendered(key: string | null, node: ReactNode) {
  if (!key) return;
  rendered.delete(key);
  rendered.set(key, { at: Date.now(), node });
  if (rendered.size > RENDERED_MAX) rendered.delete(rendered.keys().next().value as string);
}

function samePropsShallow(a: Record<string, unknown>, b: Record<string, unknown>) {
  const ak = Object.keys(a);
  const bk = Object.keys(b);
  return ak.length === bk.length && ak.every((k) => Object.is(a[k], b[k]));
}

export function AsyncElement({ fn, props }: { fn: Fn; props: Record<string, unknown> }) {
  const [node, setNode] = useState<ReactNode>(() => readRendered(renderKey(fn, props)) ?? null);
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
    const key = renderKey(fn, stable);
    // Another address for the same component (a new ?slug=): show its kept copy at once.
    const kept = readRendered(key);
    if (kept !== undefined) setNode(kept);
    const end = beginPending();
    (async () => {
      try {
        const out = await fn(stable);
        if (!cancelled) {
          keepRendered(key, out);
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
    })().finally(end);
    return () => {
      cancelled = true;
      end();
    };
  }, [fn, stable, tick]);

  if (error) throw error;
  return <>{node}</>;
}
