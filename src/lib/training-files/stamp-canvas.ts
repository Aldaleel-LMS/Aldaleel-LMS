import { stampFacts, type StampImages } from "./stamp-pdf";

/**
 * Draws the stamp text to PNG in the browser. A canvas uses the browser's own
 * text engine, so Arabic is shaped and ordered correctly (PDF-lib's fonts cannot).
 */

const FONT = '"Noto Naskh Arabic", Tahoma, "Segoe UI", Arial, sans-serif';

function canvasToPng(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(async (blob) => {
      if (!blob) return reject(new Error("canvas"));
      resolve(new Uint8Array(await blob.arrayBuffer()));
    }, "image/png");
  });
}

/** Shrinks the font until `text` fits in `maxWidth`. */
function fit(ctx: CanvasRenderingContext2D, text: string, size: number, maxWidth: number, weight = "") {
  let s = size;
  for (;;) {
    ctx.font = `${weight} ${s}px ${FONT}`.trim();
    if (ctx.measureText(text).width <= maxWidth || s <= 10) return s;
    s -= 2;
  }
}

export async function renderStampImages(
  facts: ReturnType<typeof stampFacts>,
  name: string,
  rtl: boolean,
): Promise<StampImages> {
  if (typeof document !== "undefined" && document.fonts?.ready) await document.fonts.ready;

  // Footer: white strip, the three facts separated by bars, on one line.
  const fw = 2000;
  const fh = 60;
  const footer = document.createElement("canvas");
  footer.width = fw;
  footer.height = fh;
  const f = footer.getContext("2d")!;
  f.fillStyle = "rgba(255,255,255,0.92)";
  f.fillRect(0, 0, fw, fh);
  f.fillStyle = "#1f2a44";
  f.direction = rtl ? "rtl" : "ltr";
  f.textBaseline = "middle";
  f.textAlign = "center";
  const line = facts.join("   |   ");
  fit(f, line, 34, fw - 40);
  f.fillText(line, fw / 2, fh / 2 + 1);

  // Mark: the name alone, large, grey.
  const mw = 1600;
  const mh = 220;
  const mark = document.createElement("canvas");
  mark.width = mw;
  mark.height = mh;
  const m = mark.getContext("2d")!;
  m.fillStyle = "#555";
  m.direction = rtl ? "rtl" : "ltr";
  m.textBaseline = "middle";
  m.textAlign = "center";
  fit(m, name, 140, mw - 40, "bold");
  m.fillText(name, mw / 2, mh / 2);

  return {
    footer: await canvasToPng(footer),
    footerAspect: fw / fh,
    mark: await canvasToPng(mark),
    markAspect: mw / mh,
  };
}
