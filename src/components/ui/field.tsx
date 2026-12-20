import type { InputHTMLAttributes } from "react";
import { PasswordInput } from "./password-input";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  name: string;
  label: string;
  hint?: string;
  error?: string;
};

export function Field({ name, label, hint, error, id, className = "", type, ...rest }: Props) {
  const inputId = id ?? `f-${name}`;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={inputId} className="text-sm font-medium">
        {label}
      </label>
      {(() => {
        const shared = {
          id: inputId,
          name,
          "aria-invalid": error ? (true as const) : undefined,
          "aria-describedby": [hintId, errorId].filter(Boolean).join(" ") || undefined,
          className:
            "min-h-11 rounded-lg border border-line bg-white px-3 text-ink placeholder:text-muted focus:border-brand-2 aria-invalid:border-danger",
          ...rest,
        };
        return type === "password" ? <PasswordInput {...shared} /> : <input {...shared} type={type} />;
      })()}
      {hint && !error ? (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
