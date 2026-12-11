/**
 * A small, safe subset of Markdown for staff-written lesson and article text.
 *
 * The text is parsed into a tree of plain values and rendered as React elements,
 * so no HTML is ever interpreted. Plain text with no markers renders exactly as
 * before: a blank line starts a new paragraph and single line breaks are kept.
 *
 * Blocks:  "# " / "## " / "### " headings, "- " or "* " bullets, "1. " or "1) "
 *          numbered items, "> " notes, "---" divider.
 * Inline:  **bold**, *italic* or _italic_, [label](https://link), and bare
 *          https:// links.
 */

export type Inline =
  | { kind: "text"; text: string }
  | { kind: "bold"; children: Inline[] }
  | { kind: "italic"; children: Inline[] }
  | { kind: "link"; href: string; children: Inline[] }
  | { kind: "br" };

export type Block =
  | { kind: "heading"; level: 2 | 3 | 4; children: Inline[] }
  | { kind: "paragraph"; children: Inline[] }
  | { kind: "list"; ordered: boolean; start: number; items: Inline[][] }
  | { kind: "quote"; children: Inline[] }
  | { kind: "rule" };

const HEADING = /^(#{1,3})\s+(.+?)\s*#*\s*$/;
const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*(\d{1,4})[.)]\s+(.*)$/;
const QUOTE = /^\s*>\s?(.*)$/;
const RULE = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;

export function safeLink(raw: string): string | null {
  try {
    const url = new URL(raw.trim());
    return url.protocol === "https:" || url.protocol === "mailto:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Parses inline markers. Unmatched markers stay as literal text. */
export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  let buf = "";
  const flush = () => {
    if (buf) out.push({ kind: "text", text: buf });
    buf = "";
  };
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === "\n") {
      flush();
      out.push({ kind: "br" });
      i++;
      continue;
    }
    if (ch === "\\" && i + 1 < src.length && "*_[]()#>-\\".includes(src[i + 1])) {
      buf += src[i + 1];
      i += 2;
      continue;
    }
    if (src.startsWith("**", i)) {
      const end = src.indexOf("**", i + 2);
      if (end > i + 2) {
        flush();
        out.push({ kind: "bold", children: parseInline(src.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }
    if ((ch === "*" || ch === "_") && src[i + 1] && src[i + 1] !== " " && src[i + 1] !== ch) {
      // An underscore inside a word (snake_case) is not emphasis.
      const prev = i > 0 ? src[i - 1] : " ";
      if (ch === "*" || !/[\p{L}\p{N}]/u.test(prev)) {
        let end = src.indexOf(ch, i + 1);
        while (end !== -1 && (src[end - 1] === " " || src[end + 1] === ch)) end = src.indexOf(ch, end + 2);
        if (end > i + 1 && !src.slice(i + 1, end).includes("\n")) {
          flush();
          out.push({ kind: "italic", children: parseInline(src.slice(i + 1, end)) });
          i = end + 1;
          continue;
        }
      }
    }
    if (ch === "[") {
      const m = /^\[([^\]\n]+)\]\(([^)\s]+)\)/.exec(src.slice(i));
      if (m) {
        const href = safeLink(m[2]);
        flush();
        if (href) out.push({ kind: "link", href, children: parseInline(m[1]) });
        else out.push(...parseInline(m[1]));
        i += m[0].length;
        continue;
      }
    }
    if (src.startsWith("https://", i) && (i === 0 || /[\s(]/.test(src[i - 1]))) {
      const m = /^https:\/\/[^\s<>()]+/.exec(src.slice(i));
      if (m) {
        const url = m[0].replace(/[.,;:!?،؛]+$/, "");
        const href = safeLink(url);
        if (href) {
          flush();
          out.push({ kind: "link", href, children: [{ kind: "text", text: url }] });
          i += url.length;
          continue;
        }
      }
    }
    buf += ch;
    i++;
  }
  flush();
  return out;
}

/** Splits text into blocks. */
export function parseRichText(text: string | null | undefined): Block[] {
  if (!text) return [];
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let para: string[] = [];
  let list: { ordered: boolean; start: number; items: string[] } | null = null;
  let quote: string[] = [];

  const flushPara = () => {
    const joined = para.join("\n").trim();
    if (joined) blocks.push({ kind: "paragraph", children: parseInline(joined) });
    para = [];
  };
  const flushList = () => {
    if (list) {
      blocks.push({
        kind: "list",
        ordered: list.ordered,
        start: list.start,
        items: list.items.map((it) => parseInline(it.trim())),
      });
    }
    list = null;
  };
  const flushQuote = () => {
    const joined = quote.join("\n").trim();
    if (joined) blocks.push({ kind: "quote", children: parseInline(joined) });
    quote = [];
  };
  const flushAll = () => {
    flushPara();
    flushList();
    flushQuote();
  };

  for (const line of lines) {
    if (!line.trim()) {
      flushAll();
      continue;
    }
    if (RULE.test(line)) {
      flushAll();
      blocks.push({ kind: "rule" });
      continue;
    }
    const h = HEADING.exec(line.trim());
    if (h) {
      flushAll();
      blocks.push({ kind: "heading", level: (h[1].length + 1) as 2 | 3 | 4, children: parseInline(h[2]) });
      continue;
    }
    const q = QUOTE.exec(line);
    if (q) {
      flushPara();
      flushList();
      quote.push(q[1]);
      continue;
    }
    const b = BULLET.exec(line);
    const n = b ? null : NUMBERED.exec(line);
    if (b || n) {
      flushPara();
      flushQuote();
      const ordered = !!n;
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { ordered, start: n ? Number(n[1]) : 1, items: [] };
      }
      list.items.push(b ? b[1] : n![2]);
      continue;
    }
    if (list) {
      // A line under a list item continues that item.
      list.items[list.items.length - 1] += `\n${line.trim()}`;
      continue;
    }
    if (quote.length) {
      quote.push(line);
      continue;
    }
    para.push(line);
  }
  flushAll();
  return blocks;
}
