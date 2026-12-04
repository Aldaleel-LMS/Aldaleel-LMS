import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "./dal";
import type { Role } from "./roles";

export class NotAllowedError extends Error {}

/**
 * For server actions: the caller must be signed in with one of the roles.
 * RLS checks the matching permission again on every write.
 */
export async function requireRoleForAction(roles: Role[] = ["admin"]) {
  const user = await getCurrentUser();
  if (!user || !(user.roles.includes("admin") || user.roles.some((r) => roles.includes(r)))) {
    throw new NotAllowedError("not_allowed");
  }
  return { user, supabase: await createClient() };
}
