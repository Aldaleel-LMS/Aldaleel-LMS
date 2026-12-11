"use client";

import type { ReactNode } from "react";
import { usePathname } from "@/i18n/navigation";
import type { Role } from "@/lib/auth/roles";
import { canOpenAdminPath } from "@/lib/permissions/admin-access";

/** Shows the page only when the user's roles may open it (see canOpenAdminPath). */
export function AdminAccessGate({
  roles,
  denied,
  children,
}: {
  roles: Role[];
  denied: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  return <>{canOpenAdminPath(roles, pathname) ? children : denied}</>;
}
