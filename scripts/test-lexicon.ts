import assert from 'node:assert/strict';
import { generateSceneFromPrompt } from '../src/engine/sceneGenerator';
import { matchEntities } from '../src/engine/lexicon/resolver';
import { normalizeText, findWord } from '../src/engine/lexicon/text';

const names = (prompt: string) => generateSceneFromPrompt(prompt, '16:9', 8).layers.map((l) => l.name);

// --- text matcher ---
assert.equal(findWord(normalizeText('एक लड़का'), ['लड़का']) >= 0, true, 'nukta spelling variants must match');
assert.equal(findWord(normalizeText('बंदरों के साथ'), ['बंदर']) >= 0, true, 'Hindi inflection suffix must match');
assert.equal(findWord(normalizeText('rainbow'), ['rain']), -1, 'Latin words must not match inside longer words');

// --- new animals, props, professions in English, Hinglish and Hindi ---
const cases: Array<[string, string]> = [
  ['a giraffe walks in a park', 'Giraffe'],
  ['ek zebra daud raha hai', 'Zebra'],
  ['एक जिराफ़ पेड़ के पास है', 'Giraffe'],
  ['a pilot is standing', 'Pilot'],
  ['एक सिक्योरिटी गार्ड मुख्य गेट पर खड़ा है', 'Security Guard'],
  ['ek dakiya chitthi lekar jata hai', 'Postman'],
  ['एक वैज्ञानिक प्रयोगशाला में है', 'Scientist'],
  ['snowman in the snow', 'Snowman'],
  ['ek tent aur ek jhoola', 'Tent'],
  ['ek ladka kaddu ke paas khada hai', 'Pumpkin'],
  ['crocodile in the river', 'Crocodile'],
];
for (const [prompt, expected] of cases) {
  assert.ok(names(prompt).includes(expected), `"${prompt}" should create "${expected}", got: ${names(prompt).join(', ')}`);
}

// --- placeholders must not appear when the lexicon understands the word ---
assert.ok(!names('pilot ek snowman ke paas khada hai').some((n) => /building$/i.test(n)), 'known words must not become fake buildings');
assert.ok(!names('a giraffe and a zebra').some((n) => n === 'GIRAFFE ZEBRA'), 'known words must not become text badges');

// --- ambiguous everyday words must NOT trigger objects ---
for (const prompt of ['usne mujhe kitab diya', 'well done my friend', 'a lot of people laugh', 'saaf uniform pehne doctor', 'a bright orange car', 'I have a good idea', 'a computer keyboard']) {
  assert.equal(matchEntities(prompt).length, 0, `"${prompt}" should not match any lexicon entity`);
}

// --- environment hints ---
const snow = generateSceneFromPrompt('a snowman', '16:9', 8);
assert.equal(snow.environment.atmosphere, 'snow', 'snowman should create a snowy scene');

// --- every scene stays valid ---
for (const [prompt] of cases) {
  const scene = generateSceneFromPrompt(prompt, '16:9', 8);
  for (const layer of scene.layers) {
    assert.ok(layer.keyframes.length >= 2, `${layer.name} needs keyframes`);
    if (layer.kind === 'custom_shape') assert.ok((layer.props.customShapes ?? []).length > 0, `${layer.name} needs shapes`);
  }
}

assert.equal(matchEntities('he will slide the window').some(({ entity }) => entity.name === 'Slide'), false, 'verb slide must not create a playground slide');
assert.equal(matchEntities('he will slide the window').some(({ entity }) => entity.name === 'Window'), true, 'explicit window noun should still be recognized');

const guardScene = generateSceneFromPrompt('एक सिक्योरिटी गार्ड मुख्य गेट पर खड़ा है', '16:9', 8);
assert.equal(guardScene.environment.groundStyle, 'city', 'security guard at a gate should use an outdoor urban environment');
const researchMustNotCreateProps = generateSceneFromPrompt('a boy walks', '16:9', 8, 'Reference: giraffe zebra pizza and piano.');
assert.ok(!researchMustNotCreateProps.layers.some((l) => ['Giraffe', 'Zebra', 'Pizza', 'Piano'].includes(l.name)), 'research snippets must not inject unrelated props into the scene');

console.log(`Lexicon tests passed (${cases.length} prompts, ${matchEntities('giraffe zebra pig').length} sample entities).`);
