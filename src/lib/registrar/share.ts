// Sending a receipt: a ready message with the verification link, opened in the officer's
// own WhatsApp or email app. Nothing is sent by the platform itself.

/** The public page of a receipt. */
export function receiptUrl(siteUrl: string, locale: string, code: string): string {
  return `${siteUrl.replace(/\/+$/, "")}/${locale}/verify/receipt/?code=${encodeURIComponent(code)}`;
}

/** Full when nothing is left to pay after this receipt. */
export function receiptKind(balance: number | string | null): "full" | "partial" {
  return balance != null && Number(balance) <= 0 ? "full" : "partial";
}

/**
 * International form of a phone number as wa.me wants it (digits only), taking local
 * numbers (091 234 5678) as Libyan. Null when it cannot be a whole number.
 */
export function whatsappNumber(phone: string | null | undefined): string | null {
  const raw = (phone ?? "").trim();
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (!raw.startsWith("+")) {
    if (/^09\d{8}$/.test(digits)) digits = `218${digits.slice(1)}`;
    else if (/^9\d{8}$/.test(digits)) digits = `218${digits}`;
    else if (digits.startsWith("0")) return null;
  }
  return digits.length >= 10 && digits.length <= 15 ? digits : null;
}

/** Without a usable number WhatsApp asks whom to send to. */
export function whatsappLink(phone: string | null | undefined, text: string): string {
  return `https://wa.me/${whatsappNumber(phone) ?? ""}?text=${encodeURIComponent(text)}`;
}

export function mailtoLink(email: string | null | undefined, subject: string, body: string): string {
  const to = encodeURIComponent(email ?? "").replace(/%40/g, "@");
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
