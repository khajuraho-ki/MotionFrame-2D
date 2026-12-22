import assert from 'node:assert/strict';
import { generateSceneFromPrompt } from '../src/engine/sceneGenerator';
import { validateAndRepairScene } from '../src/engine/sceneValidator';
import type { AnimationScene } from '../src/types/animation';

// Smoke-test the public scene generator against prompts that the current lexicon supports.
const prompts = [
  'A boy walks in a park',
  'a giraffe walks in a park',
  'एक जिराफ़ पेड़ के पास है',
  'एक सिक्योरिटी गार्ड मुख्य गेट पर खड़ा है',
  'a girl catches a ball',
];

for (const prompt of prompts) {
  const scene = generateSceneFromPrompt(prompt, '16:9', 8);
  assert.ok(scene.layers.length > 0, `Scene has no layers for: ${prompt}`);
  assert.ok(scene.layers.some((layer) => layer.visible), `No visible layer for: ${prompt}`);
  for (const layer of scene.layers) {
    assert.ok(layer.id && layer.name, `Layer identity missing for: ${prompt}`);
    assert.ok(Array.isArray(layer.keyframes) && layer.keyframes.length >= 2,
      `Layer ${layer.name} needs at least two keyframes`);
    for (const frame of layer.keyframes) {
      assert.ok(Number.isFinite(frame.time) && frame.time >= 0 && frame.time <= 1);
      assert.ok(Number.isFinite(frame.x) && Number.isFinite(frame.y));
      assert.ok(Number.isFinite(frame.scale) && frame.scale >= 0);
      assert.ok(frame.opacity >= 0 && frame.opacity <= 1);
    }
  }
}

// The validator must repair malformed keyframes instead of allowing broken exports.
const base = generateSceneFromPrompt('A boy walks in a park', '16:9', 8);
const damaged = structuredClone(base) as AnimationScene;
const actor = damaged.layers.find((layer) => layer.kind === 'character_human');
assert.ok(actor, 'Boy prompt should produce a human character');
actor.keyframes = [
  { time: Number.NaN, x: Number.NaN, y: 140, scale: Number.NaN, rotation: 0, opacity: 2, easing: 'invalid' as never },
];
const repaired = validateAndRepairScene(damaged);
const repairedActor = repaired.layers.find((layer) => layer.id === actor.id);
assert.ok(repairedActor && repairedActor.keyframes.length >= 2,
  'Validator should repair a one-frame timeline');
for (const frame of repairedActor!.keyframes) {
  assert.ok(Number.isFinite(frame.time) && frame.time >= 0 && frame.time <= 1);
  assert.ok(Number.isFinite(frame.x) && Number.isFinite(frame.y));
  assert.ok(Number.isFinite(frame.scale) && frame.scale >= 0.05 && frame.scale <= 8);
  assert.ok(frame.opacity >= 0 && frame.opacity <= 1);
}

console.log(`Scene generation smoke tests passed (${prompts.length} prompts + validator repair).`);
