import { email as emailSchema } from "@/lib/validation/common";

export const IMPORT_LIMIT = 1000;

export type EmployeeRow = { employee_name: string; employee_email: string; employee_no: string | null };
export type ImportProblem = { line: number; reason: "columns" | "name" | "email" | "duplicate" | "tooMany" };

/** Splits one CSV line, honouring double quotes ("a, b" and "" inside quotes). */
export function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === "," || ch === ";" || ch === "\t" || ch === "،") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((c) => c.trim());
}

const HEADER = /^(name|employee_?name|الاسم|اسم الموظف)$/i;

/**
 * Reads "name,email,employee number" lines (the number is optional). A header line,
 * blank lines and a UTF-8 BOM are skipped. Rows with problems are reported by line
 * number and left out; a repeated email keeps the first row.
 */
export function parseEmployeeCsv(text: string): { rows: EmployeeRow[]; problems: ImportProblem[] } {
  const rows: EmployeeRow[] = [];
  const problems: ImportProblem[] = [];
  const seen = new Set<string>();
  const lines = text.replace(/^﻿/, "").split(/\r\n|\r|\n/);
  lines.forEach((raw, index) => {
    const line = index + 1;
    if (!raw.trim()) return;
    const cells = splitCsvLine(raw);
    if (index === 0 && HEADER.test(cells[0] ?? "")) return;
    if (cells.length < 2 || cells.length > 3) return void problems.push({ line, reason: "columns" });
    const [name, mail, no] = cells;
    if (!name || name.length > 200) return void problems.push({ line, reason: "name" });
    const parsed = emailSchema.safeParse(mail);
    if (!parsed.success) return void problems.push({ line, reason: "email" });
    if (seen.has(parsed.data)) return void problems.push({ line, reason: "duplicate" });
    if (rows.length >= IMPORT_LIMIT) return void problems.push({ line, reason: "tooMany" });
    seen.add(parsed.data);
    rows.push({ employee_name: name, employee_email: parsed.data, employee_no: no ? no.slice(0, 60) : null });
  });
  return { rows, problems };
}

/** One CSV cell. Text that a spreadsheet would run as a formula is prefixed with '. */
export function csvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** A CSV file with a UTF-8 BOM so Excel opens Arabic text correctly. */
export function toCsv(header: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  return "﻿" + [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
