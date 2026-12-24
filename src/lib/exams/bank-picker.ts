import { maxAnswers, needsImage } from "@/lib/validation/exams";
// Pure helpers for adding question-bank questions to an exam (no I/O, unit tested).

export type BankStatus = "draft" | "review" | "approved";

export type BankAnswer = { label: string; correct: boolean };

export type BankItem = {
  id: string;
  stem: string;
  status: BankStatus;
  domain: string | null;
  topic: string | null;
  difficulty: string | null;
  answers: BankAnswer[];
  /** Why the right answer is right (shown after submission). */
  explanation?: string | null;
  /** Other exams that already use this question. */
  exams?: string[];
  /** Day the question was added (YYYY-MM-DD, Libya time): one import is one day. */
  addedOn?: string;
  type?: string;
  image_path?: string | null;
};

export type BankFilter = {
  /** approved = ready now; pending = draft or review (approved on add). */
  status: "all" | "approved" | "pending";
  domain: string;
  difficulty: string;
  topic: string;
  /** Only questions used by this other exam. */
  exam: string;
  addedOn: string;
  search: string;
};

export const EMPTY_FILTER: BankFilter = {
  status: "all",
  domain: "",
  difficulty: "",
  topic: "",
  exam: "",
  addedOn: "",
  search: "",
};

type Typed = { type?: string; image_path?: string | null };

/** Same counts as the database trigger, which also checks pairs, areas and scenarios. */
export function canApprove(
  answers: { correct?: boolean; is_correct?: boolean }[],
  { type = "single", image_path }: Typed = {},
): boolean {
  const correct = answers.filter((a) => a.correct ?? a.is_correct).length;
  if (needsImage(type) && image_path === null) return false;
  if (answers.length < (type === "point_click" ? 1 : 2) || answers.length > maxAnswers(type)) return false;
  if (type === "single" || type === "pulldown") return correct === 1;
  return correct >= (type === "multiple" ? 2 : 1);
}

/** Whether a question can go into the exam now (approved, or approvable by staff). */
export function isAddable(item: BankItem): boolean {
  return item.status === "approved" || canApprove(item.answers, item);
}

function norm(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[ً-ٰٟ]/g, "") // Arabic diacritics
    .replace(/[أإآ]/g, "ا")
    .toLowerCase()
    .trim();
}

export function filterBank(items: BankItem[], f: BankFilter): BankItem[] {
  const q = norm(f.search);
  return items.filter((it) => {
    if (f.status === "approved" && it.status !== "approved") return false;
    if (f.status === "pending" && it.status === "approved") return false;
    if (f.domain && it.domain !== f.domain) return false;
    if (f.difficulty && it.difficulty !== f.difficulty) return false;
    if (f.topic && it.topic !== f.topic) return false;
    if (f.exam && !(it.exams ?? []).includes(f.exam)) return false;
    if (f.addedOn && it.addedOn !== f.addedOn) return false;
    if (q) {
      const hay = norm([it.stem, it.topic ?? "", ...it.answers.map((a) => a.label)].join(" "));
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/** Distinct non-empty values, sorted, for the filter menus. */
export function distinct(items: BankItem[], key: "domain" | "difficulty" | "topic" | "addedOn"): string[] {
  return [...new Set(items.map((i) => i[key]).filter((v): v is string => !!v))].sort((a, b) =>
    a.localeCompare(b),
  );
}

/**
 * Totals shown next to the add button: how many questions the exam will hold
 * and whether that covers the questions drawn per attempt.
 */
export function examTotals(inExam: number, selected: number, perAttempt: number | null) {
  const after = inExam + selected;
  const target = perAttempt ?? null;
  return {
    after,
    target,
    short: target !== null ? Math.max(0, target - after) : 0,
    enough: target === null ? after > 0 : after >= target,
  };
}

/**
 * Decides, on the server, which of the requested questions go in and which
 * must be approved first. Keeps the order the ids came in.
 */
export function planAdd(
  ids: string[],
  rows: ({ id: string; status: string; answers: { is_correct: boolean }[] } & Typed)[],
  approve: boolean,
): { add: string[]; approve: string[]; skipped: string[] } {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const add: string[] = [];
  const toApprove: string[] = [];
  const skipped: string[] = [];
  for (const id of new Set(ids)) {
    const r = byId.get(id);
    if (!r) {
      skipped.push(id);
    } else if (r.status === "approved") {
      add.push(id);
    } else if (approve && (r.status === "draft" || r.status === "review") && canApprove(r.answers, r)) {
      add.push(id);
      toApprove.push(id);
    } else {
      skipped.push(id);
    }
  }
  return { add, approve: toApprove, skipped };
}

export const BULK_OPS = ["approve", "archive", "delete"] as const;
export type BulkOp = (typeof BULK_OPS)[number];

/**
 * Which ticked questions a bulk action applies to, and why the rest are skipped.
 * Mirrors the database: only draft / in-review questions can be deleted (an
 * approved or archived question's answers are locked, and it may sit in exams
 * and past attempts), so approved ones are archived instead. Drafts are never
 * in an exam, since only approved questions can be added.
 */
export function planBulk(
  op: BulkOp,
  rows: ({ id: string; status: string; answers: { is_correct: boolean }[] } & Typed)[],
): { apply: string[]; locked: number; incomplete: number; unchanged: number } {
  const apply: string[] = [];
  let locked = 0;
  let incomplete = 0;
  let unchanged = 0;
  for (const r of rows) {
    const editable = r.status === "draft" || r.status === "review";
    if (op === "delete") {
      if (editable) apply.push(r.id);
      else locked++;
    } else if (op === "archive") {
      if (r.status === "archived") unchanged++;
      else apply.push(r.id);
    } else if (r.status === "approved" || r.status === "archived") {
      unchanged++;
    } else if (canApprove(r.answers, r)) {
      apply.push(r.id);
    } else {
      incomplete++;
    }
  }
  return { apply, locked, incomplete, unchanged };
}

/** Calendar day in Libya time, YYYY-MM-DD. */
export function libyaDay(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Tripoli",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

/**
 * Copying or moving exam questions to other exams: per target, which questions
 * are new there (in the order given) and how many it already had. Only approved
 * questions can enter an exam, so others are skipped.
 */
export function planTransfer(
  ids: string[],
  statusById: Map<string, string>,
  existingByTarget: Map<string, Set<string>>,
): { movable: string[]; skipped: number; perTarget: Map<string, string[]>; duplicates: number } {
  const unique = [...new Set(ids)];
  const movable = unique.filter((id) => statusById.get(id) === "approved");
  const perTarget = new Map<string, string[]>();
  let duplicates = 0;
  for (const [target, existing] of existingByTarget) {
    const fresh = movable.filter((id) => !existing.has(id));
    duplicates += movable.length - fresh.length;
    perTarget.set(target, fresh);
  }
  return { movable, skipped: unique.length - movable.length, perTarget, duplicates };
}
