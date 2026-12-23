"use client";

import { usePathname } from "@/i18n/navigation";
import { REGISTRATION_PATH, TRAINING_PATHS } from "@/lib/permissions/admin-access";
import type { Role } from "@/lib/auth/roles";
import { TrainingTabs } from "@/components/trainer/training-tabs";
import { RegistrationTabs } from "@/components/registrar/registration-tabs";

const within = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/**
 * The side menu (StaffNav) is the only main menu. This component adds just the in-page tabs of the
 * two sections that have sub-pages, so nothing appears in both places.
 */
export function AdminNav({ roles: _roles }: { roles: Role[] }) {
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  if (TRAINING_PATHS.some((h) => within(pathname, h))) return <TrainingTabs />;
  if (within(pathname, REGISTRATION_PATH)) return <RegistrationTabs />;
  return null;
}
