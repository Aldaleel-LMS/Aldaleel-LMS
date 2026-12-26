// Verification codes: 16 characters from an alphabet without 0, O, 1 and I.
// Shown in groups of four; typed input may use any case, spaces or dashes.

const SHAPE = /^[A-HJ-NP-Z2-9]{16}$/;

export function normalizeCode(input: string): string {
  return input.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

/** The company serial, DR-PMP-000001, without its dashes. */
const SERIAL = /^DR([A-Z]{2,6})(\d{6,})$/;

export function isCodeShape(input: string): boolean {
  const code = normalizeCode(input);
  return SHAPE.test(code) || SERIAL.test(code);
}

export function formatCode(code: string): string {
  const clean = normalizeCode(code);
  if (SERIAL.test(clean)) return clean.replace(SERIAL, "DR-$1-$2");
  return clean.replace(/(.{4})(?=.)/g, "$1-");
}
