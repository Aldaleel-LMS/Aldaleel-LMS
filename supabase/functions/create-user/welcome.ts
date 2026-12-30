// The welcome email for an account staff created. Sent through Resend; without RESEND_API_KEY and
// EMAIL_FROM nothing is sent. The password is temporary (replaced at first sign-in) and is never logged.
const SITE = "https://aldaleel-lms.github.io/Aldaleel-LMS";

type Account = { name: string; email: string; password: string; locale: string };

export function welcomeMessage({ name, email, password, locale }: Account) {
  const link = `${SITE}/${locale}/auth/login/`;
  if (locale === "en") {
    return {
      subject: "Welcome to the Aldaleel platform",
      text: `Hello ${name},\n\nWelcome to the Aldaleel training platform. An account has been created for you.\n\nEmail: ${email}\nTemporary password: ${password}\n\nSign in: ${link}\nYou will be asked to choose your own password at your first sign-in. Do not share this message.`,
    };
  }
  return {
    subject: "مرحباً بك في منصة الدليل الرقمي",
    text: `مرحباً ${name}،\n\nأهلاً بك في منصة الدليل الرقمي للتدريب. أُنشئ لك حساب في المنصة.\n\nالبريد الإلكتروني: ${email}\nكلمة السر المؤقتة: ${password}\n\nرابط الدخول: ${link}\nسيُطلب منك اختيار كلمة سر خاصة بك عند أول دخول. لا تشارك هذه الرسالة مع أحد.`,
  };
}

export async function sendWelcome(account: Account): Promise<"sent" | "skipped" | "failed"> {
  const key = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("EMAIL_FROM");
  if (!key || !from) return "skipped";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: account.email, ...welcomeMessage(account) }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}
