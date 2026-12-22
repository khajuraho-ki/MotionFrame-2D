import type {
  BrainResearchResult,
  ResearchedConcept,
  ResearchedScenePlan,
} from '../types/animation';

const LEARNED_MEMORY_KEY = 'motionframe_learned_concepts_v4';
const MAX_LEARNED_CONCEPTS = 250;

function isRenderableConcept(c: ResearchedConcept | null | undefined): c is ResearchedConcept {
  if (!c || !c.title) return false;
  if (c.mappedKind === 'custom_shape') {
    const hasConcreteTraits = Array.isArray(c.traits) && c.traits.some((t) => t !== 'isLiving');
    if (!c.archetype && !hasConcreteTraits) return false;
  }
  return true;
}

export function loadLearnedConcepts(): ResearchedConcept[] {
  if (typeof window === 'undefined' || !('localStorage' in window)) return [];
  try {
    const raw = window.localStorage.getItem(LEARNED_MEMORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isRenderableConcept) : [];
  } catch {
    return [];
  }
}

export function getLearnedConceptCount(): number {
  return loadLearnedConcepts().length;
}

export function saveLearnedConcepts(newConcepts: ResearchedConcept[]): ResearchedConcept[] {
  if (typeof window === 'undefined' || !('localStorage' in window)) return newConcepts;
  try {
    const validNew = newConcepts.filter(isRenderableConcept);
    const existing = loadLearnedConcepts();
    const byKey = new Map<string, ResearchedConcept>();
    for (const item of existing) {
      byKey.set(item.title.toLowerCase(), item);
    }
    for (const item of validNew) {
      const key = item.title.toLowerCase();
      const prev = byKey.get(key);
      if (prev) {
        const mergedAliases = Array.from(
          new Set([...(prev.aliases || []), ...(item.aliases || []), prev.query, item.query])
        );
        byKey.set(key, { ...item, aliases: mergedAliases });
      } else {
        byKey.set(key, item);
      }
    }
    const merged = Array.from(byKey.values()).slice(-MAX_LEARNED_CONCEPTS);
    window.localStorage.setItem(LEARNED_MEMORY_KEY, JSON.stringify(merged));
    return merged;
  } catch {
    return newConcepts;
  }
}

export function conceptMatchesPrompt(
  concept: ResearchedConcept,
  promptLower: string,
  translatedLower = ''
): boolean {
  const haystack = `${promptLower} ${translatedLower}`.trim();
  const terms = [
    concept.query,
    concept.title,
    ...(concept.aliases || []),
  ]
    .map((t) => (t || '').toLowerCase().trim())
    .filter((t) => t.length >= 2);

  return terms.some((term) => haystack.includes(term));
}

export function matchLearnedConceptsForPrompt(
  prompt: string,
  extraConcepts: ResearchedConcept[] = [],
  translatedPrompt = ''
): ResearchedConcept[] {
  const lower = prompt.toLowerCase();
  const translatedLower = translatedPrompt.toLowerCase();
  const memory = loadLearnedConcepts();
  const combined = [...extraConcepts, ...memory];
  const seen = new Set<string>();
  const matched: ResearchedConcept[] = [];

  for (const concept of combined) {
    const titleKey = concept.title.toLowerCase().trim();
    if (!titleKey || seen.has(titleKey)) continue;
    if (conceptMatchesPrompt(concept, lower, translatedLower)) {
      seen.add(titleKey);
      matched.push(concept);
    }
  }
  return matched.slice(0, 4);
}

export async function researchPromptOnline(prompt: string): Promise<BrainResearchResult> {
  const trimmed = prompt.trim();
  if (!trimmed) return { concepts: [] };

  try {
    const res = await fetch('/api/research', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: trimmed }),
      signal: AbortSignal.timeout(9500),
    });

    if (!res.ok) {
      return {
        concepts: matchLearnedConceptsForPrompt(trimmed),
      };
    }

    const data = (await res.json()) as {
      concepts?: ResearchedConcept[];
      scenePlan?: ResearchedScenePlan;
      researchedAt?: number;
    };
    const concepts = Array.isArray(data.concepts) ? data.concepts : [];
    if (concepts.length > 0) {
      saveLearnedConcepts(concepts);
    }
    const translated = data.scenePlan?.translatedPrompt || '';
    const mergedConcepts =
      concepts.length > 0
        ? concepts
        : matchLearnedConceptsForPrompt(trimmed, [], translated);

    return {
      concepts: mergedConcepts,
      scenePlan: data.scenePlan,
      researchedAt: data.researchedAt,
    };
  } catch {
    return {
      concepts: matchLearnedConceptsForPrompt(trimmed),
    };
  }
}
