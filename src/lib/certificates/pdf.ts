// Turns an element already on the page (the certificate sheet) into a one-page A4 landscape PDF,
// in the browser: the element is redrawn as a picture, and the picture is wrapped in a PDF.

const asDataUrl = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error("asset");
  const blob = await res.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
};

/** The page's own web fonts used by the element, carried inside the picture. */
async function fontCss(families: Set<string>) {
  const faces: Promise<string>[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    for (const rule of Array.from(sheet.cssRules)) {
      if (!(rule instanceof CSSFontFaceRule)) continue;
      const get = (p: string) => rule.style.getPropertyValue(p);
      const family = get("font-family").replace(/["']/g, "");
      const src = /url\(["']?([^"')]+)["']?\)/.exec(get("src"))?.[1];
      if (!families.has(family) || !src) continue;
      faces.push(
        asDataUrl(new URL(src, sheet.href ?? document.baseURI).href).then(
          (data) =>
            `@font-face{font-family:"${family}";font-style:${get("font-style") || "normal"};font-weight:${get("font-weight") || "400"};` +
            `${get("unicode-range") ? `unicode-range:${get("unicode-range")};` : ""}src:url(${data})}`,
        ),
      );
    }
  }
  return (await Promise.all(faces)).join("");
}

/** A JPEG of the element as it looks, at its own size. */
async function picture(element: HTMLElement) {
  const { width, height } = element.getBoundingClientRect();
  const clone = element.cloneNode(true) as HTMLElement;
  const from = [element, ...Array.from(element.querySelectorAll<HTMLElement>("*"))];
  const to = [clone, ...Array.from(clone.querySelectorAll<HTMLElement>("*"))];
  const families = new Set<string>();
  from.forEach((node, i) => {
    const style = getComputedStyle(node);
    for (const name of Array.from(style)) {
      if (!name.startsWith("--")) to[i].style.setProperty(name, style.getPropertyValue(name));
    }
    for (const f of style.fontFamily.split(",")) families.add(f.trim().replace(/["']/g, ""));
  });
  await Promise.all(
    to.map(async (node) => {
      if (node instanceof HTMLImageElement) node.src = await asDataUrl(node.src);
    }),
  );
  const css = document.createElement("style");
  css.textContent = await fontCss(families);
  clone.prepend(css);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
    `<foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(clone)}</foreignObject></svg>`;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  // The fonts inside the picture are read after it loads.
  await new Promise((resolve) => setTimeout(resolve, 300));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  const jpeg = atob(canvas.toDataURL("image/jpeg", 0.92).split(",")[1]);
  return { jpeg, width: canvas.width, height: canvas.height };
}

/** The PDF file as a binary string (one character per byte). A4 landscape, the picture filling the page. */
export function pdfFromJpeg(jpeg: string, width: number, height: number) {
  const draw = "q 841.89 0 0 595.28 0 0 cm /Im Do Q";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 841.89 595.28] /Resources << /XObject << /Im 4 0 R >> >> /Contents 5 0 R >>",
    `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n${jpeg}\nendstream`,
    `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((body, i) => {
    const at = pdf.length;
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((at) => `${String(at).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return pdf;
}

/** The element as a PDF file, Base64 encoded. */
export async function elementToPdfBase64(element: HTMLElement) {
  await document.fonts.ready;
  const { jpeg, width, height } = await picture(element);
  return btoa(pdfFromJpeg(jpeg, width, height));
}
