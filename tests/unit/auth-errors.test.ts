import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/env", () => ({ publicEnv: { NEXT_PUBLIC_SITE_URL: "https://example.test" } }));

const { authErrorKey } = await import("@/lib/auth/actions");

describe("authErrorKey", () => {
  it("reports a 5xx answer (e.g. SMTP failure on sign-up) as a server error, not a network error", () => {
    expect(authErrorKey({ name: "AuthRetryableFetchError", status: 500 })).toBe("server");
    expect(authErrorKey({ name: "AuthRetryableFetchError", status: 503 })).toBe("server");
  });

  it("reports an unanswered request as a network error", () => {
    expect(authErrorKey({ name: "AuthRetryableFetchError", status: 0 })).toBe("network");
    expect(authErrorKey({ name: "TypeError" })).toBe("network");
  });

  it("keeps the specific codes", () => {
    expect(authErrorKey({ code: "email_exists", status: 422 })).toBe("emailTaken");
    expect(authErrorKey({ code: "over_email_send_rate_limit", status: 429 })).toBe("rateLimited");
  });
});

describe("registrar signupErrorKey", () => {
  it("names the mail-server failure when Auth answers 5xx", async () => {
    const { signupErrorKey } = await import("@/lib/registrar/actions");
    expect(signupErrorKey({ status: 500, code: "unexpected_failure" })).toBe("signupEmailFailed");
    expect(signupErrorKey({ status: 429 })).toBe("signupRateLimited");
    expect(signupErrorKey({ status: 400 })).toBe("signupFailed");
  });
});
