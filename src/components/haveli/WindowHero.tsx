import type { Status } from "@/lib/review/types";

const FRAMES = ["h1", "half", "s2", "s4", "open"] as const;
/** One window up close, for phones. It opens and closes with the same 3D pictures. */
export function WindowHero({ status, className = "" }: { status: Status; className?: string }) {
  return (
    <div className={`relative overflow-hidden ${className}`} aria-hidden="true">
      <img src="/scene/window-shut-780.webp" alt="" className="hero-frame" />
      {FRAMES.map((f, i) => {
        const on = status === "confirmed" ? i > 1 : status === "unclear" && i < 2;
        return <img key={f} src={`/scene/window-${f}-780.webp`} alt="" className="hero-frame" style={{ opacity: on ? 1 : 0, transitionDelay: `${on ? (i % 2 ? 0.18 : i === 4 ? 0.36 : 0) : (4 - i) * 0.1}s` }} />;
      })}
    </div>
  );
}
