/** The four training pathways shown on the public site. */
export const PATHWAYS = ["PMP", "CAPM", "PMI-RMP", "PMI-ACP"] as const;
export type PathwayCode = (typeof PATHWAYS)[number];

export const isPathway = (code: string): code is PathwayCode =>
  (PATHWAYS as readonly string[]).includes(code);

/** Interest sent from a pathway is stored in contact_requests with this subject prefix. */
export const INTEREST_PREFIX = "interest:";

/** Last day of the authorization on the PMI ATP certificate. Update both on renewal. */
export const ATP_VALID_UNTIL = "2027-05-04";
export const atpIsActive = (now: Date = new Date()) => now.toISOString().slice(0, 10) <= ATP_VALID_UNTIL;

/** "Question\nAnswer" blocks separated by blank lines, as written in Admin → Site content. */
export function parseFaq(text: string): { q: string; a: string }[] {
  return text
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((block) => {
      const [q = "", ...rest] = block.trim().split("\n");
      return { q: q.trim(), a: rest.join("\n").trim() };
    })
    .filter((x) => x.q);
}

/** Only https links entered by staff are turned into anchors. */
export const safeHttpsUrl = (value: string | null | undefined) =>
  value && /^https:\/\/[^\s]+$/.test(value.trim()) ? value.trim() : null;
