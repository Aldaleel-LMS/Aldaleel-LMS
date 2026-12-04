import type { HTMLAttributes } from "react";

export function Card({ className = "", ...rest }: HTMLAttributes<HTMLElement>) {
  return <section className={`rounded-xl border border-line bg-white p-6 ${className}`} {...rest} />;
}
