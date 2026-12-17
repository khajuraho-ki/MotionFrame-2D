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
