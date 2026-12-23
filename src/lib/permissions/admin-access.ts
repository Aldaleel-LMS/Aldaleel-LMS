import type { Role } from "@/lib/auth/roles";

/**
 * Who may open which page of the admin dashboard. Admins open every page. A trainer (who used to
 * have a portal of their own at /trainer) opens only the pages below; everything else shows
 * "no access". This only decides what the screen shows: the database (RLS and RPCs)
 * still limits every read and write to the trainer's own questions.
 */
const TRAINER_PATHS = ["/admin/questions"];

const within = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

export function canOpenAdminPath(roles: readonly Role[], pathname: string): boolean {
  const path = pathname.replace(/\/$/, "") || "/";
  if (roles.includes("admin")) return true;
  if (!roles.includes("trainer")) return false;
  return path === "/admin" || TRAINER_PATHS.some((p) => within(path, p));
}
