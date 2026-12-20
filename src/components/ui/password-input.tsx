"use client";

import { useState } from "react";
import type { InputHTMLAttributes } from "react";
import { useTranslations } from "next-intl";

/** A password input with a Show / Hide button. Everything else is passed to the input. */
export function PasswordInput({ className = "", ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const t = useTranslations("Common");
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <input {...rest} type={shown ? "text" : "password"} className={`${className} w-full pe-16`} />
      <button
        type="button"
        onClick={() => setShown((v) => !v)}
        aria-pressed={shown}
        className="absolute inset-y-0 end-1 my-1 rounded-md px-2 text-xs font-medium text-brand hover:bg-brand-light"
      >
        {shown ? t("hidePassword") : t("showPassword")}
      </button>
    </div>
  );
}
