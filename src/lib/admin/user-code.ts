/** An account's number as people read it: USR-000001, USR-000002… */
// The first account, the system owner, is shown by title rather than by number.
export const userCode = (no?: number | null) =>
  no === 1 ? "Super Admin" : no ? `USR-${String(no).padStart(6, "0")}` : "";
