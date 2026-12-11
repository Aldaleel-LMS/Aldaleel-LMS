"use client";

import { useEffect } from "react";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Sends an old address to the page that replaced it, keeping a plain link as a fallback. */
export function MovedTo({ href }: { href: string }) {
  const target = `${base}${href}`;
  useEffect(() => {
    window.location.replace(target);
  }, [target]);
  return (
    <p className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <a href={target}>{target}</a>
    </p>
  );
}
