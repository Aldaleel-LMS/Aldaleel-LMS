// Input rules for an account created by an admin (Admin > Users > Add user).
// Shared by the admin-users Edge Function (Deno) and the site (Next.js, unit tests),
// so keep it free of runtime-specific APIs and imports.
// Error values are translation keys under "Forms.errors".

export const NEW_USER_ROLES = ["student", "trainer", "org_admin", "admin"] as const;
export type NewUserRole = (typeof NEW_USER_ROLES)[number];

export type NewUser = {
  full_name_ar: string;
  full_name_en: string | null;
  phone: string | null;
  email: string;
  role: NewUserRole;
  /** YYYY-MM-DD, or null for today. */
  joined_on: string | null;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[0-9 ]{7,20}$/; // same check as profiles.phone
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const text = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");

export function validateNewUser(
  raw: Record<string, unknown>,
  today: Date = new Date(),
): { ok: true; value: NewUser } | { ok: false; fieldErrors: Record<string, string> } {
  const errors: Record<string, string> = {};

  const nameAr = text(raw.full_name_ar);
  if (!nameAr) errors.full_name_ar = "required";
  else if (nameAr.length > 120) errors.full_name_ar = "tooLong";

  const nameEn = text(raw.full_name_en);
  if (nameEn.length > 120) errors.full_name_en = "tooLong";

  // Arabic-Indic digits are common on phones here; store Western digits.
  const phone = text(raw.phone)
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[-()]/g, "");
  if (phone && !PHONE.test(phone)) errors.phone = "phone";

  const email = text(raw.email).toLowerCase();
  if (!email) errors.email = "required";
  else if (email.length > 254 || !EMAIL.test(email)) errors.email = "email";

  const role = NEW_USER_ROLES.find((r) => r === raw.role);
  if (!role) errors.role = "invalid";

  const joined = text(raw.joined_on);
  if (joined) {
    const d = new Date(`${joined}T12:00:00Z`);
    const todayIso = today.toISOString().slice(0, 10);
    if (!DATE.test(joined) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== joined) {
      errors.joined_on = "invalid";
    } else if (joined > todayIso) errors.joined_on = "futureDate";
    else if (joined < "2000-01-01") errors.joined_on = "invalid";
  }

  if (Object.keys(errors).length) return { ok: false, fieldErrors: errors };
  return {
    ok: true,
    value: {
      full_name_ar: nameAr,
      full_name_en: nameEn || null,
      phone: phone || null,
      email,
      role: role!,
      joined_on: joined || null,
    },
  };
}

/**
 * Whether two stored phone numbers are the same line: digits only, compared on the last
 * 9 digits when both have that many, so "091 234 5678", "0912345678" and "+218912345678" match.
 */
export function samePhone(a: string | null | undefined, b: string | null | undefined): boolean {
  const da = (a ?? "").replace(/\D/g, "");
  const db = (b ?? "").replace(/\D/g, "");
  if (!da || !db) return false;
  if (da.length >= 9 && db.length >= 9) return da.slice(-9) === db.slice(-9);
  return da === db;
}
