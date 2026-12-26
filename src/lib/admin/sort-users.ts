import type { UserRow } from "@/components/admin/users-table";
import { participantId } from "@/lib/admin/participant-id";

/** The columns of the users list, in the order they are shown. */
export const USER_COLUMNS = [
  "number",
  "name",
  "type",
  "registered",
  "email",
  "phone",
  "status",
  "enrolled",
  "course",
] as const;
export type UserColumn = (typeof USER_COLUMNS)[number];

/** Email and phone are shown and searched, but the list is not sorted by them. */
export const UNSORTED_COLUMNS: readonly UserColumn[] = ["email", "phone"];
export type UserSort = { column: UserColumn; descending: boolean };

/** A user's text in one column; the course columns go by the newest registration. */
function text(u: UserRow, column: UserColumn, label: (column: UserColumn, value: string) => string) {
  const latest = u.courses[0];
  if (column === "number") return participantId(u.number);
  if (column === "type") return label(column, u.type);
  if (column === "status") return latest ? label(column, latest.status) : "";
  if (column === "enrolled") return latest?.date ?? "";
  if (column === "course") return latest?.course ?? "";
  return u[column];
}

/** A sorted copy. Users with nothing in the column stay at the end in both directions. */
export function sortUsers(
  rows: UserRow[],
  sort: UserSort | null,
  locale: string,
  label: (column: UserColumn, value: string) => string = (_, value) => value,
) {
  if (!sort) return rows;
  const compare = new Intl.Collator(locale, { numeric: true, sensitivity: "base" }).compare;
  return [...rows].sort((a, b) => {
    const x = text(a, sort.column, label);
    const y = text(b, sort.column, label);
    if (!x || !y) return x ? -1 : y ? 1 : 0;
    return sort.descending ? compare(y, x) : compare(x, y);
  });
}
