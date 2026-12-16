import { describe, expect, it } from "vitest";
import { applyOrder, moveKey, parseOrder, shiftKey } from "@/lib/ui/tab-order";

const items = ["a", "b", "c", "d"];
const id = (s: string) => s;

describe("applyOrder", () => {
  it("keeps the default order without a saved one", () => {
    expect(applyOrder(items, [], id)).toEqual(items);
  });
  it("follows the saved order", () => {
    expect(applyOrder(items, ["c", "a", "d", "b"], id)).toEqual(["c", "a", "d", "b"]);
  });
  it("drops saved keys that are no longer shown (a role lost a tab)", () => {
    expect(applyOrder(items, ["x", "c", "a"], id)).toEqual(["c", "a", "b", "d"]);
  });
  it("puts new tabs last, in their default order", () => {
    expect(applyOrder(items, ["d", "c"], id)).toEqual(["d", "c", "a", "b"]);
  });
  it("ignores duplicate saved keys", () => {
    expect(applyOrder(items, ["b", "b", "a"], id)).toEqual(["b", "a", "c", "d"]);
  });
});

describe("moveKey", () => {
  it("moves forward to after the target", () => {
    expect(moveKey(items, "a", "c")).toEqual(["b", "c", "a", "d"]);
  });
  it("moves back to before the target", () => {
    expect(moveKey(items, "d", "b")).toEqual(["a", "d", "b", "c"]);
  });
  it("does nothing for the same or an unknown key", () => {
    expect(moveKey(items, "b", "b")).toBe(items);
    expect(moveKey(items, "z", "b")).toBe(items);
  });
});

describe("shiftKey", () => {
  it("moves one place and stops at the ends", () => {
    expect(shiftKey(items, "b", 1)).toEqual(["a", "c", "b", "d"]);
    expect(shiftKey(items, "a", -1)).toEqual(items);
    expect(shiftKey(items, "d", 1)).toEqual(items);
  });
});

describe("parseOrder", () => {
  it("reads a JSON array of strings", () => {
    expect(parseOrder('["a","b"]')).toEqual(["a", "b"]);
  });
  it.each(["", "not json", "{}", "42", "null"])("treats %j as no order", (raw) => {
    expect(parseOrder(raw)).toEqual([]);
  });
  it("skips non-string entries", () => {
    expect(parseOrder('["a",1,null,"b"]')).toEqual(["a", "b"]);
  });
});
