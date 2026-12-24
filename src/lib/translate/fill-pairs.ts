import type { TranslateLang, TranslateResult } from "./client";

/** One language of a `<name>_ar` / `<name>_en` pair, as the form holds it. */
export type PairField = { value: string; original: string; hidden: boolean };
export type Pair = { name: string; ar: PairField; en: PairField };

type Translate = (text: string, from: TranslateLang, to: TranslateLang) => Promise<TranslateResult>;

const changed = (f: PairField) => f.value.trim() !== f.original.trim();

/** Cuts a long text between lines, so each piece fits one translation request (2000 characters). */
export function chunks(text: string, limit = 2000): string[] {
  const out: string[] = [];
  for (const line of text.split("\n")) {
    const last = out.length - 1;
    if (last >= 0 && out[last].length + 1 + line.length <= limit) out[last] += `\n${line}`;
    else out.push(line);
  }
  return out;
}

async function translateLong(text: string, from: TranslateLang, to: TranslateLang, translate: Translate) {
  const out: string[] = [];
  for (const piece of chunks(text)) {
    if (!piece.trim()) {
      out.push(piece);
      continue;
    }
    const result = await translate(piece, from, to);
    if (!result.ok) return null;
    out.push(result.text);
  }
  return out.join("\n");
}

/**
 * For every pair where one language was just written and the other left alone, the value to
 * store for the other. Nothing is translated when both or neither changed.
 */
export async function fillPairs(pairs: Pair[], translate: Translate) {
  const values: Record<string, string> = {};
  let failed = false;
  await Promise.all(
    pairs.map(async ({ name, ar, en }) => {
      if (changed(ar) === changed(en)) return;
      const [from, to, source, target] = changed(ar)
        ? (["ar", "en", ar, en] as const)
        : (["en", "ar", en, ar] as const);
      if (!source.value.trim()) {
        // Erased: a copy nobody sees goes with it; a field on screen is left to the person.
        if (target.hidden) values[`${name}_${to}`] = "";
        return;
      }
      const text = await translateLong(source.value.trim(), from, to, translate);
      if (text === null) failed = true;
      else values[`${name}_${to}`] = text;
    }),
  );
  return { values, failed };
}

/** The language pairs among a form's text fields. */
export function formPairs(form: HTMLFormElement): Pair[] {
  const read = (name: string): PairField | null => {
    const el = form.elements.namedItem(name);
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return null;
    return { value: el.value, original: el.defaultValue, hidden: el.type === "hidden" };
  };
  return Array.from(form.elements).flatMap((el) => {
    const match = /^(.+)_ar$/.exec(el.getAttribute("name") ?? "");
    if (!match) return [];
    const ar = read(`${match[1]}_ar`);
    const en = read(`${match[1]}_en`);
    return ar && en ? [{ name: match[1], ar, en }] : [];
  });
}
