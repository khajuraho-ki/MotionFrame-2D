import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';

const path = new URL('../knowledge/animation-knowledge.json', import.meta.url);
const pack = JSON.parse(readFileSync(path, 'utf8'));
const allowedEffects = new Set(['visible-actors', 'safe-stage', 'smooth-easing']);

assert.equal(pack.version, 1, 'Knowledge pack version must be 1');
assert.ok(Array.isArray(pack.sources) && pack.sources.length > 0, 'At least one source is required');
assert.ok(Array.isArray(pack.rules) && pack.rules.length > 0, 'At least one rule is required');
for (const source of pack.sources) {
  assert.ok(source.title && source.note, 'Every source needs a title and note');
  assert.equal(new URL(source.url).protocol, 'https:', 'Sources must use HTTPS');
}
const ids = new Set();
for (const rule of pack.rules) {
  assert.ok(rule.id && !ids.has(rule.id), `Missing or duplicate rule id: ${rule.id}`);
  ids.add(rule.id);
  assert.ok(rule.title && rule.guidance, `Rule ${rule.id} needs title and guidance`);
  assert.ok(Array.isArray(rule.tags) && rule.tags.length > 0, `Rule ${rule.id} needs tags`);
  assert.ok(Array.isArray(rule.effects), `Rule ${rule.id} needs effects array`);
  for (const effect of rule.effects) {
    assert.ok(allowedEffects.has(effect), `Unknown effect "${effect}" in rule ${rule.id}`);
  }
}
console.log(`Validated ${pack.rules.length} animation knowledge rules and ${pack.sources.length} sources.`);
