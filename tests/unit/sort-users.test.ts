import { describe, expect, it } from "vitest";
import { sortUsers } from "@/lib/admin/sort-users";

const user = (name: string, phone: string, course?: string) => ({
  id: name,
  name,
  phone,
  registered: "2026-01-01",
  email: `${name}@x.ly`,
  type: "student",
  active: true,
  courses: course ? [{ course, status: "confirmed", date: "2026-01-02" }] : [],
});

describe("sortUsers", () => {
  const rows = [user("b", "", "PMP"), user("a", "2"), user("c", "1", "CAPM")];
  const names = (column: "name" | "course", descending = false) =>
    sortUsers(rows, { column, descending }, "en").map((u) => u.name);

  it("sorts by a column in either direction", () => {
    expect(names("name")).toEqual(["a", "b", "c"]);
    expect(names("name", true)).toEqual(["c", "b", "a"]);
    expect(names("course")).toEqual(["c", "b", "a"]);
  });

  it("keeps the owner account first", () => {
    const list = [rows[0], { ...rows[1], number: 1 }, rows[2]];
    expect(sortUsers(list, null, "en")[0].name).toBe("a");
    expect(sortUsers(list, { column: "name", descending: true }, "en")[0].name).toBe("a");
  });

  it("keeps empty values last in both directions", () => {
    expect(names("course")).toEqual(["c", "b", "a"]);
    expect(names("course", true)).toEqual(["b", "c", "a"]);
  });

  it("keeps the given order until a column is chosen", () => {
    expect(sortUsers(rows, null, "en")).toBe(rows);
  });
});
