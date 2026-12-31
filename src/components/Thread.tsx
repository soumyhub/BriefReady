"use client";
import { useEffect, useRef, useState } from "react";

/**
 * A thread of light from the client's words (or the open question) to the window they belong to.
 * It joins [data-thread-from] and [data-thread-to], and only on screens where both are visible.
 */
export function Thread({ watch }: { watch: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const [line, setLine] = useState<{ d: string; x: number; y: number } | null>(null);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const root = ref.current?.getBoundingClientRect();
        const from = [...document.querySelectorAll<HTMLElement>("[data-thread-from]")].find((e) => e.offsetParent), to = document.querySelector<HTMLElement>("[data-thread-to]");
        if (!root?.width || !from || !to?.offsetParent) return setLine(null);
        const a = [...from.getClientRects()].at(-1)!, b = to.getBoundingClientRect(), box = from.closest("[data-thread-box]")?.getBoundingClientRect();
        const words = from.matches(".words"), y0 = words ? a.bottom + 1 : a.top + Math.min(a.height / 2, 24);
        if (!a || (box && (y0 < box.top + 4 || y0 > box.bottom - 4))) return setLine(null);
        const x1 = a.right - root.left + 3, y1 = y0 - root.top, x2 = b.left - root.left, y2 = b.top - root.top, bend = Math.max(60, (x2 - x1) * 0.45);
        // Under a line of words the thread stays straight until it has left the card
        const out = words && box ? box.right - root.left : x1, lead = out > x1 ? `M${x1} ${y1}L${out} ${y1}` : `M${x1} ${y1}`;
        setLine({ d: `${lead}C${out + bend} ${y1} ${x2 - bend} ${y2 + 40} ${x2} ${y2}`, x: x2, y: y2 });
      });
    };
    measure();
    const later = setTimeout(measure, 420);
    const size = new ResizeObserver(measure);
    size.observe(document.body);
    document.addEventListener("scroll", measure, { capture: true, passive: true });
    addEventListener("resize", measure);
    return () => { cancelAnimationFrame(frame); clearTimeout(later); size.disconnect(); document.removeEventListener("scroll", measure, { capture: true }); removeEventListener("resize", measure); };
  }, [watch]);
  return (
    <svg ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 hidden size-full desk:block">
      {line && <g key={watch}><path d={line.d} className="thread-glow" /><path d={line.d} pathLength={1} className="thread-draw" /><path d={line.d} className="thread" /><circle cx={line.x} cy={line.y} r="5" fill="#ffe19a" /></g>}
    </svg>
  );
}
