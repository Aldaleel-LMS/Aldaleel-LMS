/**
 * The tutor runs in a Supabase Edge Function ("tutor") that holds the API key. The browser
 * cannot see the key, so the site is told at build time whether the function is set up.
 * Set NEXT_PUBLIC_TUTOR_ENABLED=true once AI_PROVIDER_API_KEY exists as a Supabase secret.
 */
export const TUTOR_MODEL = process.env.NEXT_PUBLIC_AI_TUTOR_MODEL || "claude-opus-5-5";

export function tutorConfigured(): boolean {
  return process.env.NEXT_PUBLIC_TUTOR_ENABLED === "true";
}
