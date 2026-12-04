/** Sessions that have not started yet, counted at request time. */
export function countUpcoming(sessions: { starts_at: string }[], now: number = Date.now()): number {
  return sessions.filter((s) => Date.parse(s.starts_at) > now).length;
}

/** The next sessions that have not ended yet, soonest first. */
export function nextSessions<T extends { starts_at: string; ends_at: string }>(
  sessions: T[],
  limit: number,
  now: number = Date.now(),
): T[] {
  return sessions
    .filter((s) => Date.parse(s.ends_at) > now)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))
    .slice(0, limit);
}
