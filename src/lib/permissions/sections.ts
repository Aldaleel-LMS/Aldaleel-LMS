/**
 * What each role can do in its portal, section by section, with a shortcut to every action.
 * The words live in messages (Permissions.admin.*, Permissions.trainer.*, Permissions.actions.*);
 * the database enforces the permissions themselves, this list only explains and links them.
 */
export type PermissionAction = { key: string; href: string; primary?: boolean };
export type PermissionSection = { key: string; href: string; actions: PermissionAction[] };

export const ADMIN_SECTIONS: PermissionSection[] = [
  { key: "overview", href: "/admin", actions: [{ key: "viewDashboard", href: "/admin" }] },
  {
    key: "courseDetails",
    href: "/admin/courses",
    actions: [
      { key: "newCourse", href: "/admin/courses/new", primary: true },
      { key: "allCourses", href: "/admin/courses" },
    ],
  },
  {
    key: "groups",
    href: "/admin/groups",
    actions: [
      { key: "newGroup", href: "/admin/groups/new", primary: true },
      { key: "allGroups", href: "/admin/groups" },
    ],
  },
  {
    key: "payments",
    href: "/admin/registration/payments",
    actions: [{ key: "reviewPayments", href: "/admin/registration/payments", primary: true }],
  },
  {
    key: "receipts",
    href: "/admin/registration/receipts",
    actions: [
      { key: "allReceipts", href: "/admin/registration/receipts" },
      { key: "registrarPortal", href: "/admin/registration" },
    ],
  },
  {
    key: "questions",
    href: "/admin/questions",
    actions: [
      { key: "reviewQuestions", href: "/admin/questions", primary: true },
      { key: "newQuestion", href: "/admin/questions/new" },
      { key: "importQuestions", href: "/admin/questions/transfer" },
    ],
  },
  {
    key: "exams",
    href: "/admin/exams",
    actions: [
      { key: "newExam", href: "/admin/exams/new", primary: true },
      { key: "allExams", href: "/admin/exams" },
    ],
  },
  {
    key: "certificates",
    href: "/admin/certificates",
    actions: [{ key: "issueCertificates", href: "/admin/certificates", primary: true }],
  },
  { key: "ratings", href: "/admin/ratings", actions: [{ key: "reviewRatings", href: "/admin/ratings" }] },
  {
    key: "trainers",
    href: "/admin/trainers",
    actions: [
      { key: "addTrainer", href: "/admin/trainers#new-trainer", primary: true },
      { key: "manageTrainers", href: "/admin/trainers" },
    ],
  },
  {
    key: "users",
    href: "/admin/users",
    actions: [{ key: "manageUsers", href: "/admin/users", primary: true }],
  },
  {
    key: "requests",
    href: "/admin/requests",
    actions: [{ key: "handleRequests", href: "/admin/requests", primary: true }],
  },
  {
    key: "articles",
    href: "/admin/articles",
    actions: [
      { key: "newArticle", href: "/admin/articles/new" },
      { key: "allArticles", href: "/admin/articles", primary: true },
    ],
  },
  {
    key: "settings",
    href: "/admin/settings",
    actions: [
      { key: "editSite", href: "/admin/settings", primary: true },
      { key: "supabase", href: "/admin/settings/supabase" },
    ],
  },
  { key: "aiTutor", href: "/admin/ai-tutor", actions: [{ key: "tutorUsage", href: "/admin/ai-tutor" }] },
  { key: "audit", href: "/admin/audit", actions: [{ key: "readAudit", href: "/admin/audit" }] },
];

/** The trainer's sections, inside the admin dashboard (the separate trainer portal is gone). */
export const TRAINER_SECTIONS: PermissionSection[] = [
  {
    key: "sessions",
    href: "/admin/sessions",
    actions: [{ key: "recordAttendance", href: "/admin/sessions", primary: true }],
  },
  {
    key: "groups",
    href: "/admin/my-groups",
    actions: [{ key: "viewTrainees", href: "/admin/my-groups", primary: true }],
  },
  {
    key: "materials",
    href: "/admin/materials",
    actions: [{ key: "addMaterial", href: "/admin/materials", primary: true }],
  },
  { key: "reports", href: "/admin/reports", actions: [{ key: "viewReports", href: "/admin/reports" }] },
  {
    key: "questions",
    href: "/admin/questions",
    actions: [
      { key: "proposeQuestion", href: "/admin/questions/new", primary: true },
      { key: "myQuestions", href: "/admin/questions" },
      { key: "importQuestions", href: "/admin/questions/transfer" },
    ],
  },
  { key: "tutor", href: "/admin/tutor", actions: [{ key: "askTutor", href: "/admin/tutor" }] },
];

/** The Registration & Payment Officer's section of the dashboard. */
export const REGISTRAR_SECTIONS: PermissionSection[] = [
  {
    key: "overview",
    href: "/admin/registration",
    actions: [{ key: "viewDashboard", href: "/admin/registration" }],
  },
  {
    key: "requests",
    href: "/admin/registration/requests",
    actions: [{ key: "reviewRequests", href: "/admin/registration/requests", primary: true }],
  },
  {
    key: "trainees",
    href: "/admin/registration/trainees",
    actions: [
      { key: "newTrainee", href: "/admin/registration/trainees#new-trainee", primary: true },
      { key: "allTrainees", href: "/admin/registration/trainees" },
    ],
  },
  {
    key: "enrollments",
    href: "/admin/registration/enrollments",
    actions: [{ key: "allEnrollments", href: "/admin/registration/enrollments" }],
  },
  {
    key: "groups",
    href: "/admin/registration/groups",
    actions: [{ key: "allGroups", href: "/admin/registration/groups" }],
  },
  {
    key: "payments",
    href: "/admin/registration/payments",
    actions: [{ key: "recordPayment", href: "/admin/registration/payments", primary: true }],
  },
  {
    key: "receipts",
    href: "/admin/registration/receipts",
    actions: [{ key: "allReceipts", href: "/admin/registration/receipts" }],
  },
];

/** The shortcuts shown at the top of each portal's overview: every primary action, in order. */
export function quickActions(sections: PermissionSection[]): PermissionAction[] {
  return sections.flatMap((s) => s.actions.filter((a) => a.primary));
}

/** Matrix row order. */
export const MODULE_ORDER = [
  "catalog",
  "operations",
  "sales",
  "assessment",
  "organizations",
  "reports",
  "system",
  "ai",
  "profile",
] as const;

/** Matrix column order. */
export const ROLE_ORDER = ["admin", "registrar", "trainer", "student", "org_admin"] as const;

/** Which permission sections drop down from each navigation tab. */
export const ADMIN_NAV_MENUS: Record<string, string[]> = {
  "/admin": ["overview"],
  "/admin/trainers": ["trainers"],
  "/admin/courses": [
    "courseDetails",
    "groups",
    "payments",
    "receipts",
    "questions",
    "exams",
    "certificates",
    "ratings",
  ],
  "/admin/users": ["users"],
  "/admin/articles": ["articles"],
  "/admin/requests": ["requests"],
  "/admin/ai-tutor": ["aiTutor"],
  "/admin/settings": ["settings"],
  "/admin/audit": ["audit"],
};

/** The trainer's sections under the same tabs (a tab a role cannot see is never shown to it). */
export const TRAINER_NAV_MENUS: Record<string, string[]> = {
  "/admin/sessions": ["sessions", "groups", "materials", "reports"],
  "/admin/questions": ["questions"],
  "/admin/tutor": ["tutor"],
  "/admin/ai-tutor": ["tutor"],
};

/** The officer's sections under their one tab. */
export const REGISTRAR_NAV_MENUS: Record<string, string[]> = {
  "/admin/registration": [
    "overview",
    "requests",
    "trainees",
    "enrollments",
    "groups",
    "payments",
    "receipts",
  ],
};

export type PermissionScope = "admin" | "trainer" | "registrar";
export type NavMenuEntry = { scope: PermissionScope; section: PermissionSection };

/** The ▾ menu of every admin tab for a user with these roles: admin sections, then trainer ones. */
export function adminNavMenus(roles: readonly string[]): Record<string, NavMenuEntry[]> {
  const out: Record<string, NavMenuEntry[]> = {};
  const add = (menus: Record<string, string[]>, scope: PermissionScope, sections: PermissionSection[]) => {
    for (const [href, keys] of Object.entries(menus)) {
      for (const key of keys) {
        const section = sections.find((s) => s.key === key);
        if (section) (out[href] ??= []).push({ scope, section });
      }
    }
  };
  if (roles.includes("admin")) add(ADMIN_NAV_MENUS, "admin", ADMIN_SECTIONS);
  if (roles.includes("admin") || roles.includes("trainer"))
    add(TRAINER_NAV_MENUS, "trainer", TRAINER_SECTIONS);
  if (roles.includes("admin") || roles.includes("registrar"))
    add(REGISTRAR_NAV_MENUS, "registrar", REGISTRAR_SECTIONS);
  return out;
}
