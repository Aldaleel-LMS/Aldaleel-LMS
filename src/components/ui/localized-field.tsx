"use client";

import { useLocale } from "next-intl";
import { RichTextArea } from "@/components/admin/rich-text-editor";
import { useFieldError } from "./action-form";
import { TextArea, TextInput } from "./form-fields";

type Props = {
  /** Base column name of the `<name>_ar` / `<name>_en` pair. */
  name: string;
  label: string;
  values?: { ar?: string | null; en?: string | null };
  kind?: "input" | "area" | "rich";
  id?: string;
  hint?: string;
  rows?: number;
  maxLength?: number;
  readOnly?: boolean;
};

/**
 * A two-language text shown in one language: the page's. The other language is carried along
 * unchanged, so saving in Arabic never touches the English text and the other way round.
 */
export function LocalizedField({ name, label, values, kind = "area", ...props }: Props) {
  const locale = useLocale() === "en" ? "en" : "ar";
  const other = locale === "ar" ? "en" : "ar";
  // A "one language is required" error may be reported on the field that is not shown.
  const otherError = useFieldError(`${name}_${other}`);
  const shared = {
    ...props,
    name: `${name}_${locale}`,
    label,
    dir: locale === "ar" ? ("rtl" as const) : ("ltr" as const),
    defaultValue: values?.[locale] ?? "",
  };
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      {kind === "rich" ? (
        <RichTextArea {...shared} />
      ) : kind === "input" ? (
        <TextInput {...shared} />
      ) : (
        <TextArea {...shared} />
      )}
      <input type="hidden" name={`${name}_${other}`} value={values?.[other] ?? ""} readOnly />
      {otherError ? <p className="text-sm text-danger">{otherError}</p> : null}
    </div>
  );
}
