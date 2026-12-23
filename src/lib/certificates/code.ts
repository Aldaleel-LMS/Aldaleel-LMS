// Verification codes: 16 characters from an alphabet without 0, O, 1 and I.
// Shown in groups of four; typed input may use any case, spaces or dashes.

const SHAPE = /^[A-HJ-NP-Z2-9]{16}$/;

export function normalizeCode(input: string): string {
  return input.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

export function isCodeShape(input: string): boolean {
  return SHAPE.test(normalizeCode(input));
}

export function formatCode(code: string): string {
  return normalizeCode(code).replace(/(.{4})(?=.)/g, "$1-");
}
