/** Whether an exam can be started now, judged at request time. */
export function examWindow(
  opensAt: string | null,
  closesAt: string | null,
  now: number = Date.now(),
): "upcoming" | "open" | "closed" {
  if (opensAt && now < Date.parse(opensAt)) return "upcoming";
  if (closesAt && now >= Date.parse(closesAt)) return "closed";
  return "open";
}
