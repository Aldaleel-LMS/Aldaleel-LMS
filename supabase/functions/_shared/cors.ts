// The static site lives on GitHub Pages, so the browser calls these functions cross-origin.
// ALLOWED_ORIGIN is the site origin without a path (for example https://aldaleel-lms.github.io).
const allowed = (Deno.env.get("ALLOWED_ORIGIN") ?? "https://aldaleel-lms.github.io").split(",").map((s) => s.trim());

export function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get("origin") ?? "";
  const allow = allowed.includes(origin) ? origin : allowed[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Expose-Headers": "X-Tutor-Remaining",
    Vary: "Origin",
  };
}

export function originAllowed(request: Request): boolean {
  return allowed.includes(request.headers.get("origin") ?? "");
}

export function json(request: Request, status: number, error: string, extra: Record<string, unknown> = {}) {
  return new Response(JSON.stringify({ error, ...extra }), {
    status,
    headers: { ...corsHeaders(request), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export function ok(request: Request, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { ...corsHeaders(request), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
