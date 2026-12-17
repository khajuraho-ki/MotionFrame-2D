import type { AnimationScene } from '../types/animation';

export interface InternetResearchResult {
  guidance: string;
  sources: Array<{ title: string; url: string; extract: string }>;
  status: 'online' | 'offline' | 'empty';
}

interface WikiSearchResponse {
  query?: { search?: Array<{ title: string; pageid: number; snippet?: string }> };
}
interface WikiPageResponse {
  query?: { pages?: Record<string, { title?: string; extract?: string; fullurl?: string }> };
}

const CACHE_KEY = 'motionframe_internet_research_v1';
const CACHE_TTL = 30 * 24 * 60 * 60 * 1000;

function cleanText(value: string): string {
  return value.replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ').trim();
}

function readCached(prompt: string): InternetResearchResult | null {
  try {
    const all = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') as Record<string, { at: number; result: InternetResearchResult }>;
    const item = all[prompt.trim().toLocaleLowerCase()];
    return item && Date.now() - item.at < CACHE_TTL ? item.result : null;
  } catch { return null; }
}

function writeCached(prompt: string, result: InternetResearchResult): void {
  try {
    const all = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') as Record<string, { at: number; result: InternetResearchResult }>;
    all[prompt.trim().toLocaleLowerCase()] = { at: Date.now(), result };
    const entries = Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, 40);
    localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch { /* Cache is optional. */ }
}

/**
 * Free, keyless encyclopedia research through Wikimedia's public API.
 * This is a curated knowledge source, not a general-purpose whole-web search engine.
 */
export async function researchPromptOnInternet(prompt: string): Promise<InternetResearchResult> {
  const cached = readCached(prompt);
  if (cached) return cached;
  const rawPrompt = prompt.normalize('NFC').trim().slice(0, 240);
  const stopWords = new Set(['ek','aur','ke','ka','ki','ko','se','par','me','mein','hai','hain','tha','thi','the','ho','kar','karke','hota','hoti','a','an','the','is','are','was','were','with','and','or','to','of','in','on','at','by','a','an','एक','और','के','का','की','को','से','पर','में','है','हैं','था','थी','थे','हो','कर','करके','एक','बड़ा','बड़ी']);
  const keywords = rawPrompt.split(/\\s+/).filter((word) => {
    const normalized = word.toLocaleLowerCase().replace(/[^\\p{L}\\p{N}]/gu, '');
    return normalized.length > 1 && !stopWords.has(normalized);
  }).slice(0, 8);
  const query = keywords.join(' ') || rawPrompt;
  if (!query) return { guidance: '', sources: [], status: 'empty' };

  try {
    const wikiHost = /[\\u0900-\\u097F]/.test(rawPrompt) ? 'https://hi.wikipedia.org/w/api.php' : 'https://en.wikipedia.org/w/api.php';
    const searchUrl = new URL(wikiHost);
    searchUrl.search = new URLSearchParams({
      action: 'query', list: 'search', srsearch: query, srlimit: '5',
      format: 'json', origin: '*',
    }).toString();
    const searchResponse = await fetch(searchUrl, { signal: AbortSignal.timeout(7000) });
    if (!searchResponse.ok) throw new Error('Internet search unavailable');
    const searchData = await searchResponse.json() as WikiSearchResponse;
    const hits = (searchData.query?.search || []).slice(0, 4);
    if (!hits.length) {
      const empty = { guidance: '', sources: [], status: 'empty' as const };
      writeCached(prompt, empty);
      return empty;
    }

    const pagesUrl = new URL(wikiHost);
    pagesUrl.search = new URLSearchParams({
      action: 'query', prop: 'extracts', exintro: '1', explaintext: '1',
      pageids: hits.map((hit) => String(hit.pageid)).join('|'),
      format: 'json', origin: '*',
    }).toString();
    const pagesResponse = await fetch(pagesUrl, { signal: AbortSignal.timeout(7000) });
    if (!pagesResponse.ok) throw new Error('Research details unavailable');
    const pagesData = await pagesResponse.json() as WikiPageResponse;
    const sources = Object.values(pagesData.query?.pages || {}).map((page) => ({
      title: cleanText(page.title || ''),
      url: page.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent((page.title || '').replace(/ /g, '_'))}`,
      extract: cleanText(page.extract || '').slice(0, 700),
    })).filter((page) => page.title && page.extract);
    const guidance = sources.map((source) => `Reference: ${source.title}. ${source.extract}`).join('\n').slice(0, 2200);
    const result: InternetResearchResult = { guidance, sources, status: sources.length ? 'online' : 'empty' };
    writeCached(prompt, result);
    return result;
  } catch {
    return { guidance: '', sources: [], status: 'offline' };
  }
}
