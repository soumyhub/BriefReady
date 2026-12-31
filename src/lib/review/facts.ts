import { fold, hasPhrase, words } from "./text";

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30,
  ek: 1, teen: 3, chaar: 4, paanch: 5, panch: 5, chhe: 6, chhah: 6, saat: 7, aath: 8, nau: 9, dus: 10, pandrah: 15, bees: 20,
};
for (const [w, n] of Object.entries({ एक: 1, दो: 2, तीन: 3, चार: 4, पाँच: 5, पांच: 5, छह: 6, छः: 6, सात: 7, आठ: 8, नौ: 9, दस: 10, पंद्रह: 15, बीस: 20, तीस: 30 })) NUMBER_WORDS[fold(w).text] = n;
/** Hinglish "do" is 2 only when it counts something. In English it is a verb. */
const COUNTED = /^(pages?|panne|hafte|din|mahine|hazaar|hazar|lakh)$/;
const SCALE: Record<string, number> = { k: 1e3, thousand: 1e3, hazaar: 1e3, hazar: 1e3, lakh: 1e5, lakhs: 1e5, lac: 1e5, crore: 1e7, million: 1e6 };
for (const [w, n] of Object.entries({ हज़ार: 1e3, हजार: 1e3, लाख: 1e5, करोड़: 1e7 })) SCALE[fold(w).text] = n;

const latinDigits = (s: string) => s.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966));

/** Every number in the text, written as digits or words: "40k", "1,00,000", "पाँच", "2 lakh". */
export function numbers(input: string): Set<number> {
  const s = latinDigits(fold(input).text).replace(/(\d),(?=\d)/g, "$1");
  const found = new Set<number>();
  const tokens = s.match(/\d+(?:\.\d+)?|[\p{L}\p{M}]+/gu) ?? [];
  tokens.forEach((t, i) => {
    let n = /^\d/.test(t) ? Number(t) : Object.hasOwn(NUMBER_WORDS, t) ? NUMBER_WORDS[t] : undefined;
    const next = tokens[i + 1] ?? "";
    if (t === "do" && COUNTED.test(next)) n = 2;
    if (n === undefined) return;
    found.add(Object.hasOwn(SCALE, next) ? n * SCALE[next] : n);
  });
  return found;
}

const CURRENCIES: Record<string, RegExp> = {
  INR: /₹|(?<![\p{L}\p{M}])(?:inr|rs|rupees?|rupaye|rupay|rupaiya|रुपये|रुपए|रुपया|रु)(?![\p{L}\p{M}])/u,
  USD: /(?<![\p{L}])usd(?![\p{L}])/u,
  DOLLAR: /\$|(?<![\p{L}])dollars?(?![\p{L}])|डॉलर/u,
  EUR: /€|(?<![\p{L}])(?:eur|euros?)(?![\p{L}])/u,
  GBP: /£|(?<![\p{L}])(?:gbp|pounds?)(?![\p{L}])/u,
  AED: /(?<![\p{L}])(?:aed|dirhams?)(?![\p{L}])/u,
};
for (const [code, re] of Object.entries(CURRENCIES)) CURRENCIES[code] = new RegExp(re.source.normalize("NFD"), re.flags);
export const currencies = (s: string) => new Set(Object.keys(CURRENCIES).filter((c) => CURRENCIES[c].test(fold(s).text)));

const MONTHS = [
  "january jan जनवरी", "february feb फ़रवरी फरवरी", "march mar मार्च", "april apr अप्रैल", "may मई", "june jun जून",
  "july jul जुलाई", "august aug अगस्त", "september sep sept सितंबर सितम्बर", "october oct अक्टूबर", "november nov नवंबर नवम्बर", "december dec दिसंबर दिसम्बर",
].map((m) => m.split(" ").map((w) => fold(w).text));
const NUMERIC_DATE = /\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}|(?<!\d)\d{1,2}\/\d{1,2}(?!\d)/;

export function months(input: string): Set<number> {
  const w = words(input);
  const found = new Set<number>();
  w.forEach((t, i) => MONTHS.forEach((names, m) => {
    // "may" is also an ordinary English word, so it needs a number beside it
    if (names.includes(t) && (t !== "may" || /^\d/.test(w[i - 1] ?? "") || /^\d/.test(w[i + 1] ?? ""))) found.add(m + 1);
  }));
  return found;
}
export const hasNumericDate = (s: string) => NUMERIC_DATE.test(latinDigits(s));

export const links = (s: string) => fold(s).text.match(/[\w.+-]+@[\w-]+\.[\w.-]+|(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|in|org|net|io|co|dev|app)\b/g) ?? [];

const NEGATIVE = ["no", "not", "without", "never", "none", "nahi", "nahin", "nhi", "mat", "bina", "नहीं", "नही", "मत", "बिना"];
export function isNegative(input: string) {
  const s = fold(input).text.replace(/\bno\.? of\b/g, " ");
  return NEGATIVE.some((w) => hasPhrase(s, w)) || /n't\b/.test(s);
}

/** Every number, currency, month and link in the value must also be in the proof. */
export function factsMatch(value: string, proof: string) {
  const inProof = numbers(proof), money = currencies(proof), when = months(proof);
  if ([...numbers(value)].some((n) => !inProof.has(n))) return false;
  if ([...currencies(value)].some((c) => !money.has(c))) return false;
  if ([...months(value)].some((m) => !when.has(m) && !(hasNumericDate(proof) && inProof.has(m)))) return false;
  const p = fold(proof).text;
  return links(value).every((l) => p.includes(l));
}

const SMALL_WORDS = new Set("a an the of to for in on at is are be and or with my our i we you it this that will want need client ka ki ke ko se me mein hai hain aur ya chahiye का की के को से में है हैं और या चाहिए".split(" ").map((w) => fold(w).text));
const stem = (w: string) => w.length > 4 ? w.replace(/(?:ing|ed|es|s)$/, "") : w.replace(/s$/, "");

/** A real quote about something else proves nothing: value and quote must share a word or a number. */
export function sharesMeaning(value: string, proof: string) {
  const inProof = numbers(proof);
  if ([...numbers(value)].some((n) => inProof.has(n))) return true;
  const p = words(proof).filter((w) => !SMALL_WORDS.has(w)).map(stem);
  return words(value).filter((w) => !SMALL_WORDS.has(w)).map(stem).some((v) =>
    p.some((q) => q === v || (Math.min(v.length, q.length) >= 4 && (q.startsWith(v) || v.startsWith(q)))));
}
