"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Alert } from "@/components/ui/alert";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SelectInput } from "@/components/ui/form-fields";
import { pick } from "@/lib/i18n/pick";
import type { Locale } from "@/i18n/routing";
import { QUESTION_STATUSES } from "@/lib/validation/exams";
import {
  detectFormat,
  exportQuestions,
  FORMATS,
  MAX_FILE_BYTES,
  parseQuestions,
  questionTemplateCsv,
  questionTemplateXlsx,
  SINGLE_LANGUAGE,
  TABLE_COLUMNS,
  type Format,
  type ParseResult,
} from "@/lib/exams/transfer";
import {
  IMPORT_STATUSES,
  importQuestions,
  questionsForExport,
  type ImportStatus,
} from "@/lib/exams/transfer/db";

type Props = {
  base: "admin" | "trainer";
  certifications: string[];
  /** Opened from a course's Questions tab: import into and export from that course's bank. */
  course?: { id: string; title: string };
};

function download(data: BlobPart, mime: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([data], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const ACCEPT = ".xlsx,.csv,.tsv,.json,.txt,.gift";
const PREVIEW_ROWS = 20;

export function QuestionTransfer({ base, certifications, course }: Props) {
  const t = useTranslations("QuestionTransfer");
  const s = useTranslations("Admin.status");
  const errors = useTranslations("Forms.errors");
  const locale = useLocale() as Locale;

  // Import
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<Format | "">("");
  const [status, setStatus] = useState<ImportStatus>("draft");
  const [result, setResult] = useState<ParseResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  // Export
  const [exportFormat, setExportFormat] = useState<Format>("xlsx");
  const [exportStatus, setExportStatus] = useState<string>("");
  const [exportCert, setExportCert] = useState<string>("");
  const [exportLang, setExportLang] = useState<"ar" | "en">(locale);
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<{ tone: "error" | "success"; text: string } | null>(
    null,
  );

  const formatOptions = FORMATS.map((f) => ({ value: f, label: t(`formats.${f}`) }));
  const errorText = (key: string) => (errors.has(key) ? errors(key as "generic") : errors("generic"));

  async function onPick(f: File | null) {
    setFile(f);
    setResult(null);
    setMessage(null);
    if (!f) return setFormat("");
    const head = f.name.toLowerCase().endsWith(".txt") ? await f.slice(0, 4096).text() : "";
    setFormat(detectFormat(f.name, head) ?? "");
  }

  async function read() {
    if (!file || !format) return;
    setBusy(true);
    setMessage(null);
    try {
      if (file.size > MAX_FILE_BYTES) {
        setResult(null);
        setMessage({ tone: "error", text: t("tooBig") });
        return;
      }
      setResult(await parseQuestions(format, new Uint8Array(await file.arrayBuffer()), certifications));
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!result || result.questions.length === 0) return;
    setBusy(true);
    setMessage(null);
    try {
      const out = await importQuestions(
        result.questions.map((q) => q.question),
        status,
        course?.id,
      );
      if (out.error) {
        setMessage({
          tone: "error",
          text:
            out.added > 0
              ? t("partial", { added: out.added, error: errorText(out.error) })
              : errorText(out.error),
        });
      } else {
        setMessage({ tone: "success", text: t("imported", { count: out.added, status: s(status) }) });
        setResult(null);
        setFile(null);
      }
    } catch {
      setMessage({ tone: "error", text: errors("generic") });
    } finally {
      setBusy(false);
    }
  }

  async function runExport() {
    setExporting(true);
    setExportMessage(null);
    try {
      const questions = await questionsForExport({
        status: QUESTION_STATUSES.find((x) => x === exportStatus),
        certification: course ? undefined : exportCert || undefined,
        course: course?.id,
      });
      if (questions === null) return setExportMessage({ tone: "error", text: errors("notAllowed") });
      if (questions.length === 0) return setExportMessage({ tone: "error", text: t("exportEmpty") });
      const out = await exportQuestions(exportFormat, questions, exportLang);
      download(out.data, out.mime, out.fileName);
      setExportMessage({
        tone: "success",
        text:
          t("exported", { count: questions.length - out.skipped }) +
          (out.skipped > 0 ? ` ${t("skippedAiken", { count: out.skipped })}` : ""),
      });
    } catch {
      setExportMessage({ tone: "error", text: errors("generic") });
    } finally {
      setExporting(false);
    }
  }

  async function templateXlsx() {
    const rows = TABLE_COLUMNS.map((column) => {
      const key = column.replace(/^answer_\d_/, "answer_");
      return { column, text: t(`columns.${key}`, { n: column.match(/\d/)?.[0] ?? "" }) };
    });
    const data = await questionTemplateXlsx(
      rows,
      [t("templateColumn"), t("templateExplanation")],
      locale === "ar",
    );
    download(
      data as BlobPart,
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "question-template.xlsx",
    );
  }

  const bank = course ? `/admin/courses/edit?id=${course.id}&tab=questions` : `/${base}/questions`;
  const preview = result?.questions.slice(0, PREVIEW_ROWS) ?? [];

  return (
    <div className="flex flex-col gap-6">
      <Link href={bank} className="text-sm">
        {course ? t("backToCourse", { course: course.title }) : t("backToBank")}
      </Link>
      <h1 className="text-2xl font-bold text-brand">{t("title")}</h1>
      {course ? (
        <p className="rounded-lg bg-brand-light px-3 py-2 text-sm">
          {t("courseScope", { course: course.title })}
        </p>
      ) : null}
      <p className="text-sm text-muted">{t(base === "admin" ? "introAdmin" : "introTrainer")}</p>

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand">{t("importTitle")}</h2>
        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor="question-file" className="text-sm font-medium">
            {t("file")}
          </label>
          <input
            id="question-file"
            type="file"
            accept={ACCEPT}
            onChange={(e) => onPick(e.target.files?.[0] ?? null)}
            className="text-sm file:me-3 file:rounded-lg file:border file:border-line file:bg-white file:px-3 file:py-2 file:text-brand"
          />
          <p className="text-xs text-muted">{t("fileHint")}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectInput
            name="format"
            label={t("format")}
            value={format}
            onChange={(e) => {
              setFormat(e.target.value as Format);
              setResult(null);
            }}
            options={[{ value: "", label: t("chooseFormat") }, ...formatOptions]}
          />
          <SelectInput
            name="status"
            label={t("importAs")}
            hint={t("importAsHint")}
            value={status}
            onChange={(e) => setStatus(e.target.value as ImportStatus)}
            options={IMPORT_STATUSES.map((x) => ({ value: x, label: t(`importStatus.${x}`) }))}
          />
        </div>
        <div>
          <Button onClick={read} disabled={!file || !format || busy} variant="secondary">
            {t("check")}
          </Button>
        </div>

        {result ? (
          <div className="flex flex-col gap-3">
            <Alert tone={result.questions.length > 0 ? "info" : "error"}>
              {t("summary", { ready: result.questions.length, problems: result.problems.length })}
            </Alert>
            {result.problems.length > 0 ? (
              <details open={result.questions.length === 0}>
                <summary className="cursor-pointer text-sm font-semibold text-danger">
                  {t("problemsTitle")}
                </summary>
                <ul className="mt-2 max-h-64 list-disc overflow-auto ps-6 text-sm">
                  {result.problems.slice(0, 200).map((p, i) => (
                    <li key={i}>
                      {p.item > 0 ? t(format === "json" ? "atItem" : "atLine", { n: p.item }) + " " : ""}
                      {t(`problems.${p.reason}`)}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
            {preview.length > 0 ? (
              <div className="overflow-x-auto rounded-lg border border-line">
                <table className="w-full text-sm">
                  <thead className="bg-canvas text-start">
                    <tr>
                      <th className="px-3 py-2 text-start">{t(format === "json" ? "colItem" : "colLine")}</th>
                      <th className="px-3 py-2 text-start">{t("colQuestion")}</th>
                      <th className="px-3 py-2 text-start">{t("colTrack")}</th>
                      <th className="px-3 py-2 text-start">{t("colAnswers")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map(({ item, question: q }) => (
                      <tr key={item} className="border-t border-line align-top">
                        <td className="px-3 py-2 font-latin">{item}</td>
                        <td className="max-w-md px-3 py-2">
                          <span className="line-clamp-2">{pick(q, "stem", locale)}</span>
                        </td>
                        <td className="px-3 py-2 font-latin text-muted">
                          {[q.certification_code, q.domain].filter(Boolean).join(" · ") || "—"}
                        </td>
                        <td className="px-3 py-2">
                          {t("answersCount", {
                            count: q.answers.length,
                            correct: q.answers.filter((a) => a.is_correct).length,
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {result.questions.length > PREVIEW_ROWS ? (
                  <p className="px-3 py-2 text-xs text-muted">
                    {t("more", { count: result.questions.length - PREVIEW_ROWS })}
                  </p>
                ) : null}
              </div>
            ) : null}
            {result.questions.length > 0 ? (
              <div>
                <Button onClick={save} disabled={busy}>
                  {t("importButton", { count: result.questions.length })}
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
        {message ? (
          <Alert tone={message.tone}>
            {message.text}{" "}
            {message.tone === "success" ? (
              <Link href={`${bank}${bank.includes("?") ? "&" : "?"}status=${status}`}>
                {t("viewImported")}
              </Link>
            ) : null}
          </Alert>
        ) : null}
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand">{t("exportTitle")}</h2>
        <p className="text-sm text-muted">
          {t(base === "admin" ? "exportIntroAdmin" : "exportIntroTrainer")}
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectInput
            name="export_format"
            label={t("format")}
            value={exportFormat}
            onChange={(e) => setExportFormat(e.target.value as Format)}
            options={formatOptions}
          />
          {SINGLE_LANGUAGE.includes(exportFormat) ? (
            <SelectInput
              name="export_lang"
              label={t("language")}
              hint={t("languageHint")}
              value={exportLang}
              onChange={(e) => setExportLang(e.target.value as "ar" | "en")}
              options={[
                { value: "ar", label: "العربية" },
                { value: "en", label: "English" },
              ]}
            />
          ) : null}
          <SelectInput
            name="export_status"
            label={t("statusFilter")}
            value={exportStatus}
            onChange={(e) => setExportStatus(e.target.value)}
            options={[
              { value: "", label: t("allStatuses") },
              ...QUESTION_STATUSES.map((x) => ({ value: x, label: s(x) })),
            ]}
          />
          {certifications.length > 0 && !course ? (
            <SelectInput
              name="export_cert"
              label={t("trackFilter")}
              value={exportCert}
              onChange={(e) => setExportCert(e.target.value)}
              options={[
                { value: "", label: t("allTracks") },
                ...certifications.map((c) => ({ value: c, label: c })),
              ]}
            />
          ) : null}
        </div>
        {exportFormat === "aiken" ? <p className="text-xs text-muted">{t("aikenNote")}</p> : null}
        <div>
          <Button onClick={runExport} disabled={exporting}>
            {t("exportButton")}
          </Button>
        </div>
        {exportMessage ? <Alert tone={exportMessage.tone}>{exportMessage.text}</Alert> : null}
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand">{t("guideTitle")}</h2>
        <p className="text-sm">{t("guideIntro")}</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={templateXlsx} className={buttonStyles.secondary}>
            {t("templateXlsx")}
          </button>
          <button
            type="button"
            onClick={() => download(questionTemplateCsv(), "text/csv;charset=utf-8", "question-template.csv")}
            className={buttonStyles.secondary}
          >
            {t("templateCsv")}
          </button>
        </div>
        {FORMATS.map((f) => (
          <details key={f} className="rounded-lg border border-line p-3">
            <summary className="cursor-pointer text-sm font-semibold text-brand">{t(`formats.${f}`)}</summary>
            <p className="mt-2 text-sm">{t(`guide.${f}`)}</p>
            {f === "xlsx" || f === "csv" ? (
              <ul className="mt-2 list-disc ps-6 text-sm">
                {[
                  "certification_code",
                  "domain",
                  "topic",
                  "difficulty",
                  "stem_ar",
                  "answer",
                  "correct",
                  "explanation_ar",
                  "source",
                ].map((c) => (
                  <li key={c}>
                    <code className="font-latin">
                      {c === "answer" ? "answer_1_ar … answer_6_en" : c.replace(/_ar$/, "_ar / _en")}
                    </code>
                    {": "}
                    {t(`columns.${c}`, { n: "1–6" })}
                  </li>
                ))}
              </ul>
            ) : (
              <pre dir="ltr" className="mt-2 overflow-x-auto rounded bg-canvas p-3 font-latin text-xs">
                {SAMPLES[f]}
              </pre>
            )}
          </details>
        ))}
      </Card>
    </div>
  );
}

const SAMPLES: Record<"json" | "gift" | "aiken", string> = {
  json: `{
  "format": "aldaleel-questions",
  "version": 1,
  "questions": [
    {
      "certification_code": "PMP",
      "domain": "…",
      "difficulty": "medium",
      "stem_ar": "…",
      "stem_en": "…",
      "explanation_ar": "…",
      "answers": [
        { "label_ar": "…", "label_en": "…", "is_correct": false },
        { "label_ar": "…", "label_en": "…", "is_correct": true }
      ]
    }
  ]
}`,
  gift: `$CATEGORY: PMP/Domain

::Q1:: Question text? {
~Wrong answer
=Right answer
~Wrong answer
####Explanation shown after the exam
}

::Q2:: Pick two {
~%50%Right one
~%50%Right two
~%-100%Wrong
}

::Q3:: A true/false statement. {T}`,
  aiken: `Question text?
A. First answer
B. Second answer
C. Third answer
ANSWER: B`,
};
