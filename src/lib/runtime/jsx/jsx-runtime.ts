import * as React from "react";
import * as base from "react/jsx-runtime";
import { AsyncElement } from "../async-element";

/**
 * Drop-in JSX runtime: an async function component becomes an <AsyncElement>,
 * so the original async server components work unchanged in a static export.
 */
type AsyncFn = (props: Record<string, unknown>) => Promise<React.ReactNode>;

function isAsync(type: unknown): type is AsyncFn {
  return typeof type === "function" && type.constructor?.name === "AsyncFunction";
}

function wrap(type: unknown, props: unknown): [unknown, unknown] {
  return isAsync(type) ? [AsyncElement, { fn: type, props }] : [type, props];
}

export const Fragment = base.Fragment;

export function jsx(type: unknown, props: unknown, key?: React.Key) {
  const [t, p] = wrap(type, props);
  return base.jsx(t as React.ElementType, p as object, key);
}

export function jsxs(type: unknown, props: unknown, key?: React.Key) {
  const [t, p] = wrap(type, props);
  return base.jsxs(t as React.ElementType, p as object, key);
}

export type { JSX } from "react";
