"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CHECKLIST } from "@/lib/review/fields";
import type { Point } from "@/lib/review/types";
import { BudgetView } from "./BudgetView";
import { ClarityMeter } from "./haveli/ClarityMeter";
import { CopyButton, Sign, StatusWord } from "./ui";

/** The editable brief. Unproven details are always written as "To be confirmed". */
export function Brief({ points, title, note, names, onEdit }: { points: Point[]; /** The name of a detail that came from the developer's own question, by point id. */ names?: Record<string, string>; title?: string; note: string; onEdit: (id: string, value: string) => void | Promise<boolean> }) {
  const t = useTranslations();
  const [editing, setEditing] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const rows = [...points].sort((a, b) => order(a) - order(b));

  const name = (p: Point) => names?.[p.id] ?? t(`field.${p.fieldKey}`);
  const asText = () => [title ?? t("brief.title"), ...rows.map((p) => {
    const line = names?.[p.id] ? `${names[p.id]} ` : `${name(p)}: `;
    if (p.status === "confirmed") return `${line}${p.value}\n  ${t("brief.proof")}: “${p.quote}”`;
    return `${line}${t("status.toConfirm")}${p.value ? ` (“${p.value}”)` : ""}`;
  })].join("\n\n");

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-h2">{t("brief.title")}</h2>
        <CopyButton text={asText} className="btn !min-h-11 !px-5 !text-small">{t("brief.copy")}</CopyButton>
      </div>
      <p className="mt-2 low:mt-0 text-small text-quiet">{note}</p>
      <ClarityMeter points={points} className="mt-4 low:mt-2" />
      {([["agreed", rows.filter((p) => p.status === "confirmed")], ["open", rows.filter((p) => p.status !== "confirmed")]] as const).map(([group, list]) => list.length > 0 && (
      <section key={group} className="mt-5 low:mt-2.5">
      <h3 className={`text-lead ${group === "agreed" ? "text-ok" : "text-unclear"}`}>{t(`brief.${group}`)} ({list.length})</h3>
      <ul className="mt-1.5 desk:grid desk:grid-cols-2 desk:gap-x-8">
        {list.map((p) => (
          <li key={p.id} className="flex gap-4 border-t border-white/25 py-3.5 low:py-1.5">
            <span className="pt-1"><Sign status={p.status} width={24} /></span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4"><span className="min-w-0 break-words font-semibold text-quiet">{name(p)}</span><StatusWord status={p.status} /></div>
              {editing === p.id ? (
                <form className="mt-1 grid gap-2" onSubmit={async (e) => { e.preventDefault(); if ((await onEdit(p.id, value)) !== false) setEditing(null); }}>
                  <textarea autoFocus className="field" rows={2} maxLength={1000} aria-label={name(p)} value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setEditing(null); }} />
                  <div className="flex gap-5"><button className="btn !min-h-11 !px-5 !text-small">{t("brief.save")}</button><button type="button" className="link" onClick={() => setEditing(null)}>{t("brief.cancel")}</button></div>
                </form>
              ) : (
                <>
                  <p className="head break-words text-lead" lang="und">{p.value ?? <span className="text-old">{t("status.toConfirm")}</span>}</p>
                  <div className="flex flex-wrap items-center justify-between gap-x-4 text-small text-quiet">
                    <span className="min-w-0 break-words">{p.reason ? t(`reason.${p.reason}`) : `${t("brief.proof")}: “${p.quote}”`}</span>
                    <button type="button" className="link" aria-label={`${t("brief.edit")}: ${name(p)}`} onClick={() => { setEditing(p.id); setValue(p.value ?? ""); }}>{t("brief.edit")}</button>
                  </div>
                  <BudgetView point={p} />
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      </section>
      ))}
    </div>
  );
}
const order = (p: Point) => { const i = CHECKLIST.indexOf(p.fieldKey as never); return i < 0 ? 99 : i; };
