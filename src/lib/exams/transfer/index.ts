import { parseAiken, toQuestionsAiken } from "./aiken";
import { parseCsv, toQuestionsCsv } from "./csv";
import { parseGift, toQuestionsGift } from "./gift";
import { parseJson, toQuestionsJson } from "./json";
import { parseMoodleXml, toQuestionsMoodleXml } from "./moodle";
import { finalize, MAX_FILE_BYTES, type ParseResult, type TransferQuestion } from "./model";
import { TABLE_COLUMNS } from "./table";
import { parseXlsx, toQuestionsXlsx, writeXlsx } from "./xlsx";

export * from "./model";
export { TABLE_COLUMNS } from "./table";

export const FORMATS = ["xlsx", "csv", "json", "gift", "aiken", "moodle"] as const;
export type Format = (typeof FORMATS)[number];

/** Formats that hold one language only (the export language is chosen). */
export const SINGLE_LANGUAGE: readonly Format[] = ["gift", "aiken", "moodle"];

const EXTENSIONS: Record<Format, string> = {
  xlsx: "xlsx",
  csv: "csv",
  json: "json",
  gift: "gift.txt",
  aiken: "aiken.txt",
  moodle: "moodle.xml",
};
const MIME: Record<Format, string> = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv;charset=utf-8",
  json: "application/json;charset=utf-8",
  gift: "text/plain;charset=utf-8",
  aiken: "text/plain;charset=utf-8",
  moodle: "application/xml;charset=utf-8",
};

/** Guesses the format from the file name and, for .txt files, from the text. */
export function detectFormat(fileName: string, head = ""): Format | null {
  const name = fileName.toLowerCase();
  if (name.endsWith(".xlsx")) return "xlsx";
  if (name.endsWith(".csv") || name.endsWith(".tsv")) return "csv";
  if (name.endsWith(".json")) return "json";
  if (name.endsWith(".xml")) return "moodle";
  if (name.endsWith(".gift") || name.includes(".gift.")) return "gift";
  if (name.includes("aiken")) return "aiken";
  if (name.endsWith(".txt")) {
    if (/^\s*ANSWER\s*:/im.test(head) && !/[{}]/.test(head)) return "aiken";
    if (/\{[\s\S]*[=~][\s\S]*\}/.test(head)) return "gift";
  }
  return null;
}

/** Reads a file in the given format and checks every question. */
export async function parseQuestions(format: Format, bytes: Uint8Array): Promise<ParseResult> {
  if (bytes.length > MAX_FILE_BYTES) return { questions: [], problems: [{ item: 0, reason: "tooMany" }] };
  let read: ParseResult;
  try {
    if (format === "xlsx") read = await parseXlsx(bytes);
    else {
      const text = new TextDecoder("utf-8").decode(bytes);
      read =
        format === "csv"
          ? parseCsv(text)
          : format === "json"
            ? parseJson(text)
            : format === "gift"
              ? parseGift(text)
              : format === "aiken"
                ? parseAiken(text)
                : parseMoodleXml(text);
    }
  } catch {
    return { questions: [], problems: [{ item: 0, reason: "format" }] };
  }
  return finalize(read);
}

export type ExportFile = { data: BlobPart; mime: string; fileName: string; skipped: number };

export async function exportQuestions(
  format: Format,
  questions: TransferQuestion[],
  lang: "ar" | "en",
  stamp = new Date().toISOString().slice(0, 10),
): Promise<ExportFile> {
  const fileName = `question-bank-${stamp}.${EXTENSIONS[format]}`;
  const mime = MIME[format];
  if (format === "xlsx")
    return {
      data: (await toQuestionsXlsx(questions, lang === "ar")) as BlobPart,
      mime,
      fileName,
      skipped: 0,
    };
  if (format === "csv") return { data: toQuestionsCsv(questions), mime, fileName, skipped: 0 };
  if (format === "json") return { data: toQuestionsJson(questions), mime, fileName, skipped: 0 };
  if (format === "gift") return { data: toQuestionsGift(questions, lang), mime, fileName, skipped: 0 };
  if (format === "moodle") return { data: toQuestionsMoodleXml(questions, lang), mime, fileName, skipped: 0 };
  const { text, skipped } = toQuestionsAiken(questions, lang);
  return { data: text, mime, fileName, skipped };
}

/**
 * The Excel template: an empty "Questions" sheet with the column names, and an
 * "Instructions" sheet that explains each column (in the page's language).
 */
export async function questionTemplateXlsx(
  instructions: { column: string; text: string }[],
  headings: [string, string],
  rightToLeft: boolean,
): Promise<Uint8Array> {
  return writeXlsx([
    {
      name: "Questions",
      rows: [Array.from(TABLE_COLUMNS)],
      rightToLeft,
      widths: TABLE_COLUMNS.map(() => 22),
    },
    {
      name: "Instructions",
      rows: [headings, ...instructions.map((r) => [r.column, r.text])],
      rightToLeft,
      widths: [22, 90],
    },
  ]);
}

export function questionTemplateCsv(): string {
  return toQuestionsCsv([]);
}
