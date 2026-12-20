/**
 * Unicode-aware text matching for Hindi (Devanagari), Hinglish and English.
 * - Normalizes Devanagari nukta / chandrabindu variants so spelling differences still match.
 * - Allows short Hindi inflection suffixes (बंदर → बंदरों) and simple English plurals.
 */

const NUKTA_FIX: Array<[string, string]> = [
  ['\u0958', '\u0915'], ['\u0959', '\u0916'], ['\u095A', '\u0917'], ['\u095B', '\u091C'],
  ['\u095C', '\u0921'], ['\u095D', '\u0922'], ['\u095E', '\u092B'], ['\u095F', '\u092F'],
];

export function normalizeText(input: string): string {
  let s = input.normalize('NFC').toLowerCase();
  for (const [from, to] of NUKTA_FIX) s = s.split(from).join(to);
  return s
    .replace(/\u093C/g, '')   // nukta
    .replace(/\u0901/g, '\u0902') // chandrabindu -> anusvara
    .replace(/[\u200B-\u200D\uFEFF]/g, '');
}

const DEVANAGARI = /[\u0900-\u097F]/;
const regexCache = new Map<string, RegExp>();

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildRegex(word: string): RegExp {
  const w = escapeRegExp(normalizeText(word).trim()).replace(/\s+/g, '\\s+');
  if (DEVANAGARI.test(word)) {
    return new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${w}(?:ों|ें|ो|े|ा|ी|याँ|यों)?(?![\\p{L}\\p{M}\\p{N}])`, 'u');
  }
  return new RegExp(`(?<![\\p{L}\\p{N}])${w}(?:s|es)?(?![\\p{L}\\p{N}])`, 'u');
}

/** Returns the index of the first match of any word, or -1. `text` must already be normalized. */
export function findWord(text: string, words: readonly string[]): number {
  let best = -1;
  for (const word of words) {
    if (!word.trim()) continue;
    let re = regexCache.get(word);
    if (!re) { re = buildRegex(word); regexCache.set(word, re); }
    const m = re.exec(text);
    if (m && (best === -1 || m.index < best)) best = m.index;
  }
  return best;
}
