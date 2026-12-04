import { describe, expect, it } from "vitest";
import { csvCell, IMPORT_LIMIT, parseEmployeeCsv, splitCsvLine, toCsv } from "@/lib/org/csv";
import { orgSummary, rowAttendance, rowPercent, untrained, type ProgressRow } from "@/lib/org/stats";
import { memberSchema, organizationSchema } from "@/lib/validation/organizations";

describe("employee CSV import", () => {
  it("splits quoted cells, semicolons, tabs and Arabic commas", () => {
    expect(splitCsvLine('"Doe, Jane",jane@x.ly,7')).toEqual(["Doe, Jane", "jane@x.ly", "7"]);
    expect(splitCsvLine("a;b\tc")).toEqual(["a", "b", "c"]);
    expect(splitCsvLine("أحمد،ahmed@x.ly")).toEqual(["أحمد", "ahmed@x.ly"]);
    expect(splitCsvLine('"say ""hi""",x@y.ly')).toEqual(['say "hi"', "x@y.ly"]);
  });

  it("skips a BOM, a header and blank lines, and lower-cases emails", () => {
    const { rows, problems } = parseEmployeeCsv(
      "﻿name,email,no\n\nأحمد علي, Ahmed@Bank.LY ,1001\r\nSara,sara@bank.ly\n",
    );
    expect(problems).toEqual([]);
    expect(rows).toEqual([
      { employee_name: "أحمد علي", employee_email: "ahmed@bank.ly", employee_no: "1001" },
      { employee_name: "Sara", employee_email: "sara@bank.ly", employee_no: null },
    ]);
  });

  it("reports bad lines by number and keeps the first of a repeated email", () => {
    const { rows, problems } = parseEmployeeCsv(
      "A,a@x.ly\nonlyname\nB,not-an-email\n,c@x.ly\nA2,A@x.ly\nD,d@x.ly,1,extra",
    );
    expect(rows).toHaveLength(1);
    expect(problems).toEqual([
      { line: 2, reason: "columns" },
      { line: 3, reason: "email" },
      { line: 4, reason: "name" },
      { line: 5, reason: "duplicate" },
      { line: 6, reason: "columns" },
    ]);
  });

  it("stops at the row limit", () => {
    const text = Array.from({ length: IMPORT_LIMIT + 2 }, (_, i) => `P${i},p${i}@x.ly`).join("\n");
    const { rows, problems } = parseEmployeeCsv(text);
    expect(rows).toHaveLength(IMPORT_LIMIT);
    expect(problems).toHaveLength(2);
    expect(problems[0].reason).toBe("tooMany");
  });
});

describe("CSV export", () => {
  it("quotes cells and defuses spreadsheet formulas", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('x"y')).toBe('"x""y"');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("-5")).toBe("'-5");
    expect(csvCell(null)).toBe("");
    expect(csvCell(42)).toBe("42");
  });

  it("starts with a BOM and uses CRLF lines", () => {
    expect(toCsv(["a", "b"], [["1", null]])).toBe("﻿a,b\r\n1,\r\n");
  });
});

const base: ProgressRow = {
  member_id: "m1",
  employee_name: "A",
  employee_email: "a@x.ly",
  employee_no: null,
  registered: true,
  is_manager: false,
  enrollment_id: null,
  enrollment_status: null,
  course_id: null,
  course_title_ar: null,
  course_title_en: null,
  group_code: null,
  starts_on: null,
  ends_on: null,
  lessons_done: null,
  lessons_total: null,
  present: null,
  late: null,
  absent: null,
  excused: null,
  exams_taken: null,
  exams_passed: null,
  certificates: null,
};
const trained = (o: Partial<ProgressRow>): ProgressRow => ({
  ...base,
  enrollment_id: "e",
  enrollment_status: "confirmed",
  lessons_done: 0,
  lessons_total: 0,
  present: 0,
  late: 0,
  absent: 0,
  excused: 0,
  exams_taken: 0,
  exams_passed: 0,
  certificates: 0,
  ...o,
});

describe("organization indicators", () => {
  it("returns empty figures without data", () => {
    expect(orgSummary([])).toEqual({
      employees: 0,
      registered: 0,
      trainees: 0,
      completed: 0,
      progress: null,
      attendance: null,
      certificates: 0,
    });
  });

  it("counts employees once across several courses", () => {
    const rows = [
      trained({
        member_id: "m1",
        enrollment_id: "e1",
        lessons_done: 5,
        lessons_total: 10,
        present: 3,
        absent: 1,
        certificates: 1,
        enrollment_status: "completed",
      }),
      trained({ member_id: "m1", enrollment_id: "e2", lessons_done: 10, lessons_total: 10, late: 1 }),
      { ...base, member_id: "m2", registered: false },
      { ...base, member_id: "m3" },
    ];
    expect(orgSummary(rows)).toEqual({
      employees: 3,
      registered: 2,
      trainees: 1,
      completed: 1,
      progress: 75,
      attendance: 80,
      certificates: 1,
    });
    expect(untrained(rows).map((r) => r.member_id)).toEqual(["m2", "m3"]);
  });

  it("row figures are null when nothing is recorded", () => {
    expect(rowPercent(base)).toBeNull();
    expect(rowAttendance(trained({}))).toBeNull();
    expect(rowPercent(trained({ lessons_done: 1, lessons_total: 3 }))).toBe(33);
    expect(rowAttendance(trained({ present: 1, late: 1, absent: 2, excused: 5 }))).toBe(50);
  });
});

describe("organization forms", () => {
  it("validates an organization", () => {
    expect(
      organizationSchema.safeParse({ name_ar: "مصرف", name_en: "Bank", type: "bank", status: "active" })
        .success,
    ).toBe(true);
    const bad = organizationSchema.safeParse({
      name_ar: "",
      name_en: "B",
      type: "club",
      status: "active",
      contact_email: "x",
    });
    expect(bad.success).toBe(false);
  });

  it("lower-cases the employee email and reads the manager box", () => {
    const r = memberSchema.parse({
      organization_id: "6f1c3c1e-8a7b-4c39-9f43-2d1f0a5b7e10",
      employee_name: "A",
      employee_email: " A@B.LY ",
      is_manager: "on",
    });
    expect(r.employee_email).toBe("a@b.ly");
    expect(r.is_manager).toBe(true);
  });
});
