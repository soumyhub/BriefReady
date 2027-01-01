"use client";
import { usePathname } from "next/navigation";
import { Ambient } from "./Ambient";

/** The camel also passes behind the short pages. Pages with cards to compare keep the sky and the mist. */
export function Backdrop() {
  const path = usePathname();
  if (!/^\/(login|how-it-works|open|dashboard|projects\/.+)$/.test(path)) return null;
  return <div className="backdrop" aria-hidden="true"><Ambient key={path} view={/^\/(open|dashboard|projects)/.test(path) ? "quiet" : "far"} className="size-full" /></div>;
}
