import { currencies, numbers } from "./review/facts";

export const MONEY = ["INR", "USD", "EUR", "GBP", "AED"] as const;
export type Money = (typeof MONEY)[number];
/** How much one US dollar is in each currency, and the day of that rate. */
export type Rates = { date: string; perUsd: Record<Money, number> };

/**
 * The amount and currency in a proven budget. Null when we are not sure:
 * a plain "$" can be many dollars, and two numbers can be a range or a part payment.
 */
export function readBudget(text: string): { amount: number; from: Money } | null {
  const found = currencies(text);
  if (found.has("USD")) found.delete("DOLLAR");
  const [from] = found, [amount] = numbers(text);
  if (found.size !== 1 || numbers(text).size !== 1 || !amount || !MONEY.includes(from as Money)) return null;
  return { amount, from: from as Money };
}

export const convert = (amount: number, from: Money, to: Money, { perUsd }: Rates) => (amount / perUsd[from]) * perUsd[to];
