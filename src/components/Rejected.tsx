"use client";
import { useTranslations } from "next-intl";
import type { Rejected as Item } from "@/lib/review/types";

const Lock = () => (
  <svg width="30" height="41" viewBox="0 0 30 41" aria-hidden="true" className="flex-none">
    <path d="M3 38V17C3 9 9 8 15 2C21 8 27 9 27 17V38z" fill="#5a1520" stroke="#ff8f7a" strokeWidth="2.4" /><path d="M15 3v35" stroke="#ff8f7a" strokeOpacity=".5" strokeWidth="1.4" />
    <path d="M10.5 22v-3.2a4.5 4.5 0 0 1 9 0V22" fill="none" stroke="#ffe19a" strokeWidth="2.2" /><rect x="8.5" y="21.5" width="13" height="9.5" rx="2" fill="#ffd15b" />
  </svg>
);

/** Claims the AI made without proof. They stay visible, so everyone can see what the checker stopped. */
export function RejectedList({ items, thread = true }: { items: Item[]; /** Whether the first claim starts the thread of light. */ thread?: boolean }) {
  const t = useTranslations("rejected");
  const review = useTranslations("review");
  return (
    <div>
      <h2 className="text-h2">{t("title")}</h2>
      <p className="mt-1 text-quiet">{review("promise")}</p>
      {items.length ? items.map((r, i) => (
        <div key={i} data-thread-from={(thread && !i) || undefined} className="blocked mt-4 flex gap-4 p-4 low:mt-2 low:gap-3 low:p-3">
          <Lock />
          <div className="min-w-0">
            <p className="text-small font-semibold text-alarm">{t("said")}</p>
            <p className="head break-words text-h2" lang="und">“{r.label}”</p>
            <dl className="mt-2 low:mt-1 grid gap-1 low:gap-0 text-body">
              {r.quote && <div><dt className="inline text-quiet">{t("quoted")}: </dt><dd className="inline break-words" lang="und">“{r.quote}”</dd></div>}
              <div><dt className="inline text-quiet">{t("found")}: </dt><dd className="inline font-semibold text-alarm">{t("notFound")}</dd></div>
            </dl>
            <p className="mt-2 low:mt-1 font-semibold">{t("never")}</p>
          </div>
        </div>
      )) : <p className="mt-3">{t("none")}</p>}
    </div>
  );
}
