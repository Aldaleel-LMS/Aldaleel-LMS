import { describe, expect, it } from "vitest";
import { atpIsActive, parseFaq, parseQuiz, safeHttpsUrl } from "@/lib/site/content";
import { courseInterestSchema } from "@/lib/validation/requests";

const valid = {
  name: "Test Learner",
  email: "learner@example.com",
  phone: "+218 91 000 0000",
  course: "pmp-preparation",
  consent: "on",
  locale: "ar",
};

describe("course interest", () => {
  it("accepts a complete request", () => {
    expect(courseInterestSchema.safeParse(valid).success).toBe(true);
    expect(courseInterestSchema.safeParse({ ...valid, course: "Not a slug" }).success).toBe(false);
  });
  it.each(["phone", "email", "course", "consent"])("requires %s", (key) => {
    expect(courseInterestSchema.safeParse({ ...valid, [key]: "" }).success).toBe(false);
  });
});

describe("site content helpers", () => {
  it("reads question and answer blocks", () => {
    expect(parseFaq("Q1\r\nA1\r\n\r\nQ2\nA2\nmore")).toEqual([
      { q: "Q1", a: "A1" },
      { q: "Q2", a: "A2\nmore" },
    ]);
    expect(parseFaq("")).toEqual([]);
  });
  it("hides the ATP material after the certificate expires", () => {
    expect(atpIsActive(new Date("2027-05-04T12:00:00Z"))).toBe(true);
    expect(atpIsActive(new Date("2027-05-05T00:00:00Z"))).toBe(false);
  });
  it("only links https addresses", () => {
    expect(safeHttpsUrl("https://example.com/a")).toBe("https://example.com/a");
    expect(safeHttpsUrl("javascript:alert(1)")).toBeNull();
  });
});

describe("parseQuiz", () => {
  it("reads options, the correct one and the explanation", () => {
    expect(parseQuiz("Q?\r\n- a\r\n* b\r\n= why")).toEqual([
      { q: "Q?", options: ["a", "b"], answer: 1, why: "why" },
    ]);
  });

  it("skips blocks without exactly one correct option", () => {
    expect(parseQuiz("Q?\n- a\n- b\n\nQ2?\n* a\n* b\n\nQ3?\n* only")).toEqual([]);
  });
});
