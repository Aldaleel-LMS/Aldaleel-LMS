import { describe, expect, it } from "vitest";
import { settingRow } from "@/lib/admin/setting-keys";

describe("settingRow", () => {
  it("copies a single value to both languages", () => {
    expect(settingRow("contact.phone", { "contact.phone": " 091 " }, "ar")).toEqual({
      key: "contact.phone",
      value_ar: "091",
      value_en: "091",
      is_public: true,
    });
  });
  it("writes a text in the page's language only", () => {
    expect(settingRow("page.about", { "page.about": "نص" }, "ar")).toEqual({
      key: "page.about",
      value_ar: "نص",
      is_public: true,
    });
    expect(settingRow("page.about", { "page.about": " " }, "en")).toEqual({
      key: "page.about",
      value_en: null,
      is_public: true,
    });
  });
});
