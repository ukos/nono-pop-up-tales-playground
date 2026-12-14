// Full-library validation against the delivered library definition (tests/fixtures/stories-v2.json = prototype v2 stories.json).
import assert from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';
import { applyKinematics } from '../src/kinematics.js';

const lib = JSON.parse(readFileSync(new URL('../tests/fixtures/stories-v2.json', import.meta.url)));
const expectedIds = Object.values(lib.spreads).map(c => c.cartridgeId).sort();
const files = readdirSync(new URL('../cartridges/', import.meta.url)).filter(f => f.endsWith('.json')).sort();
assert.deepEqual(files, expectedIds.map(id => id + '.json'), 'cartridge files must match the delivered library exactly');
const TYPES = ['flap', 'parallelogram_link', 'pull_tab', 'v_fold'];
let count = 0;
for (const story of lib.stories) for (let idx = 0; idx < story.spreadCount; idx++) {
  const delivered = lib.spreads[`${story.id}:${idx}`];
  const c = JSON.parse(readFileSync(new URL(`../cartridges/${delivered.cartridgeId}.json`, import.meta.url)));
  // data fidelity vs delivered definition (excluding our implementation-side text field)
  const { text, ...rest } = c; assert.deepEqual(rest, delivered, `${delivered.cartridgeId}: integrated data must equal delivered data`);
  assert.equal(c.meta.storyId, story.id); assert.equal(c.meta.spreadIndex, idx);
  assert.equal(c.gimmicks.length, 4);
  assert.deepEqual(c.gimmicks.map(g => g.type).sort(), [...TYPES].sort());
  for (const g of c.gimmicks) {
    assert.ok(c.camera.focusPresets[g.interactive.focusPreset], `${c.cartridgeId}/${g.id}`);
    assert.ok(g.range[0] >= 0 && g.range[1] <= 1 && g.range[0] < g.range[1]);
    if (g.type === 'flap') assert.ok(['top', 'bottom', 'left', 'right'].includes(g.params.hingeEdge));
  }
  if (c.meta.emotions) for (const v of Object.values(c.meta.emotions)) {
    assert.deepEqual(Object.keys(v).sort(), ['ambition', 'fear', 'loyalty', 'respect', 'wrath']);
    for (const x of Object.values(v)) assert.ok(x >= 0 && x <= 1);
  }
  assert.deepEqual(applyKinematics(c, 0.5, {}), applyKinematics(c, 0.5, {}));
  assert.notDeepEqual(applyKinematics(c, 0, {}), applyKinematics(c, 1, {}));
  count++;
}
assert.equal(count, 20);
console.log('verify-library.mjs: 10 stories x 2 spreads = 20 cartridges, all contract checks passed');
