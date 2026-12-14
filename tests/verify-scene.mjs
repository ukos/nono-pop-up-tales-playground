// Headless DOM-stub check of the unified layer-scene book player (popup_book.json format).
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
const book = JSON.parse(readFileSync(new URL('../scenes/popup_book.json', import.meta.url)));
assert.equal(book.scenes.length, 2);
const lines = [];
const player = new ScenePlayer(new El('div'), book, book.scenes[0], new URL('http://x/scenes/popup_book.json'), { onLine: l => lines.push(l), onToggle: () => {} });
assert.equal(player.layers.size, 4, 'scene_01 has 4 layers');
assert.equal(player.totalMs, 920);
assert.equal(lines[0], book.scenes[0].lines.initial, 'initial line delivered on open');
const cottage = player.layers.get('prop_cottage'), traveler = player.layers.get('actor_traveler');
player.apply(0);
assert.ok(cottage.el.style.transform.includes('-88'), 'cottage folded at t=0');
assert.ok(Math.abs(parseFloat(traveler.el.style.left) - 14) < 0.01, 'traveler at closed left at t=0');
player.apply(1);
assert.ok(Math.abs(parseFloat(/rotateX\((-?[\d.]+)deg\)/.exec(cottage.el.style.transform)[1])) < 0.01, 'cottage upright at t=1');
assert.ok(Math.abs(parseFloat(traveler.el.style.left) - 30) < 0.01, 'traveler at open left at t=1');
const mid1 = cottage.el.style.transform; player.apply(0.5); const mid2 = cottage.el.style.transform; player.apply(0.5);
assert.equal(cottage.el.style.transform, mid2, 'deterministic at same t');
const door = player.layers.get('gimmick_door');
player.toggleDoor(door.spec);
assert.ok(door.leafEl.style.transform.includes('-108'), 'door leaf opens');
assert.equal(lines.at(-1), book.scenes[0].lines.openDoor, 'openDoor line shown');
assert.ok(Math.abs(parseFloat(traveler.el.style.left) - 44) < 0.01, 'event moveLayer moved traveler to 44%');
player.toggleDoor(door.spec);
assert.equal(lines.at(-1), book.scenes[0].lines.closedDoor, 'closedDoor line shown');
assert.ok(Math.abs(parseFloat(traveler.el.style.left) - 30) < 0.01, 'traveler returns on close');
player.dispose();
const p2 = new ScenePlayer(new El('div'), book, book.scenes[1], new URL('http://x/scenes/popup_book.json'), {});
assert.equal(p2.layers.size, 2, 'scene_02 preview builds with reused assets');
p2.apply(1);
console.log('verify-scene.mjs: unified book scenes build, animate with t, door events and lines passed');
