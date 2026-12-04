import Anthropic from "@anthropic-ai/sdk";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { TUTOR_MODEL, tutorConfigured } from "@/lib/tutor/config";
import { TUTOR_SYSTEM } from "@/lib/tutor/prompt";
import { tutorRequestSchema } from "@/lib/validation/tutor";

// The AI tutor. The key stays on the server, the daily allowance is claimed in the
// database before the model is called, and the conversation is never stored or logged.

export const dynamic = "force-dynamic";

const json = (status: number, error: string, extra: Record<string, unknown> = {}) =>
  Response.json({ error, ...extra }, { status, headers: { "Cache-Control": "no-store" } });

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json(403, "notAllowed");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return json(401, "signIn");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json(400, "invalid");
  }
  const parsed = tutorRequestSchema.safeParse(body);
  if (!parsed.success) return json(400, "invalid");
  if (!tutorConfigured()) return json(503, "notEnabled");

  const { data: remaining, error: claimError } = await supabase.rpc("ai_claim_message");
  if (claimError) {
    if (claimError.hint === "ai_daily_limit") return json(429, "dailyLimit", { remaining: 0 });
    if (claimError.code === "42501") return json(403, "notEligible");
    return json(500, "generic");
  }

  const t = await getTranslations({ locale: parsed.data.locale, namespace: "Tutor" });
  const client = new Anthropic({ apiKey: process.env.AI_PROVIDER_API_KEY });
  const stream = client.beta.messages.stream({
    model: TUTOR_MODEL,
    max_tokens: 16000,
    // Chat answers do well at low effort; raise it with AI_TUTOR_EFFORT if needed.
    output_config: { effort: (process.env.AI_TUTOR_EFFORT as "low" | "medium" | "high") || "low" },
    // If a safety classifier declines, the API retries on a suitable model in the same call.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: [{ type: "text", text: TUTOR_SYSTEM, cache_control: { type: "ephemeral" } }],
    messages: parsed.data.messages,
  });

  const encoder = new TextEncoder();
  const body_ = new ReadableStream<Uint8Array>({
    async start(controller) {
      let wrote = false;
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            wrote = true;
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal") {
          controller.enqueue(encoder.encode(`${wrote ? "\n\n" : ""}${t("refused")}`));
        } else if (final.stop_reason === "max_tokens") {
          controller.enqueue(encoder.encode(`\n\n${t("cutOff")}`));
        }
        const u = final.usage;
        await supabase.rpc("ai_record_tokens", {
          p_in:
            (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0),
          p_out: u.output_tokens ?? 0,
        });
      } catch (error) {
        // Log only the error class and status, never the conversation.
        const status = error instanceof Anthropic.APIError ? error.status : undefined;
        console.error("tutor: provider error", error instanceof Error ? error.name : "unknown", status ?? "");
        controller.enqueue(encoder.encode(`${wrote ? "\n\n" : ""}${t("providerError")}`));
      } finally {
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(body_, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Tutor-Remaining": String(remaining ?? 0),
    },
  });
}
