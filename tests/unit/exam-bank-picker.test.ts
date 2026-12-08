import { describe, expect, it } from "vitest";
import {
  EMPTY_FILTER,
  canApprove,
  distinct,
  examTotals,
  filterBank,
  isAddable,
  planAdd,
  planBulk,
  type BankItem,
} from "@/lib/exams/bank-picker";

const item = (over: Partial<BankItem>): BankItem => ({
  id: "q",
  stem: "What is a project?",
  status: "draft",
  certification: null,
  domain: null,
  topic: null,
  difficulty: null,
  answers: [
    { label: "A temporary endeavor", correct: true },
    { label: "Ongoing operations", correct: false },
  ],
  ...over,
});

describe("question bank picker", () => {
  it("follows the database approval rule", () => {
    expect(canApprove([{ correct: true }, { correct: false }])).toBe(true);
    expect(canApprove([{ correct: true }])).toBe(false);
    expect(canApprove([{ correct: false }, { correct: false }])).toBe(false);
    expect(canApprove(Array.from({ length: 7 }, () => ({ is_correct: true })))).toBe(false);
    expect(isAddable(item({ status: "approved", answers: [] }))).toBe(true);
    expect(isAddable(item({ answers: [{ label: "x", correct: true }] }))).toBe(false);
  });

  it("filters by status, track, domain and text (Arabic-insensitive)", () => {
    const items = [
      item({ id: "a", status: "approved", certification: "PMP", domain: "People" }),
      item({ id: "b", certification: "CAPM", stem: "ما هو المشروع؟", domain: "Process" }),
      item({ id: "c", status: "review", certification: "PMP", domain: "Process" }),
    ];
    const ids = (f: Partial<typeof EMPTY_FILTER>) =>
      filterBank(items, { ...EMPTY_FILTER, ...f }).map((i) => i.id);
    expect(ids({})).toEqual(["a", "b", "c"]);
    expect(ids({ status: "approved" })).toEqual(["a"]);
    expect(ids({ status: "pending" })).toEqual(["b", "c"]);
    expect(ids({ certification: "PMP", domain: "Process" })).toEqual(["c"]);
    expect(ids({ search: "المشروع" })).toEqual(["b"]);
    expect(ids({ search: "temporary" })).toEqual(["a", "b", "c"]);
    expect(distinct(items, "certification")).toEqual(["CAPM", "PMP"]);
  });

  it("compares the exam size with questions per attempt", () => {
    expect(examTotals(0, 39, 39)).toEqual({ after: 39, target: 39, short: 0, enough: true });
    expect(examTotals(10, 5, 39)).toMatchObject({ after: 15, short: 24, enough: false });
    expect(examTotals(0, 3, null)).toMatchObject({ after: 3, target: null, enough: true });
  });

  it("plans which questions to approve and add, keeping order", () => {
    const rows = [
      { id: "1", status: "approved", answers: [] },
      { id: "2", status: "draft", answers: [{ is_correct: true }, { is_correct: false }] },
      { id: "3", status: "draft", answers: [{ is_correct: false }, { is_correct: false }] },
      { id: "4", status: "archived", answers: [{ is_correct: true }, { is_correct: false }] },
    ];
    expect(planAdd(["2", "1", "3", "4", "5", "2"], rows, true)).toEqual({
      add: ["2", "1"],
      approve: ["2"],
      skipped: ["3", "4", "5"],
    });
    expect(planAdd(["2", "1"], rows, false)).toEqual({ add: ["1"], approve: [], skipped: ["2"] });
  });
});

describe("bulk actions on bank questions", () => {
  const ok = [{ is_correct: true }, { is_correct: false }];
  const rows = [
    { id: "d", status: "draft", answers: ok },
    { id: "r", status: "review", answers: ok },
    { id: "x", status: "draft", answers: [{ is_correct: false }] },
    { id: "a", status: "approved", answers: ok },
    { id: "z", status: "archived", answers: ok },
  ];
  it("deletes only drafts and questions in review", () => {
    expect(planBulk("delete", rows)).toEqual({
      apply: ["d", "r", "x"],
      locked: 2,
      incomplete: 0,
      unchanged: 0,
    });
  });
  it("approves only complete drafts", () => {
    expect(planBulk("approve", rows)).toEqual({ apply: ["d", "r"], locked: 0, incomplete: 1, unchanged: 2 });
  });
  it("archives anything not archived yet", () => {
    expect(planBulk("archive", rows)).toEqual({
      apply: ["d", "r", "x", "a"],
      locked: 0,
      incomplete: 0,
      unchanged: 1,
    });
  });
});
