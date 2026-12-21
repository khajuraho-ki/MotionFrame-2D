import type { AnimationScene } from '../types/animation';

type KnowledgeEffect = 'visible-actors' | 'safe-stage' | 'smooth-easing';
export interface KnowledgeRule {
  id: string;
  title: string;
  tags: string[];
  guidance: string;
  effects: KnowledgeEffect[];
}
export interface KnowledgePack {
  version: number;
  updatedAt: string;
  description: string;
  sources: Array<{ title: string; url: string; note: string }>;
  rules: KnowledgeRule[];
}
interface CachedPack { savedAt: number; pack: KnowledgePack }

const CACHE_KEY = 'motionframe_animation_knowledge_v1';
const CACHE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const KNOWLEDGE_URL = `${import.meta.env.BASE_URL}knowledge/animation-knowledge.json`;

function isKnowledgePack(value: unknown): value is KnowledgePack {
  if (!value || typeof value !== 'object') return false;
  const pack = value as Partial<KnowledgePack>;
  return pack.version === 1 && Array.isArray(pack.rules) &&
    pack.rules.every((rule) => Boolean(rule && typeof rule.id === 'string' &&
      typeof rule.title === 'string' && Array.isArray(rule.tags) &&
      typeof rule.guidance === 'string' && Array.isArray(rule.effects)));
}

function readCache(): CachedPack | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return null;
    const cached = value as CachedPack;
    return typeof cached.savedAt === 'number' && isKnowledgePack(cached.pack) ? cached : null;
  } catch { return null; }
}

function writeCache(pack: KnowledgePack): void {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), pack })); }
  catch { /* Storage is optional; never block scene generation. */ }
}

export async function loadAnimationKnowledge(): Promise<KnowledgePack | null> {
  const cached = readCache();
  try {
    const response = await fetch(KNOWLEDGE_URL, { cache: 'no-cache', signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`Knowledge update failed: ${response.status}`);
    const candidate: unknown = await response.json();
    if (!isKnowledgePack(candidate)) throw new Error('Invalid animation knowledge pack');
    writeCache(candidate);
    return candidate;
  } catch {
    return cached && Date.now() - cached.savedAt < CACHE_MAX_AGE ? cached.pack : cached?.pack ?? null;
  }
}

function normalize(value: string): string {
  return value.normalize('NFC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function selectAnimationKnowledge(prompt: string, pack: KnowledgePack | null): KnowledgeRule[] {
  if (!pack) return [];
  const normalizedPrompt = normalize(prompt);
  if (!normalizedPrompt) return [];
  return pack.rules.filter((rule) =>
    rule.tags.some((tag) => {
      const term = normalize(tag);
      return term.length > 0 && (` ${normalizedPrompt} `).includes(` ${term} `);
    })
  ).slice(0, 4);
}

export function buildAnimationKnowledgeGuidance(prompt: string, pack: KnowledgePack | null): string {
  return selectAnimationKnowledge(prompt, pack).map((rule) => rule.guidance).join(' ');
}

export function applyAnimationKnowledge(
  scene: AnimationScene,
  prompt: string,
  pack: KnowledgePack | null
): AnimationScene {
  const effects = new Set(selectAnimationKnowledge(prompt, pack).flatMap((rule) => rule.effects));
  if (effects.size === 0) return scene;

  const actorKinds = new Set(['character_human', 'animal', 'robot']);
  const layers = scene.layers.map((layer) => {
    if (!actorKinds.has(layer.kind)) return layer;
    const keyframes = layer.keyframes.map((frame) => ({
      ...frame,
      ...(effects.has('safe-stage') ? {
        x: Math.max(5, Math.min(95, frame.x)),
        y: Math.max(8, Math.min(90, frame.y)),
      } : {}),
    }));
    const shouldEase = effects.has('smooth-easing') &&
      layer.motionBehavior.idleAction !== 'none' && keyframes.length > 1;
    const easedKeyframes = shouldEase ? keyframes.map((frame, index) => ({
      ...frame,
      easing: frame.easing === 'linear' && (index === 0 || index === keyframes.length - 1)
        ? 'easeInOut' as const
        : frame.easing,
    })) : keyframes;
    return {
      ...layer,
      ...(effects.has('visible-actors') ? { visible: true } : {}),
      keyframes: easedKeyframes,
    };
  });
  return { ...scene, layers, updatedAt: Date.now() };
}
