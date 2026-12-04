import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { ProgressRow } from "./stats";

/** Organizations the signed-in person manages (staff see every organization). */
export const myOrganizations = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_organizations");
  return data ?? [];
});

/** The organization picked with ?org=, or the first one. */
export async function currentOrganization(org: string | string[] | undefined) {
  const list = await myOrganizations();
  const wanted = typeof org === "string" ? org : undefined;
  return { list, current: list.find((o) => o.id === wanted) ?? list[0] ?? null };
}

export const orgProgress = cache(async (orgId: string): Promise<ProgressRow[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("org_employee_progress", { p_org_id: orgId });
  if (error) throw error;
  return data ?? [];
});
