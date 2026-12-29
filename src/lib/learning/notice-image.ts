/** The notice as a PNG. The browser draws the text, so Arabic is joined and ordered correctly. */
export async function noticeImage(text: string, rtl: boolean): Promise<Uint8Array> {
  const font = "600 36px Calibri, Arial, sans-serif";
  const canvas = document.createElement("canvas");
  const measure = canvas.getContext("2d")!;
  measure.font = font;
  canvas.width = Math.ceil(measure.measureText(text).width) + 40;
  canvas.height = 60;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = font;
  ctx.direction = rtl ? "rtl" : "ltr";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#374151";
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!blob) throw new Error("notice");
  return new Uint8Array(await blob.arrayBuffer());
}
