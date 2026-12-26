import { describe, expect, it } from "vitest";
import { settingRow } from "@/lib/admin/setting-keys";

describe("settingRow", () => {
  it("copies a single value to both languages", () => {
    expect(settingRow("contact.phone", { "contact.phone": " 091 " })).toEqual({
      key: "contact.phone",
      value_ar: "091",
      value_en: "091",
      is_public: true,
    });
  });
  it("keeps the two languages of a text apart and empties a cleared one", () => {
    expect(settingRow("page.about", { "page.about:ar": "نص", "page.about:en": "" })).toMatchObject({
      value_ar: "نص",
      value_en: null,
    });
  });
});
