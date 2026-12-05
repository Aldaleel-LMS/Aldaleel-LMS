/**
 * Badge image in public/ for each certification code (as stored in professional_certifications.code).
 * File names are case sensitive on GitHub Pages. APL and CSPP have no image.
 *
 * PMI badges are PMI's trademarks. Keep an entry only if PMI allows its use.
 */
export const BADGE_FILES: Readonly<Record<string, string>> = {
  CAPM: "CAPM.png",
  PMP: "PMP.png",
  PGMP: "PgMP.png",
  PFMP: "PfMP.png",
  "PMI-ACP": "PMI-ACP.png",
  "PMI-RMP": "PMI-RMP.png",
  "PMI-PBA": "PMI-PBA.png",
  "PMI-SP": "PMI-SP.png",
  "PMI-PMOCP": "PMI-PMOCP.png",
  "PMI-CP": "PMI-CP.png",
  "PMI-CPMAI": "PMI-CPMAI.png",
};

export function badgeSrc(
  code: string | null | undefined,
  base: string = process.env.NEXT_PUBLIC_BASE_PATH ?? "",
): string | null {
  return code && Object.hasOwn(BADGE_FILES, code) ? `${base}/${BADGE_FILES[code]}` : null;
}
