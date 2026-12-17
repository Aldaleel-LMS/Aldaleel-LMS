"use client";

import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { TextArea, TextInput } from "./form-fields";
import { Button } from "./button";
import { Alert } from "./alert";
import { translateText, TRANSLATE_MAX_CHARS, type TranslateLang } from "@/lib/translate/client";

/**
 * One-language entry for paired Arabic/English fields.
 *
 * Wrap a form's fields in <BilingualScope>: the admin picks the language they type in
 * (Arabic by default). Each <BilingualField> then shows one input in that language and,
 * under it, the other language filled by automatic translation, in a field the admin can
 * correct before saving. Both inputs keep the usual `<name>_ar` / `<name>_en` names, so the
 * server action and the table do not change.
 *
 * When translation is not available (the `translate` Edge Function is not deployed or has no
 * API key), the second field simply stays editable by hand and the scope says so once.
 */

const LANGS: Record<TranslateLang, { dir: "rtl" | "ltr" }> = { ar: { dir: "rtl" }, en: { dir: "ltr" } };
const other = (lang: TranslateLang): TranslateLang => (lang === "ar" ? "en" : "ar");

type Availability = "unknown" | "available" | "notEnabled";

type ScopeValue = {
  source: TranslateLang;
  availability: Availability;
  setAvailability: (a: Availability) => void;
};

const ScopeContext = createContext<ScopeValue | null>(null);

export function BilingualScope({
  defaultSource = "ar",
  children,
}: {
  defaultSource?: TranslateLang;
  children: React.ReactNode;
}) {
  const t = useTranslations("Bilingual");
  const [source, setSource] = useState<TranslateLang>(defaultSource);
  const [availability, setAvailability] = useState<Availability>("unknown");
  const groupName = `source-lang-${useId()}`;
  return (
    <ScopeContext.Provider value={{ source, availability, setAvailability }}>
      <fieldset className="flex flex-col gap-2 rounded-lg border border-line bg-canvas p-3">
        <legend className="px-1 text-sm font-medium">{t("sourceLanguage")}</legend>
        <div className="flex flex-wrap gap-4">
          {(["ar", "en"] as const).map((lang) => (
            <label key={lang} className="flex min-h-8 cursor-pointer items-center gap-2 text-sm">
              {/* No name on purpose: the choice is a UI setting, not form data. */}
              <input
                type="radio"
                name={groupName}
                checked={source === lang}
                onChange={() => setSource(lang)}
              />
              {t(`lang.${lang}`)}
            </label>
          ))}
        </div>
        <p className="text-xs text-muted">{t("howItWorks")}</p>
      </fieldset>
      {availability === "notEnabled" ? <Alert tone="info">{t("notEnabled")}</Alert> : null}
      {children}
    </ScopeContext.Provider>
  );
}

type FieldProps = {
  /** Base column name: renders `<name>_ar` and `<name>_en`. */
  name: string;
  /** Label without the language, e.g. "Name". */
  label: string;
  /** Prefix for the input ids, unique on the page. */
  idPrefix: string;
  defaultValues?: { ar?: string | null; en?: string | null };
  multiline?: boolean;
  rows?: number;
  maxLength?: number;
  /** The language that must not be empty (the database requires it). */
  requiredLang?: TranslateLang;
  /** Translate the starting text once, on first show (for text filled in by the form). */
  autoTranslate?: boolean;
};

type Status = "idle" | "translating" | "done" | "failed";

export function BilingualField({
  name,
  label,
  idPrefix,
  defaultValues,
  multiline = false,
  rows = 3,
  maxLength,
  requiredLang,
  autoTranslate = false,
}: FieldProps) {
  const t = useTranslations("Bilingual");
  const scope = useContext(ScopeContext);
  if (!scope) throw new Error("BilingualField must be inside BilingualScope");
  const { source, availability, setAvailability } = scope;
  const target = other(source);

  const [values, setValues] = useState<Record<TranslateLang, string>>({
    ar: defaultValues?.ar ?? "",
    en: defaultValues?.en ?? "",
  });
  const [status, setStatus] = useState<Status>("idle");
  // The target text is "ours" while it is empty or still the untouched machine output;
  // once the admin edits it, blur no longer overwrites it (the button still can).
  const [autoText, setAutoText] = useState<Record<TranslateLang, string | null>>({ ar: null, en: null });
  const lastSource = useRef<string>("");
  const request = useRef(0);

  const limit = Math.min(maxLength ?? TRANSLATE_MAX_CHARS, TRANSLATE_MAX_CHARS);

  // `from`/`to` default to the chosen language and the other one. A title typed straight into
  // the translation box while the chosen-language box is empty is translated the other way.
  async function translate(force: boolean, from: TranslateLang = source, to: TranslateLang = target) {
    const text = values[from].trim();
    if (!text || text.length > limit || availability === "notEnabled") return;
    const current = values[to];
    const untouched = current.trim() === "" || current === autoText[to];
    if (!force && (!untouched || text === lastSource.current)) return;
    const id = ++request.current;
    setStatus("translating");
    const result = await translateText(text, from, to);
    if (id !== request.current) return;
    if (!result.ok) {
      if (result.reason === "notEnabled") setAvailability("notEnabled");
      setStatus(result.reason === "notEnabled" ? "idle" : "failed");
      return;
    }
    setAvailability("available");
    lastSource.current = text;
    setAutoText((a) => ({ ...a, [to]: result.text }));
    setValues((v) => ({ ...v, [to]: result.text }));
    setStatus("done");
  }

  // A form that fills the text from elsewhere (e.g. a file name) asks for the first translation.
  const asked = useRef(false);
  useEffect(() => {
    if (!autoTranslate || asked.current) return;
    asked.current = true;
    void translate(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const Control = multiline ? TextArea : TextInput;
  const extra = multiline ? { rows } : {};
  const langLabel = (lang: TranslateLang) => `${label} (${t(`lang.${lang}`)})`;

  const hint =
    status === "translating"
      ? t("translating")
      : status === "failed"
        ? t("failed")
        : status === "done" && (values[target] === autoText[target] || values[source] === autoText[source])
          ? t("review")
          : availability === "notEnabled"
            ? t("typeByHand")
            : undefined;

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Control
        key={`${idPrefix}-${source}`}
        name={`${name}_${source}`}
        id={`${idPrefix}-${name}-${source}`}
        label={langLabel(source)}
        dir={LANGS[source].dir}
        maxLength={maxLength}
        required={requiredLang === source}
        value={values[source]}
        onChange={(e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) =>
          setValues((v) => ({ ...v, [source]: e.target.value }))
        }
        onBlur={() => void translate(false)}
        {...extra}
      />
      <div className="flex min-w-0 flex-col gap-1.5">
        <Control
          key={`${idPrefix}-${target}`}
          name={`${name}_${target}`}
          id={`${idPrefix}-${name}-${target}`}
          label={`${langLabel(target)} · ${t("translation")}`}
          hint={hint}
          dir={LANGS[target].dir}
          maxLength={maxLength}
          required={requiredLang === target}
          value={values[target]}
          onChange={(e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) =>
            setValues((v) => ({ ...v, [target]: e.target.value }))
          }
          onBlur={() => {
            if (!values[source].trim() && values[target].trim()) void translate(false, target, source);
          }}
          aria-busy={status === "translating" || undefined}
          {...extra}
        />
        {availability !== "notEnabled" ? (
          <Button
            variant="ghost"
            className="min-h-9 self-start px-3 text-sm"
            disabled={status === "translating" || !values[source].trim()}
            onClick={() => void translate(true)}
          >
            {t("translateNow")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
