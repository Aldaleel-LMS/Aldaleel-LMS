import { clearRenderedCache, REVALIDATE_EVENT } from "./async-element";
import { clearBrowserCache } from "./browser-cache";

/** Browser replacement for next/cache: asks every async element to reload its data. */
export function revalidatePath(_path?: string, _type?: string) {
  void _path;
  void _type;
  if (typeof window !== "undefined") {
    // Kept reads and pages are older than the write that just happened.
    clearBrowserCache();
    clearRenderedCache();
    // Let the database write settle before the pages read again.
    setTimeout(() => window.dispatchEvent(new Event(REVALIDATE_EVENT)), 0);
  }
}
