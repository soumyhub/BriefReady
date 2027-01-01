"use client";
import { useEffect } from "react";

const KEY = "briefready-pace";
export const isLite = () => document.documentElement.dataset.lite !== undefined;

/**
 * Keeps the site quick on slow computers. It counts real frames for two seconds. If the computer cannot keep up,
 * the blur behind the cards and the smaller movements are switched off (see [data-lite] in globals.css).
 */
export function Pace() {
  useEffect(() => {
    const lite = () => { document.documentElement.dataset.lite = ""; };
    let known: string | null = null;
    try { known = sessionStorage.getItem(KEY); } catch { /* measured again on each visit */ }
    if (known) { if (known === "lite") lite(); return; }
    let frame = 0, last = 0;
    const gaps: number[] = [];
    const count = (now: number) => {
      if (last) gaps.push(now - last);
      last = now;
      if (gaps.length < 60 && gaps.reduce((a, b) => a + b, 0) < 2500) { frame = requestAnimationFrame(count); return; }
      const slow = gaps.sort((a, b) => a - b)[gaps.length >> 1] > 28;
      if (slow) lite();
      try { sessionStorage.setItem(KEY, slow ? "lite" : "full"); } catch { /* same as above */ }
    };
    // After the first pictures and the opening have settled
    const timer = setTimeout(() => { if (!document.hidden) frame = requestAnimationFrame(count); }, 3500);
    return () => { clearTimeout(timer); cancelAnimationFrame(frame); };
  }, []);
  return null;
}
