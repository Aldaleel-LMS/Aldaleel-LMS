import type { Role } from "@/lib/auth/roles";

/**
 * Who may see a feature in search.
 * - "everyone": public pages.
 * - "guest": only signed-out visitors (sign in, create account).
 * - "signedIn": any signed-in account.
 * - Role[]: holders of one of these roles. Admins pass every role check, as in hasAnyRole().
 */
export type Audience = "everyone" | "guest" | "signedIn" | readonly Role[];

export type FeatureGroup = "site" | "student" | "trainer" | "registrar" | "admin" | "account";

export type Feature = {
  /** Key under Search.items in the message files. */
  id: string;
  href: string;
  group: FeatureGroup;
  audience: Audience;
};

const STAFF = ["admin"] as const;
/** Admin pages a trainer opens too (they show the trainer's own questions or permissions). */
const STAFF_AND_TRAINERS = ["trainer"] as const;

/**
 * Every page and action that search can open. Only real routes of the app belong here
 * (tests check each href against src/app). Titles and keywords live in the message files.
 */
export const FEATURES: readonly Feature[] = [
  // Public site
  { id: "home", href: "/", group: "site", audience: "everyone" },
  { id: "programs", href: "/courses", group: "site", audience: "everyone" },
  { id: "free", href: "/free", group: "site", audience: "everyone" },
  { id: "knowledge", href: "/knowledge", group: "site", audience: "everyone" },
  { id: "news", href: "/news", group: "site", audience: "everyone" },
  { id: "corporate", href: "/corporate", group: "site", audience: "everyone" },
  { id: "consulting", href: "/consulting", group: "site", audience: "everyone" },
  { id: "atp", href: "/about#atp", group: "site", audience: "everyone" },
  { id: "verify", href: "/verify", group: "site", audience: "everyone" },
  { id: "about", href: "/about", group: "site", audience: "everyone" },
  { id: "contact", href: "/contact", group: "site", audience: "everyone" },
  { id: "faq", href: "/faq", group: "site", audience: "everyone" },
  { id: "privacy", href: "/privacy", group: "site", audience: "everyone" },
  { id: "terms", href: "/terms", group: "site", audience: "everyone" },
  { id: "refund", href: "/refund", group: "site", audience: "everyone" },
  { id: "login", href: "/auth/login", group: "site", audience: "guest" },
  { id: "register", href: "/auth/register", group: "site", audience: "guest" },
  { id: "forgotPassword", href: "/auth/forgot-password", group: "site", audience: "guest" },

  // Account
  { id: "account", href: "/account", group: "account", audience: "signedIn" },

  // Student portal
  { id: "learnHome", href: "/learn", group: "student", audience: ["student"] },
  { id: "learnExams", href: "/learn/exams", group: "student", audience: ["student"] },
  { id: "learnCertificates", href: "/learn/certificates", group: "student", audience: ["student"] },
  { id: "learnReceipts", href: "/learn/receipts", group: "student", audience: ["student"] },
  { id: "learnTutor", href: "/learn/tutor", group: "student", audience: ["student"] },

  // Training (the trainer's sections of the admin dashboard; admins pass every role check)
  { id: "trainerSessions", href: "/admin/sessions", group: "trainer", audience: ["trainer"] },
  { id: "trainerGroups", href: "/admin/my-groups", group: "trainer", audience: ["trainer"] },
  { id: "trainerMaterials", href: "/admin/materials", group: "trainer", audience: ["trainer"] },
  { id: "trainerProgress", href: "/admin/progress", group: "trainer", audience: ["trainer"] },
  { id: "trainerReports", href: "/admin/reports", group: "trainer", audience: ["trainer"] },
  { id: "trainerTutor", href: "/admin/tutor", group: "trainer", audience: ["trainer"] },

  // Registration & Payment Officer
  { id: "registrarHome", href: "/admin/registration", group: "registrar", audience: ["registrar"] },
  {
    id: "registrarRequests",
    href: "/admin/registration/requests",
    group: "registrar",
    audience: ["registrar"],
  },
  {
    id: "registrarTrainees",
    href: "/admin/registration/trainees",
    group: "registrar",
    audience: ["registrar"],
  },
  {
    id: "registrarEnrollments",
    href: "/admin/registration/enrollments",
    group: "registrar",
    audience: ["registrar"],
  },
  {
    id: "registrarInstallments",
    href: "/admin/registration/installments",
    group: "registrar",
    audience: ["registrar"],
  },
  {
    id: "registrarGroups",
    href: "/admin/registration/groups",
    group: "registrar",
    audience: ["registrar"],
  },
  {
    id: "registrarPayments",
    href: "/admin/registration/payments",
    group: "registrar",
    audience: ["registrar"],
  },
  {
    id: "registrarReceipts",
    href: "/admin/registration/receipts",
    group: "registrar",
    audience: ["registrar"],
  },

  // Administration
  { id: "adminHome", href: "/admin", group: "admin", audience: STAFF_AND_TRAINERS },
  { id: "adminTrainers", href: "/admin/trainers", group: "admin", audience: STAFF },
  { id: "adminCourses", href: "/admin/courses", group: "admin", audience: STAFF },
  { id: "adminCourseNew", href: "/admin/courses/new", group: "admin", audience: STAFF },
  { id: "adminGroups", href: "/admin/groups", group: "admin", audience: STAFF },
  { id: "adminGroupNew", href: "/admin/groups/new", group: "admin", audience: STAFF },
  { id: "adminQuestions", href: "/admin/questions", group: "admin", audience: STAFF_AND_TRAINERS },
  { id: "adminQuestionNew", href: "/admin/questions/new", group: "admin", audience: STAFF_AND_TRAINERS },
  {
    id: "adminQuestionTransfer",
    href: "/admin/questions/transfer",
    group: "admin",
    audience: STAFF_AND_TRAINERS,
  },
  { id: "adminExams", href: "/admin/exams", group: "admin", audience: STAFF },
  { id: "adminExamNew", href: "/admin/exams/new", group: "admin", audience: STAFF },
  { id: "adminCertificates", href: "/admin/certificates", group: "admin", audience: STAFF },
  { id: "adminRatings", href: "/admin/ratings", group: "admin", audience: STAFF },
  { id: "adminUsers", href: "/admin/users", group: "admin", audience: STAFF },
  { id: "adminArticles", href: "/admin/articles", group: "admin", audience: STAFF },
  { id: "adminArticleNew", href: "/admin/articles/new", group: "admin", audience: STAFF },
  { id: "adminRequests", href: "/admin/requests", group: "admin", audience: STAFF },
  { id: "adminAiTutor", href: "/admin/ai-tutor", group: "admin", audience: STAFF },
  { id: "adminSettings", href: "/admin/settings", group: "admin", audience: STAFF },
  { id: "adminSupabase", href: "/admin/settings/supabase", group: "admin", audience: STAFF },
  { id: "adminAudit", href: "/admin/audit", group: "admin", audience: STAFF },
  { id: "adminPermissions", href: "/admin/permissions", group: "admin", audience: STAFF_AND_TRAINERS },
];

/** Same rule as the portal guards: admins pass every role check. `roles` is null when signed out. */
export function canSee(audience: Audience, roles: readonly Role[] | null): boolean {
  if (audience === "everyone") return true;
  if (audience === "guest") return roles === null;
  if (roles === null) return false;
  if (audience === "signedIn") return true;
  return roles.includes("admin") || audience.some((r) => roles.includes(r));
}

export function visibleFeatures(
  roles: readonly Role[] | null,
  all: readonly Feature[] = FEATURES,
): Feature[] {
  return all.filter((f) => canSee(f.audience, roles));
}

const DIACRITICS = /[ً-ٰٟـ]/g;

/** Lower-case, drop Arabic diacritics and tatweel, and fold letter variants people type interchangeably. */
export function normalize(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(DIACRITICS, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const AR_PREFIX = /^(وال|بال|فال|كال|لل|ال)(?=.{2,})/;
const AR_SUFFIX = /(ات|ون|ين|يه|ه|ي)$/;

/** Light Arabic stemming so "الشهادة" finds "شهادات" and "اختبار" finds "الاختبارات". */
function stems(token: string): string[] {
  const out = new Set([token]);
  const bare = token.replace(AR_PREFIX, "");
  out.add(bare);
  if (bare.length > 3) out.add(bare.replace(AR_SUFFIX, ""));
  return [...out].filter((s) => s.length > 0);
}

export type SearchText = {
  title: string;
  /** Extra words that should find the feature: synonyms, the other language's title, and so on. */
  keywords: string;
};

/**
 * Rank features for a query. Every word of the query must match the title or the keywords.
 * Titles that start with the query come first, then title matches, then keyword matches.
 * On a tie the person's own portal pages come before public pages.
 * An empty query returns the features in registry order.
 */
export function searchFeatures<T extends Feature>(
  features: readonly T[],
  query: string,
  textOf: (f: T) => SearchText,
): T[] {
  const q = normalize(query);
  if (!q) return [...features];
  const tokens = q.split(" ");
  const scored: { f: T; score: number; i: number }[] = [];
  features.forEach((f, i) => {
    const { title, keywords } = textOf(f);
    const t = normalize(title);
    const k = normalize(keywords);
    let score = 0;
    for (const token of tokens) {
      const forms = stems(token);
      if (
        forms.some((s) => t.split(" ").some((w) => w.startsWith(s) || w.replace(AR_PREFIX, "").startsWith(s)))
      )
        score += 3;
      else if (forms.some((s) => t.includes(s))) score += 2;
      else if (forms.some((s) => k.includes(s))) score += 1;
      else return;
    }
    if (t.startsWith(q)) score += 5;
    scored.push({ f, score, i });
  });
  const isSite = (f: T) => (f.group === "site" ? 1 : 0);
  return scored.sort((a, b) => b.score - a.score || isSite(a.f) - isSite(b.f) || a.i - b.i).map((s) => s.f);
}
