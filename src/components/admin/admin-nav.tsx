"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { PermissionNav } from "@/components/permissions/permission-nav";
import { adminNavMenus } from "@/lib/permissions/sections";
import { REGISTRATION_PATH, TRAINING_PATHS } from "@/lib/permissions/admin-access";
import type { Role } from "@/lib/auth/roles";
import { TrainingTabs } from "@/components/trainer/training-tabs";
import { RegistrationTabs } from "@/components/registrar/registration-tabs";

type Who = "all" | "admin" | "trainerOnly" | "registrar";
type NavItem = {
  href: string;
  label: string;
  /** Messages namespace of the label. */
  ns: "Admin" | "Trainer" | "Registrar";
  who: Who;
  /** Other pages that count as this tab. */
  also?: string[];
};

/* These lists now live as tabs inside each course; their own pages stay reachable (all courses). */
const UNDER_COURSES = [
  "/admin/groups",
  "/admin/questions",
  "/admin/exams",
  "/admin/certificates",
  "/admin/ratings",
];

/*
 * Articles, requests, AI tutor, site content, audit log and permissions were taken off this row at
 * the owner's request. Their pages still work: the overview links to each (quick actions, tiles,
 * the audit card), and every tab's ▾ menu links to the permissions page.
 */

/**
 * One dashboard for admins and trainers (the trainer portal was folded in here). A trainer
 * without the admin role sees only the tabs marked "all" or "trainerOnly".
 */
const ITEMS: NavItem[] = [
  { href: "/admin", label: "overview", ns: "Admin", who: "all" },
  { href: "/admin/sessions", label: "training", ns: "Admin", who: "all", also: TRAINING_PATHS },
  { href: REGISTRATION_PATH, label: "nav.section", ns: "Registrar", who: "registrar" },
  { href: "/admin/trainers", label: "trainers", ns: "Admin", who: "admin" },
  { href: "/admin/courses", label: "courses", ns: "Admin", who: "admin", also: UNDER_COURSES },
  { href: "/admin/questions", label: "nav.questions", ns: "Trainer", who: "trainerOnly" },
  { href: "/admin/users", label: "users", ns: "Admin", who: "admin" },
  { href: "/admin/tutor", label: "nav.tutor", ns: "Trainer", who: "trainerOnly" },
];

const within = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

export function AdminNav({ roles }: { roles: Role[] }) {
  const ta = useTranslations("Admin");
  const tt = useTranslations("Trainer");
  const tr = useTranslations("Registrar");
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  const admin = roles.includes("admin");
  const trainer = roles.includes("trainer");
  const registrar = admin || roles.includes("registrar");
  // "all" means every trainer or admin.
  const shown = ITEMS.filter((i) => {
    if (i.who === "registrar") return registrar;
    if (!admin && !trainer) return false;
    return i.who === "all" || (admin ? i.who === "admin" : i.who === "trainerOnly");
  });
  const items = shown.map((item) => ({
    href: item.href,
    label: item.ns === "Admin" ? ta(item.label) : item.ns === "Trainer" ? tt(item.label) : tr(item.label),
    active:
      item.href === "/admin"
        ? pathname === "/admin"
        : within(pathname, item.href) || (item.also ?? []).some((h) => within(pathname, h)),
  }));
  const inTraining = TRAINING_PATHS.some((h) => within(pathname, h));
  const inRegistration = within(pathname, REGISTRATION_PATH);
  return (
    <>
      <div className="md:hidden">
        <PermissionNav
          items={items}
          ariaLabel={ta("nav")}
          menus={adminNavMenus(roles)}
          detailsHref="/admin/permissions"
          orderKey={`admin-nav:${[...roles].sort().join(",")}`}
        />
      </div>
      {/* The training section's own sub-tabs: sessions, groups, materials, reports. */}
      {inTraining ? <TrainingTabs /> : null}
      {/* The registration section's five pages: dashboard, requests, trainees, payments, receipts. */}
      {inRegistration ? <RegistrationTabs /> : null}
    </>
  );
}
