"use client";
import { useTranslations } from "next-intl";
import type { Rejected as Item } from "@/lib/review/types";

export function RejectedList({ items }: { items: Item[] }) {
  const t = useTranslations("rejected");
  return (
    <div>
      <h2 className="text-[30px]">{t("title")}</h2>
      {items.length ? items.map((r, i) => (
        <div key={i} className="mt-4 border-t border-white/25 pt-4">
          <p className="head text-[24px]" lang="und">“{r.label}”</p>
          <p className="mt-1">{t("why", { quote: r.quote })}</p>
        </div>
      )) : <p className="mt-3">{t("none")}</p>}
    </div>
  );
}
