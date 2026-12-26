/** An account's number as people read it: USR-000001, USR-000002… */
export const userCode = (no?: number | null) => (no ? `USR-${String(no).padStart(6, "0")}` : "");
