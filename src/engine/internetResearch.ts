export interface InternetResearchResult {
  guidance: string;
  sources: Array<{ title: string; url: string; extract: string }>;
  status: 'online' | 'offline' | 'empty';
}
interface WikiSearchResponse { query?: { search?: Array<{ title: string; pageid: number }> }; }
interface WikiPageResponse { query?: { pages?: Record<string, { title?: string; extract?: string; fullurl?: string }> }; }
interface WikidataSearchResponse { search?: Array<{ id: string; label?: string; description?: string; concepturi?: string }>; }

const CACHE_KEY = 'motionframe_internet_research_v2';
const CACHE_TTL = 14 * 24 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 8000;
const STOP_WORDS = new Set([
  'ek','aur','ke','ka','ki','ko','se','par','me','mein','hai','hain','tha','thi','the','ho','kar','karke',
  'hota','hoti','a','an','is','are','was','were','with','and','or','to','of','in','on','at','by',
  'एक','और','के','का','की','को','से','पर','में','है','हैं','था','थी','थे','हो','कर','करके','बड़ा','बड़ी',
]);

function cleanText(value: string): string {
  return value.replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&').replace(/&lt;/g, ' ').replace(/&gt;/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
function makeQuery(prompt: string): string {
  const words = prompt.normalize('NFC').trim().slice(0, 240).split(/\s+/);
  const keywords = words.filter((word) => {
    const normalized = word.toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    return normalized.length > 1 && !STOP_WORDS.has(normalized);
  }).slice(0, 8);
  return keywords.join(' ') || prompt.trim().slice(0, 120);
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
    const entries = Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, 60);
    localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch { /* Cache is optional. */ }
}
async function fetchJson<T>(url: URL): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) throw new Error('Knowledge source unavailable');
  return response.json() as Promise<T>;
}
async function searchWikipedia(query: string, language: 'hi' | 'en') {
  const host = language === 'hi' ? 'https://hi.wikipedia.org/w/api.php' : 'https://en.wikipedia.org/w/api.php';
  const searchUrl = new URL(host);
  searchUrl.search = new URLSearchParams({
    action: 'query', list: 'search', srsearch: query, srlimit: '5', format: 'json', origin: '*',
  }).toString();
  const searchData = await fetchJson<WikiSearchResponse>(searchUrl);
  const hits = (searchData.query?.search || []).slice(0, 4);
  if (!hits.length) return [];
  const pagesUrl = new URL(host);
  pagesUrl.search = new URLSearchParams({
    action: 'query', prop: 'extracts', exintro: '1', explaintext: '1',
    pageids: hits.map((hit) => String(hit.pageid)).join('|'), format: 'json', origin: '*',
  }).toString();
  const pagesData = await fetchJson<WikiPageResponse>(pagesUrl);
  return Object.values(pagesData.query?.pages || {}).map((page) => ({
    title: cleanText(page.title || ''),
    url: page.fullurl || ('https://' + language + '.wikipedia.org/wiki/' + encodeURIComponent((page.title || '').replace(/ /g, '_'))),
    extract: cleanText(page.extract || '').slice(0, 650),
  })).filter((page) => page.title && page.extract);
}
async function searchWikidata(query: string, language: 'hi' | 'en') {
  const url = new URL('https://www.wikidata.org/w/api.php');
  url.search = new URLSearchParams({
    action: 'wbsearchentities', search: query, language, uselang: language,
    limit: '5', format: 'json', origin: '*',
  }).toString();
  const data = await fetchJson<WikidataSearchResponse>(url);
  return (data.search || []).filter((item) => item.label && item.description).slice(0, 4).map((item) => ({
    title: cleanText(item.label || item.id),
    url: item.concepturi || ('https://www.wikidata.org/wiki/' + item.id),
    extract: cleanText(item.description || '').slice(0, 240),
  }));
}

/**
 * Free, keyless research from Wikimedia Wikipedia and Wikidata.
 * This enriches the deterministic scene parser; it is not an unrestricted web crawler or an AI model.
 */
export async function researchPromptOnInternet(prompt: string): Promise<InternetResearchResult> {
  const rawPrompt = prompt.normalize('NFC').trim().slice(0, 240);
  if (!rawPrompt) return { guidance: '', sources: [], status: 'empty' };
  const cached = readCached(rawPrompt);
  if (cached) return cached;
  const query = makeQuery(rawPrompt);
  const language: 'hi' | 'en' = /[\u0900-\u097F]/.test(rawPrompt) ? 'hi' : 'en';

  try {
    const primaryResults = await Promise.allSettled([
      searchWikipedia(query, language),
      searchWikidata(query, language),
    ]);
    let sources = primaryResults.flatMap((result) => result.status === 'fulfilled' ? result.value : []);

    // Hindi prompts often contain English technical names. Try English references if Hindi results are sparse.
    if (sources.length < 2 && language === 'hi') {
      const englishResults = await Promise.allSettled([
        searchWikipedia(query, 'en'),
        searchWikidata(query, 'en'),
      ]);
      sources = sources.concat(englishResults.flatMap((result) => result.status === 'fulfilled' ? result.value : []));
    }

    const unique = new Map<string, { title: string; url: string; extract: string }>();
    for (const source of sources) {
      const key = source.url || source.title;
      if (source.title && source.extract && !unique.has(key)) unique.set(key, source);
    }
    const selectedSources = Array.from(unique.values()).slice(0, 8);
    const guidance = selectedSources.map((source) => 'Reference: ' + source.title + '. ' + source.extract)
      .join('\n').slice(0, 3600);
    const result: InternetResearchResult = {
      guidance,
      sources: selectedSources,
      status: selectedSources.length ? 'online' : 'empty',
    };
    writeCached(rawPrompt, result);
    return result;
  } catch {
    return { guidance: '', sources: [], status: 'offline' };
  }
}
