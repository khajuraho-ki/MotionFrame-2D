import assert from 'node:assert/strict';
import { buildLocalScenePrompt, parseLocalScenePlan } from '../src/engine/localSceneAI';

const plan = parseLocalScenePlan(JSON.stringify({
  actors: ['farmer', 'tractor driver', '   ', 12, '<script>'],
  actions: ['ploughs the field'],
  objects: ['tractor', 'furrows'],
  environment: 'green farm field',
  sequence: ['tractor moves forward', 'soil turns into furrows'],
  composition: 'farmer seated on tractor',
}));
assert.ok(plan, 'Valid AI JSON should produce a scene plan');
assert.deepEqual(plan.actors, ['farmer', 'tractor driver', 'script']);
const deduplicated = parseLocalScenePlan(JSON.stringify({ actors: ['Farmer', ' farmer ', 'TRACTOR DRIVER', 'tractor-driver'] }));
assert.deepEqual(deduplicated?.actors, ['Farmer', 'TRACTOR DRIVER'], 'AI scene plans should remove repeated entities even when capitalization or punctuation differs');
assert.deepEqual(plan.actions, ['ploughs the field']);
assert.deepEqual(plan.objects, ['tractor', 'furrows']);
assert.equal(plan.environment, 'green farm field');
const prompt = buildLocalScenePrompt(plan);
assert.ok(prompt.includes('Characters that must be visible: farmer, tractor driver'));
assert.ok(prompt.includes('Required actions: ploughs the field'));
assert.ok(prompt.includes('Required visible objects: tractor, furrows'));
assert.ok(prompt.includes('green farm field'));

assert.equal(parseLocalScenePlan('not json'), null, 'Invalid model output should safely fall back');
assert.equal(parseLocalScenePlan('{"actors":[],"actions":[],"objects":[],"environment":""}'), null,
  'Empty model output should safely fall back');
assert.equal(parseLocalScenePlan(JSON.stringify({ actors: ['x'.repeat(500)] }))?.actors[0].length, 100,
  'Long model fields should be bounded');
assert.equal(parseLocalScenePlan(JSON.stringify({ actors: ['a\u0000b'] }))?.actors[0], 'a b',
  'Control characters should be removed');
const sanitizedEnvironment = parseLocalScenePlan(JSON.stringify({ environment: 'clean\u0000 <lab>   room', composition: 'wide\u0001 shot' }));
assert.equal(sanitizedEnvironment?.environment, 'clean lab room', 'Environment text should remove control characters and markup brackets');
assert.equal(sanitizedEnvironment?.composition, 'wide shot', 'Composition text should remove control characters');
console.log('Passed local AI scene-plan parsing and sanitization tests.');
