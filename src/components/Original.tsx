"use client";
import { useTranslations } from "next-intl";
import { Fragment } from "react";
import { fieldStatus } from "@/lib/review/fields";
import type { FieldKey, Point } from "@/lib/review/types";

type Look = "proof" | "vague" | "said" | "";

/**
 * The client's message, unchanged. Yellow is the proof for the chosen detail, a thin line marks other proven words
 * and a wavy line marks unclear words. Every marked phrase is a button that shows its own window.
 */
export function Original({ text, points, selected, big, onPick }: { text: string; points: Point[]; selected?: string; big?: boolean; onPick?: (k: FieldKey) => void }) {
  const t = useTranslations();
  const spans = points.filter((p) => p.source === "original" && p.quoteStart !== null);
  const cuts = [...new Set([0, text.length, ...spans.flatMap((p) => [p.quoteStart!, p.quoteEnd!])])].sort((a, b) => a - b);
  const parts: { text: string; look: Look; field?: FieldKey }[] = [];
  cuts.slice(0, -1).forEach((from, i) => {
    const inside = spans.filter((p) => p.quoteStart! <= from && p.quoteEnd! >= cuts[i + 1]);
    const chosen = inside.find((p) => p.fieldKey === selected), unclear = inside.find((p) => p.status === "unclear");
    const look: Look = chosen ? "proof" : unclear ? "vague" : inside.length ? "said" : "", field = (chosen ?? unclear ?? inside[0])?.fieldKey;
    const last = parts.at(-1);
    if (last && last.look === look && last.field === field) last.text += text.slice(from, cuts[i + 1]);
    else parts.push({ text: text.slice(from, cuts[i + 1]), look, field });
  });
  const first = parts.findIndex((p) => p.look === "proof");
  const size = !big || text.length > 260 ? "text-[21px] leading-[1.6]" : text.length > 90 ? "text-[27px] leading-[1.5]" : "text-[32px] leading-[1.45] desk:text-[min(40px,4.6svh)]";
  return (
    <div>
      <div className="flex flex-wrap justify-between gap-x-4"><h2 className="!font-sans !font-semibold !leading-normal">{t("review.wrote")}</h2><span className="text-[16px] text-quiet">{t("review.locked")}</span></div>
      <p lang="und" translate="no" className={`head mt-2 whitespace-pre-wrap break-words ${size}`}>
        {parts.map((p, i) => {
          if (!p.look || !p.field) return <Fragment key={i}>{p.text}</Fragment>;
          const field = p.field, look = `${p.look} ${p.look === "proof" && p.text.length < 22 ? "whitespace-nowrap" : ""}`;
          if (!onPick) return <span key={i} className={look}>{p.text}</span>;
          return (
            <span key={i} role="button" tabIndex={0} aria-pressed={p.look === "proof"} aria-label={`“${p.text}”. ${t("review.selectWords")}: ${t(`field.${field}`)}, ${t(`status.${fieldStatus(points, field)}`)}`} title={`${t(`field.${field}`)}: ${t(`status.${fieldStatus(points, field)}`)}`}
              data-thread-from={i === first || undefined} className={`words ${look}`} onClick={() => onPick(field)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(field); } }}>{p.text}</span>
          );
        })}
      </p>
    </div>
  );
}
