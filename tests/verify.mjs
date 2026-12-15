import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { applyKinematics, rangeProgress, EASINGS } from '../src/kinematics.js';
import { StoryNavigator } from '../src/manager.js';

const cart = JSON.parse(readFileSync(new URL('../cartridges/story_01_spread_01.json', import.meta.url)));
assert.equal(cart.schemaVersion, '1.2.0');
assert.equal(cart.cartridgeId, 'story_01_spread_01');
assert.deepEqual([...new Set(cart.gimmicks.map(g => g.type))].sort(), ['blow_wall', 'flap', 'pull_tab', 'v_fold']); // link slot = signature type since v0.18.0 (user-ordered)
// determinism: same input -> identical output, scrubbing back and forth
const a = applyKinematics(cart, 0.5, {}), b = applyKinematics(cart, 0.9, {}), c = applyKinematics(cart, 0.5, {});
assert.deepEqual(a, c, 'apply(t) must be deterministic');
// pages lie flat at every t (closed = flat; user decision 2026-12-15 — the
// old 88-degree closed pitch read as a standing sheet, not a closed book)
assert.equal(a.pages.left, 0); assert.equal(applyKinematics(cart, 0, {}).pages.left, 0); assert.equal(applyKinematics(cart, 1, {}).pages.right, 0);
// ranges clamp
assert.equal(rangeProgress(-1, [0.15, 0.85]), 0); assert.equal(rangeProgress(2, [0.15, 0.85]), 1);
// easings stay in [0,1] endpoints
for (const [n, f] of Object.entries(EASINGS)) { assert.ok(Math.abs(f(0)) < 1e-9 && Math.abs(f(1) - 1) < 1e-9, n); }
// interaction changes only the tapped gimmick's transform
const tapped = applyKinematics(cart, 1, { pig_run_pull_tab_03: true });
assert.notDeepEqual(tapped.gimmicks.pig_run_pull_tab_03, applyKinematics(cart, 1, {}).gimmicks.pig_run_pull_tab_03);
assert.deepEqual(tapped.gimmicks.wood_house_flap_04, applyKinematics(cart, 1, {}).gimmicks.wood_house_flap_04);
// focus presets referenced by gimmicks all exist
for (const g of cart.gimmicks) assert.ok(cart.camera.focusPresets[g.interactive.focusPreset], g.id);
// StoryNavigator race guard: slow first load must be discarded after a newer load
const slow = { id: 'slow' }, fast = { id: 'fast' };
const nav = new StoryNavigator([{ id: 's', title: 't', spreads: ['a.json', 'b.json'] }],
  url => new Promise(r => setTimeout(() => r(url === 'a.json' ? slow : fast), url === 'a.json' ? 40 : 1)));
const p1 = nav.load('s', 0); const res2 = await nav.load('s', 1); const res1 = await p1;
assert.equal(res1, null, 'stale load discarded'); assert.equal(res2.data, fast);
console.log('verify.mjs: all assertions passed');
// IntroSequenceController: splash -> opening (easeInOutCubic, 1.65s) -> done; user cancel keeps current t
const { IntroSequenceController } = await import('../src/intro.js');
let applied = [];
const intro = new IntroSequenceController({ durationSec: 1.65, onApplyT: t => applied.push(t), soundEngine: null });
assert.equal(intro.phase, 'splash');
intro.startOpening(0.82); assert.equal(intro.phase, 'opening'); assert.equal(applied.at(-1), 0);
intro.update(0.825); assert.ok(Math.abs(applied.at(-1) - 0.41) < 1e-9, 'midpoint of easeInOutCubic');
intro.cancelToInteractive(applied.at(-1)); assert.equal(intro.phase, 'done');
const intro2 = new IntroSequenceController({ durationSec: 1.65, onApplyT: t => applied.push(t), soundEngine: null });
intro2.startOpening(0.82); intro2.update(2); assert.equal(intro2.phase, 'done'); assert.ok(Math.abs(applied.at(-1) - 0.82) < 1e-9);
console.log('intro assertions passed');
