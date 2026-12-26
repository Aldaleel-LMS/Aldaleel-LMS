export const ROLES = ["student", "trainer", "admin", "registrar", "collector"] as const;
export type Role = (typeof ROLES)[number];

/** Where each role lands after sign-in, in priority order. */
export function homePortal(roles: readonly Role[]): string {
  if (roles.includes("admin")) return "/admin";
  if (roles.includes("registrar")) return "/registration";
  return roles.includes("collector") ? "/registration/collection" : "/learn";
}

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}
