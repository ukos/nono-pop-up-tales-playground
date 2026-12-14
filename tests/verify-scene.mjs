// Headless DOM-stub check of the layer-scene player: structure, t-driven motion, door toggle.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

class El {
  constructor(tag) { this.tagName = tag; this.children = []; this.style = {}; this.dataset = {}; this.className = ''; this._cls = new Set(); this.listeners = {}; }
  appendChild(c) { this.children.push(c); return c; }
  addEventListener(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  remove() {}
  get classList() { const s = this._cls; return { add: c => s.add(c), toggle: c => s.has(c) ? s.delete(c) : s.add(c) }; }
  set innerHTML(v) { if (v === '') this.children = []; }
}
globalThis.document = { createElement: t => { const el = new El(t); if (t === 'canvas') el.getContext = () => ({ drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(4) }), putImageData() {} }); return el; } };
globalThis.Image = class { constructor() { setTimeout(() => this.onload && this.onload(), 0); this.naturalWidth = 1170; this.naturalHeight = 1170; } };

const { ScenePlayer } = await import('../src/scene.js');
const def = JSON.parse(readFileSync(new URL('../scenes/scene_01.json', import.meta.url)));
let toggles = 0;
const container = new El('div');
const player = new ScenePlayer(container, def, new URL('http://x/scenes/scene_01.json'), { onToggle: () => toggles++ });
assert.equal(player.layers.size, 5, 'all 5 layers built');
assert.equal(player.totalMs, 920, 'timeline = traveler delay 320 + duration 600');
const cottage = player.layers.get('prop_cottage'), traveler = player.layers.get('actor_traveler');
player.apply(0);
assert.ok(cottage.el.style.transform.includes('-88'), 'cottage folded at t=0');
assert.ok(Math.abs(parseFloat(traveler.el.style.left) - 14) < 0.01, 'traveler at start x at t=0');
player.apply(1);
assert.ok(cottage.el.style.transform.includes('rotateX(0deg)'), 'cottage upright at t=1');
assert.ok(Math.abs(parseFloat(traveler.el.style.left) - 30) < 0.01, 'traveler slid in at t=1');
assert.equal(player.inner.style.transform, 'rotateX(0deg)', 'stage fully open at t=1');
player.apply(0.5); const mid = cottage.el.style.transform; player.apply(0.5);
assert.equal(cottage.el.style.transform, mid, 'deterministic at same t');
const leaf = player.layers.get('gimmick_door_leaf');
player.toggleDoor(leaf.spec);
assert.ok(leaf.el.style.transform.includes('-108'), 'door opens to -108deg');
assert.equal(toggles, 1);
player.dispose();
console.log('verify-scene.mjs: scene structure, t-driven motion and door toggle passed');
