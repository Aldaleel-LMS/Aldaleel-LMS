"use client";

import { Suspense, useEffect, useMemo, type ComponentType, type ReactNode } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { jsx } from "./jsx/jsx-runtime";
import { runtimeLocale, setRuntimeLocale } from "./locale";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import type { Locale } from "@/i18n/routing";

type Meta = { title?: unknown; robots?: { index?: boolean } };
type PageModule = {
  default: unknown;
  metadata?: unknown;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  generateMetadata?: (props: any) => Promise<unknown> | unknown;
};

const SITE_NAME = { ar: ar.Meta.siteName, en: en.Meta.siteName } as const;

function useRouteProps(names: readonly string[]) {
  const route = useParams<{ locale: string }>();
  const query = useSearchParams();
  const locale = (route.locale === "en" ? "en" : "ar") as Locale;
  // Set during render: async children read it when their effects start.
  if (runtimeLocale() !== locale) setRuntimeLocale(locale);
  const queryText = query.toString();
  return useMemo(() => {
    const q = new URLSearchParams(queryText);
    const params: Record<string, string> = { locale };
    for (const n of names) params[n] = q.get(n) ?? "";
    const searchParams: Record<string, string | string[] | undefined> = {};
    for (const key of new Set(q.keys())) {
      const all = q.getAll(key);
      searchParams[key] = all.length > 1 ? all : all[0];
    }
    return {
      locale,
      params: Promise.resolve(params),
      searchParams: Promise.resolve(searchParams),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale, queryText]);
}

function useDocumentTitle(mod: PageModule, props: ReturnType<typeof useRouteProps>) {
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const meta = mod.generateMetadata
        ? await mod.generateMetadata({ params: props.params, searchParams: props.searchParams })
        : mod.metadata;
      const raw = (meta as Meta | undefined)?.title as string | { default?: string; absolute?: string } | undefined;
      const title = typeof raw === "string" ? raw : (raw?.absolute ?? raw?.default);
      if (cancelled) return;
      const noindex = (meta as Meta | undefined)?.robots?.index === false;
      let tag = document.head.querySelector<HTMLMetaElement>('meta[name="robots"][data-runtime]');
      if (noindex) {
        if (!tag) {
          tag = document.createElement("meta");
          tag.name = "robots";
          tag.setAttribute("data-runtime", "");
          document.head.appendChild(tag);
        }
        tag.content = "noindex, nofollow";
      } else tag?.remove();
      const site = SITE_NAME[props.locale];
      if (!title) document.title = props.locale === "ar" ? ar.Meta.title : en.Meta.title;
      else document.title = typeof raw === "object" && raw?.absolute ? title : `${title} · ${site}`;
    })().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [mod, props]);
}

function PageInner({ mod, names }: { mod: PageModule; names: readonly string[] }) {
  const props = useRouteProps(names);
  useDocumentTitle(mod, props);
  return jsx(mod.default, { params: props.params, searchParams: props.searchParams }) as ReactNode;
}

/** Wraps an original (async) page so it renders in the browser. Query-string params replace dynamic segments. */
export function staticPage(mod: PageModule, names: readonly string[] = []): ComponentType {
  return function StaticPage() {
    return (
      <Suspense fallback={null}>
        <PageInner mod={mod} names={names} />
      </Suspense>
    );
  };
}

function LayoutInner({ mod, children }: { mod: PageModule; children: ReactNode }) {
  const props = useRouteProps([]);
  return jsx(mod.default, { params: props.params, children }) as ReactNode;
}

/** Wraps an original (async) layout. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function staticLayout(mod: PageModule): ComponentType<any> {
  return function StaticLayout({ children }: { children: ReactNode }) {
    return (
      <Suspense fallback={null}>
        <LayoutInner mod={mod}>{children}</LayoutInner>
      </Suspense>
    );
  };
}
