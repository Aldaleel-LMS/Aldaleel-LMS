/** The kinds of user, highest first: an account with several roles is shown as the first. */
export const USER_TYPES = ["admin", "registrar", "collector", "trainer", "student"] as const;
export type UserType = (typeof USER_TYPES)[number];

export const userType = (roles: readonly string[]): UserType =>
  USER_TYPES.find((t) => roles.includes(t)) ?? "student";

/**
 * The type shown in the list. A student is "student" while a registration is active, "alumni" once
 * a course is completed and none is active, and "registered" with no course, or only unpaid or
 * cancelled ones.
 */
export const listedType = (
  roles: readonly string[],
  statuses: readonly string[],
): UserType | "registered" | "alumni" => {
  const type = userType(roles);
  if (type !== "student" || statuses.includes("confirmed")) return type;
  if (statuses.includes("completed")) return "alumni";
  return statuses.every((s) => s === "cancelled" || s === "pending") ? "registered" : type;
};

/** Active, ended, cancelled: the database's words for them. */
export const ENROLLMENT_STATUSES = ["confirmed", "completed", "cancelled"] as const;
