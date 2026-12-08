import { csvCell } from "@/lib/org/csv";
import type { ParseResult, TransferQuestion } from "./model";
import { questionsToRows, rowsToQuestions, TABLE_COLUMNS } from "./table";

/** Picks the separator used most on the first line, outside quotes. */
function detectDelimiter(text: string): string {
  const counts: Record<string, number> = { ",": 0, ";": 0, "\t": 0 };
  let quoted = false;
  for (const ch of text) {
    if (ch === '"') quoted = !quoted;
    else if (!quoted && (ch === "\n" || ch === "\r")) break;
    else if (!quoted && ch in counts) counts[ch]++;
  }
  const [best, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return n > 0 ? best : ",";
}

/**
 * Splits CSV text into rows. Quoted cells may hold separators, quotes ("") and line
 * breaks. Each row keeps the line number it starts on, for error messages.
 */
export function parseCsvRows(input: string): { line: number; cells: string[] }[] {
  const text = input.replace(/^﻿/, "");
  const delimiter = detectDelimiter(text);
  const rows: { line: number; cells: string[] }[] = [];
  let cells: string[] = [];
  let cur = "";
  let quoted = false;
  let line = 1;
  let rowLine = 1;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else {
        if (ch === "\n") line++;
        cur += ch;
      }
      continue;
    }
    if (ch === '"' && cur.trim() === "") {
      quoted = true;
      cur = "";
    } else if (ch === delimiter) {
      cells.push(cur);
      cur = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      cells.push(cur);
      rows.push({ line: rowLine, cells });
      cells = [];
      cur = "";
      line++;
      rowLine = line;
    } else cur += ch;
  }
  if (cur !== "" || cells.length > 0) {
    cells.push(cur);
    rows.push({ line: rowLine, cells });
  }
  // Cells exported by this app start with ' when they look like a formula; undo that.
  return rows.map((r) => ({ ...r, cells: r.cells.map((c) => (/^'[=+\-@]/.test(c) ? c.slice(1) : c)) }));
}

export function parseCsv(text: string): ParseResult {
  return rowsToQuestions(parseCsvRows(text));
}

/** CSV with a UTF-8 BOM (so Excel shows Arabic correctly) and the header row. */
export function toQuestionsCsv(questions: TransferQuestion[]): string {
  const rows = [Array.from(TABLE_COLUMNS), ...questionsToRows(questions)];
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
