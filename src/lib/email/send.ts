import "server-only";

type Email = { to: string; subject: string; text: string };

/**
 * Sends a transactional email through Resend when RESEND_API_KEY and EMAIL_FROM
 * are set. Without them it does nothing: in-app notifications still reach the
 * user. Never throws, so a mail outage cannot break an enrollment or payment.
 */
export async function sendEmail({ to, subject, text }: Email): Promise<"sent" | "skipped" | "failed"> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) return "skipped";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject, text }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}
