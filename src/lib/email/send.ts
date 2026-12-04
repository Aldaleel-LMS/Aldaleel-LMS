import { createClient } from "@/lib/supabase/server";

type Email = { to: string; subject: string; text: string };

/**
 * Sends a transactional email through the "send-email" Supabase Edge Function, which holds
 * the Resend key. Without the key the function does nothing and in-app notifications still
 * reach the user. Never throws, so a mail outage cannot break an enrollment or payment.
 */
export async function sendEmail({ to, subject, text }: Email): Promise<"sent" | "skipped" | "failed"> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.functions.invoke<{ status?: string }>("send-email", {
      body: { to, subject, text },
    });
    if (error) return "failed";
    return data?.status === "sent" ? "sent" : "skipped";
  } catch {
    return "failed";
  }
}
