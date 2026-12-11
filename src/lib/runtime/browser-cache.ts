/**
 * Browser stand-in for React's server `cache()`, which does nothing in the browser.
 *
 * The site is a static export: every read goes from the visitor's browser to Supabase
 * (eu-west-1), so each repeated read costs a full network round trip. A wrapped read is
 * shared by every caller with the same arguments while it is in flight, and its result
 * is reused for a short while. Any saved form (revalidatePath) and every sign-in or
 * sign-out clears everything, so a write is always followed by fresh reads.
 */

type Entry = { at: number; value: Promise<unknown> };

const stores = new Set<Map<string, Entry>>();
const DEFAULT_TTL_MS = 60_000;

/** Forgets every cached read. */
export function clearBrowserCache() {
  for (const store of stores) store.clear();
}

/** A stable key for the arguments: rows and users by their id, the rest as JSON. */
export function argsKey(args: readonly unknown[]): string {
  return JSON.stringify(
    args.map((a) => {
      if (a && typeof a === "object" && "id" in a && typeof (a as { id: unknown }).id === "string") {
        return { id: (a as { id: string }).id };
      }
      return a === undefined ? null : a;
    }),
  );
}

export function browserCache<A extends unknown[], R>(
  fn: (...args: A) => Promise<R>,
  ttlMs: number = DEFAULT_TTL_MS,
): (...args: A) => Promise<R> {
  const store = new Map<string, Entry>();
  stores.add(store);
  return (...args: A) => {
    // Outside the browser (build, unit tests) there is nothing to share.
    if (typeof window === "undefined") return fn(...args);
    const key = argsKey(args);
    const hit = store.get(key);
    if (hit && Date.now() - hit.at < ttlMs) return hit.value as Promise<R>;
    const value = fn(...args);
    store.set(key, { at: Date.now(), value });
    // A failed read is not kept: the next caller tries again.
    value.catch(() => {
      if (store.get(key)?.value === value) store.delete(key);
    });
    return value;
  };
}
