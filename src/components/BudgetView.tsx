"use client";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { createStore } from "@/lib/data/store";
import { convert, MONEY, readBudget, type Money, type Rates } from "@/lib/money";
import type { Point } from "@/lib/review/types";

const choice = createStore<{ to: Money | "" }>("briefready-currency", () => localStorage, { to: "" });
let asked: Promise<Rates | null> | undefined;
const getRates = () => asked ??= fetch("/api/rates").then((r) => r.ok ? r.json() : null).catch(() => null).then((r) => { if (!r) asked = undefined; return r; });

/** Shows a proven budget in another currency. It only helps to read: the agreed amount never changes. */
export function BudgetView({ point }: { point: Point }) {
  const t = useTranslations("money");
  const format = useFormatter();
  const locale = useLocale();
  const budget = point.fieldKey === "budget" && point.status === "confirmed" && point.value ? readBudget(point.value) : null;
  const saved = choice.use()?.to;
  const [rates, setRates] = useState<Rates | null | undefined>();
  const shown = !!budget;
  useEffect(() => { if (shown) void getRates().then(setRates); }, [shown]);
  if (!budget) return null;
  const others = MONEY.filter((c) => c !== budget.from);
  const to = saved && saved !== budget.from ? saved : others[0];
  // Indian digit groups for Hindi and Hinglish, such as 1,00,000
  const sum = (n: number, c: Money) => new Intl.NumberFormat(locale === "en" ? "en" : "en-IN", { style: "currency", currency: c, maximumFractionDigits: 0 }).format(n);
  return (
    <div className="mt-2 text-small">
      <label className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="text-quiet">{t("see")}</span>
        <select className="field !w-auto !min-h-11 !py-1" value={to} onChange={(e) => choice.set({ to: e.target.value as Money })}>{others.map((c) => <option key={c} value={c}>{t(c)}</option>)}</select>
        {rates && <b aria-live="polite">≈ {sum(convert(budget.amount, budget.from, to, rates), to)}</b>}
      </label>
      <p className="mt-1 text-quiet">{rates === null ? t("down") : rates ? t("guide", { date: format.dateTime(new Date(rates.date), { dateStyle: "medium", timeZone: "UTC" }) }) : t("loading")}</p>
    </div>
  );
}
