import * as React from "react";
import * as dev from "react/jsx-dev-runtime";
import { AsyncElement } from "../async-element";

type AsyncFn = (props: Record<string, unknown>) => Promise<React.ReactNode>;

function isAsync(type: unknown): type is AsyncFn {
  return typeof type === "function" && type.constructor?.name === "AsyncFunction";
}

export const Fragment = dev.Fragment;

export function jsxDEV(type: unknown, props: unknown, key: React.Key | undefined, isStatic: boolean, source: unknown, self: unknown) {
  const [t, p] = isAsync(type) ? [AsyncElement, { fn: type, props }] : [type, props];
  return (dev.jsxDEV as (...a: unknown[]) => React.ReactElement)(t, p, key, isStatic, source, self);
}

export type { JSX } from "react";
