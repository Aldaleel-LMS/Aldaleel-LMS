import { PDFDocument, degrees } from "pdf-lib";

const MARGIN = 14;

/** Puts the notice picture at the bottom of every page, upright whatever the page's rotation. */
export async function stampPdf(source: ArrayBuffer | Uint8Array, notice: Uint8Array): Promise<Uint8Array> {
  // An encrypted file cannot be stamped; loading it throws, and the original is not handed out.
  const doc = await PDFDocument.load(source);
  const image = await doc.embedPng(notice);
  for (const page of doc.getPages()) {
    const box = page.getCropBox();
    const turn = ((page.getRotation().angle % 360) + 360) % 360;
    const across = turn % 180 === 0 ? box.width : box.height;
    // The picture is drawn at four times its printed size, to stay sharp.
    const width = Math.min(image.width / 4, across - 2 * MARGIN);
    const height = (image.height * width) / image.width;
    const gap = (across - width) / 2;
    const at =
      turn === 90
        ? { x: box.x + box.width - MARGIN, y: box.y + gap }
        : turn === 180
          ? { x: box.x + box.width - gap, y: box.y + box.height - MARGIN }
          : turn === 270
            ? { x: box.x + MARGIN, y: box.y + box.height - gap }
            : { x: box.x + gap, y: box.y + MARGIN };
    page.drawImage(image, { ...at, width, height, rotate: degrees(turn) });
  }
  return doc.save();
}
