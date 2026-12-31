"use client";
import { useTranslations } from "next-intl";
import { isReady } from "@/lib/project/engine";
import { WINDOWS, fieldStatus } from "@/lib/review/fields";
import type { Point } from "@/lib/review/types";
import { Signs } from "../ui";

/** Counts real windows. "Ready" uses the same rule that unlocks approval, so all windows open is not always enough. */
export function ClarityMeter({ points, width = 24, signs = true, className = "" }: { points: Point[]; width?: number; signs?: boolean; className?: string }) {
  const t = useTranslations("meter");
  const n = WINDOWS.filter((k) => fieldStatus(points, k) === "confirmed").length, all = WINDOWS.length;
  const line = isReady(points) ? "ready" : n === all ? "almost" : n === all - 1 ? "one" : n > 3 ? "clearer" : n ? "shape" : "start";
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 ${className}`}>
      {signs && <Signs points={points} width={width} />}
      <p className="leading-tight"><b className="font-semibold">{t("count", { open: n, all })}</b><span className="block text-[16px] text-quiet">{t(line)}</span></p>
    </div>
  );
}
