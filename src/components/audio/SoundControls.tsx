"use client";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { applySound, play, setSound, soundStore } from "./sound";

const Speaker = ({ on }: { on: boolean }) => (
  <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" fill="currentColor" /><path d={on ? "M15.5 9a4.2 4.2 0 0 1 0 6M18 6.2a8.2 8.2 0 0 1 0 11.6" : "m16 9.5 5 5m0-5-5 5"} />
  </svg>
);

export function SoundControls() {
  const t = useTranslations("sound");
  const s = soundStore.use();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const on = !!s && (s.music || s.effects);

  // A saved choice starts with the first click or key press, because browsers block sound before that
  useEffect(() => {
    const wake = () => void applySound();
    const tap = (e: MouseEvent) => { if ((e.target as Element).closest?.(".btn, .tab, .pick")) play("tap"); };
    addEventListener("pointerdown", wake, { once: true });
    addEventListener("keydown", wake, { once: true });
    addEventListener("click", tap);
    return () => { removeEventListener("pointerdown", wake); removeEventListener("keydown", wake); removeEventListener("click", tap); };
  }, []);
  const first = useRef(true);
  useEffect(() => { if (first.current) first.current = false; else play("page"); }, [path]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    addEventListener("pointerdown", away);
    return () => removeEventListener("pointerdown", away);
  }, [open]);

  return (
    <div ref={root} className="relative desk:order-3 desk:-ml-3 desk:-mr-3" onKeyDown={(e) => { if (e.key === "Escape") { setOpen(false); root.current?.querySelector("button")?.focus(); } }}>
      <button type="button" aria-expanded={open} aria-label={t(on ? "settingsOn" : "settingsOff")} title={t(on ? "settingsOn" : "settingsOff")} className="flex size-11 items-center justify-center rounded-lg hover:bg-white/15" onClick={() => setOpen(!open)}><Speaker on={on} /></button>
      {open && s && (
        <div className="card rise absolute right-0 top-12 z-40 grid w-[270px] gap-1 p-4 [text-shadow:none]" role="group" aria-label={t("title")}>
          {(["music", "effects"] as const).map((k) => (
            <button key={k} type="button" role="switch" aria-checked={s[k]} className="switch" onClick={() => setSound({ [k]: !s[k] })}><span>{t(k)}</span><i /></button>
          ))}
          <label className="grid gap-1 pt-1"><span>{t("volume")}</span>
            <input type="range" min={0} max={100} step={5} value={Math.round(s.volume * 100)} className="h-8 w-full accent-lamp" onChange={(e) => setSound({ volume: Number(e.target.value) / 100 })} />
          </label>
        </div>
      )}
    </div>
  );
}

/** The invitation on the home page. One click turns on the music and the small sounds. */
export function SoundInvite({ className = "" }: { className?: string }) {
  const t = useTranslations("sound");
  const s = soundStore.use();
  const on = !!s && (s.music || s.effects);
  return (
    <button type="button" className={`tag inline-flex min-h-11 items-center gap-2.5 !rounded-full py-1.5 pl-3.5 pr-5 font-semibold hover:brightness-125 ${className}`} onClick={() => setSound({ music: !on, effects: !on })}>
      <Speaker on={on} />{t(on ? "turnOff" : "invite")}
    </button>
  );
}
