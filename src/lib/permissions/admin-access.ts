import type { Role } from "@/lib/auth/roles";

/**
 * Who may open which page of the admin dashboard. Admins open every page. A trainer (who used to
 * have a portal of their own at /trainer) opens only the pages below; everything else shows
 * "no access". This only decides what the screen shows: the database (RLS and the trainer_* RPCs)
 * still limits every read and write to the trainer's own groups and questions.
 */
export const TRAINING_PATHS = ["/admin/sessions", "/admin/my-groups", "/admin/materials", "/admin/progress", "/admin/reports"];

const TRAINER_PATHS = [...TRAINING_PATHS, "/admin/questions", "/admin/tutor", "/admin/permissions"];

/** The Registration & Payment Officer's section of the dashboard (its five pages live under it). */
export const REGISTRATION_PATH = "/admin/registration";
const REGISTRAR_PATHS = [REGISTRATION_PATH, "/admin/permissions"];

const within = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

export function canOpenAdminPath(roles: readonly Role[], pathname: string): boolean {
  const path = pathname.replace(/\/$/, "") || "/";
  if (roles.includes("admin")) return true;
  if (roles.includes("registrar") && REGISTRAR_PATHS.some((p) => within(path, p))) return true;
  if (!roles.includes("trainer")) return false;
  return path === "/admin" || TRAINER_PATHS.some((p) => within(path, p));
}
