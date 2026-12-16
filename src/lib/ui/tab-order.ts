/** Pure helpers for user-arranged tab rows (see use-sortable-order.ts). No React, no browser APIs. */

/** The saved order applied to the current items: unknown saved keys are dropped, new items go last. */
export function applyOrder<T>(items: T[], saved: string[], getKey: (item: T) => string): T[] {
  const byKey = new Map(items.map((item) => [getKey(item), item]));
  const seen = new Set<string>();
  const out: T[] = [];
  for (const key of saved) {
    const item = byKey.get(key);
    if (item !== undefined && !seen.has(key)) {
      out.push(item);
      seen.add(key);
    }
  }
  for (const item of items) if (!seen.has(getKey(item))) out.push(item);
  return out;
}

/** Moves `from` to where `to` is (before it when moving back, after it when moving forward). */
export function moveKey(order: string[], from: string, to: string): string[] {
  const a = order.indexOf(from);
  const b = order.indexOf(to);
  if (a < 0 || b < 0 || a === b) return order;
  const next = order.slice();
  next.splice(a, 1);
  next.splice(b, 0, from);
  return next;
}

/** Moves one key by `delta` places, stopping at either end. */
export function shiftKey(order: string[], key: string, delta: number): string[] {
  const a = order.indexOf(key);
  if (a < 0) return order;
  const b = Math.min(order.length - 1, Math.max(0, a + delta));
  return moveKey(order, key, order[b]);
}

/** Reads a saved order; anything that is not a JSON array of strings is treated as no order. */
export function parseOrder(raw: string): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}
