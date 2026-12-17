import { degrees, PDFDocument } from "pdf-lib";

/**
 * Personalised copy of a training PDF: every page carries a footer strip and a
 * faint diagonal mark with the trainee's name, the date and the course.
 *
 * The text itself is drawn to PNG images by the browser (see stamp-canvas.ts)
 * because PDF fonts here cannot shape Arabic; this file only places the images,
 * so it also runs under Node for the unit tests.
 */

export type PageGeometry = {
  /** Page /Rotate, clockwise, a multiple of 90. */
  rotation: number;
  /** Visible box in user space (CropBox, else MediaBox). */
  x: number;
  y: number;
  width: number;
  height: number;
};

export type ImagePlacement = { x: number; y: number; rotate: number };

/** Size of the page as shown to the reader (swapped for sideways pages). */
export function displayedSize(g: PageGeometry): { width: number; height: number } {
  return g.rotation % 180 === 0
    ? { width: g.width, height: g.height }
    : { width: g.height, height: g.width };
}

/**
 * Where to draw an image so that it appears with its bottom-left corner at (dx, dy)
 * of the page as the reader sees it, turned `angle` degrees counter-clockwise.
 * Returns the position and rotation to hand to the PDF library (user space).
 */
export function placeImage(g: PageGeometry, dx: number, dy: number, angle = 0): ImagePlacement {
  const r = ((g.rotation % 360) + 360) % 360;
  let x: number;
  let y: number;
  switch (r) {
    case 90:
      x = g.width - dy;
      y = dx;
      break;
    case 180:
      x = g.width - dx;
      y = g.height - dy;
      break;
    case 270:
      x = dy;
      y = g.height - dx;
      break;
    default:
      x = dx;
      y = dy;
  }
  return { x: g.x + x, y: g.y + y, rotate: (angle + r) % 360 };
}

/** Displayed bottom-left corner that puts a w×h image, turned by `angle`, centred on (cx, cy). */
export function cornerForCentre(cx: number, cy: number, w: number, h: number, angle: number) {
  const a = (angle * Math.PI) / 180;
  const ox = -w / 2;
  const oy = -h / 2;
  return { x: cx + ox * Math.cos(a) - oy * Math.sin(a), y: cy + ox * Math.sin(a) + oy * Math.cos(a) };
}

export type StampImages = {
  /** Wide, short PNG with the details (name, course, date). */
  footer: Uint8Array;
  footerAspect: number; // width / height
  /** PNG with the trainee's name, drawn faintly across the page. */
  mark: Uint8Array;
  markAspect: number;
};

const MARK_ANGLE = 35;

/** Returns the stamped copy of the PDF. Throws when the PDF cannot be read (damaged or password-protected). */
export async function stampPdf(source: ArrayBuffer | Uint8Array, images: StampImages): Promise<Uint8Array> {
  const doc = await PDFDocument.load(source);
  const footer = await doc.embedPng(images.footer);
  const mark = await doc.embedPng(images.mark);

  for (const page of doc.getPages()) {
    const box = page.getCropBox();
    const g: PageGeometry = {
      rotation: page.getRotation().angle,
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
    };
    const shown = displayedSize(g);

    // Faint diagonal mark across the middle (drawn first, so the footer sits on top).
    const mw = Math.min(shown.width, shown.height) * 0.8;
    const mh = mw / images.markAspect;
    const c = cornerForCentre(shown.width / 2, shown.height / 2, mw, mh, MARK_ANGLE);
    const mp = placeImage(g, c.x, c.y, MARK_ANGLE);
    page.drawImage(mark, { x: mp.x, y: mp.y, width: mw, height: mh, rotate: degrees(mp.rotate), opacity: 0.16 });

    // Footer strip along the bottom edge, full width.
    const fw = shown.width;
    const fh = fw / images.footerAspect;
    const fp = placeImage(g, 0, 0);
    page.drawImage(footer, { x: fp.x, y: fp.y, width: fw, height: fh, rotate: degrees(fp.rotate) });
  }
  return doc.save();
}

/** The three facts printed on a copy, in one line per language-neutral label order. */
export function stampFacts(input: { name: string; course: string; date: string }, labels: {
  name: string;
  course: string;
  date: string;
}) {
  return [
    `${labels.name}: ${input.name}`,
    `${labels.course}: ${input.course}`,
    `${labels.date}: ${input.date}`,
  ];
}
