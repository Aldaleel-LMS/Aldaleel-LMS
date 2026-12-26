import { describe, expect, it } from "vitest";
import { matches, NO_FILTERS, summarize, type Registration } from "./registrations";

const one: Registration = {
  trainerId: "t", program: "PMP", status: "active", userId: "u1", name: "A", userNo: "USR-000001", reg: "REG-PMP-D-0001", date: "2026-12-01",
};

describe("trainer statistics", () => {
  it("counts registrations, not accounts, and leaves cancelled ones out of the totals", () => {
    const rows: Registration[] = [
      one,
      { ...one, program: "RMP", status: "completed" },
      { ...one, userId: "u2", status: "cancelled" },
    ];
    expect(summarize(rows, ["PMP", "RMP"])).toEqual({
      total: 2, trainees: 1, perProgram: [1, 1], active: 1, completed: 1, cancelled: 1,
    });
  });

  it("filters by period, inclusive", () => {
    expect(matches(one, { ...NO_FILTERS, from: "2026-12-01", to: "2026-12-01" })).toBe(true);
    expect(matches(one, { ...NO_FILTERS, from: "2026-12-02" })).toBe(false);
  });
});
