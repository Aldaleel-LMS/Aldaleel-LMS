export const ROLES = ["student", "trainer", "admin", "registrar"] as const;
export type Role = (typeof ROLES)[number];

/** Where each role lands after sign-in, in priority order. */
const PORTAL_BY_ROLE: [Role, string][] = [
  ["admin", "/admin"],
  ["trainer", "/admin"],
  ["registrar", "/admin/registration"],
  ["student", "/learn"],
];

export function homePortal(roles: readonly Role[]): string {
  return PORTAL_BY_ROLE.find(([r]) => roles.includes(r))?.[1] ?? "/learn";
}

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}
