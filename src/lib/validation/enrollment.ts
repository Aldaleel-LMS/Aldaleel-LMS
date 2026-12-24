/** "2027-01-10T09:00" from a datetime-local input, read as Libya time (UTC+2). */
export function libyaLocalToIso(value: string): string {
  return /[zZ]|[+-]\d{2}:\d{2}$/.test(value)
    ? new Date(value).toISOString()
    : new Date(`${value}:00+02:00`).toISOString();
}

/** The reverse of libyaLocalToIso: an ISO time as a datetime-local value in Libya time. */
export function isoToLibyaLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(Date.parse(iso) + 2 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 16);
}
