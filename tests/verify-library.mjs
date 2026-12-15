// Full-library validation against the delivered library definition (tests/fixtures/stories-v2.json = prototype v2 stories.json).
import assert from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';
import { applyKinematics } from '../src/kinematics.js';

const lib = JSON.parse(readFileSync(new URL('../tests/fixtures/stories-v2.json', import.meta.url)));
const expectedIds = Object.values(lib.spreads).map(c => c.cartridgeId).sort();
const files = readdirSync(new URL('../cartridges/', import.meta.url)).filter(f => f.endsWith('.json')).sort();
for (const id of expectedIds) assert.ok(files.includes(id + '.json'), `delivered cartridge missing: ${id}`);
// User instruction 2026-12-15: every story carries 6 spreads (minimum 4, recommended 6).
// Spreads 3-6 of each story are implementation-side continuations and are validated
// structurally below (same invariants as the delivered spreads).
const TYPES = ['flap', 'parallelogram_link', 'pull_tab', 'v_fold'];
let count = 0;
for (const story of lib.stories) for (let idx = 0; idx < story.spreadCount; idx++) {
  const delivered = lib.spreads[`${story.id}:${idx}`];
  const c = JSON.parse(readFileSync(new URL(`../cartridges/${delivered.cartridgeId}.json`, import.meta.url)));
  // Data fidelity vs the delivered definition, excluding the implementation-
  // side text field AND the documented intentional divergences:
  //  - meta.defaultSpreadT: stripped before comparison; the app-side default is CLOSED (t=0) since v0.25.0 (user order, reversing v0.14.1)
  //  - parallelogram_link anchors: restaged forward/off-centre in v0.15.0
  //  - signature gimmicks (v0.16.0): the link slot of 8 spreads became a
  //    per-story signature type (type/params/anchor/prop all differ by design)
  const SIG = ['drift_split', 'jaw_open', 'wind_ignite', 'blow_wall', 'throw_arc', 'flip_turn', 'mirror_turn', 'vine_climb', 'cups_join', 'petal_fall'];
  const norm = (cart, isDelivered) => {
    const x = JSON.parse(JSON.stringify(cart)); delete x.text;
    if (x.meta) delete x.meta.defaultSpreadT;
    for (const g of x.gimmicks || []) {
      if (g.type === 'parallelogram_link') delete g.anchor;
      if (!isDelivered && SIG.includes(g.type)) { g.type = 'signature'; delete g.params; delete g.anchor; delete g.prop; }
      if (isDelivered) { /* delivered side keeps its link for the id match below */ }
    }
    return x;
  };
  const cn = norm(c, false), dn = norm(delivered, true);
  // align: a signature-swapped slot corresponds to the delivered link slot
  dn.gimmicks = dn.gimmicks.map((g, i) => {
    if (cn.gimmicks[i] && cn.gimmicks[i].type === 'signature' && g.type === 'parallelogram_link') {
      const x = { ...g, type: 'signature' }; delete x.params; delete x.anchor; delete x.prop; return x;
    }
    return g;
  });
  assert.deepEqual(cn, dn, `${delivered.cartridgeId}: integrated data must equal delivered data (outside documented divergences)`);
  assert.equal(c.meta.storyId, story.id); assert.equal(c.meta.spreadIndex, idx);
  assert.equal(c.gimmicks.length, 4);
  const typeSet = c.gimmicks.map(g => g.type).sort();
  const sigCount = typeSet.filter(t => SIG.includes(t)).length;
  assert.ok(sigCount <= 1, `${delivered.cartridgeId}: at most one signature slot per spread in this round`);
  const expectedClassic = sigCount ? TYPES.filter(t => t !== 'parallelogram_link') : TYPES;
  assert.deepEqual(typeSet.filter(t => !SIG.includes(t)), [...expectedClassic].sort(), `${delivered.cartridgeId}: non-signature slots keep the classic types`);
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
}
// --- continuation spreads (3-6 per story): structural validation ---
for (let sIdx = 1; sIdx <= 10; sIdx++) {
  const sid = `story_${String(sIdx).padStart(2, '0')}`;
  for (let n = 3; n <= 6; n++) {
    const c = JSON.parse(readFileSync(new URL(`../cartridges/${sid}_spread_${String(n).padStart(2, '0')}.json`, import.meta.url)));
    assert.equal(c.schemaVersion, '1.2.0'); assert.equal(c.meta.storyId, sid); assert.equal(c.meta.spreadIndex, n - 1);
    assert.equal(c.gimmicks.length, 4);
    // Same signature allowance as the delivered spreads (v0.16.0).
    const cTypes = c.gimmicks.map(g => g.type).sort();
    const cSig = cTypes.filter(t => ['drift_split', 'jaw_open', 'wind_ignite', 'blow_wall', 'throw_arc', 'flip_turn', 'mirror_turn', 'vine_climb', 'cups_join', 'petal_fall'].includes(t)).length;
    assert.ok(cSig <= 1, `${c.cartridgeId}: at most one signature slot per spread in this round`);
    assert.deepEqual(cTypes.filter(t => !['drift_split', 'jaw_open', 'wind_ignite', 'blow_wall', 'throw_arc', 'flip_turn', 'mirror_turn', 'vine_climb', 'cups_join', 'petal_fall'].includes(t)), [...(cSig ? TYPES.filter(t => t !== 'parallelogram_link') : TYPES)].sort(), `${c.cartridgeId}: non-signature slots keep the classic types`);
    assert.equal(new Set(c.gimmicks.map(g => g.id)).size, 4, `${c.cartridgeId}: gimmick ids unique`);
    for (const g of c.gimmicks) assert.ok(c.camera.focusPresets[g.interactive.focusPreset], `${c.cartridgeId}/${g.id}`);
    assert.ok(c.title && c.text.caption, `${c.cartridgeId}: title and caption present`);
    // Rebuilt continuations (2026-12-15): every spread is its own scene, not a clone.
    const sig = c => JSON.stringify(c.gimmicks.map(g => [g.anchor, g.prop ? g.prop.parts.map(p => p.size) : g.params]));
    const sibs = [1, 2, 3, 4, 5, 6].filter(m => m !== n).map(m => JSON.parse(readFileSync(new URL(`../cartridges/${sid}_spread_${String(m).padStart(2, '0')}.json`, import.meta.url))));
    for (const sib of sibs) assert.notEqual(sig(c), sig(sib), `${c.cartridgeId}: geometry must differ from ${sib.cartridgeId}`);
    assert.deepEqual(applyKinematics(c, 0.5, {}), applyKinematics(c, 0.5, {}));
    assert.notDeepEqual(applyKinematics(c, 0, {}), applyKinematics(c, 1, {}));
    count++;
  }
}
assert.equal(count, 40);
console.log('verify-library.mjs: 10 stories x 6 spreads = 60 cartridges (20 delivered fidelity-checked + 40 continuations structure-checked), all checks passed');
