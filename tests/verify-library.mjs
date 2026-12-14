// Full-library validation: all 6 cartridges against the receiving-system contract.
import assert from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';
import { applyKinematics } from '../src/kinematics.js';

const CATALOGUE = [
  ['story_01', '1: 三匹の子豚', ['story_01_spread_01', 'story_01_spread_02']],
  ['story_02', '2: 桃太郎', ['story_02_spread_01', 'story_02_spread_02']],
  ['story_03', '3: 金太郎', ['story_03_spread_01', 'story_03_spread_02']],
];
const files = readdirSync(new URL('../cartridges/', import.meta.url)).filter(f => f.endsWith('.json')).sort();
assert.deepEqual(files, CATALOGUE.flatMap(([, , ids]) => ids.map(id => id + '.json')).sort(), 'cartridge files must match catalogue exactly');
const TYPES = ['v_fold', 'parallelogram_link', 'pull_tab', 'flap'];
for (const [storyId, , ids] of CATALOGUE) ids.forEach((cid, idx) => {
  const c = JSON.parse(readFileSync(new URL(`../cartridges/${cid}.json`, import.meta.url)));
  assert.equal(c.schemaVersion, '1.2.0'); assert.equal(c.cartridgeId, cid);
  assert.equal(c.meta.storyId, storyId); assert.equal(c.meta.spreadIndex, idx);
  assert.ok(c.meta.defaultSpreadT > 0 && c.meta.defaultSpreadT <= 1);
  assert.equal(c.gimmicks.length, 4);
  assert.deepEqual(c.gimmicks.map(g => g.type).sort(), [...TYPES].sort(), `${cid}: one of each gimmick type`);
  const idsSeen = new Set();
  for (const g of c.gimmicks) {
    assert.ok(!idsSeen.has(g.id)); idsSeen.add(g.id);
    assert.ok(c.camera.focusPresets[g.interactive.focusPreset], `${cid}/${g.id}: focusPreset resolves`);
    assert.ok(g.range[0] >= 0 && g.range[1] <= 1 && g.range[0] < g.range[1], `${cid}/${g.id}: range in [0,1]`);
    if (g.type === 'flap') assert.ok(['top', 'bottom', 'left', 'right'].includes(g.params.hingeEdge));
  }
  // deterministic across the whole library, and t=0 differs from t=1
  assert.deepEqual(applyKinematics(c, 0.5, {}), applyKinematics(c, 0.5, {}));
  assert.notDeepEqual(applyKinematics(c, 0, {}), applyKinematics(c, 1, {}));
});
console.log('verify-library.mjs: 3 stories x 2 spreads, all contract checks passed');
