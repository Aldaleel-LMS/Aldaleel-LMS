import { describe, expect, it } from "vitest";
import { groupSchema } from "@/lib/validation/group";

const base = {
  course_id: "b4000000-3700-4000-8000-000000000001",
  trainer_id: "b4000000-3700-4000-8000-000000000002",
  starts_on: "2027-01-10",
  ends_on: "",
  capacity: "25",
  status: "open",
};

describe("training group form", () => {
  it("accepts a group with an open end date", () => {
    expect(groupSchema.parse(base)).toMatchObject({ capacity: 25, ends_on: null });
  });

  it.each([
    [{ trainer_id: "nobody" }, "trainer_id"],
    [{ ends_on: "2027-01-01" }, "ends_on"],
    [{ capacity: "0" }, "capacity"],
  ])("rejects %o", (change, field) => {
    expect(groupSchema.safeParse({ ...base, ...change }).error?.issues[0]?.path).toEqual([field]);
  });
});
