// Headless Three.js check: builds every gimmick from the real cartridge and runs
// update() across t values, asserting transforms actually change and nothing throws.
import assert from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import { buildGimmick } from '../src/gimmicks.js';

const cache = new Map();
const mats = { mat(c) { if (!cache.has(c)) cache.set(c, new THREE.MeshStandardMaterial({ color: c })); return cache.get(c); }, edge: new THREE.MeshStandardMaterial({ color: 0xe8dcc2 }) };
const carts = readdirSync(new URL('../cartridges/', import.meta.url)).filter(f => f.endsWith('.json')).sort().map(f => JSON.parse(readFileSync(new URL(`../cartridges/${f}`, import.meta.url))));
assert.equal(carts.length, 60, 'all 60 cartridges are build-tested');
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
// Piece-art receiver (v0.12, fixed 2026-12-15): with a dummy art texture on
// every gimmick, each art plane must cover-crop (texture repeat matches the
// plane aspect, so the picture is never stretched) and the prop picture must
// stand over the whole prop, not on a thin lintel part.
for (const cart of carts) for (const spec of cart.gimmicks) {
  const tex = new THREE.Texture(); tex.needsUpdate = true;
  const c = buildGimmick(THREE, { ...spec, artTex: tex }, mats);
  const planes = [];
  c.group.traverse(o => { if (o.isMesh && o.material?.map?.repeat && o.geometry?.parameters?.width) planes.push(o); });
  assert.ok(planes.length >= 1, `${spec.id} must carry its piece art`);
  for (const pl of planes) {
    const { width: w, height: h } = pl.geometry.parameters;
    const shownAspect = (pl.material.map.repeat.x / pl.material.map.repeat.y) * (spec.type === 'v_fold' ? 2 : 1);
    assert.ok(Math.abs(shownAspect - w / h) < 0.02, `${spec.id} art must not stretch (plane ${w}x${h}, shown aspect ${shownAspect})`);
    if (spec.type === 'parallelogram_link') assert.ok(h > 0.3, `${spec.id} prop art must cover the prop, not a strip (h=${h})`);
  }
}
console.log('verify-three.mjs: all 240 gimmicks (60 spreads) build, move, tap and are deterministic; piece art cover-crops without stretching on all 240');
