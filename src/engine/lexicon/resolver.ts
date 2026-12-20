import type { AnimationScene, LayerKind, SceneEnvironment, SceneLayer } from '../../types/animation';
import { ENTITIES, VERBS, type Entity } from './entities';
import { SHAPE_RECIPES } from './shapes';
import { findWord, normalizeText } from './text';

const BACKGROUND_KINDS = new Set<LayerKind>(['cloud', 'mountain', 'title_text', 'speech_bubble', 'prop_badge']);
const SLOTS = [14, 26, 38, 50, 62, 74, 86];
const MAX_EXTRAS = 5;

export interface LexiconMatch { entity: Entity; index: number; }

/** Finds every lexicon entity mentioned in the text, ordered by first appearance. */
export function matchEntities(text: string): LexiconMatch[] {
  const t = normalizeText(text);
  const found: LexiconMatch[] = [];
  for (const entity of ENTITIES) {
    const index = findWord(t, entity.words);
    if (index >= 0) found.push({ entity, index });
  }
  return found.sort((a, b) => a.index - b.index);
}

function occupiedXs(layers: SceneLayer[]): number[] {
  return layers
    .filter((l) => !BACKGROUND_KINDS.has(l.kind))
    .map((l) => l.keyframes[0]?.x ?? 50);
}

function pickSlot(taken: number[], size: number): number {
  let best = SLOTS[0];
  let bestDist = -1;
  for (const slot of SLOTS) {
    // Wider objects need more clearance: penalise slots whose nearest neighbour is closer than the object is wide.
    const nearest = taken.length ? Math.min(...taken.map((x) => Math.abs(x - slot))) : 99;
    const d = nearest - Math.max(0, size - 12) * 0.2;
    if (d > bestDist) { bestDist = d; best = slot; }
  }
  return best;
}

function hasLayerFor(layers: SceneLayer[], entity: Entity): boolean {
  const name = entity.name.toLowerCase();
  return layers.some((l) => l.name.toLowerCase() === name || (entity.shape && l.props.customShapes === SHAPE_RECIPES[entity.shape]));
}

function makeLayer(entity: Entity, x: number, idx: number): SceneLayer {
  const y = entity.y ?? 72;
  const base: SceneLayer = {
    id: `lex_${entity.id}_${idx}_${Date.now()}`,
    name: entity.name,
    kind: entity.kind ?? 'custom_shape',
    visible: true,
    zIndex: 4 + idx,
    size: entity.size,
    flipX: Boolean(entity.facesLeft),
    props: {
      primaryColor: '#94A3B8',
      ...(entity.props ?? {}),
      ...(entity.shape ? { customShapes: SHAPE_RECIPES[entity.shape] } : {}),
    },
    keyframes: [
      { time: 0, x, y, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
      { time: 1, x, y, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
    ],
    motionBehavior: {
      idleAction: entity.action ?? 'none',
      actionSpeed: 0.9,
      actionAmplitude: 0.6,
      trailEffect: 'none',
      squashStretch: false,
    },
  };
  return base;
}

const DEFAULT_HUMAN_NAMES = new Set(['Man', 'Boy', 'Girl', 'Kid']);
const FOOD_IDS = new Set(['apple', 'banana', 'orange', 'pizza', 'burger', 'icecream', 'cakeslice']);

const ENV_PRESETS: Record<NonNullable<Entity['env']>, Partial<SceneEnvironment>> = {
  snow: { skyTop: '#1E293B', skyBottom: '#93C5FD', groundStyle: 'hills', groundColor: '#E2E8F0', groundAccent: '#CBD5E1', atmosphere: 'snow', atmosphereIntensity: 0.7 },
  desert: { skyTop: '#EA580C', skyBottom: '#FDE047', groundStyle: 'desert', groundColor: '#D97706', groundAccent: '#F59E0B', atmosphere: 'none' },
  ocean: { skyTop: '#0284C7', skyBottom: '#7DD3FC', groundStyle: 'ocean', groundColor: '#0369A1', groundAccent: '#0284C7' },
};

/** True when `layer` is a placeholder the base parser invented for a word the lexicon now understands. */
function isPlaceholderFor(layer: SceneLayer, entityWords: string[]): boolean {
  const label = normalizeText(layer.name).replace(/ building$/, '');
  const isBadge = layer.id.startsWith('topic_badge_');
  const isInvented = layer.id.startsWith('story_building_') && / building$/i.test(layer.name);
  if (!isBadge && !isInvented) return false;
  const parts = label.split(/\s+/);
  return parts.some((part) => entityWords.some((w) => normalizeText(w) === part || normalizeText(w).startsWith(part)));
}

/**
 * Adds everything the base parser did not know about: extra props/animals/professions
 * from the world lexicon. `text` is the (already lower-cased) prompt incl. guidance.
 */
export function addLexiconEntities(scene: AnimationScene, text: string): AnimationScene {
  const matches = matchEntities(text);
  if (matches.length === 0) return scene;

  let layers = [...scene.layers];
  let environment = scene.environment;
  let added = 0;

  // Words the base parser could not place become placeholders; drop those the lexicon replaces.
  const understood = matches.flatMap((m) => m.entity.words);
  layers = layers.filter((l) => !isPlaceholderFor(l, understood));
  const taken = occupiedXs(layers);

  for (const { entity } of matches) {
    if (added >= MAX_EXTRAS) break;
    if (hasLayerFor(layers, entity)) continue;
    if (FOOD_IDS.has(entity.id) && layers.some((l) => l.props.heldItem === 'food')) continue;
    if (entity.env && environment.groundStyle !== 'floor') {
      environment = { ...environment, ...ENV_PRESETS[entity.env] };
      // A leafy park tree does not belong in snow, desert or open sea.
      layers = layers.filter((l) => !l.id.startsWith('scenery_tree'));
    }

    if (entity.role === 'person') {
      const idx = layers.findIndex((l) => l.kind === 'character_human' && DEFAULT_HUMAN_NAMES.has(l.name));
      if (idx >= 0) {
        const old = layers[idx];
        layers[idx] = { ...old, name: entity.name, props: { ...old.props, ...entity.props, pose: old.props.pose } };
        continue;
      }
    }
    const x = pickSlot(taken, entity.size);
    taken.push(x);
    layers.push(makeLayer(entity, x, added));
    added += 1;
  }

  return { ...scene, environment, layers, updatedAt: Date.now() };
}

/** Applies a richer verb vocabulary to actors when the base motion parser found no action. */
export function applyVerbVocabulary(scene: AnimationScene, text: string): AnimationScene {
  const t = normalizeText(text);
  const rule = VERBS.find((v) => findWord(t, v.words) >= 0);
  if (!rule) return scene;
  const actors = new Set<LayerKind>(['character_human', 'animal', 'robot']);
  const layers = scene.layers.map((layer) => {
    if (!actors.has(layer.kind) || layer.props.pose === 'sitting' || layer.props.pose === 'sleeping') return layer;
    return {
      ...layer,
      motionBehavior: {
        ...layer.motionBehavior,
        idleAction: rule.action,
        actionSpeed: rule.speed ?? layer.motionBehavior.actionSpeed,
        actionAmplitude: rule.amplitude ?? layer.motionBehavior.actionAmplitude,
        trailEffect: rule.trail ?? layer.motionBehavior.trailEffect,
      },
    };
  });
  return { ...scene, layers, updatedAt: Date.now() };
}
