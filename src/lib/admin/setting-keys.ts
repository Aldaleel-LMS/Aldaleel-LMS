export const SETTING_KEYS = [
  "page.about",
  "page.consulting",
  "page.corporate",
  "page.faq",
  "page.privacy",
  "page.terms",
  "contact.email",
  "contact.phone",
  "contact.address",
  "payment.bank_details",
] as const;

/** Keys whose values are long texts (the rest are single lines). */
export const LONG_SETTING_KEYS = new Set<string>([
  "page.about",
  "page.consulting",
  "page.corporate",
  "page.faq",
  "page.privacy",
  "page.terms",
  "contact.address",
  "payment.bank_details",
]);
