// CameraRig: smooth exponential-damping interpolation to focus presets;
// any manual OrbitControls interaction ("start") cancels focus immediately.
export class CameraRig {
  constructor(camera, controls) {
    this.camera = camera; this.controls = controls;
    this.presets = {}; this.target = null; this.currentPreset = null;
    this.aspect = 16 / 9; this.appliedPreset = null;
    controls.addEventListener('start', () => this.cancelFocus());
  }
  // Portrait fit (v0.7.2, user request): the camera specs are authored for landscape.
  // Below the reference aspect, split the correction between dollying back and widening
  // the fov (each by sqrt of the aspect ratio gap) so the whole book stays in frame.
  _fitK() { const REF = 1.6; return this.aspect >= REF ? 1 : Math.min(2, Math.sqrt(REF / this.aspect)); }
  _adjust(p) {
    const k = this._fitK(); if (k === 1) return p;
    const pos = p.target.map((t, i) => t + (p.position[i] - t) * k);
    const fov = Math.min(75, 2 * Math.atan(Math.tan((p.fov * Math.PI / 180) / 2) * k) * 180 / Math.PI);
    return { position: pos, target: [...p.target], fov };
  }
  setAspect(a) {
    this.aspect = a;
    if (this.appliedPreset && this.presets[this.appliedPreset]) {
      if (this.target) { const adj = this._adjust(this.presets[this.appliedPreset]); this.target = { position: adj.position, target: adj.target, fov: adj.fov }; }
      else this.snapTo(this.appliedPreset);
    }
  }
  configure(cameraSpec) {
    this.presets = { overview: { position: cameraSpec.basePosition, target: cameraSpec.baseTarget, fov: cameraSpec.fov }, ...(cameraSpec.focusPresets || {}) };
  }
  snapTo(name) { const raw = this.presets[name]; if (!raw) return; const p = this._adjust(raw); this.cancelFocus(); this.appliedPreset = name; this.camera.position.set(...p.position); this.controls.target.set(...p.target); this.camera.fov = p.fov; this.camera.updateProjectionMatrix(); }
  toggleFocusPreset(name) { return this.focus(name); }
  focus(name) {
    // Toggle: tapping the same preset again returns to overview.
    if (this.currentPreset === name && name !== 'overview') name = 'overview';
    const p = this.presets[name]; if (!p) return null;
    this.currentPreset = name; this.appliedPreset = name;
    const adj = this._adjust(p);
    this.target = { position: adj.position, target: adj.target, fov: adj.fov };
    return name;
  }
  cancelFocus() { this.target = null; this.currentPreset = null; this.appliedPreset = null; }
  update(dt) {
    if (!this.target) return;
    const alpha = 1 - Math.exp(-4.5 * dt), eps = 0.005;
    const lerp = (cur, goal) => cur + (goal - cur) * alpha;
    this.camera.position.set(...this.camera.position.toArray().map((v, i) => lerp(v, this.target.position[i])));
    this.controls.target.set(...this.controls.target.toArray().map((v, i) => lerp(v, this.target.target[i])));
    this.camera.fov = lerp(this.camera.fov, this.target.fov); this.camera.updateProjectionMatrix();
    const dist = this.camera.position.toArray().reduce((s, v, i) => s + Math.abs(v - this.target.position[i]), 0);
    if (dist < eps) { this.camera.position.set(...this.target.position); this.controls.target.set(...this.target.target); this.camera.fov = this.target.fov; this.camera.updateProjectionMatrix(); this.target = null; }
  }
}
