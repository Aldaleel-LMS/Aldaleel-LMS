import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import { FEATURES, canSee, normalize, searchFeatures, visibleFeatures, type Feature } from "@/lib/search/features";

const APP = path.join(process.cwd(), "src/app/[locale]");
const GROUPS = ["(site)", "(portal)"];

function textIn(locale: "ar" | "en") {
  const items = (locale === "ar" ? ar : en).Search.items as Record<string, { title: string; keywords: string }>;
  return (f: Feature) => items[f.id];
}

describe("feature registry", () => {
  it("has unique ids and hrefs", () => {
    expect(new Set(FEATURES.map((f) => f.id)).size).toBe(FEATURES.length);
    expect(new Set(FEATURES.map((f) => f.href)).size).toBe(FEATURES.length);
  });

  it.each(FEATURES.map((f) => [f.href]))("%s is a real page", (href) => {
    const found = GROUPS.some((g) => existsSync(path.join(APP, g, href, "page.tsx")));
    expect(found).toBe(true);
  });

  it("has a title and keywords in both languages for every feature", () => {
    for (const f of FEATURES) {
      for (const locale of ["ar", "en"] as const) {
        const text = textIn(locale)(f);
        expect(text?.title, `${locale} ${f.id}`).toBeTruthy();
        expect(text?.keywords, `${locale} ${f.id}`).toBeTruthy();
      }
    }
  });

  it("has no message items without a feature", () => {
    const ids = new Set(FEATURES.map((f) => f.id));
    expect(Object.keys(ar.Search.items).filter((k) => !ids.has(k))).toEqual([]);
    expect(Object.keys(en.Search.items).filter((k) => !ids.has(k))).toEqual([]);
  });
});

describe("visibility by role", () => {
  const hrefs = (roles: Parameters<typeof visibleFeatures>[0]) => visibleFeatures(roles).map((f) => f.href);

  it("shows signed-out visitors public pages and sign-in, never a portal", () => {
    const list = hrefs(null);
    expect(list).toContain("/verify");
    expect(list).toContain("/auth/login");
    expect(list.some((h) => /^\/(learn|trainer|org|admin|account)/.test(h))).toBe(false);
  });

  it("shows a student the student portal and account only", () => {
    const list = hrefs(["student"]);
    expect(list).toContain("/learn/exams");
    expect(list).toContain("/account");
    expect(list).not.toContain("/auth/login");
    expect(list.some((h) => /^\/(trainer|org|admin)/.test(h))).toBe(false);
  });

  it("keeps the administration out of trainer and organization results", () => {
    expect(hrefs(["trainer"]).some((h) => h.startsWith("/admin"))).toBe(false);
    expect(hrefs(["org_admin"]).some((h) => h.startsWith("/admin"))).toBe(false);
    expect(hrefs(["trainer"])).toContain("/trainer/questions/transfer");
    expect(hrefs(["org_admin"])).toContain("/org/reports");
  });

  it("lets an admin see every portal, like the portal guards", () => {
    const list = hrefs(["admin"]);
    for (const h of ["/admin/settings/supabase", "/trainer", "/org", "/learn"]) expect(list).toContain(h);
  });

  it("shows nothing role-bound to an account without roles", () => {
    expect(canSee(["student"], [])).toBe(false);
    expect(canSee("signedIn", [])).toBe(true);
  });
});

describe("normalize", () => {
  it("folds Arabic letter variants and diacritics", () => {
    expect(normalize("إدارةُ الشّهادات")).toBe(normalize("اداره الشهادات"));
    expect(normalize("مُستوى")).toBe("مستوي");
  });
  it("lower-cases Latin text and drops punctuation", () => {
    expect(normalize("  PMI-ACP! ")).toBe("pmi acp");
  });
});

describe("searchFeatures", () => {
  const admin = visibleFeatures(["admin"]);
  const student = visibleFeatures(["student"]);
  const first = (list: Feature[], q: string, locale: "ar" | "en" = "ar") => searchFeatures(list, q, textIn(locale))[0]?.href;

  it("returns every allowed feature for an empty query", () => {
    expect(searchFeatures(student, "  ", textIn("ar"))).toHaveLength(student.length);
  });

  it("finds Arabic words despite the article, plural or hamza", () => {
    expect(first(student, "شهادة")).toBe("/learn/certificates");
    expect(first(student, "الاختبارات")).toBe("/learn/exams");
    expect(first(admin, "اداره المستخدمين")).toBe("/admin/users");
  });

  it("finds features through keywords", () => {
    expect(first(admin, "صلاحيات")).toBe("/admin/users");
    expect(first(admin, "attendance", "en")).toMatch(/^\/trainer\/(sessions|reports)$/);
    expect(searchFeatures(admin, "GIFT", textIn("en")).map((f) => f.href)).toContain("/admin/questions/transfer");
  });

  it("requires every word to match", () => {
    expect(searchFeatures(admin, "دورة جديدة", textIn("ar")).map((f) => f.href)).toEqual(["/admin/courses/new"]);
    expect(searchFeatures(admin, "zzzz", textIn("en"))).toEqual([]);
  });

  it("never returns a feature the role cannot see", () => {
    expect(searchFeatures(student, "Supabase", textIn("en"))).toEqual([]);
  });
});
