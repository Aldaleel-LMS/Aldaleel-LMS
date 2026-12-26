/** An account's number as people read it: USR-0001, USR-0002… */
export const userCode = (no?: number | null) => (no ? `USR-${String(no).padStart(4, "0")}` : "");
