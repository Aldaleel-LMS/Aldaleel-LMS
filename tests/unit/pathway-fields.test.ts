import { describe, expect, it } from "vitest";
import { PATHWAYS } from "@/lib/site/content";
import { PATHWAY_FIELDS, pathwayKey } from "@/lib/site/pathway-fields";

describe("pathway setting keys", () => {
  const keys = PATHWAYS.flatMap((code) => PATHWAY_FIELDS.map((field) => pathwayKey(code, field)));
  it("match the format the database accepts", () => {
    for (const key of keys) expect(key).toMatch(/^[a-z0-9_.]+$/);
  });
  it("are unique", () => {
    expect(new Set(keys).size).toBe(keys.length);
  });
});
