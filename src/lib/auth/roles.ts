export const ROLES = ["student", "trainer", "admin", "registrar"] as const;
export type Role = (typeof ROLES)[number];

/** Where each role lands after sign-in, in priority order. */
export function homePortal(roles: readonly Role[]): string {
  return roles.includes("admin") ? "/admin" : "/account";
}

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}
