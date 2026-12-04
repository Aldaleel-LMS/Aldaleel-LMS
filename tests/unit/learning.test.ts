import { describe, expect, it } from "vitest";
import { safeHttpsUrl, toEmbed } from "@/lib/learning/embed";
import { progressPercent, neighbours } from "@/lib/learning/outline";

describe("toEmbed", () => {
  it("embeds YouTube links in privacy-enhanced mode", () => {
    const want = "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0";
    expect(toEmbed("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10")?.src).toBe(want);
    expect(toEmbed("https://youtu.be/dQw4w9WgXcQ")?.src).toBe(want);
    expect(toEmbed("https://youtube.com/shorts/dQw4w9WgXcQ")?.src).toBe(want);
    expect(toEmbed("https://www.youtube.com/embed/dQw4w9WgXcQ")?.src).toBe(want);
  });
  it("embeds Vimeo links, keeping an unlisted hash", () => {
    expect(toEmbed("https://vimeo.com/123456789")?.src).toBe("https://player.vimeo.com/video/123456789");
    expect(toEmbed("https://vimeo.com/123456789/abcdef1234")?.src).toBe(
      "https://player.vimeo.com/video/123456789?h=abcdef1234",
    );
    expect(toEmbed("https://player.vimeo.com/video/123456789?h=abc123")?.provider).toBe("vimeo");
  });
  it("embeds Bunny Stream links", () => {
    const guid = "0d3b1f2a-1234-4abc-9def-0123456789ab";
    expect(toEmbed(`https://iframe.mediadelivery.net/play/12345/${guid}`)?.src).toBe(
      `https://iframe.mediadelivery.net/embed/12345/${guid}`,
    );
  });
  it("refuses other hosts, plain http and malformed ids", () => {
    expect(toEmbed("https://evil.example/embed/x")).toBeNull();
    expect(toEmbed("http://youtu.be/dQw4w9WgXcQ")).toBeNull();
    expect(toEmbed("https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(toEmbed("https://youtu.be/short")).toBeNull();
    expect(toEmbed("javascript:alert(1)")).toBeNull();
    expect(toEmbed("not a url")).toBeNull();
    expect(toEmbed(null)).toBeNull();
  });
  it("only passes https links through as links", () => {
    expect(safeHttpsUrl("https://example.com/a")).toBe("https://example.com/a");
    expect(safeHttpsUrl("http://example.com/a")).toBeNull();
    expect(safeHttpsUrl("javascript:alert(1)")).toBeNull();
  });
});

describe("outline helpers", () => {
  const rows = [
    {
      module_id: "m1",
      module_title_ar: "و١",
      module_title_en: "M1",
      module_order: 1,
      lesson_id: "a",
      lesson_title_ar: "أ",
      lesson_title_en: "A",
      lesson_type: "video",
      duration_min: 5,
      is_free_preview: true,
      lesson_order: 1,
    },
    {
      module_id: "m1",
      module_title_ar: "و١",
      module_title_en: "M1",
      module_order: 1,
      lesson_id: "b",
      lesson_title_ar: "ب",
      lesson_title_en: "B",
      lesson_type: "text",
      duration_min: null,
      is_free_preview: false,
      lesson_order: 2,
    },
    {
      module_id: "m2",
      module_title_ar: "و٢",
      module_title_en: "",
      module_order: 2,
      lesson_id: null,
      lesson_title_ar: null,
      lesson_title_en: null,
      lesson_type: null,
      duration_min: null,
      is_free_preview: null,
      lesson_order: null,
    },
    {
      module_id: "m3",
      module_title_ar: "و٣",
      module_title_en: "M3",
      module_order: 3,
      lesson_id: "c",
      lesson_title_ar: "ج",
      lesson_title_en: "C",
      lesson_type: "link",
      duration_min: null,
      is_free_preview: false,
      lesson_order: 1,
    },
  ];
  it("finds the previous and next lesson across modules", async () => {
    const { groupOutline } = await import("@/lib/learning/outline");
    const modules = groupOutline(rows, "en");
    expect(modules.map((m) => m.title)).toEqual(["M1", "و٢", "M3"]);
    expect(neighbours(modules, "b")).toEqual({ prev: "a", next: "c" });
    expect(neighbours(modules, "a")).toEqual({ prev: null, next: "b" });
    expect(neighbours(modules, "c")).toEqual({ prev: "b", next: null });
  });
  it("rounds progress down and never divides by zero", () => {
    expect(progressPercent(1, 3)).toBe(33);
    expect(progressPercent(3, 3)).toBe(100);
    expect(progressPercent(0, 0)).toBe(0);
  });
});

describe("resource schema", () => {
  it("requires an https link", async () => {
    const { resourceSchema } = await import("@/lib/validation/catalog");
    const base = { lesson_id: "6f1c3c1e-8a7b-4c39-9f43-2d1f0a5b7e10", title_ar: "أ", title_en: "A" };
    expect(resourceSchema.safeParse({ ...base, url: "https://example.com/a.pdf" }).success).toBe(true);
    const r = resourceSchema.safeParse({ ...base, url: "http://example.com" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe("https");
  });
});
