"use client";
import { useTranslations } from "next-intl";
import { Fragment } from "react";
import type { Point } from "@/lib/review/types";

/** The client's message, unchanged. Yellow is the proof for the chosen detail, a line marks unclear words. */
export function Original({ text, points, selected, big }: { text: string; points: Point[]; selected?: string; big?: boolean }) {
  const t = useTranslations("review");
  const spans = points.filter((p) => p.source === "original" && p.quoteStart !== null);
  const cuts = [...new Set([0, text.length, ...spans.flatMap((p) => [p.quoteStart!, p.quoteEnd!])])].sort((a, b) => a - b);
  const parts: { text: string; look: "proof" | "vague" | "" }[] = [];
  cuts.slice(0, -1).forEach((from, i) => {
    const inside = spans.filter((p) => p.quoteStart! <= from && p.quoteEnd! >= cuts[i + 1]);
    const look = inside.some((p) => p.fieldKey === selected) ? "proof" : inside.some((p) => p.status === "unclear") ? "vague" : "";
    const last = parts.at(-1);
    if (last?.look === look) last.text += text.slice(from, cuts[i + 1]);
    else parts.push({ text: text.slice(from, cuts[i + 1]), look });
  });
  const size = !big || text.length > 260 ? "text-[21px] leading-[1.6]" : text.length > 90 ? "text-[27px] leading-[1.5]" : "text-[32px] leading-[1.45] desk:text-[min(40px,4.6svh)]";
  return (
    <div>
      <div className="flex flex-wrap justify-between gap-x-4"><h2 className="!font-sans !font-semibold !leading-normal">{t("wrote")}</h2><span className="text-[16px] text-quiet">{t("locked")}</span></div>
      <p lang="und" translate="no" className={`head mt-2 whitespace-pre-wrap break-words ${size}`}>
        {parts.map((p, i) => p.look === "proof" ? <mark key={i} className={`proof ${p.text.length < 22 ? "whitespace-nowrap" : ""}`}>{p.text}</mark> : p.look ? <span key={i} className="vague">{p.text}</span> : <Fragment key={i}>{p.text}</Fragment>)}
      </p>
    </div>
  );
}
