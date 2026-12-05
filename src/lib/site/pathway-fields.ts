import type { PathwayCode } from "./content";

/** Pathway texts staff can change in Admin → Pathways. An empty field keeps the built-in text. */
export const PATHWAY_FIELDS = [
  "summary",
  "audience",
  "eligibility",
  "outcomes",
  "goal",
  "content",
  "delivery",
  "duration",
  "trainingFormat",
  "price",
] as const;
export type PathwayField = (typeof PATHWAY_FIELDS)[number];

/** site_settings key, limited by the database to lower case letters, digits, "_" and ".". */
export const pathwayKey = (code: PathwayCode, field: PathwayField) =>
  `pathway.${code.toLowerCase().replace("-", "_")}.${field.toLowerCase()}`;
