import { findQuote, fold, hasPhrase } from "./text";
import { isNegative } from "./facts";
import type { Locale, Reason } from "./types";

const VAGUE = [
  "modern", "simple", "clean", "professional", "nice", "good looking", "attractive", "beautiful", "fancy", "basic", "standard", "user friendly", "user-friendly", "premium", "cheap", "low budget",
  "asap", "as soon as possible", "soon", "quickly", "quick", "urgent", "urgently", "fast", "early",
  "आधुनिक", "मॉडर्न", "सरल", "अच्छा", "अच्छी", "सुंदर", "जल्दी", "जल्द", "तुरंत", "सस्ता",
  "accha", "acchi", "acha", "achi", "accha sa", "badhiya", "badiya", "simple sa", "sundar", "jaldi", "turant", "sasta",
];
const NOT_SURE = ["maybe", "around", "probably", "perhaps", "approx", "approximately", "i think", "not sure", "roughly", "at least", "up to", "शायद", "लगभग", "करीब", "shayad", "lagbhag", "takriban", "kareeb"];
const OPEN_ENDED = ["etc", "and so on", "and more", "basic features", "वगैरह", "इत्यादि", "wagera", "wagairah", "vagera"];
const NO_ANSWER = [
  "we will see", "we'll see", "will see", "don't know", "dont know", "do not know", "no idea", "later", "let me think", "you decide", "up to you", "anything", "whatever", "as you like", "not decided", "will tell you", "will let you know",
  "dekhte hain", "dekhenge", "pata nahi", "baad mein", "baad me", "aap dekh lo", "kuch bhi", "sochte hain", "देखते हैं", "देखेंगे", "पता नहीं", "बाद में", "कुछ भी", "सोचते हैं",
];
const RELATIVE = [
  /\b(?:next|this|coming|end of|within|in)\s+(?:the\s+|a\s+|an\s+)?(?:\d+\s+|two\s+|three\s+|four\s+|few\s+)?(?:days?|weeks?|months?|years?|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/,
  /\b(?:tomorrow|today|tonight|weekend)\b/, /\b(?:agle|agli|is|do|teen|\d+)\s+(?:hafte|mahine|din|saal)\b/, /\bkal\b/,
  /(?:अगले|अगली|इस|दो|तीन|\d+)\s+(?:हफ़्ते|हफ्ते|महीने|दिन|साल)|(?:^|\s)कल(?:\s|$)/,
].map((r) => new RegExp(r.source.normalize("NFD"), "u"));

const any = (s: string, list: string[]) => list.find((w) => hasPhrase(s, w));
export const vagueWord = (s: string) => any(s, VAGUE);
/** "about 10 pages" is unsure, but an "About" page is not. */
const ABOUT_A_NUMBER = /\babout\s+(?:[₹$€£]|rs|inr|usd)?\.?\s*(?:\d|two|three|four|five|six|seven|eight|nine|ten)/;
export const isNotSure = (s: string) => any(s, NOT_SURE) !== undefined || ABOUT_A_NUMBER.test(fold(s).text);
export const isNoAnswer = (s: string) => any(s, NO_ANSWER) !== undefined;
export const isRelativeDate = (s: string) => RELATIVE.some((r) => r.test(fold(s).text));

export function findOpenEnded(text: string) {
  for (const w of OPEN_ENDED) {
    const at = findQuote(text, w);
    if (at) return at;
  }
  return null;
}
export const isOpenEnded = (s: string) => findOpenEnded(s) !== null;

const HURRY = ["as soon as possible", "asap", "quickly", "urgently", "urgent", "jaldi", "turant", "जल्दी", "तुरंत"];
const BY_WHEN = [
  /\b(?:by|before|within)\s+(?:(?:the\s+)?(?:next|this|end of)\s+(?:the\s+)?\w+|tomorrow|(?:a|\d+|two|three|four)\s+(?:days?|weeks?|months?))\b/i,
  /\b(?:agle|is|do|teen|\d+)\s+(?:hafte|mahine|din)\s+(?:tak|mein|me|ke andar)\b/i,
  /(?:अगले|इस|दो|तीन|\d+)\s+(?:हफ़्ते|हफ्ते|महीने|दिन)\s+(?:तक|में|के अंदर)/,
];
const LOOKS = ["modern", "simple sa", "simple", "मॉडर्न", "आधुनिक"];
const firstOf = (text: string, list: string[]) => {
  for (const w of list) {
    const at = findQuote(text, w);
    if (at) return at;
  }
  return null;
};
/** Words that ask for speed or name a loose date. They always need a question, even if the AI did not notice them. */
export function findLooseDate(text: string) {
  for (const r of BY_WHEN) {
    const m = r.exec(text);
    if (m) return { start: m.index, end: m.index + m[0].length };
  }
  return firstOf(text, HURRY);
}
export const findLooseStyle = (text: string) => firstOf(text, LOOKS);

const CLAUSE = /[.,;:!?।\n()]|\s(?:and|but|aur|lekin|par|और|लेकिन|पर)\s/iu;

/**
 * An AI can quote real words and still leave out the word that changes them:
 * "10 pages" from "maybe 10 pages", or "login" from "no login needed".
 * This looks at the few words just before and after the quote, inside the same clause.
 */
export function leftOut(original: string, start: number, end: number, value: string): Reason | null {
  // a full stop inside a number or price is not the end of a clause
  const before = original.slice(0, start).split(CLAUSE).at(-1)!.trim().split(/\s+/).slice(-3).join(" ");
  const after = original.slice(end).split(CLAUSE)[0].trim().split(/\s+/).slice(0, 3).join(" ");
  const near = [before.split(" ").slice(-2).join(" "), after.split(" ").slice(0, 2).join(" ")];
  if (near.some(isNotSure) || isNotSure(`${near[0]} ${original.slice(start, end)}`)) return "not_sure";
  if (/(?:^|\s)(?:or|ya|या)$/iu.test(before) || /^(?:or|ya|या)(?:\s|$)/iu.test(after)) return "not_sure";
  const quote = original.slice(start, end);
  if (!isNegative(quote) && !isNegative(value) && (isNegative(before) || isNegative(after))) return "negation_differs";
  return null;
}

const READINGS: Record<string, Record<Locale, [string, string]>> = {
  modern: {
    en: ["Minimal: few colours, lots of space", "Animated: moving sections, bold visuals"],
    hi: ["सादा: कम रंग, ज़्यादा खाली जगह", "एनिमेटेड: चलते हुए हिस्से, बड़े विज़ुअल"],
    hinglish: ["Minimal: kam colours, zyada khaali jagah", "Animated: chalte hue sections, bold visuals"],
  },
  simple: {
    en: ["Few pages and only the main details", "Many details, but easy to use"],
    hi: ["कम पेज और सिर्फ़ ज़रूरी जानकारी", "पूरी जानकारी, पर इस्तेमाल में आसान"],
    hinglish: ["Kam pages aur sirf zaroori details", "Poori details, par use karne mein easy"],
  },
  professional: {
    en: ["Formal: dark colours, company style", "Friendly: photos of people, warm colours"],
    hi: ["औपचारिक: गहरे रंग, कंपनी जैसा", "अपनापन: लोगों की फ़ोटो, गर्म रंग"],
    hinglish: ["Formal: dark colours, company jaisa", "Friendly: logon ki photos, warm colours"],
  },
};
const SAME_MEANING: Record<string, string> = { "आधुनिक": "modern", "मॉडर्न": "modern", clean: "simple", "सरल": "simple", "simple sa": "simple" };

/** Two ready meanings for common vague style words, used when the AI did not suggest any. */
export function defaultReadings(text: string, locale: Locale): string[] {
  const w = vagueWord(text);
  return (w && READINGS[SAME_MEANING[w] ?? w]?.[locale]) || [];
}

/** Our own ready meanings follow the site language. Meanings written by the AI stay as they are. */
export function localReadings(readings: string[], text: string, locale: Locale): string[] {
  const ours = (["en", "hi", "hinglish"] as const).some((l) => defaultReadings(text, l).join() === readings.join());
  return ours ? defaultReadings(text, locale) : readings;
}
