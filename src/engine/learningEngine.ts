export type LearningCategory =
  | 'missing-character'
  | 'missing-object'
  | 'wrong-action'
  | 'wrong-position'
  | 'timing'
  | 'style'
  | 'other';

export interface LearningExample {
  id: string;
  prompt: string;
  category: LearningCategory;
  problem: string;
  expected: string;
  createdAt: number;
}

const STORAGE_KEY = 'motionframe_learning_examples_v1';
const MAX_EXAMPLES = 100;

export function loadLearningExamples(): LearningExample[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is LearningExample =>
      Boolean(item && typeof item.id === 'string' &&
        typeof item.prompt === 'string' &&
        typeof item.problem === 'string' &&
        typeof item.expected === 'string' &&
        typeof item.createdAt === 'number' &&
        typeof item.category === 'string')
    ).slice(0, MAX_EXAMPLES);
  } catch {
    return [];
  }
}

export function saveLearningExample(
  input: Omit<LearningExample, 'id' | 'createdAt'>
): LearningExample[] {
  const examples = loadLearningExamples();
  const next: LearningExample = {
    ...input,
    id: `learn_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: Date.now(),
  };
  const updated = [next, ...examples].slice(0, MAX_EXAMPLES);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Private browsing or storage limits must never block video creation.
  }
  return updated;
}

export function clearLearningExamples(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore unavailable browser storage.
  }
}

export function exportLearningExamples(examples: LearningExample[]): string {
  return JSON.stringify({
    format: 'motionframe-learning-v1',
    exportedAt: new Date().toISOString(),
    examples,
  }, null, 2);
}


/**
 * Returns short, prompt-relevant corrections recorded by the user.
 * Matching is deliberately conservative: only examples sharing meaningful
 * words with the new prompt are considered, and at most three are returned.
 */
export function buildLearningGuidance(prompt: string): string {
  const examples = loadLearningExamples();
  const normalize = (value: string) =>
    value.toLocaleLowerCase().normalize('NFC')
      .replace(/[^\\p{L}\\p{N}]+/gu, ' ')
      .split(/\\s+/)
      .filter((word) => word.length >= 3);

  const promptWords = new Set(normalize(prompt));
  if (promptWords.size === 0 || examples.length === 0) return '';

  const ranked = examples.map((example) => {
    const exampleWords = normalize(example.prompt);
    const shared = new Set(exampleWords.filter((word) => promptWords.has(word)));
    const score = shared.size / Math.max(1, Math.min(promptWords.size, new Set(exampleWords).size));
    return { example, score, shared: shared.size };
  }).filter((item) => item.shared >= 2 && item.score >= 0.25)
    .sort((a, b) => b.score - a.score || b.example.createdAt - a.example.createdAt)
    .slice(0, 3);

  if (ranked.length === 0) return '';
  const lines = ranked.map(({ example }) =>
    '- ' + example.category.replace(/-/g, ' ') +
    ': avoid "' + example.problem.slice(0, 180) +
    '"; expected visual result: "' + example.expected.slice(0, 220) + '".'
  );
  return 'User-approved visual correction guidance from similar past prompts:\\n' + lines.join('\\n');
}
