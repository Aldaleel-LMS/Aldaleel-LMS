// The AI tutor for the static site (replaces the Next.js /api/tutor route).
// The API key stays here as a Supabase secret, the daily allowance is claimed in the
// database before the model is called, and the conversation is never stored or logged.
//
// Secrets: AI_PROVIDER_API_KEY (required), AI_TUTOR_MODEL, AI_TUTOR_EFFORT, ALLOWED_ORIGIN.
import Anthropic from "npm:@anthropic-ai/sdk@1.17.0";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { corsHeaders, json, originAllowed } from "../_shared/cors.ts";
import { TUTOR_SYSTEM } from "./prompt.ts";

const MAX_TURNS = 20;
const MAX_CHARS = 4000;
const MAX_TOTAL = 24_000;

const TEXT = {
  ar: {
    refused: "لا يستطيع المساعد المساعدة في هذا الطلب. جرّب صياغة سؤالك بطريقة أخرى.",
    cutOff: "(انقطعت الإجابة. اطلب من المساعد أن يُكمل.)",
    providerError: "تعذّر على المساعد الإجابة الآن. حاول مرة أخرى بعد قليل.",
  },
  en: {
    refused: "The tutor can't help with this request. Try asking in a different way.",
    cutOff: "(The answer was cut short. Ask the tutor to continue.)",
    providerError: "The tutor couldn't answer just now. Please try again in a moment.",
  },
} as const;

type Turn = { role: "user" | "assistant"; content: string };

function parseBody(body: unknown): { locale: "ar" | "en"; messages: Turn[] } | null {
  if (!body || typeof body !== "object") return null;
  const b = body as { locale?: unknown; messages?: unknown };
  const locale = b.locale === "en" ? "en" : "ar";
  if (!Array.isArray(b.messages) || b.messages.length < 1 || b.messages.length > MAX_TURNS) return null;
  const messages: Turn[] = [];
  let total = 0;
  for (const [i, m] of b.messages.entries()) {
    if (!m || typeof m !== "object") return null;
    const { role, content } = m as { role?: unknown; content?: unknown };
    if (role !== (i % 2 === 0 ? "user" : "assistant")) return null;
    if (typeof content !== "string") return null;
    const text = content.trim();
    if (text.length < 1 || text.length > MAX_CHARS) return null;
    total += text.length;
    messages.push({ role: role as Turn["role"], content: text });
  }
  if (messages[messages.length - 1].role !== "user" || total > MAX_TOTAL) return null;
  return { locale, messages };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request) });
  if (request.method !== "POST") return json(request, 405, "notAllowed");
  if (!originAllowed(request)) return json(request, 403, "notAllowed");

  const auth = request.headers.get("Authorization");
  if (!auth) return json(request, 401, "signIn");
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false },
  });
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return json(request, 401, "signIn");

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json(request, 400, "invalid");
  }
  const parsed = parseBody(raw);
  if (!parsed) return json(request, 400, "invalid");

  const apiKey = Deno.env.get("AI_PROVIDER_API_KEY");
  if (!apiKey) return json(request, 503, "notEnabled");

  const { data: remaining, error: claimError } = await supabase.rpc("ai_claim_message");
  if (claimError) {
    if (claimError.hint === "ai_daily_limit") return json(request, 429, "dailyLimit", { remaining: 0 });
    if (claimError.code === "42501") return json(request, 403, "notEligible");
    return json(request, 500, "generic");
  }

  const t = TEXT[parsed.locale];
  const client = new Anthropic({ apiKey });
  const stream = client.beta.messages.stream({
    model: Deno.env.get("AI_TUTOR_MODEL") || "claude-opus-5-5",
    max_tokens: 16000,
    output_config: { effort: (Deno.env.get("AI_TUTOR_EFFORT") as "low" | "medium" | "high") || "low" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: [{ type: "text", text: TUTOR_SYSTEM, cache_control: { type: "ephemeral" } }],
    messages: parsed.messages,
  });

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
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
          controller.enqueue(encoder.encode(`${wrote ? "\n\n" : ""}${t.refused}`));
        } else if (final.stop_reason === "max_tokens") {
          controller.enqueue(encoder.encode(`\n\n${t.cutOff}`));
        }
        const u = final.usage;
        await supabase.rpc("ai_record_tokens", {
          p_in: (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0),
          p_out: u.output_tokens ?? 0,
        });
      } catch (error) {
        // Log only the error class and status, never the conversation.
        const status = error instanceof Anthropic.APIError ? error.status : undefined;
        console.error("tutor: provider error", error instanceof Error ? error.name : "unknown", status ?? "");
        controller.enqueue(encoder.encode(`${wrote ? "\n\n" : ""}${t.providerError}`));
      } finally {
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(body, {
    headers: {
      ...corsHeaders(request),
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Tutor-Remaining": String(remaining ?? 0),
    },
  });
});
