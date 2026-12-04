import "server-only";

/** The tutor model. Claude Opus 5.5 by default (plan decision 5: Claude API, company account). */
export const TUTOR_MODEL = process.env.AI_TUTOR_MODEL || "claude-opus-5-5";

/** True when the server has an API key. The key is never sent to the browser. */
export function tutorConfigured(): boolean {
  return Boolean(process.env.AI_PROVIDER_API_KEY);
}
