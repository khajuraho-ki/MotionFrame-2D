import type { AnimationScene, AspectRatio } from '../types/animation';
import { generateSceneFromPrompt as generateBaseScene } from './promptParser';
import { addLexiconEntities, applyVerbVocabulary } from './lexicon/resolver';
import { findWord, normalizeText } from './lexicon/text';

export { applyMotionPromptToScene } from './promptParser';

/** Motion words the base parser already handles well; the richer verb lexicon stays out of their way. */
const BASE_MOTION_WORDS = [
  'walk', 'run', 'jump', 'fly', 'float', 'dance', 'swim', 'drive', 'wave', 'spin', 'chal', 'chalta', 'chalti',
  'bhag', 'bhaag', 'daud', 'kud', 'ud', 'udta', 'udti', 'nach', 'naach', 'चलता', 'चलती', 'भागता', 'भागती', 'दौड़', 'कूद', 'उड़',
];

/**
 * Scene generation = base rule-based parser + the world lexicon
 * (extra props, animals, professions, verbs, environment hints).
 */
export function generateSceneFromPrompt(
  prompt: string,
  aspectRatio: AspectRatio,
  duration: number,
  learningGuidance = ''
): AnimationScene {
  const scene = generateBaseScene(prompt, aspectRatio, duration, learningGuidance);
  const text = `${prompt} ${learningGuidance}`;
  const withEntities = addLexiconEntities(scene, text);
  const baseMoves = findWord(normalizeText(text), BASE_MOTION_WORDS) >= 0;
  return baseMoves ? withEntities : applyVerbVocabulary(withEntities, text);
}
