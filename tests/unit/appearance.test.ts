import { describe, expect, it } from "vitest";
import { answerMark, cleanControl, contrastWithWhite, controlValue, CONTROLS, lookVars } from "@/lib/site/appearance";
import { SETTING_GROUPS, SETTING_TABS, settingErrors, settingRow } from "@/lib/admin/setting-keys";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

describe("platform settings", () => {
  it("keeps nothing for a default and refuses what is not allowed", () => {
    expect(cleanControl("theme.brand", "#3C439B")).toEqual({ value: null });
    expect(cleanControl("theme.brand", "#ffff00")).toEqual({ error: "lowContrast" });
    expect(cleanControl("theme.brand", "red;}")).toEqual({ error: "invalid" });
    expect(cleanControl("theme.font", "comic")).toEqual({ error: "invalid" });
    expect(cleanControl("theme.text_size", "99")).toEqual({ error: "number" });
    expect(cleanControl("exam.default_minutes", "")).toEqual({ value: null });
  });
  it("stores switches that differ from their default", () => {
    expect(settingRow("platform.maintenance", { "platform.maintenance": "on" }, "ar")).toMatchObject({ value_ar: "on", value_en: "on" });
    expect(settingRow("platform.maintenance", {}, "en")).toMatchObject({ value_en: null });
    expect(settingRow("home.faq", {}, "ar")).toMatchObject({ value_ar: "off" });
    expect(controlValue("home.faq", "off")).toBe("off");
  });
  it("falls back when the stored value is not allowed", () => {
    expect(controlValue("theme.brand", "url(x)")).toBe("#3c439b");
    expect(settingErrors(["theme.deep"], { "theme.deep": "#eeeeee" })).toEqual({ "theme.deep": "lowContrast" });
  });
  it("changes only what was chosen", () => {
    expect(Object.values(lookVars(() => null)).every((v) => v === null)).toBe(true);
    const vars = lookVars((k) => ({ "theme.text_size": "16", "exam.question_size": "20" })[k as string]);
    expect(vars["--text-base"]).toBe("16pt");
    expect(vars["--exam-question-size"]).toBe("20pt");
    expect(vars["--color-brand"]).toBeNull();
  });
  it("ships default colours that white text is readable on", () => {
    for (const c of Object.values(CONTROLS)) if ("underWhiteText" in c) expect(contrastWithWhite(c.def)).toBeGreaterThan(4.5);
  });
  it("marks answers in the chosen style", () => {
    expect([answerMark("latin", 1), answerMark("arabic", 1), answerMark("numbers", 1), answerMark("none", 1)]).toEqual(["B.", "ب.", "2.", ""]);
  });
  it("puts every group in one tab, with a label for every setting", () => {
    expect(Object.values(SETTING_TABS).flat().sort()).toEqual(Object.keys(SETTING_GROUPS).sort());
    for (const m of [ar, en]) {
      const keys = m.Settings.key as Record<string, string>;
      for (const k of Object.values(SETTING_GROUPS).flat()) expect(keys[k.replace(".", "_")], k).toBeTruthy();
    }
  });
});
