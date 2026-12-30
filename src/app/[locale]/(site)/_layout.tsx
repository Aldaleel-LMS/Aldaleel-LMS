import type { LayoutProps } from "@/lib/runtime/types";
import { SiteHeader } from "@/components/layout/site-header";
import { PlatformGate } from "@/components/layout/platform-gate";
import { SiteFooter } from "@/components/layout/site-footer";

export default function SiteLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <PlatformGate>
      <div className="flex min-h-dvh flex-col">
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </div>
    </PlatformGate>
  );
}
