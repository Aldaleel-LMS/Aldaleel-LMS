import type { ReactNode } from "react";

/**
 * Props of pages and layouts. The original app used Next.js's generated route types;
 * the static build moves dynamic segments into query strings, so these are plain.
 */
export type PageProps<_Route extends string = string> = {
  params: Promise<Record<string, string>>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export type LayoutProps<_Route extends string = string> = {
  params: Promise<Record<string, string>>;
  children: ReactNode;
};
