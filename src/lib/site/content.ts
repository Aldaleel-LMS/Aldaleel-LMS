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

export type QuizQuestion = { q: string; options: string[]; answer: number; why: string };

/**
 * Questions as written in Admin → Site content, separated by blank lines:
 * the question, then one option per line starting with "-" ("*" marks the correct one),
 * then an optional explanation starting with "=". Incomplete blocks are skipped.
 */
export function parseQuiz(text: string): QuizQuestion[] {
  return text
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .flatMap((block) => {
      const [q = "", ...rest] = block
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      const marked = rest.filter((line) => /^[-*]/.test(line));
      const options = marked.map((line) => line.slice(1).trim());
      const correct = marked.filter((line) => line.startsWith("*"));
      if (!q || options.length < 2 || correct.length !== 1 || options.some((o) => !o)) return [];
      const why = rest
        .filter((line) => line.startsWith("="))
        .map((line) => line.slice(1).trim())
        .join(" ");
      return [{ q, options, answer: marked.indexOf(correct[0]!), why }];
    });
}

/** Company accounts staff can link in Admin → Site content. */
export const SOCIAL_ACCOUNTS = [
  ["social.linkedin", "LinkedIn"],
  ["social.facebook", "Facebook"],
  ["social.youtube", "YouTube"],
  ["social.instagram", "Instagram"],
  ["social.x", "X"],
] as const;
