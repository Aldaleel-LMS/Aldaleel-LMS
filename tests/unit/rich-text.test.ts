import { describe, expect, it } from "vitest";
import { parseInline, parseRichText } from "@/lib/content/rich-text";

describe("parseRichText", () => {
  it("keeps plain text as paragraphs with line breaks", () => {
    const blocks = parseRichText("First line\nsecond line\n\nNext paragraph");
    expect(blocks).toEqual([
      {
        kind: "paragraph",
        children: [
          { kind: "text", text: "First line" },
          { kind: "br" },
          { kind: "text", text: "second line" },
        ],
      },
      { kind: "paragraph", children: [{ kind: "text", text: "Next paragraph" }] },
    ]);
  });

  it("reads headings, lists, notes and dividers", () => {
    const blocks = parseRichText(
      "# Title\n## 1. Part\nIntro:\n- one\n- two\n\n1. first\n2. second\n> Tip\n---\n### Small",
    );
    expect(blocks.map((b) => b.kind)).toEqual([
      "heading",
      "heading",
      "paragraph",
      "list",
      "list",
      "quote",
      "rule",
      "heading",
    ]);
    expect(blocks[0]).toMatchObject({ level: 2 });
    expect(blocks[1]).toMatchObject({ level: 3, children: [{ kind: "text", text: "1. Part" }] });
    expect(blocks[3]).toMatchObject({ ordered: false, items: [[{ text: "one" }], [{ text: "two" }]] });
    expect(blocks[4]).toMatchObject({ ordered: true, start: 1 });
  });

  it("handles Arabic bullet lines", () => {
    const blocks = parseRichText("أولاً:\n- التخطيط الفعال\n- تحديد المخاطر");
    expect(blocks[1]).toMatchObject({
      kind: "list",
      items: [[{ text: "التخطيط الفعال" }], [{ text: "تحديد المخاطر" }]],
    });
  });
});

describe("parseInline", () => {
  it("reads bold, italic and safe links", () => {
    expect(parseInline("a **b** *c* [d](https://x.example/p)")).toEqual([
      { kind: "text", text: "a " },
      { kind: "bold", children: [{ kind: "text", text: "b" }] },
      { kind: "text", text: " " },
      { kind: "italic", children: [{ kind: "text", text: "c" }] },
      { kind: "text", text: " " },
      { kind: "link", href: "https://x.example/p", children: [{ kind: "text", text: "d" }] },
    ]);
  });

  it("drops unsafe link targets but keeps the label", () => {
    expect(parseInline("[x](javascript:alert(1))")).not.toContainEqual(
      expect.objectContaining({ kind: "link" }),
    );
    expect(parseInline("[x](http://plain.example)")).toEqual([{ kind: "text", text: "x" }]);
  });

  it("never turns HTML into markup", () => {
    expect(parseInline("<script>alert(1)</script>")).toEqual([
      { kind: "text", text: "<script>alert(1)</script>" },
    ]);
  });

  it("leaves snake_case and lone stars alone", () => {
    expect(parseInline("file_name_here 2 * 3")).toEqual([{ kind: "text", text: "file_name_here 2 * 3" }]);
  });

  it("links bare https addresses without trailing punctuation", () => {
    expect(parseInline("See https://pmi.org.")).toEqual([
      { kind: "text", text: "See " },
      { kind: "link", href: "https://pmi.org/", children: [{ kind: "text", text: "https://pmi.org" }] },
      { kind: "text", text: "." },
    ]);
  });
});
