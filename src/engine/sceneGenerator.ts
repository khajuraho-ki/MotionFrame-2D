import type { AnimationScene, AspectRatio, SceneLayer } from '../types/animation';
import { generateSceneFromPrompt as generateBaseScene } from './promptParser';
import { addLexiconEntities, applyVerbVocabulary } from './lexicon/resolver';
import { findWord, normalizeText } from './lexicon/text';

export { applyMotionPromptToScene } from './promptParser';

/** Motion words the base parser already handles well; the richer verb lexicon stays out of their way. */
const BASE_MOTION_WORDS = [
  'walk', 'run', 'jump', 'fly', 'float', 'dance', 'swim', 'drive', 'wave', 'spin', 'chal', 'chalta', 'chalti',
  'bhag', 'bhaag', 'daud', 'kud', 'ud', 'udta', 'udti', 'nach', 'naach', 'चलता', 'चलती', 'भागता', 'भागती', 'दौड़', 'कूद', 'उड़',
];


function scenarioProp(
  id: string,
  name: string,
  x: number,
  y: number,
  size: number,
  shapes: NonNullable<SceneLayer['props']['customShapes']>,
  zIndex: number,
  motion: SceneLayer['motionBehavior']['idleAction'] = 'none',
): SceneLayer {
  return {
    id, name, kind: 'custom_shape', visible: true, zIndex, size, flipX: false,
    props: { primaryColor: '#CBD5E1', customShapes: shapes },
    keyframes: [
      { time: 0, x, y, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
      { time: 1, x, y, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
    ],
    motionBehavior: { idleAction: motion, actionSpeed: 0.9, actionAmplitude: 0.35, trailEffect: 'none', squashStretch: false },
  };
}

/** Adds a small number of coherent scene-specific relationships after entity matching. */
function composeKnownScenario(scene: AnimationScene, prompt: string): AnimationScene {
  const t = normalizeText(prompt);
  const layers = [...scene.layers];
  const has = (...words: string[]) => findWord(t, words) >= 0;
  const moveLayer = (name: string, x: number, y: number, zIndex: number, pose?: 'standing' | 'sitting') => {
    const i = layers.findIndex((layer) => layer.name.toLowerCase() === name.toLowerCase());
    if (i < 0) return;
    const layer = layers[i];
    layers[i] = {
      ...layer, zIndex,
      ...(pose && layer.kind === 'character_human' ? { props: { ...layer.props, pose } } : {}),
      keyframes: [
        { ...layer.keyframes[0], time: 0, x, y, opacity: 1 },
        { ...layer.keyframes[layer.keyframes.length - 1], time: 1, x, y, opacity: 1 },
      ],
    };
  };

  // Tractor + farmer must form one readable ploughing scene, not two unrelated stickers.
  if (has('farmer', 'kisan', 'kisaan', 'किसान', 'कृषक') && has('tractor', 'ट्रैक्टर') &&
      has('plough', 'ploughing', 'plowing', 'jot', 'जोत', 'जुताई', 'खेत')) {
    scene.environment = {
      ...scene.environment, groundStyle: 'grass', groundColor: '#166534', groundAccent: '#65A30D',
      skyTop: '#38BDF8', skyBottom: '#BAE6FD', celestialType: 'sun', atmosphere: 'none', atmosphereIntensity: 0.2,
    };
    moveLayer('Tractor', 68, 77, 6);
    moveLayer('Farmer', 67, 62, 8, 'sitting');
    layers.push(scenarioProp('farm_ploughed_rows', 'Fresh Ploughed Field Furrows', 39, 87, 56, [
      ...[0, 1, 2, 3, 4].map((n) => ({ shape: 'rect' as const, cx: 0, cy: -34 + n * 15, w: 100, h: 2, fill: n % 2 ? '#A16207' : '#854D0E' })),
      { shape: 'rect', cx: 0, cy: 43, w: 100, h: 8, fill: '#65A30D' },
    ], 3));
  }

  // A scientist building a robot needs a visible work surface and two distinct actors.
  const hasScientist = layers.some((layer) => layer.name.toLowerCase() === 'scientist') ||
    has('scientist', 'vaigyanik', 'वैज्ञानिक', 'researcher');
  const hasRobot = has('robot', 'रोबोट');
  const isBuildingRobot = /build|building|make|making|bana|बना|निर्माण|तैयार|assemble|assembly/i.test(t);
  if (hasScientist && hasRobot && isBuildingRobot) {
    scene.environment = {
      ...scene.environment, groundStyle: 'floor', groundColor: '#CBD5E1', groundAccent: '#94A3B8',
      skyTop: '#DBEAFE', skyBottom: '#F8FAFC', celestialType: 'none', atmosphere: 'none', atmosphereIntensity: 0,
    };
    moveLayer('Scientist', 27, 69, 8);
    // The robot is explicitly constructed here: it must not depend on a separate lexicon match.
    if (!layers.some((layer) => layer.name === 'Robot')) {
      layers.push(scenarioProp('built_robot_character', 'Robot', 72, 59, 23, [
        { shape: 'rect', cx: 0, cy: 8, w: 52, h: 48, rx: 7, fill: '#94A3B8', stroke: '#334155', strokeWidth: 3 },
        { shape: 'rect', cx: 0, cy: -30, w: 44, h: 34, rx: 7, fill: '#CBD5E1', stroke: '#334155', strokeWidth: 3 },
        { shape: 'circle', cx: -11, cy: -31, r: 4, fill: '#22D3EE' },
        { shape: 'circle', cx: 11, cy: -31, r: 4, fill: '#22D3EE' },
        { shape: 'rect', cx: 0, cy: -8, w: 15, h: 5, fill: '#334155' },
        { shape: 'rect', cx: -34, cy: 8, w: 13, h: 34, rx: 5, fill: '#64748B', stroke: '#334155', strokeWidth: 2 },
        { shape: 'rect', cx: 34, cy: 8, w: 13, h: 34, rx: 5, fill: '#64748B', stroke: '#334155', strokeWidth: 2 },
        { shape: 'rect', cx: -13, cy: 42, w: 12, h: 26, fill: '#475569' },
        { shape: 'rect', cx: 13, cy: 42, w: 12, h: 26, fill: '#475569' },
      ], 9, 'pulse'));
    }
    layers.push(scenarioProp('robot_build_workbench', 'Robot Assembly Workbench', 54, 78, 54, [
      { shape: 'rect', cx: 0, cy: -8, w: 100, h: 13, fill: '#475569', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'rect', cx: -37, cy: 20, w: 8, h: 45, fill: '#64748B' },
      { shape: 'rect', cx: 37, cy: 20, w: 8, h: 45, fill: '#64748B' },
      { shape: 'rect', cx: 0, cy: -20, w: 28, h: 9, fill: '#22D3EE', stroke: '#0E7490', strokeWidth: 1 },
      { shape: 'circle', cx: -29, cy: -21, r: 4, fill: '#F59E0B' },
      { shape: 'circle', cx: 30, cy: -21, r: 4, fill: '#22C55E' },
    ], 5));
    layers.push(scenarioProp('robot_build_tool_arm', 'Robot Assembly Tool Arm', 55, 48, 19, [
      { shape: 'rect', cx: 0, cy: 0, w: 12, h: 58, fill: '#64748B', stroke: '#334155', strokeWidth: 2 },
      { shape: 'circle', cx: 0, cy: -25, r: 9, fill: '#F59E0B', stroke: '#92400E', strokeWidth: 2 },
      { shape: 'rect', cx: 12, cy: -34, w: 34, h: 8, fill: '#94A3B8', stroke: '#475569', strokeWidth: 2 },
    ], 7, 'sway'));
  }

  // Moon landing: include the planted flag as a separate, unmistakable prop.
  if (has('astronaut', 'spaceman', 'अंतरिक्ष यात्री', 'अंतरिक्षयात्री') &&
      has('moon', 'चाँद', 'चांद', 'चंद्रमा') && has('flag', 'झंडा', 'ध्वज')) {
    scene.environment = { ...scene.environment, groundStyle: 'space', groundColor: '#64748B', groundAccent: '#94A3B8' };
    moveLayer('Astronaut', 38, 62, 8);
    layers.push(scenarioProp('moon_planted_flag', 'Planted Mission Flag', 76, 66, 19, [
      { shape: 'rect', cx: -28, cy: 0, w: 4, h: 100, fill: '#CBD5E1' },
      { shape: 'rect', cx: 0, cy: -34, w: 58, h: 30, fill: '#F97316', stroke: '#CBD5E1', strokeWidth: 1 },
      { shape: 'rect', cx: 0, cy: -24, w: 58, h: 10, fill: '#F8FAFC' },
      { shape: 'rect', cx: 0, cy: -14, w: 58, h: 10, fill: '#16A34A' },
      { shape: 'circle', cx: 0, cy: -24, r: 4, fill: '#1D4ED8' },
    ], 7));
  }

  // Eiffel Tower fantasy flight: the landmark stays grounded while both characters fly above it.
  if (has('eiffel tower', 'tour eiffel', 'एफिल टावर', 'एफ़िल टावर', 'एफिल टॉवर', 'एफ़िल टॉवर') &&
      has('superhero', 'super hero', 'superman', 'superwoman', 'सुपरहीरो', 'सुपर हीरो') &&
      has('dragon', 'ड्रैगन', 'अजगर')) {
    scene.environment = { ...scene.environment, groundStyle: 'city', groundColor: '#334155', groundAccent: '#475569',
      skyTop: '#0EA5E9', skyBottom: '#BAE6FD', celestialType: 'sun', atmosphere: 'sparkles', atmosphereIntensity: 0.35 };
    moveLayer('Eiffel Tower', 50, 76, 4);
    moveLayer('Superhero', 34, 28, 10);
    moveLayer('Dragon', 72, 23, 11);
    for (const name of ['Superhero', 'Dragon']) {
      const i = layers.findIndex((layer) => layer.name === name);
      if (i >= 0) layers[i] = { ...layers[i], motionBehavior: { ...layers[i].motionBehavior, idleAction: 'fly', trailEffect: 'sparkles', actionSpeed: 1.1 } };
    }
  }

  // Give two explicitly related actors coordinated movement instead of
  // leaving them as independent stickers. Keep this conservative: only run
  // when the prompt clearly describes an interaction between two actors.
  const actorMentionIndex = (layer: SceneLayer) => {
    const names = [layer.name, layer.props.species, layer.props.style]
      .filter((value): value is string => Boolean(value))
      .map((value) => findWord(t, [value.toLowerCase()]))
      .filter((index) => index >= 0);
    return names.length ? Math.min(...names) : Number.MAX_SAFE_INTEGER;
  };
  const actors = layers
    .filter((layer) => ['character_human', 'animal', 'robot', 'ghost'].includes(layer.kind))
    .sort((a, b) => actorMentionIndex(a) - actorMentionIndex(b) || a.keyframes[0].x - b.keyframes[0].x);
  const hasInteraction = (...words: string[]) => has(...words);
  const setActorMotion = (layer: SceneLayer, frames: SceneLayer['keyframes'], action: SceneLayer['motionBehavior']['idleAction']) => {
    const index = layers.findIndex((item) => item.id === layer.id);
    if (index < 0) return;
    layers[index] = {
      ...layers[index],
      keyframes: frames,
      motionBehavior: {
        ...layers[index].motionBehavior,
        idleAction: action,
        actionSpeed: 1.15,
        actionAmplitude: 0.45,
      },
    };
  };

  if (actors.length >= 2 && hasInteraction('chase', 'chases', 'chasing', 'pursue', 'pursues', 'पीछा', 'पीछे पड़', 'दौड़ाता', 'दौड़ाती')) {
    const pursuer = actors[0];
    const target = actors[1];
    const p0 = pursuer.keyframes[0];
    const t0 = target.keyframes[0];
    const pStart = Math.max(8, Math.min(p0.x, t0.x) - 16);
    const tStart = Math.min(88, Math.max(p0.x, t0.x) + 16);
    setActorMotion(pursuer, [
      { ...p0, time: 0, x: pStart, y: p0.y, opacity: 1, easing: 'easeIn' },
      { ...p0, time: 0.52, x: (pStart + tStart) / 2 + 7, y: p0.y, opacity: 1, easing: 'easeInOut' },
      { ...p0, time: 1, x: Math.min(92, tStart - 5), y: p0.y, opacity: 1, easing: 'easeOut' },
    ], 'run');
    setActorMotion(target, [
      { ...t0, time: 0, x: tStart, y: t0.y, opacity: 1, easing: 'easeOut' },
      { ...t0, time: 0.52, x: Math.min(94, tStart + 9), y: t0.y, opacity: 1, easing: 'easeInOut' },
      { ...t0, time: 1, x: Math.min(96, tStart + 15), y: t0.y, opacity: 1, easing: 'easeIn' },
    ], 'run');
  } else if (actors.length >= 2 && hasInteraction('greet', 'greets', 'greeting', 'hello', 'namaste', 'नमस्ते', 'अभिवादन', 'मिलता है', 'मिलती है', 'meet', 'meets', 'meetup')) {
    const left = actors[0];
    const right = actors[1];
    const leftStart = left.keyframes[0];
    const rightStart = right.keyframes[0];
    const leftY = leftStart.y;
    const rightY = rightStart.y;
    setActorMotion(left, [
      { ...leftStart, time: 0, x: 25, y: leftY, opacity: 1, easing: 'easeInOut' },
      { ...leftStart, time: 0.62, x: 43, y: leftY, opacity: 1, easing: 'easeOut' },
      { ...leftStart, time: 1, x: 43, y: leftY, opacity: 1, easing: 'linear' },
    ], 'wave');
    setActorMotion(right, [
      { ...rightStart, time: 0, x: 75, y: rightY, opacity: 1, easing: 'easeInOut' },
      { ...rightStart, time: 0.62, x: 57, y: rightY, opacity: 1, easing: 'easeOut' },
      { ...rightStart, time: 1, x: 57, y: rightY, opacity: 1, easing: 'linear' },
    ], 'wave');
  } else if (actors.length >= 2 && hasInteraction('approach', 'approaches', 'comes to', 'come to', 'walks up to', 'पास आता', 'पास आती', 'पास जाता', 'पास जाती', 'करीब आता', 'करीब आती')) {
    const left = actors[0];
    const right = actors[1];
    const leftStart = left.keyframes[0];
    const rightStart = right.keyframes[0];
    setActorMotion(left, [
      { ...leftStart, time: 0, x: leftStart.x, opacity: 1, easing: 'easeInOut' },
      { ...leftStart, time: 1, x: 43, opacity: 1, easing: 'easeOut' },
    ], 'walk');
    setActorMotion(right, [
      { ...rightStart, time: 0, x: rightStart.x, opacity: 1, easing: 'easeInOut' },
      { ...rightStart, time: 1, x: 57, opacity: 1, easing: 'easeOut' },
    ], 'none');
  }

  return { ...scene, layers, updatedAt: Date.now() };
}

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
  // Only the user's actual prompt may create extra entities or trigger actions.
  // Research snippets and correction guidance are context, not scene objects.
  const withEntities = composeKnownScenario(addLexiconEntities(scene, prompt), prompt);
  const baseMoves = findWord(normalizeText(prompt), BASE_MOTION_WORDS) >= 0;
  return baseMoves ? withEntities : applyVerbVocabulary(withEntities, prompt);
}
