import type { UserRow } from "@/components/admin/users-table";

/** What narrows the users list; an empty value narrows nothing. */
export const LISTS = ["staff", "trainers", "users"] as const;
export type ListKey = (typeof LISTS)[number];

/** Which of the three lists a user is shown in. */
export const listOf = (u: UserRow): ListKey =>
  u.type === "admin" || u.type === "registrar" ? "staff" : u.type === "trainer" ? "trainers" : "users";

export type UserFilter = {
  /** One of the three lists, or one person's id. */
  pick: string;
  /** A listed type, or "inactive". */
  group: string;
  course: string;
  status: string;
  selfOnly: boolean;
};

export const NO_FILTER: UserFilter = { pick: "", group: "", course: "", status: "", selfOnly: false };

export const inGroup = (u: UserRow, group: string) => !group || (group === "inactive" ? !u.active : u.type === group);

export function filterUsers(rows: UserRow[], f: UserFilter) {
  return rows.filter(
    (u) =>
      inGroup(u, f.group) &&
      (!f.selfOnly || u.self) &&
      (!f.pick || f.pick === listOf(u) || f.pick === u.id) &&
      // Course and status must be true of the same registration.
      ((!f.course && !f.status) ||
        u.courses.some((c) => (!f.course || c.courseId === f.course) && (!f.status || c.status === f.status))),
  );
}
