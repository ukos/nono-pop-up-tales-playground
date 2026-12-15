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
const SIG_TYPES = ['drift_split', 'jaw_open', 'wind_ignite', 'blow_wall', 'throw_arc', 'flip_turn', 'mirror_turn', 'vine_climb', 'cups_join', 'petal_fall'];
const dummySig = () => { const tex = new THREE.Texture(); tex.needsUpdate = true; return { tex, sig: { left: tex, right: tex, core: tex, whole: tex, upper: tex, jaw: tex, ear: tex, eye: tex, flame: tex, flag: tex, ships: [tex, tex, tex], shipAspects: [1.2, 1.2, 1.2], wolf: tex, walls: [tex, tex, tex], wallAspects: [1.1, 1.1, 1.1], thrower: tex, thrown: tex, piece: tex, front: tex, back: tex, frame: tex, faceA: tex, faceB: tex, apple: tex, seg: tex, rose: tex, cup: tex, petal: tex, roseProp: tex, flipFront: tex, flipBack: tex } }; };
for (const cart of carts) for (const spec0 of cart.gimmicks) {
  const spec = SIG_TYPES.includes(spec0.type) ? { ...spec0, sig: dummySig().sig } : spec0;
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
  // Signature gimmicks take their art via spec.sig (die-cut pieces whose
  // plane aspect comes from the baked texture's own aspect), not artTex.
  if (SIG_TYPES.includes(spec.type)) {
    const d = dummySig();
    const c = buildGimmick(THREE, { ...spec, sig: d.sig }, mats);
    const planes = [];
    c.group.traverse(o => { if (o.isMesh && o.material?.map === d.tex) planes.push(o); });
    assert.ok(planes.length >= 1, `${spec.id} must carry its signature art`);
    for (const pl of planes) assert.ok(pl.material.map.repeat.x === 1 && pl.material.map.repeat.y === 1, `${spec.id} die art must not be cropped or stretched`);
    continue;
  }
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
