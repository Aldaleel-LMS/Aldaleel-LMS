import { describe, expect, it } from "vitest";
import { chunks, fillPairs, type PairField } from "@/lib/translate/fill-pairs";

const field = (value: string, original = "", hidden = false): PairField => ({ value, original, hidden });
const translate = async (text: string, _from: string, to: string) => ({
  ok: true as const,
  text: `${to}:${text}`,
});

describe("fillPairs", () => {
  it("translates the language just written into the other", async () => {
    const out = await fillPairs(
      [
        { name: "title", ar: field("دورة"), en: field("") },
        { name: "description", ar: field("قديم", "قديم", true), en: field("new", "old") },
      ],
      translate,
    );
    expect(out.values).toEqual({ title_en: "en:دورة", description_ar: "ar:new" });
  });

  it("leaves pairs where both or neither changed", async () => {
    const out = await fillPairs(
      [
        { name: "a", ar: field("س"), en: field("x") },
        { name: "b", ar: field("س", "س"), en: field("", "") },
      ],
      translate,
    );
    expect(out.values).toEqual({});
  });

  it("erases only an unseen copy, and reports a failed translation", async () => {
    const out = await fillPairs(
      [
        { name: "a", ar: field("", "س"), en: field("x", "x", true) },
        { name: "b", ar: field("نص"), en: field("") },
      ],
      async () => ({ ok: false as const, reason: "failed" as const }),
    );
    expect(out).toEqual({ values: { a_en: "" }, failed: true });
  });

  it("cuts long text between lines", () => {
    expect(chunks("aaaa\nbbbb\ncc", 9)).toEqual(["aaaa\nbbbb", "cc"]);
  });
});
