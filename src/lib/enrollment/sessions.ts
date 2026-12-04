/** Sessions that have not started yet, counted at request time. */
export function countUpcoming(sessions: { starts_at: string }[], now: number = Date.now()): number {
  return sessions.filter((s) => Date.parse(s.starts_at) > now).length;
}
