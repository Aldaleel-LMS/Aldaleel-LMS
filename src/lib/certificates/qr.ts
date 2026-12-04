import "server-only";
import QRCode from "qrcode";

/** An inline SVG QR code for a verification link (error correction M). */
export async function qrSvg(text: string): Promise<string> {
  return QRCode.toString(text, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 0,
    color: { dark: "#24275E", light: "#0000" },
  });
}
