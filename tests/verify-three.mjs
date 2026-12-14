// Headless Three.js check: builds every gimmick from the real cartridge and runs
// update() across t values, asserting transforms actually change and nothing throws.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { buildGimmick } from '../src/gimmicks.js';

const cache = new Map();
const mats = { mat(c) { if (!cache.has(c)) cache.set(c, new THREE.MeshStandardMaterial({ color: c })); return cache.get(c); }, edge: new THREE.MeshStandardMaterial({ color: 0xe8dcc2 }) };
const carts = ['story_01_spread_01','story_01_spread_02','story_02_spread_01','story_02_spread_02','story_03_spread_01','story_03_spread_02','story_04_spread_01','story_04_spread_02','story_05_spread_01','story_05_spread_02','story_06_spread_01','story_06_spread_02','story_07_spread_01','story_07_spread_02','story_08_spread_01','story_08_spread_02','story_09_spread_01','story_09_spread_02','story_10_spread_01','story_10_spread_02'].map(id => JSON.parse(readFileSync(new URL(`../cartridges/${id}.json`, import.meta.url))));
for (const cart of carts) for (const spec of cart.gimmicks) {
  const c = buildGimmick(THREE, spec, mats);
  assert.ok(c.group && c.hitMeshes.length > 0, spec.id);
  const snap = t => { c.update(t, {}); const all = []; c.group.traverse(o => all.push([o.position.toArray(), o.rotation.toArray()])); return JSON.stringify([c.group.position.toArray(), ...all]); };
  const s0 = snap(0), s1 = snap(1);
  assert.notEqual(s0, s1, `${spec.id} must move between t=0 and t=1`);
  const tapped = (() => { c.update(1, { [spec.id]: true }); const all = []; c.group.traverse(o => all.push([o.position.toArray(), o.rotation.toArray()])); return JSON.stringify([c.group.position.toArray(), ...all]); })();
  assert.notEqual(tapped, s1, `${spec.id} tap state must change its transform`);
  // determinism in the scene graph too
  assert.equal(snap(0.37), snap(0.37));
}
console.log('verify-three.mjs: all 80 gimmicks (20 spreads) build, move, tap and are deterministic');
