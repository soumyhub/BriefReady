"use client";
import { useTranslations } from "next-intl";
import { WINDOWS, fieldStatus } from "@/lib/review/fields";
import type { FieldKey, Point } from "@/lib/review/types";
import { BudgetView } from "./BudgetView";
import { Sign, StatusWord } from "./ui";

/** The proof behind one detail: status, the client's words and why it is not confirmed yet. */
export function Detail({ points, field }: { points: Point[]; field: FieldKey }) {
  const t = useTranslations();
  return (
    <div aria-live="polite">
      {points.filter((p) => p.fieldKey === field).map((p, i) => (
        <div key={p.id} className={i ? "mt-3 border-t border-white/25 pt-3" : ""}>
          <div className="flex items-baseline justify-between gap-4">
            <span className="head text-h2">{i ? "" : t(`field.${field}`)}</span><StatusWord status={p.status} />
          </div>
          {p.quote && <p className="head mt-1 break-words text-lead" lang="und" translate="no"><span data-thread-from={(!i && p.source === "reply") || undefined} className={p.status === "confirmed" ? "proof" : "vague"}>{p.quote}</span></p>}
          <p className="mt-1.5 text-quiet">{p.reason ? t(`reason.${p.reason}`) : t(p.source === "reply" ? "review.clientAnswer" : "review.clientWords")}</p>
          <BudgetView point={p} />
        </div>
      ))}
    </div>
  );
}

/** Seven small windows. Used on phones and inside the workspace. */
export function WindowStrip({ points, selected, onSelect }: { points: Point[]; selected: FieldKey; onSelect: (k: FieldKey) => void }) {
  const t = useTranslations();
  return (
    <div role="group" aria-label={t("review.details")} className="flex justify-between gap-1">
      {WINDOWS.map((k) => {
        const s = fieldStatus(points, k);
        return <button key={k} type="button" aria-pressed={k === selected} aria-label={`${t(`field.${k}`)}, ${t(`status.${s}`)}`} onClick={() => onSelect(k)} className="pane flex h-[clamp(50px,4.4vw,72px)] low:h-[7vh] min-w-0 flex-1 items-center justify-center aria-pressed:outline-3 aria-pressed:outline-lamp"><Sign status={s} width={28} /></button>;
      })}
    </div>
  );
}
