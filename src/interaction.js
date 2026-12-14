// GimmickInteractionController (design §9): tap vs OrbitControls-drag discrimination,
// mouse-only hover with cursor change + subtle warm highlight, tap action sequence.
import * as THREE from 'three';
export class GimmickInteractionController {
  constructor(canvas, camera, controls, hooks) {
    this.canvas = canvas; this.camera = camera; this.hooks = hooks; // {onTap(controller), controllers()}
    this.ray = new THREE.Raycaster(); this.ptr = new THREE.Vector2();
    this._down = null; this._orbitMoved = false; this._pendingHover = null; this._hovered = null; this._savedEmissive = null;
    controls.addEventListener('start', () => { this._orbitMoved = true; this.hooks.onOrbitStart?.(); });
    canvas.addEventListener('pointerdown', e => { this._down = { x: e.clientX, y: e.clientY, t: performance.now(), type: e.pointerType }; this._orbitMoved = false; });
    canvas.addEventListener('pointerup', e => {
      if (!this._down) return;
      const elapsed = performance.now() - this._down.t;
      const moved = Math.hypot(e.clientX - this._down.x, e.clientY - this._down.y);
      const maxMove = this._down.type === 'mouse' ? 5 : 10;
      const isTap = !this._orbitMoved && elapsed <= 450 && moved <= maxMove;
      this._down = null;
      if (isTap) { const c = this._pick(e); if (c) this.hooks.onTap(c); }
    });
    canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') this._pendingHover = e; });
    canvas.style.cursor = 'grab';
  }
  _pick(e) {
    this.ptr.set((e.clientX / this.canvas.clientWidth) * 2 - 1, -(e.clientY / this.canvas.clientHeight) * 2 + 1);
    this.ray.setFromCamera(this.ptr, this.camera);
    const hits = this.ray.intersectObjects(this.hooks.controllers().flatMap(c => c.hitMeshes), false);
    if (!hits.length) return null;
    const id = hits[0].object.userData.gimmickId;
    return this.hooks.controllers().find(c => c.id === id) || null;
  }
  _setHighlight(c) {
    this._clearHighlight();
    if (!c) return;
    this._hovered = c; this._savedEmissive = [];
    for (const m of c.hitMeshes) {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mt of mats) if (mt && 'emissive' in mt) { this._savedEmissive.push([mt, mt.emissive.getHex(), mt.emissiveIntensity]); mt.emissive.setHex(0xffdfad); mt.emissiveIntensity = 0.09; }
    }
  }
  _clearHighlight() {
    if (this._savedEmissive) for (const [mt, hex, inten] of this._savedEmissive) { mt.emissive.setHex(hex); mt.emissiveIntensity = inten; }
    this._savedEmissive = null; this._hovered = null;
  }
  update() { // called once per frame from animate()
    if (!this._pendingHover) return;
    const e = this._pendingHover; this._pendingHover = null;
    const c = this._pick(e);
    if (c !== this._hovered) this._setHighlight(c);
    this.canvas.style.cursor = this._down ? 'grabbing' : (c ? 'pointer' : 'grab');
  }
  resetOnCartridgeChange() { this._clearHighlight(); this._down = null; this._orbitMoved = false; this._pendingHover = null; }
}
