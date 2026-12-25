import { describe, expect, it } from "vitest";
import { press, START } from "@/lib/exams/calculator";

const run = (keys: string) => keys.split(" ").reduce(press, START).display;

describe("exam calculator", () => {
  it.each([
    ["1 2 + 3 =", "15"],
    ["9 - 4 × 3 =", "15"],
    [". 1 + . 2 =", "0.3"],
    ["2 0 0 + 1 0 % =", "220"],
    ["5 0 × 1 0 % =", "5"],
    ["8 1 √", "9"],
    ["7 + × 2 =", "14"],
    ["5 ÷ 0 =", "Error"],
    ["5 ÷ 0 = 4", "4"],
    ["1 2 3 ⌫ ±", "-12"],
  ])("%s gives %s", (keys, out) => {
    expect(run(keys)).toBe(out);
  });
});
