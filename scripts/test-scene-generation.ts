import assert from 'node:assert/strict';
import { generateSceneFromPrompt } from '../src/engine/promptParser';
import { validateAndRepairScene } from '../src/engine/sceneValidator';
import type { AnimationScene, SceneLayer } from '../src/types/animation';

const prompts = [
  'एक लड़का पार्क के बड़े पेड़ के पास चलता है और बंदर डरकर भाग जाता है',
  'A boy runs and jumps in a park',
  'एक बच्चा बारिश में छाता लेकर चलता है',
];

for (const prompt of prompts) {
  const scene = generateSceneFromPrompt(prompt, '16:9', 8);
  assert.ok(scene.layers.length > 0, `Scene has no layers for prompt: ${prompt}`);
  assert.ok(scene.layers.some((layer) => layer.visible), `No visible layer for prompt: ${prompt}`);
  for (const layer of scene.layers) {
    assert.ok(layer.id && layer.name, `Layer identity missing for prompt: ${prompt}`);
    assert.ok(Array.isArray(layer.keyframes) && layer.keyframes.length >= 2,
      `Layer needs at least two keyframes: ${layer.name}`);
    for (const frame of layer.keyframes) {
      assert.ok(Number.isFinite(frame.time) && frame.time >= 0 && frame.time <= 1,
        `Invalid keyframe time in ${layer.name}`);
      assert.ok(Number.isFinite(frame.x) && Number.isFinite(frame.y),
        `Invalid keyframe position in ${layer.name}`);
      assert.ok(Number.isFinite(frame.scale) && Number.isFinite(frame.opacity),
        `Invalid keyframe scale/opacity in ${layer.name}`);
    }
  }
}

const hindiMultiActor = generateSceneFromPrompt('एक लड़का पेड़ के पास है, चिड़िया ऊपरी डाली पर बैठी है और खरगोश पास में है', '16:9', 8);
const hindiActors = hindiMultiActor.layers.filter((layer) =>
  ['character_human', 'animal'].includes(layer.kind));
assert.ok(hindiActors.some((layer) => layer.name === 'Boy'), 'Hindi लड़का should create a Boy layer');
assert.ok(hindiActors.some((layer) => layer.props.species === 'bird'), 'Hindi चिड़िया should create a bird layer');
assert.ok(hindiActors.some((layer) => layer.props.species === 'rabbit'), 'Hindi खरगोश should create a rabbit layer');

const base = generateSceneFromPrompt('A boy walks in a park', '16:9', 8);
const actorIndex = base.layers.findIndex((layer) =>
  ['character_human', 'animal', 'robot'].includes(layer.kind));
assert.ok(actorIndex >= 0, 'Actor prompt should produce a character layer');

const damaged = structuredClone(base) as AnimationScene;
const damagedActor = damaged.layers[actorIndex] as SceneLayer;
damagedActor.keyframes = [
  { time: Number.NaN, x: Number.NaN, y: 140, scale: Number.NaN, rotation: 0, opacity: 2, easing: 'invalid' as never },
];
const repaired = validateAndRepairScene(damaged);
const repairedActor = repaired.layers[actorIndex];
assert.ok(repairedActor.keyframes.length >= 2, 'Validator should repair a one-frame timeline');
for (const frame of repairedActor.keyframes) {
  assert.ok(Number.isFinite(frame.time) && frame.time >= 0 && frame.time <= 1);
  assert.ok(Number.isFinite(frame.x) && Number.isFinite(frame.y));
  assert.ok(Number.isFinite(frame.scale) && frame.scale >= 0.05 && frame.scale <= 8);
  assert.ok(frame.opacity >= 0 && frame.opacity <= 1);
  assert.ok(['linear', 'easeInOut', 'easeOut', 'easeIn', 'spring'].includes(frame.easing));
}

// Off-canvas positions are intentional for entrances/exits and must not be clamped.
const exitScene = structuredClone(base) as AnimationScene;
const exitActor = exitScene.layers[actorIndex];
exitActor.keyframes[0].x = -12;
const exitRepaired = validateAndRepairScene(exitScene);
assert.equal(exitRepaired.layers[actorIndex].keyframes[0].x, -12);

console.log(`Passed scene-generation and repair tests for ${prompts.length} Hindi/English prompts.`);
