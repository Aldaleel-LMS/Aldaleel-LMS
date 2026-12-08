import { describe, expect, it } from "vitest";
import {
  detectFormat,
  exportQuestions,
  IMPORT_LIMIT,
  parseQuestions,
  questionTemplateCsv,
  questionTemplateXlsx,
  TABLE_COLUMNS,
  type Format,
  type TransferQuestion,
} from "@/lib/exams/transfer";
import { parseCsvRows } from "@/lib/exams/transfer/csv";
import { parseCorrect } from "@/lib/exams/transfer/table";
import { readXlsxRows } from "@/lib/exams/transfer/xlsx";
import { unzip, zip } from "@/lib/exams/transfer/zip";

const CERTS = ["PMP", "CAPM"];
const enc = (s: string) => new TextEncoder().encode(s);

const bilingual: TransferQuestion = {
  certification_code: "PMP",
  domain: "People",
  topic: "Conflict",
  difficulty: "medium",
  stem_ar: "ما أفضل خطوة أولى؟\nسطر ثانٍ، مع فاصلة",
  stem_en: 'What is the best first step? "quoted", and = signs {braces}',
  explanation_ar: "الشرح",
  explanation_en: "Because #1",
  source: "Team",
  answers: [
    { label_ar: "أ", label_en: "=A~", is_correct: false },
    { label_ar: "ب", label_en: "B", is_correct: true },
    { label_ar: "ج", label_en: "-C", is_correct: false },
  ],
};
const multi: TransferQuestion = {
  ...bilingual,
  certification_code: "CAPM",
  domain: null,
  topic: null,
  difficulty: null,
  stem_ar: null,
  stem_en: "Pick two",
  explanation_ar: null,
  explanation_en: null,
  source: null,
  answers: [
    { label_ar: null, label_en: "One", is_correct: true },
    { label_ar: null, label_en: "Two", is_correct: true },
    { label_ar: null, label_en: "Three", is_correct: false },
  ],
};

async function roundTrip(format: Format, qs: TransferQuestion[], lang: "ar" | "en" = "en") {
  const file = await exportQuestions(format, qs, lang, "2026-12-08");
  const bytes = typeof file.data === "string" ? enc(file.data) : (file.data as Uint8Array);
  return { file, parsed: await parseQuestions(format, bytes, CERTS) };
}

describe("question import and export", () => {
  it("round-trips every field through Excel, CSV and JSON", async () => {
    for (const format of ["xlsx", "csv", "json"] as const) {
      const { parsed } = await roundTrip(format, [bilingual, multi]);
      expect(parsed.problems, format).toEqual([]);
      expect(
        parsed.questions.map((q) => q.question),
        format,
      ).toEqual([bilingual, multi]);
    }
  });

  it("round-trips GIFT in the chosen language, with several right answers and the explanation", async () => {
    const { file, parsed } = await roundTrip("gift", [bilingual, multi], "en");
    expect(file.fileName).toBe("question-bank-2026-12-08.gift.txt");
    expect(String(file.data)).toContain("~%50%One");
    expect(parsed.problems).toEqual([]);
    const [a, b] = parsed.questions.map((q) => q.question);
    expect(a.stem_en).toBe(bilingual.stem_en);
    expect(a.stem_ar).toBeNull();
    expect(a.certification_code).toBe("PMP");
    expect(a.domain).toBe("People");
    expect(a.explanation_en).toBe("Because #1");
    expect(a.answers.map((x) => [x.label_en, x.is_correct])).toEqual([
      ["=A~", false],
      ["B", true],
      ["-C", false],
    ]);
    expect(b.answers.filter((x) => x.is_correct)).toHaveLength(2);
    expect(b.certification_code).toBe("CAPM");
  });

  it("writes Arabic GIFT text into the Arabic fields", async () => {
    const { parsed } = await roundTrip("gift", [bilingual], "ar");
    const q = parsed.questions[0].question;
    expect(q.stem_ar).toBe(bilingual.stem_ar);
    expect(q.stem_en).toBeNull();
    expect(q.answers.map((x) => x.label_ar)).toEqual(["أ", "ب", "ج"]);
  });

  it("round-trips Aiken and skips questions with several right answers", async () => {
    const { file, parsed } = await roundTrip("aiken", [bilingual, multi]);
    expect(file.skipped).toBe(1);
    expect(parsed.problems).toEqual([]);
    expect(parsed.questions).toHaveLength(1);
    expect(parsed.questions[0].question.answers.map((a) => a.is_correct)).toEqual([false, true, false]);
  });

  it("reads GIFT true/false and reports types the bank can't hold", async () => {
    const gift = [
      "// comment",
      "$CATEGORY: $course$/top/PMP/Process",
      "",
      "::T1:: الأرض كروية {T}",
      "",
      "Who wrote it? {=Moodle =moodle}",
      "",
      "Match {=a -> 1 =b -> 2 ~c -> 3}",
      "",
      "Essay {}",
      "",
      "Numeric {#3:1}",
      "",
      "No braces at all",
    ].join("\n");
    const r = await parseQuestions("gift", enc(gift), CERTS);
    expect(r.questions).toHaveLength(1);
    const q = r.questions[0].question;
    expect(q.stem_ar).toBe("الأرض كروية");
    expect(q.certification_code).toBe("PMP");
    expect(q.domain).toBe("Process");
    expect(q.answers).toEqual([
      { label_ar: "صح", label_en: null, is_correct: true },
      { label_ar: "خطأ", label_en: null, is_correct: false },
    ]);
    expect(r.problems).toEqual([
      { item: 6, reason: "unsupportedType" },
      { item: 8, reason: "unsupportedType" },
      { item: 10, reason: "unsupportedType" },
      { item: 12, reason: "unsupportedType" },
      { item: 14, reason: "format" },
    ]);
  });

  it("reads a CSV made by hand: any column order, Arabic letters, semicolons, multi-line cells", async () => {
    const csv = [
      "stem_ar;answer_1_ar;answer_2_ar;answer_3_ar;correct;difficulty;certification_code",
      '"سؤال\nبسطرين";نعم;لا;ربما;ب;صعب;pmp',
      "سؤال آخر;نعم;لا;;3;;",
      "سؤال ثالث;نعم;لا;;1;very hard;",
      "سؤال رابع;نعم;;;1;;",
      "سؤال خامس;نعم;لا;;1;;PMI-XYZ",
      '"سؤال\nبسطرين";نعم;لا;;1;;',
    ].join("\r\n");
    const r = await parseQuestions("csv", enc("﻿" + csv), CERTS);
    expect(r.questions).toHaveLength(1);
    expect(r.questions[0].question).toMatchObject({
      stem_ar: "سؤال\nبسطرين",
      difficulty: "hard",
      certification_code: "PMP",
      answers: [
        { label_ar: "نعم", is_correct: false },
        { label_ar: "لا", is_correct: true },
        { label_ar: "ربما", is_correct: false },
      ],
    });
    expect(r.problems).toEqual([
      { item: 4, reason: "correct" },
      { item: 5, reason: "difficulty" },
      { item: 6, reason: "answers" },
      { item: 7, reason: "certification" },
      { item: 8, reason: "duplicate" },
    ]);
  });

  it("reports a missing question column, a missing right answer and broken JSON", async () => {
    expect((await parseQuestions("csv", enc("a,b\n1,2"), CERTS)).problems).toEqual([
      { item: 1, reason: "columns" },
    ]);
    expect(
      (await parseQuestions("csv", enc("stem_en,answer_1_en,answer_2_en\nQ,a,b"), CERTS)).problems,
    ).toEqual([{ item: 2, reason: "correct" }]);
    expect((await parseQuestions("json", enc("{oops"), CERTS)).problems).toEqual([
      { item: 1, reason: "format" },
    ]);
    expect((await parseQuestions("xlsx", enc("not a zip"), CERTS)).problems).toEqual([
      { item: 0, reason: "format" },
    ]);
  });

  it("stops at the import limit", async () => {
    const rows = Array.from({ length: IMPORT_LIMIT + 3 }, (_, i) => `Q${i},a,b,1`);
    const r = await parseQuestions(
      "csv",
      enc(["stem_en,answer_1_en,answer_2_en,correct", ...rows].join("\n")),
      CERTS,
    );
    expect(r.questions).toHaveLength(IMPORT_LIMIT);
    expect(r.problems.filter((p) => p.reason === "tooMany")).toHaveLength(3);
  });

  it("guards exported CSV cells against spreadsheet formulas and reads them back unchanged", async () => {
    const q = {
      ...multi,
      stem_en: "=SUM(A1)",
      answers: [
        { label_ar: null, label_en: "+1", is_correct: true },
        { label_ar: null, label_en: "@x", is_correct: false },
      ],
    };
    const { file, parsed } = await roundTrip("csv", [q]);
    expect(String(file.data)).toContain("'=SUM(A1)");
    expect(parsed.questions[0].question.stem_en).toBe("=SUM(A1)");
    expect(parsed.questions[0].question.answers.map((a) => a.label_en)).toEqual(["+1", "@x"]);
  });

  it("parses answer keys", () => {
    expect(parseCorrect("1, 3")).toEqual([0, 2]);
    expect(parseCorrect("A;c")).toEqual([0, 2]);
    expect(parseCorrect("ب،د")).toEqual([1, 3]);
    expect(parseCorrect("")).toEqual([]);
    expect(parseCorrect("7")).toBeNull();
    expect(parseCorrect("x")).toBeNull();
  });

  it("splits CSV rows with quotes and keeps line numbers", () => {
    expect(parseCsvRows('a,"b ""c""",d\n"x\ny",z\n')).toEqual([
      { line: 1, cells: ["a", 'b "c"', "d"] },
      { line: 2, cells: ["x\ny", "z"] },
    ]);
  });

  it("builds templates with the expected columns", async () => {
    expect(questionTemplateCsv().replace(/^﻿/, "").trim()).toBe(TABLE_COLUMNS.join(","));
    const x = await questionTemplateXlsx([{ column: "stem_ar", text: "نص" }], ["c", "t"], true);
    const rows = await readXlsxRows(x);
    expect(rows[0].cells).toEqual(Array.from(TABLE_COLUMNS));
    const files = await unzip(x);
    expect(new TextDecoder().decode(files.get("xl/worksheets/sheet1.xml")!)).toContain('rightToLeft="1"');
    expect(files.has("xl/worksheets/sheet2.xml")).toBe(true);
  });

  it("reads shared strings and sparse cells written by Excel", async () => {
    const sheet =
      '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row>' +
      '<row r="3"><c r="A3" t="s"><v>2</v></c><c r="C3"><v>2</v></c></row></sheetData></worksheet>';
    const sst =
      "<sst><si><t>stem_en</t></si><si><t>correct</t></si><si><r><t>Hello </t></r><r><t>&amp; bye</t></r><rPh><t>x</t></rPh></si></sst>";
    const bytes = await zip([
      { name: "xl/worksheets/sheet1.xml", data: enc(sheet) },
      { name: "xl/sharedStrings.xml", data: enc(sst) },
    ]);
    expect(await readXlsxRows(bytes)).toEqual([
      { line: 1, cells: ["stem_en", "", "correct"] },
      { line: 3, cells: ["Hello & bye", "", "2"] },
    ]);
  });

  it("detects formats from file names", () => {
    expect(detectFormat("bank.XLSX")).toBe("xlsx");
    expect(detectFormat("bank.tsv")).toBe("csv");
    expect(detectFormat("bank.json")).toBe("json");
    expect(detectFormat("question-bank.gift.txt")).toBe("gift");
    expect(detectFormat("q.txt", "Q?\nA. x\nB. y\nANSWER: A")).toBe("aiken");
    expect(detectFormat("q.txt", "Q? {=a ~b}")).toBe("gift");
    expect(detectFormat("q.pdf")).toBeNull();
  });
});
