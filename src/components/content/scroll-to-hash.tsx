"use client";

import { useEffect } from "react";

/**
 * Pages load their data in the browser, so the target of a link such as #register
 * does not exist yet when the browser looks for it. Scroll once it has rendered,
 * and again after late content above it has had time to push it down.
 */
export function ScrollToHash({ id }: { id: string }) {
  useEffect(() => {
    if (window.location.hash !== `#${id}`) return;
    const scroll = () => document.getElementById(id)?.scrollIntoView();
    scroll();
    const timer = window.setTimeout(scroll, 800);
    return () => window.clearTimeout(timer);
  }, [id]);
  return null;
}
