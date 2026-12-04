import { describe, expect, it } from "vitest";
import { isProtectedPath, safeNextPath, splitLocale } from "@/lib/auth/paths";
import { homePortal } from "@/lib/auth/roles";

describe("splitLocale", () => {
  it("splits a locale-prefixed path", () => {
    expect(splitLocale("/en/learn/x")).toEqual({ locale: "en", rest: "/learn/x" });
  });
  it("falls back to Arabic when no locale prefix", () => {
    expect(splitLocale("/learn")).toEqual({ locale: "ar", rest: "/learn" });
  });
});

describe("isProtectedPath", () => {
  it.each(["/learn", "/learn/1", "/admin", "/trainer/g", "/org", "/account"])("protects %s", (p) => {
    expect(isProtectedPath(p)).toBe(true);
  });
  it.each(["/", "/programs", "/auth/login", "/learning", "/administrator"])("leaves %s public", (p) => {
    expect(isProtectedPath(p)).toBe(false);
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
    expect(safeNextPath(next as string, "ar")).toBe("/ar/learn");
  });
});

describe("homePortal", () => {
  it("prefers admin, then trainer, then org, then student", () => {
    expect(homePortal(["student", "admin"])).toBe("/admin");
    expect(homePortal(["student", "trainer"])).toBe("/trainer");
    expect(homePortal(["org_admin", "student"])).toBe("/org");
    expect(homePortal(["student"])).toBe("/learn");
    expect(homePortal([])).toBe("/learn");
  });
});
