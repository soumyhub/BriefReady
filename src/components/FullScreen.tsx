"use client";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

type State = "none" | "off" | "on";
const read = (): State => (!document.fullscreenEnabled ? "none" : document.fullscreenElement ? "on" : "off");
const subscribe = (l: () => void) => {
  document.addEventListener("fullscreenchange", l);
  return () => document.removeEventListener("fullscreenchange", l);
};

/** Hidden where the browser does not allow full screen, such as Safari on an iPhone. */
export function FullScreen() {
  const t = useTranslations("nav");
  const state = useSyncExternalStore<State>(subscribe, read, () => "none");
  if (state === "none") return null;
  const name = t(state === "on" ? "exitFull" : "full");
  return (
    <button type="button" aria-label={name} title={name} className="-mr-3 flex size-11 items-center justify-center rounded-lg hover:bg-white/15"
      onClick={() => void (state === "on" ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => { /* the browser said no */ })}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={state === "on" ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"} />
      </svg>
    </button>
  );
}
