/** The three kinds of user, highest first: an account with several roles is shown as the first. */
export const USER_TYPES = ["admin", "trainer", "student"] as const;
export type UserType = (typeof USER_TYPES)[number];

export const userType = (roles: readonly string[]): UserType =>
  USER_TYPES.find((t) => roles.includes(t)) ?? "student";

/** In the list, a student with no course registration yet is shown as "registered". */
export const listedType = (roles: readonly string[], courses: number): UserType | "registered" => {
  const type = userType(roles);
  return type === "student" && courses === 0 ? "registered" : type;
};

/** Active, ended, cancelled: the database's words for them. */
export const ENROLLMENT_STATUSES = ["confirmed", "completed", "cancelled"] as const;
