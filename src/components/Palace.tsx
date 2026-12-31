"use client";
import { useTranslations } from "next-intl";
import { fieldStatus } from "@/lib/review/fields";
import type { FieldKey, Point } from "@/lib/review/types";
import { TONE } from "./ui";

/** Where each window and its label sit in the 1440 x 900 picture. Measured from the 3D scene. */
const PLACES: { key: FieldKey; x: number; label: number; y: number }[] = [
  { key: "pages", x: 865, label: 462, y: 340 }, { key: "style", x: 1026, label: 461, y: 340 }, { key: "deadline", x: 1179, label: 460, y: 340 },
  { key: "budget", x: 788, label: 764, y: 640 }, { key: "content", x: 960, label: 756, y: 634 }, { key: "features", x: 1123, label: 747, y: 628 }, { key: "done", x: 1278, label: 739, y: 622 },
];
const W = 210, H = 330;
const pc = (n: number, of: number) => `${(n / of) * 100}%`;

/**
 * The palace is a picture with all windows shut. For each window we fade in the same spot from
 * the "half open" or "all open" picture. No 3D runs in the browser.
 */
export function Palace({ points, selected, onSelect }: { points: Point[]; selected: FieldKey; onSelect: (k: FieldKey) => void }) {
  const t = useTranslations();
  return (
    <div className="stage">
      <img src="/scene/palace-shut-1440.webp" srcSet="/scene/palace-shut-1440.webp 1440w, /scene/palace-shut-2160.webp 2160w" sizes="100vw" alt="" fetchPriority="high" />
      {PLACES.map(({ key, x, y }) => {
        const status = fieldStatus(points, key);
        const box = { left: pc(x - W / 2, 1440), top: pc(y - H / 2, 900), width: pc(W, 1440), height: pc(H, 900), backgroundSize: `${pc(1440, W)} ${pc(900, H)}`, backgroundPosition: `${pc(x - W / 2, 1440 - W)} ${pc(y - H / 2, 900 - H)}` };
        return [
          <div key={`${key}h`} className="layer" data-on={status === "unclear"} style={{ ...box, backgroundImage: "var(--pic-half)" }} />,
          <div key={`${key}o`} className="layer" data-on={status === "confirmed"} style={{ ...box, backgroundImage: "var(--pic-open)" }} />,
        ];
      })}
      <Dust />
      <div role="group" aria-label={t("review.details")}>
        {PLACES.map(({ key, x, label, y }) => {
          const status = fieldStatus(points, key);
          const top = y - 90;
          return (
            <button key={key} type="button" aria-pressed={selected === key} onClick={() => onSelect(key)} style={{ left: pc(x - 69, 1440), width: pc(138, 1440), top: pc(top, 900), height: pc(label + 30 - top, 900) }} className="group absolute flex items-end justify-center">
              <span className="tag min-w-full px-1 pb-[7px] pt-1.5 text-center leading-tight group-hover:brightness-125 group-aria-pressed:outline-3 group-aria-pressed:outline-lamp">
                <b className="block whitespace-nowrap text-[17px] font-semibold">{t(`field.${key}`)}</b>
                <span className={`block whitespace-nowrap text-[16px] font-semibold ${TONE[status]}`}>{t(`status.${status}`)}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const DOTS = [[58, 40, 0], [63, 52, 2.1], [70, 36, 4], [77, 48, 1.2], [84, 42, 5.5], [56, 74, 3], [66, 70, 6.4], [81, 72, 7.2], [90, 66, 2.8]];
export function Dust() {
  return <div className="dust" aria-hidden="true">{DOTS.map(([x, y, d]) => <i key={x} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s` }} />)}</div>;
}
