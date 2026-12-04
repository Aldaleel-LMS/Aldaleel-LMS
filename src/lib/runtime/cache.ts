import { REVALIDATE_EVENT } from "./async-element";

/** Browser replacement for next/cache: asks every async element to reload its data. */
export function revalidatePath(_path?: string, _type?: string) {
  void _path;
  void _type;
  if (typeof window !== "undefined") {
    // Let the database write settle before the pages read again.
    setTimeout(() => window.dispatchEvent(new Event(REVALIDATE_EVENT)), 0);
  }
}
