"use client";

import { createContext, useContext } from "react";

/** True on course content screens opened by someone who may only look. The database refuses their writes too. */
export const ReadOnlyContext = createContext(false);
export const useReadOnly = () => useContext(ReadOnlyContext);

/** Shows its children only to someone who can edit. */
export function EditOnly({ children }: { children: React.ReactNode }) {
  return useReadOnly() ? null : children;
}
