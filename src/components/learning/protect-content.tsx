"use client";

import { useEffect } from "react";

const BLOCKED_KEYS = new Set(["a", "c", "p", "s", "u", "x"]);

/**
 * View-only lesson and question pages: no copying, printing, saving, dragging or right-click
 * while this is on screen. It stops the ordinary ways; no web page can stop a screenshot.
 */
export function ProtectContent() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("protected");
    const block = (e: Event) => e.preventDefault();
    // Typing an answer keeps its own selection and shortcuts.
    const typing = (e: Event) => e.target instanceof HTMLElement && !!e.target.closest("textarea, input[type=text]");
    const keys = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (!(e.ctrlKey || e.metaKey) || !BLOCKED_KEYS.has(key)) return;
      if (typing(e) && (key === "a" || key === "c" || key === "x")) return;
      e.preventDefault();
    };
    const events = ["copy", "cut", "contextmenu", "dragstart"] as const;
    for (const name of events) document.addEventListener(name, block);
    document.addEventListener("keydown", keys);
    return () => {
      root.classList.remove("protected");
      for (const name of events) document.removeEventListener(name, block);
      document.removeEventListener("keydown", keys);
    };
  }, []);
  return null;
}
