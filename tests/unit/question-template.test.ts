import { describe, expect, it } from "vitest";
import { questionTemplateCsv, templateColumns } from "@/lib/exams/transfer";

describe("question templates", () => {
  it("ask for one language only", () => {
    for (const [lang, other] of [["ar", "en"], ["en", "ar"]] as const) {
      const header = questionTemplateCsv(lang).replace(/^\uFEFF/, "").split(/\r?\n/)[0]!;
      expect(header.split(",")).toEqual(templateColumns(lang));
      expect(header).toContain(`stem_${lang}`);
      expect(header).not.toMatch(new RegExp(`_${other}\\b`));
    }
  });
});
