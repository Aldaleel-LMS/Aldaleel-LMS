export const ROLES = ["student", "trainer", "admin", "registrar"] as const;
export type Role = (typeof ROLES)[number];

/** A trainer who is not also a trainee has no trainee panel. */
export const studiesNot = (roles: readonly Role[]) => roles.includes("trainer") && !roles.includes("student");

/** Where each role lands after sign-in, in priority order. */
export function homePortal(roles: readonly Role[]): string {
  if (roles.includes("admin")) return "/admin";
  if (roles.includes("registrar")) return "/registration";
  return studiesNot(roles) ? "/trainer" : "/learn";
}

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}
