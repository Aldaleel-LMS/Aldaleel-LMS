/**
 * Counts the reads and saves that are in flight, so the loading bar can show the
 * visitor that a click was taken while the data travels to and from the server.
 */

let count = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

/** Marks one piece of work as started; call the returned function once it ends. */
export function beginPending(): () => void {
  count += 1;
  emit();
  let done = false;
  return () => {
    if (done) return;
    done = true;
    count -= 1;
    emit();
  };
}

export function pendingCount() {
  return count;
}

export function subscribePending(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
