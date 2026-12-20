"use client";

import { useId } from "react";
import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { useFieldError } from "./action-form";
import { PasswordInput } from "./password-input";

const control =
  "min-h-11 w-full rounded-lg border border-line bg-white px-3 text-ink placeholder:text-muted focus:border-brand-2 aria-invalid:border-danger disabled:bg-canvas";

function Wrap({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string, hint?: string, error?: string) {
  return (
    [hint && !error ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") ||
    undefined
  );
}

type Base = { name: string; label: string; hint?: string };

export function TextInput({ name, label, hint, id, type, ...rest }: Base & InputHTMLAttributes<HTMLInputElement>) {
  const error = useFieldError(name);
  const auto = useId();
  const inputId = id ?? `in-${name}-${auto}`;
  return (
    <Wrap id={inputId} label={label} hint={hint} error={error}>
      {type === "password" ? (
        <PasswordInput
          id={inputId}
          name={name}
          className={control}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(inputId, hint, error)}
          {...rest}
        />
      ) : (
        <input
          id={inputId}
          name={name}
          type={type}
          className={control}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(inputId, hint, error)}
          {...rest}
        />
      )}
    </Wrap>
  );
}

export function TextArea({
  name,
  label,
  hint,
  id,
  rows = 4,
  ...rest
}: Base & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const error = useFieldError(name);
  const auto = useId();
  const inputId = id ?? `in-${name}-${auto}`;
  return (
    <Wrap id={inputId} label={label} hint={hint} error={error}>
      <textarea
        id={inputId}
        name={name}
        rows={rows}
        className={`${control} py-2 leading-7`}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(inputId, hint, error)}
        {...rest}
      />
    </Wrap>
  );
}

export function SelectInput({
  name,
  label,
  hint,
  id,
  options,
  ...rest
}: Base &
  SelectHTMLAttributes<HTMLSelectElement> & {
    options: { value: string; label: string; disabled?: boolean }[];
  }) {
  const error = useFieldError(name);
  const auto = useId();
  const inputId = id ?? `in-${name}-${auto}`;
  return (
    <Wrap id={inputId} label={label} hint={hint} error={error}>
      <select
        id={inputId}
        name={name}
        className={control}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(inputId, hint, error)}
        {...rest}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
    </Wrap>
  );
}

export function Checkbox({
  name,
  label,
  defaultChecked,
  value = "on",
  required,
}: {
  name: string;
  label: string;
  defaultChecked?: boolean;
  value?: string;
  required?: boolean;
}) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-sm">
      <input
        type="checkbox"
        name={name}
        value={value}
        defaultChecked={defaultChecked}
        required={required}
        className="size-5 accent-brand"
      />
      {label}
    </label>
  );
}

/** Hidden field that bots fill and people never see. */
export function Honeypot() {
  return (
    <div aria-hidden="true" className="absolute -start-[9999px] h-0 w-0 overflow-hidden">
      <label>
        Website
        <input type="text" name="website" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}
