import { createBrowserClient } from "@supabase/ssr";
import { publicEnv } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * The static build runs everything in the browser, so the "server" client of the
 * original app is now the browser client (same name, so callers are unchanged).
 * The session lives in cookies written by Supabase; RLS decides what each user can read.
 */
let client: ReturnType<typeof createBrowserClient<Database>> | null = null;

export async function createClient() {
  client ??= createBrowserClient<Database>(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    { cookieOptions: { sameSite: "lax", secure: typeof location !== "undefined" && location.protocol === "https:" } },
  );
  return client;
}
