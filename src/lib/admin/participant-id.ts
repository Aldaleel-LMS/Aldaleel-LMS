/** A participant's ID as people read it: DL0001, DL0002… in the order the accounts were made. */
export const participantId = (no?: number | null) => (no ? `DL${String(no).padStart(4, "0")}` : "");
