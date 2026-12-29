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
  it("narrows by text, group and self-registration", () => {
    expect(ids({ text: " OMAR@ " })).toEqual(["Omar"]);
    expect(ids({ group: "trainer" })).toEqual(["Sami"]);
    expect(ids({ group: "inactive" })).toEqual(["Sami"]);
    expect(ids({ selfOnly: true })).toEqual(["Sami"]);
  });
  it("matches course and status on the same registration", () => {
    expect(ids({ course: "b", status: "pending" })).toEqual(["Omar"]);
    expect(ids({ course: "a", status: "pending" })).toEqual([]);
  });
});

describe("search by one thing", () => {
  it("looks only in the chosen field", () => {
    expect(ids({ text: "zzz-no-match", by: "email" })).toEqual([]);
    expect(filterUsers(rows, { ...NO_FILTER, by: "email", text: rows[0].email }).map((u) => u.id)).toContain(rows[0].id);
  });
});
