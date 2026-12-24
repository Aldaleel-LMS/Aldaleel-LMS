// About how many characters of 9pt text one A4 portrait line holds, with nine columns' padding.
const PORTRAIT_CHARS = 95;

/** A report prints portrait when the longest cell of every column fits one line, else landscape. */
export function printOrientation(rows: string[][]): "portrait" | "landscape" {
  const widest: number[] = [];
  for (const row of rows) row.forEach((cell, i) => (widest[i] = Math.max(widest[i] ?? 0, cell.length)));
  return widest.reduce((sum, n) => sum + n, 0) > PORTRAIT_CHARS ? "landscape" : "portrait";
}
