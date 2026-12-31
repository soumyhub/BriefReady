/**
 * Text comparison that forgives capitals, extra spaces and curly quotes, but always
 * remembers where each character came from, so a highlight lands on the exact original words.
 */
type Folded = { text: string; start: number[]; end: number[] };

const SAME: Record<string, string> = {
  "\u2018": "'", "\u2019": "'", "\u201A": "'", "\u201C": '"', "\u201D": '"', "\u201E": '"',
  "\u2010": "-", "\u2011": "-", "\u2012": "-", "\u2013": "-", "\u2014": "-",
};
const INVISIBLE = /[\u200B-\u200D\uFEFF]/;

export function fold(input: string): Folded {
  let text = "";
  const start: number[] = [];
  const end: number[] = [];
  let i = 0;
  for (const ch of input) {
    const from = i;
    i += ch.length;
    if (INVISIBLE.test(ch)) continue;
    if (/\s/.test(ch)) {
      if (text.endsWith(" ")) end[end.length - 1] = i;
      else { text += " "; start.push(from); end.push(i); }
      continue;
    }
    const out = (SAME[ch] ?? ch).toLowerCase().normalize("NFD");
    for (let k = 0; k < out.length; k++) { start.push(from); end.push(i); }
    text += out;
  }
  return { text, start, end };
}

const WORD = /[\p{L}\p{M}\p{N}]/u;

function charBefore(s: string, i: number) {
  const c = s.charCodeAt(i - 1);
  return i <= 0 ? "" : c >= 0xdc00 && c <= 0xdfff ? s.slice(i - 2, i) : s[i - 1];
}
function charAt(s: string, i: number) {
  return i >= s.length ? "" : String.fromCodePoint(s.codePointAt(i)!);
}

/** True when a match starts and ends between words, and does not cut a number such as 40,000 in two. */
function wholeWords(s: string, from: number, to: number) {
  const before = charBefore(s, from), first = charAt(s, from), last = charBefore(s, to), after = charAt(s, to);
  if (WORD.test(first) && before && WORD.test(before)) return false;
  if (WORD.test(last) && after && WORD.test(after)) return false;
  if (/\d/.test(first) && /[.,]/.test(before) && /\d/.test(charBefore(s, from - 1))) return false;
  if (/\d/.test(last) && /[.,]/.test(after) && /\d/.test(charAt(s, to + 1))) return false;
  return true;
}

/** Finds the first exact place of the quote. Returns null when the words are not in the text. */
export function findQuote(original: string, quote: string): { start: number; end: number } | null {
  const text = fold(original);
  const wanted = fold(quote).text.trim().replace(/^["']+|["']+$/g, "").trim();
  if (!wanted) return null;
  for (let at = text.text.indexOf(wanted); at !== -1; at = text.text.indexOf(wanted, at + 1)) {
    if (wholeWords(text.text, at, at + wanted.length)) {
      return { start: text.start[at], end: text.end[at + wanted.length - 1] };
    }
  }
  return null;
}

export const words = (s: string) => fold(s).text.match(/[\p{L}\p{M}\p{N}]+(?:'[\p{L}]+)?/gu) ?? [];

/** Finds a word or phrase as whole words. */
export function hasPhrase(s: string, phrase: string) {
  return findQuote(s, phrase) !== null;
}
