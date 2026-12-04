import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost";

const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60";

export const buttonStyles: Record<Variant, string> = {
  primary: `${base} bg-brand text-white hover:bg-brand-deep hover:text-white`,
  secondary: `${base} border border-line bg-white text-brand hover:border-brand-2 hover:text-brand`,
  ghost: `${base} text-brand hover:bg-brand-light`,
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant };

export function Button({ variant = "primary", className = "", type = "button", ...rest }: Props) {
  return <button type={type} className={`${buttonStyles[variant]} ${className}`} {...rest} />;
}
