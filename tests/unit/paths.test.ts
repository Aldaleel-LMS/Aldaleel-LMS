import { describe, expect, it } from "vitest";
import { safeNextPath, splitLocale } from "@/lib/auth/paths";
import { homePortal } from "@/lib/auth/roles";

describe("splitLocale", () => {
  it("splits a locale-prefixed path", () => {
    expect(splitLocale("/en/learn/x")).toEqual({ locale: "en", rest: "/learn/x" });
  });
  it("falls back to Arabic when no locale prefix", () => {
    expect(splitLocale("/learn")).toEqual({ locale: "ar", rest: "/learn" });
  });
});

describe("safeNextPath", () => {
  it("keeps a same-site locale path", () => {
    expect(safeNextPath("/en/admin", "en")).toBe("/en/admin");
  });
  it.each([
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "javascript:alert(1)",
    "/learn",
    "",
    null,
    undefined,
  ])("rejects %s", (next) => {
    expect(safeNextPath(next as string, "ar")).toBe("/ar/account");
  });
});

describe("homePortal", () => {
  it("sends admins to the dashboard and everyone else to their account", () => {
    expect(homePortal(["student", "admin"])).toBe("/admin");
    expect(homePortal(["student", "trainer"])).toBe("/learn");
    expect(homePortal(["trainer"])).toBe("/trainer");
    expect(homePortal(["student"])).toBe("/learn");
    expect(homePortal([])).toBe("/learn");
  });
});
