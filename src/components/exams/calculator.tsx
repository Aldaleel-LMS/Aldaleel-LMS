"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { press, START } from "@/lib/exams/calculator";

const KEYS = ["C", "⌫", "√", "÷", "7", "8", "9", "×", "4", "5", "6", "-", "1", "2", "3", "+", "±", "0", ".", "="];

export function Calculator() {
  const t = useTranslations("ExamPlayer");
  const [calc, setCalc] = useState(START);
  const key = (k: string) => (
    <button
      key={k}
      type="button"
      onClick={() => setCalc((c) => press(c, k))}
      className={`min-h-11 rounded-lg border border-line font-latin text-lg ${
        k === "=" ? "bg-brand text-white" : "bg-white hover:bg-brand-light"
      }`}
    >
      {k}
    </button>
  );
  return (
    // Calculators read left to right in both languages.
    <div dir="ltr" aria-label={t("calculator")} role="group" className="flex w-full max-w-xs flex-col gap-2">
      <output className="overflow-x-auto rounded-lg border border-line bg-canvas px-3 py-3 text-end font-latin text-2xl tabular-nums">
        {calc.display}
      </output>
      <div className="grid grid-cols-4 gap-1.5">
        {KEYS.map(key)}
        {key("%")}
      </div>
    </div>
  );
}
