"use client";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { FieldKey, Status } from "@/lib/review/types";
import { play } from "../audio/sound";
import { Ambient } from "../environment/Ambient";
import { TONE } from "../ui";
import { VIEWS, type ViewName } from "./views";

const W = 210, H = 330;
const pc = (n: number, of: number) => `${(n / of) * 100}%`;
/** Real 3D pictures of one shutter movement, in order. The closed window is the picture below them. */
const HALF = ["h1", "half"], OPEN = ["s1", "s2", "s3", "s4", "open"];

type Props = {
  view: Extract<ViewName, "home" | "palace">;
  status: (k: FieldKey) => Status;
  selected?: FieldKey | null;
  onSelect: (k: FieldKey) => void;
  onHover?: (k: FieldKey | null) => void;
  label: (k: FieldKey, status: Status) => ReactNode;
  /** Windows the AI made a false claim about. They glow red for a moment. */
  warn?: FieldKey[];
  /** Keep the red light and the lock on, while the false claims are being read. */
  locked?: boolean;
  /** Every window is proven: the whole palace lights up. */
  complete?: boolean;
  /** Start dark, then open the windows one by one. */
  intro?: boolean;
  className?: string;
};

/** The palace is the product's main control: each window is one detail of the brief. */
export function HaveliScene({ view, status, selected, onSelect, onHover, label, warn = [], locked = false, complete = false, intro = false, className = "" }: Props) {
  const t = useTranslations();
  const { windows } = VIEWS[view];
  const [awake, setAwake] = useState(intro ? 0 : windows.length);
  const [alarm, setAlarm] = useState(false);
  const warned = warn.length > 0;
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!intro) return;
    let n = 0, timer = 0, gone = false;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = () => {
      if (gone) return;
      setAwake(++n);
      if (n < windows.length) timer = window.setTimeout(next, 230);
      else if (warned) timer = window.setTimeout(() => { setAlarm(true); play("warn"); timer = window.setTimeout(() => setAlarm(false), 2600); }, 700);
    };
    if (calm) setAwake(windows.length);
    else {
      // Wait for the pictures, but never for long
      const ready = (root.current?.offsetParent ? ["s2", "s4", "open"] : []).map((f) => { const i = new Image(); i.src = `/scene/${view}-${f}-1440.webp`; return i.decode().catch(() => undefined); });
      void Promise.race([Promise.all(ready), new Promise((r) => setTimeout(r, 1200))]).then(() => { if (!gone) timer = window.setTimeout(next, 250); });
    }
    return () => { gone = true; clearTimeout(timer); };
  }, [intro, view, warned, windows.length]);

  const shown = windows.map((w, i) => ({ ...w, status: status(w.key), seen: i < awake ? status(w.key) : ("missing" as const) }));
  const lit = shown.filter((w) => w.seen === "confirmed").length;
  const full = complete && awake >= windows.length;

  // One sound for each real change
  const before = useRef<Partial<Record<FieldKey, Status>>>({});
  useEffect(() => {
    for (const w of shown) {
      const was = before.current[w.key];
      if (was && was !== w.seen) play(w.seen === "confirmed" ? "open" : was === "confirmed" ? "shut" : "hover");
      before.current[w.key] = w.seen;
    }
  });
  // Only when it happens now, not each time a finished palace is opened again
  const wasFull = useRef(full);
  useEffect(() => { if (full && !wasFull.current) play("finish"); wasFull.current = full; }, [full]);

  return (
    <div ref={root} className={`stage stage-${view} ${className}`} data-full={full}>
      <div className="sky" style={{ backgroundImage: `url(/scene/${view}-sky-720.webp)` }} />
      <div className="dusk" />
      <div className="clouds" />
      <picture>
        <source media={view === "home" ? "(min-width: 600px)" : "(min-width: 68.75rem)"} srcSet={`/scene/${view}-shut-1440.webp 1440w, /scene/${view}-shut-2160.webp 2160w`} sizes="100vw" />
        <img src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" alt="" fetchPriority="high" className="still" style={{ filter: `brightness(${0.7 + 0.3 * (lit / windows.length)})` }} />
      </picture>
      {shown.map(({ key, x, y, seen }) => {
        const box: CSSProperties = { left: pc(x - W / 2, 1440), top: pc(y - H / 2, 900), width: pc(W, 1440), height: pc(H, 900) };
        const art: CSSProperties = { backgroundSize: `${pc(1440, W)} ${pc(900, H)}`, backgroundPosition: `${pc(x - W / 2, 1440 - W)} ${pc(y - H / 2, 900 - H)}` };
        const frames = view === "home" ? OPEN : [...HALF, ...OPEN];
        return (
          <div key={key} className="window" style={box} data-state={seen} data-warn={!warn.includes(key) ? undefined : locked ? "hold" : alarm || undefined} data-edge={view === "home" && (key === "deadline" || key === "done") ? true : undefined} data-selected={selected === key}>
            {frames.map((f, i) => {
              const on = seen === "confirmed" ? OPEN.includes(f) : seen === "unclear" && HALF.includes(f);
              const delay = on ? (seen === "confirmed" ? OPEN.indexOf(f) * 0.13 : i * 0.2) : (frames.length - 1 - i) * 0.09;
              return <i key={f} className="frame" data-on={on} style={{ ...art, backgroundImage: `var(--${view}-${f})`, transitionDelay: `${delay}s` }} />;
            })}
            <i className="glow" />
            <i className="alarm" />
            {warn.includes(key) && <svg className="lock" viewBox="0 0 24 26" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="#ffe19a" strokeWidth="2.6" /><rect x="3.5" y="11" width="17" height="13" rx="2.5" fill="#ffd15b" stroke="#5a1520" strokeWidth="1.4" /><path d="M12 15.5v4" stroke="#5a1520" strokeWidth="2.6" strokeLinecap="round" /></svg>}
          </div>
        );
      })}
      {view === "palace" && <div className="full" />}
      <Ambient view={view} celebrate={full} className="absolute inset-0 size-full" />
      <div role="group" aria-label={t("review.details")}>
        {shown.map(({ key, x, y, label: at, status: s }) => {
          const top = y - 90;
          return (
            <button key={key} type="button" aria-pressed={selected === key} onClick={() => onSelect(key)} onPointerEnter={() => { onHover?.(key); play("hover"); }} onPointerLeave={() => onHover?.(null)} onFocus={() => onHover?.(key)} onBlur={() => onHover?.(null)}
              style={{ left: pc(x - 69, 1440), width: pc(138, 1440), top: pc(top, 900), height: pc(at[1] + 30 - top, 900) }} className="group absolute flex items-end justify-center">
              {selected === key && <i data-thread-to className="absolute left-[18%]" style={{ top: pc(82, at[1] + 30 - top) }} />}
              {label(key, s)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The label under a window: its name and its status in words. */
export function WindowLabel({ field, status }: { field: FieldKey; status: Status }) {
  const t = useTranslations();
  return (
    <span className="tag min-w-full px-1 pb-[7px] pt-1.5 text-center leading-tight transition-[filter] group-hover:brightness-125 group-aria-pressed:outline-3 group-aria-pressed:outline-lamp">
      <b className="block whitespace-nowrap text-[17px] low:text-[clamp(13px,2.1vh,17px)] font-semibold">{t(`field.${field}`)}</b>
      <span className={`block whitespace-nowrap text-[16px] low:text-[clamp(13px,2vh,16px)] font-semibold ${TONE[status]}`}>{t(`status.${status}`)}</span>
    </span>
  );
}
