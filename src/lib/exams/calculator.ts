/** A plain exam calculator: one operation at a time, left to right. */
export type Calc = { display: string; stored: number | null; op: Op | null; fresh: boolean };
export type Op = "+" | "-" | "×" | "÷";

export const START: Calc = { display: "0", stored: null, op: null, fresh: true };

const OPS: Record<Op, (a: number, b: number) => number> = {
  "+": (a, b) => a + b,
  "-": (a, b) => a - b,
  "×": (a, b) => a * b,
  "÷": (a, b) => a / b,
};

// Twelve digits hides binary rounding (0.1 + 0.2) without losing anything a trainee would type.
const show = (n: number) => (Number.isFinite(n) ? String(Number(n.toPrecision(12))) : "Error");

export function press(c: Calc, key: string): Calc {
  if (key === "C" || c.display === "Error") c = START;
  if (key === "C") return c;
  if (/^[0-9]$/.test(key)) {
    const display = c.fresh || c.display === "0" ? key : (c.display + key).slice(0, 16);
    return { ...c, display, fresh: false };
  }
  if (key === ".") {
    if (c.fresh) return { ...c, display: "0.", fresh: false };
    return c.display.includes(".") ? c : { ...c, display: `${c.display}.` };
  }
  const value = Number(c.display);
  if (key === "⌫") {
    if (c.fresh) return c;
    const display = c.display.slice(0, -1);
    return { ...c, display: display === "" || display === "-" ? "0" : display };
  }
  if (key === "±") return { ...c, display: show(-value) };
  if (key === "√") return { ...c, display: show(Math.sqrt(value)), fresh: true };
  // 200 + 10 % means ten percent of 200; 50 × 10 % means 0.1.
  if (key === "%") {
    const part = c.op === "+" || c.op === "-" ? ((c.stored ?? 0) * value) / 100 : value / 100;
    return { ...c, display: show(part), fresh: false };
  }
  const waiting = c.op !== null && c.stored !== null;
  const result = waiting && !(c.fresh && key !== "=") ? OPS[c.op!](c.stored!, value) : value;
  if (key === "=") return { display: show(result), stored: null, op: null, fresh: true };
  const stored = Number(show(result));
  return { display: show(result), stored: Number.isNaN(stored) ? null : stored, op: key as Op, fresh: true };
}
