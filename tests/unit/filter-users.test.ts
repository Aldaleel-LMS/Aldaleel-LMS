import { describe, expect, it } from "vitest";
import { filterUsers, NO_FILTER } from "@/lib/admin/filter-users";

const user = (id: string, more: object = {}) => ({
  id, name: id, registered: "", email: `${id}@x.test`, phone: "", type: "student", active: true, courses: [], ...more,
});
const course = (courseId: string, status: string) => ({ courseId, course: courseId, status, date: "" });
const rows = [
  user("Omar", { courses: [course("a", "confirmed"), course("b", "pending")] }),
  user("Sami", { type: "trainer", active: false, self: true }),
];
const ids = (more: Partial<typeof NO_FILTER>) => filterUsers(rows, { ...NO_FILTER, ...more }).map((u) => u.id);

describe("filterUsers", () => {
  it("narrows by pick, group and self-registration", () => {
    expect(ids({ pick: "users" })).toEqual(["Omar"]);
    expect(ids({ pick: "trainers" })).toEqual(["Sami"]);
    expect(ids({ pick: "Sami" })).toEqual(["Sami"]);
    expect(ids({ group: "trainer" })).toEqual(["Sami"]);
    expect(ids({ group: "inactive" })).toEqual(["Sami"]);
    expect(ids({ selfOnly: true })).toEqual(["Sami"]);
  });
  it("matches course and status on the same registration", () => {
    expect(ids({ course: "b", status: "pending" })).toEqual(["Omar"]);
    expect(ids({ course: "a", status: "pending" })).toEqual([]);
  });
});
