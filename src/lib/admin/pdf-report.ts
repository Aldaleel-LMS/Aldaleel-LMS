// A table report as a real PDF file, so its page direction does not depend on a print window.
// Each page is drawn on a canvas (the browser shapes Arabic correctly) and stored as a picture.

const A4 = { short: 595, long: 842 }; // points
const MARGIN = 28;
const PAD = 4;
const SIZE = 9;
const LINE = 13;
const SCALE = 2.5; // canvas pixels per point, about 180 dpi

export type Report = { title: string; head: string[]; rows: string[][]; rightToLeft: boolean };

const isArabic = (s: string) => /[\u0600-\u06FF]/.test(s);

/** Words onto lines no wider than `width`; a longer word (an email) is cut. */
function wrap(text: string, width: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const joined = line ? `${line} ${word}` : word;
    if (measure(joined) <= width) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const ch of word) {
      if (line && measure(line + ch) > width) {
        lines.push(line);
        line = "";
      }
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines.length > 0 ? lines : [""];
}

/** A PDF with one full-page JPEG per page. */
export function pdfFromJpegs(
  pages: { jpeg: Uint8Array; pixels: [number, number] }[],
  [width, height]: [number, number],
): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (data: string | Uint8Array) => {
    const bytes = typeof data === "string" ? enc.encode(data) : data;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (id: number, body: string, stream?: Uint8Array) => {
    offsets[id] = length;
    push(`${id} 0 obj\n${body}\n`);
    if (stream) {
      push("stream\n");
      push(stream);
      push("\nendstream\n");
    }
    push("endobj\n");
  };

  push("%PDF-1.4\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
  object(2, `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  pages.forEach(({ jpeg, pixels }, i) => {
    const id = 3 + i * 3;
    const draw = enc.encode(`q ${width} 0 0 ${height} 0 0 cm /Im Do Q`);
    object(
      id,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Contents ${id + 1} 0 R /Resources << /XObject << /Im ${id + 2} 0 R >> >> >>`,
    );
    object(id + 1, `<< /Length ${draw.length} >>`, draw);
    object(
      id + 2,
      `<< /Type /XObject /Subtype /Image /Width ${pixels[0]} /Height ${pixels[1]} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`,
      jpeg,
    );
  });
  const start = length;
  const count = 3 + pages.length * 3;
  push(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let id = 1; id < count; id++) push(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/** Portrait when every column fits an upright page, else landscape. */
export async function writePdfReport({ title, head, rows, rightToLeft }: Report): Promise<Uint8Array> {
  await document.fonts.ready;
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const font = (size: number, bold: boolean) => `${bold ? 700 : 400} ${size}px ${family}`;
  const measure = (bold: boolean) => (s: string) => {
    ctx.font = font(SIZE, bold);
    return ctx.measureText(s).width;
  };

  const natural = head.map((h, i) =>
    Math.ceil(Math.max(measure(true)(h), ...rows.map((r) => measure(false)(r[i] ?? ""))) + PAD * 2 + 1),
  );
  const total = natural.reduce((a, b) => a + b, 0);
  const landscape = total > A4.short - MARGIN * 2;
  const [width, height] = landscape ? [A4.long, A4.short] : [A4.short, A4.long];
  const usable = width - MARGIN * 2;
  // Spare room is shared out; a too wide table narrows only its wider columns, which then wrap.
  let widths = natural.map((w) => (w * usable) / total);
  if (total > usable) {
    let cap = usable / head.length;
    for (let step = 0; step < 20; step++) {
      const narrow = natural.filter((w) => w <= cap);
      const next = (usable - narrow.reduce((a, b) => a + b, 0)) / (head.length - narrow.length);
      if (next <= cap) break;
      cap = next;
    }
    widths = natural.map((w) => Math.min(w, cap));
  }

  const cellLines = (cells: string[], bold: boolean) =>
    widths.map((w, i) => wrap(cells[i] ?? "", w - PAD * 2, measure(bold)));
  const rowHeight = (lines: string[][]) => Math.max(...lines.map((l) => l.length)) * LINE + PAD * 2;

  const text = (s: string, x: number, y: number) => {
    ctx.direction = isArabic(s) ? "rtl" : "ltr";
    ctx.textAlign = rightToLeft ? "right" : "left";
    ctx.textBaseline = "middle";
    ctx.fillText(s, x, y);
  };

  const pages: { jpeg: Uint8Array; pixels: [number, number] }[] = [];
  let y = 0;
  const drawRow = (lines: string[][], bold: boolean) => {
    const h = rowHeight(lines);
    let x = rightToLeft ? width - MARGIN : MARGIN;
    lines.forEach((cell, i) => {
      const left = rightToLeft ? x - widths[i] : x;
      if (bold) {
        ctx.fillStyle = "#e4f1f0";
        ctx.fillRect(left, y, widths[i], h);
      }
      ctx.strokeStyle = "#d5dfe1";
      ctx.lineWidth = 0.6;
      ctx.strokeRect(left, y, widths[i], h);
      ctx.fillStyle = "#17262b";
      ctx.font = font(SIZE, bold);
      const edge = rightToLeft ? left + widths[i] - PAD : left + PAD;
      cell.forEach((line, n) => text(line, edge, y + PAD + LINE * n + LINE / 2));
      x += rightToLeft ? -widths[i] : widths[i];
    });
    y += h;
  };
  const headLines = cellLines(head, true);
  const newPage = () => {
    canvas.width = Math.round(width * SCALE);
    canvas.height = Math.round(height * SCALE);
    ctx.scale(SCALE, SCALE);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    y = MARGIN;
    if (pages.length === 0) {
      ctx.fillStyle = "#0f6e6b";
      ctx.font = font(14, true);
      text(title, rightToLeft ? width - MARGIN : MARGIN, y + 8);
      y += 26;
    }
    drawRow(headLines, true);
  };
  const endPage = () => {
    const base64 = canvas.toDataURL("image/jpeg", 0.92).split(",")[1];
    pages.push({
      jpeg: Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)),
      pixels: [canvas.width, canvas.height],
    });
  };

  newPage();
  for (const row of rows) {
    const lines = cellLines(row, false);
    if (y + rowHeight(lines) > height - MARGIN) {
      endPage();
      newPage();
    }
    drawRow(lines, false);
  }
  endPage();
  return pdfFromJpegs(pages, [width, height]);
}
