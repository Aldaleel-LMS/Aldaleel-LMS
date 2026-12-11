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
    href: "/admin/payments",
    actions: [{ key: "reviewPayments", href: "/admin/payments", primary: true }],
  },
  {
    key: "receipts",
    href: "/registrar/receipts",
    actions: [
      { key: "allReceipts", href: "/registrar/receipts" },
      { key: "registrarPortal", href: "/registrar" },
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
      { key: "allArticles", href: "/admin/articles" },
    ],
  },
  {
    key: "settings",
    href: "/admin/settings",
    actions: [
      { key: "editSite", href: "/admin/settings" },
      { key: "supabase", href: "/admin/settings/supabase" },
    ],
  },
  { key: "aiTutor", href: "/admin/ai-tutor", actions: [{ key: "tutorUsage", href: "/admin/ai-tutor" }] },
  { key: "audit", href: "/admin/audit", actions: [{ key: "readAudit", href: "/admin/audit" }] },
];

export const TRAINER_SECTIONS: PermissionSection[] = [
  {
    key: "sessions",
    href: "/trainer/sessions",
    actions: [{ key: "recordAttendance", href: "/trainer/sessions", primary: true }],
  },
  {
    key: "groups",
    href: "/trainer/groups",
    actions: [{ key: "viewTrainees", href: "/trainer/groups", primary: true }],
  },
  {
    key: "materials",
    href: "/trainer/materials",
    actions: [{ key: "addMaterial", href: "/trainer/materials", primary: true }],
  },
  { key: "reports", href: "/trainer/reports", actions: [{ key: "viewReports", href: "/trainer/reports" }] },
  {
    key: "questions",
    href: "/trainer/questions",
    actions: [
      { key: "proposeQuestion", href: "/trainer/questions/new", primary: true },
      { key: "myQuestions", href: "/trainer/questions" },
      { key: "importQuestions", href: "/trainer/questions/transfer" },
    ],
  },
  { key: "tutor", href: "/trainer/tutor", actions: [{ key: "askTutor", href: "/trainer/tutor" }] },
];

/** The Registration & Payment Officer's portal: exactly the five sections of the brief. */
export const REGISTRAR_SECTIONS: PermissionSection[] = [
  { key: "overview", href: "/registrar", actions: [{ key: "viewDashboard", href: "/registrar" }] },
  {
    key: "requests",
    href: "/registrar/requests",
    actions: [{ key: "reviewRequests", href: "/registrar/requests", primary: true }],
  },
  {
    key: "trainees",
    href: "/registrar/trainees",
    actions: [
      { key: "newTrainee", href: "/registrar/trainees#new-trainee", primary: true },
      { key: "allTrainees", href: "/registrar/trainees" },
    ],
  },
  {
    key: "payments",
    href: "/registrar/payments",
    actions: [{ key: "recordPayment", href: "/registrar/payments", primary: true }],
  },
  {
    key: "receipts",
    href: "/registrar/receipts",
    actions: [{ key: "allReceipts", href: "/registrar/receipts" }],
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

export const TRAINER_NAV_MENUS: Record<string, string[]> = {
  "/trainer/groups": ["groups"],
  "/trainer/sessions": ["sessions"],
  "/trainer/materials": ["materials"],
  "/trainer/reports": ["reports"],
  "/trainer/questions": ["questions"],
  "/trainer/tutor": ["tutor"],
};

export const REGISTRAR_NAV_MENUS: Record<string, string[]> = {
  "/registrar/requests": ["requests"],
  "/registrar/trainees": ["trainees"],
  "/registrar/payments": ["payments"],
  "/registrar/receipts": ["receipts"],
};
