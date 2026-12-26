"use client";

import { useState, type ReactNode } from "react";

export type CertificateTab = "eligible" | "issued" | "issue" | "settings";

/** The four parts of the certificates screen. */
export function CertificateTabs({
  initial,
  tabs,
}: {
  initial: CertificateTab;
  tabs: { id: CertificateTab; label: string; content: ReactNode }[];
}) {
  const [active, setActive] = useState(initial);
  return (
    <>
      <div role="tablist" className="flex flex-wrap gap-2 border-b border-line">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active === tab.id}
            onClick={() => setActive(tab.id)}
            className={`-mb-px border-b-2 px-3 py-2 font-semibold ${
              active === tab.id ? "border-brand text-brand" : "border-transparent text-muted hover:text-brand"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div key={tab.id} role="tabpanel" hidden={active !== tab.id} className="flex flex-col gap-4">
          {tab.content}
        </div>
      ))}
    </>
  );
}
