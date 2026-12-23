/** The three kinds of user, highest first: an account with several roles is shown as the first. */
export const USER_TYPES = ["admin", "trainer", "student"] as const;
export type UserType = (typeof USER_TYPES)[number];

export const userType = (roles: readonly string[]): UserType =>
  USER_TYPES.find((t) => roles.includes(t)) ?? "student";

/** Active, ended, cancelled: the database's words for them. */
export const ENROLLMENT_STATUSES = ["confirmed", "completed", "cancelled"] as const;
