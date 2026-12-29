import type { UserRow } from "@/components/admin/users-table";

/** What narrows the users list; an empty value narrows nothing. */
export const SEARCH_BY = ["number", "name", "email", "phone", "type"] as const;
export type SearchBy = (typeof SEARCH_BY)[number];

export type UserFilter = {
  text: string;
  /** The one thing searched; empty searches them all. */
  by: "" | SearchBy;
  /** A listed type, or "inactive". */
  group: string;
  course: string;
  status: string;
  selfOnly: boolean;
};

export const NO_FILTER: UserFilter = { text: "", by: "", group: "", course: "", status: "", selfOnly: false };

export const inGroup = (u: UserRow, group: string) => !group || (group === "inactive" ? !u.active : u.type === group);

function searched(u: UserRow, by: UserFilter["by"]) {
  if (by === "number") return u.numbers ?? u.code ?? "";
  if (by === "name") return u.names ?? u.name;
  if (by === "email") return u.email;
  if (by === "phone") return u.phone;
  if (by === "type") return u.typeName ?? u.type;
  return `${u.search ?? `${u.name} ${u.email} ${u.phone}`} ${u.typeName ?? ""}`;
}

export function filterUsers(rows: UserRow[], f: UserFilter) {
  const text = f.text.trim().toLowerCase();
  return rows.filter(
    (u) =>
      inGroup(u, f.group) &&
      (!f.selfOnly || u.self) &&
      (!text || searched(u, f.by).toLowerCase().includes(text)) &&
      // Course and status must be true of the same registration.
      ((!f.course && !f.status) ||
        u.courses.some((c) => (!f.course || c.courseId === f.course) && (!f.status || c.status === f.status))),
  );
}
