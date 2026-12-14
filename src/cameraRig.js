// CameraRig: smooth exponential-damping interpolation to focus presets;
// any manual OrbitControls interaction ("start") cancels focus immediately.
export class CameraRig {
  constructor(camera, controls) {
    this.camera = camera; this.controls = controls;
    this.presets = {}; this.target = null; this.currentPreset = null;
    controls.addEventListener('start', () => this.cancelFocus());
  }
  configure(cameraSpec) {
    this.presets = { overview: { position: cameraSpec.basePosition, target: cameraSpec.baseTarget, fov: cameraSpec.fov }, ...(cameraSpec.focusPresets || {}) };
  }
  snapTo(name) { const p = this.presets[name]; if (!p) return; this.cancelFocus(); this.camera.position.set(...p.position); this.controls.target.set(...p.target); this.camera.fov = p.fov; this.camera.updateProjectionMatrix(); }
  toggleFocusPreset(name) { return this.focus(name); }
  focus(name) {
    // Toggle: tapping the same preset again returns to overview.
    if (this.currentPreset === name && name !== 'overview') name = 'overview';
    const p = this.presets[name]; if (!p) return null;
    this.currentPreset = name;
    this.target = { position: [...p.position], target: [...p.target], fov: p.fov };
    return name;
  }
  cancelFocus() { this.target = null; this.currentPreset = null; }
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
