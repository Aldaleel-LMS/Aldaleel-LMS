import { describe, expect, it } from "vitest";
import { detectFormat, exportQuestions, parseQuestions } from "@/lib/exams/transfer";
import type { TransferQuestion } from "@/lib/exams/transfer";

const read = (xml: string) => parseQuestions("moodle", new TextEncoder().encode(xml));

describe("Moodle XML", () => {
  it("reads categories, multiple choice and true/false", async () => {
    const result = await read(`<?xml version="1.0"?>
<quiz>
<!-- question: 0 -->
<question type="category"><category><text>$course$/top/PMP/People</text></category></question>
<question type="multichoice">
  <name><text>Q1</text></name>
  <questiontext format="html"><text><![CDATA[<p>Who owns the <b>backlog</b>?&nbsp;</p>]]></text></questiontext>
  <generalfeedback format="html"><text><![CDATA[<p>The product owner.</p>]]></text></generalfeedback>
  <single>true</single>
  <answernumbering>abc</answernumbering>
  <answer fraction="100" format="html"><text>Product owner</text><feedback><text>Yes</text></feedback></answer>
  <answer fraction="0" format="html"><text>Sponsor</text><feedback><text/></feedback></answer>
</question>
<question type="truefalse">
  <questiontext><text>المشروع مؤقت.</text></questiontext>
  <answer fraction="100"><text>true</text></answer>
  <answer fraction="0"><text>false</text></answer>
</question>
<question type="essay"><questiontext><text>Explain.</text></questiontext></question>
</quiz>`);
    expect(result.questions.map((q) => q.question)).toMatchObject([
      {
        domain: "People",
        stem_en: "Who owns the backlog?",
        explanation_en: "The product owner.",
        answers: [
          { label_en: "Product owner", is_correct: true },
          { label_en: "Sponsor", is_correct: false },
        ],
      },
      {
        stem_ar: "المشروع مؤقت.",
        answers: [
          { label_ar: "صح", is_correct: true },
          { label_ar: "خطأ", is_correct: false },
        ],
      },
    ]);
    expect(result.problems.map((p) => p.reason)).toEqual(["unsupportedType"]);
  });

  it("reports pictures and files that are not quiz files", async () => {
    const picture = await read(
      `<quiz><question type="multichoice"><questiontext><text><![CDATA[<img src="@@PLUGINFILE@@/a.png">]]></text></questiontext></question></quiz>`,
    );
    expect(picture.problems[0].reason).toBe("unsupportedType");
    expect((await read("<html></html>")).problems[0].reason).toBe("format");
  });

  it("reads back what it exports", async () => {
    const question: TransferQuestion = {
      domain: "Process",
      topic: null,
      difficulty: null,
      stem_ar: null,
      stem_en: "Is a < b & <b> kept?",
      explanation_ar: null,
      explanation_en: "Line one\nLine two",
      source: null,
      answers: [
        { label_ar: null, label_en: "Yes", is_correct: true },
        { label_ar: null, label_en: "No", is_correct: false },
      ],
    };
    const file = await exportQuestions("moodle", [question], "en");
    expect(detectFormat(file.fileName)).toBe("moodle");
    const back = await read(file.data as string);
    expect(back.problems).toEqual([]);
    expect(back.questions[0].question).toEqual(question);
  });
});
