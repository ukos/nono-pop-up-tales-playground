// ScenePlayer — the layer-scene format (scene_01_hillside_cottage) integrated as a
// second scene format beside the Three.js cartridges (user decision 2026-12-15).
// DOM/CSS-3D layers over paper-cut images with chroma keying, driven by the same
// spread openness t as the cartridges: each motion's delay/duration window is
// normalized onto t in [0,1] over the scene's total timeline, so the slider,
// Play and the intro opening all drive scenes deterministically too.
// Implementation-side notes: the delivered prototype used CSS transitions with
// cubic-bezier(0.22,1,0.36,1); here progress is computed from t with easeOutCubic
// (close enough visually, and scrub-safe). The door leaf's crop rectangle comes
// from the delivered HTML (the JSON only named the region "inner_leaf").
const clamp01 = v => Math.min(1, Math.max(0, v));
const easeOutCubic = p => 1 - Math.pow(1 - p, 3);

function chromaKeyCanvas(img, keyHex) {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  if (keyHex.toUpperCase() !== '#FF00FF') return canvas; // only magenta keying is defined
  const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = frame.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const excess = Math.min(r, b) - g;
    if (r > 180 && b > 180 && g < 110 && excess > 95) d[i + 3] = 0;
    else if (excess > 70 && g < 130) d[i + 3] = Math.round(d[i + 3] * 0.25);
  }
  ctx.putImageData(frame, 0, 0);
  return canvas;
}

export class ScenePlayer {
  constructor(container, def, baseUrl, hooks = {}) {
    this.def = def; this.hooks = hooks; this.toggles = {};
    this.root = document.createElement('div');
    this.root.className = 'scene-book';
    const [aw, ah] = def.stage.aspectRatio.split(':').map(Number);
    this.root.style.aspectRatio = `${aw} / ${ah}`;
    container.appendChild(this.root);
    this.stage = document.createElement('div');
    this.stage.className = 'scene-stage3d';
    this.stage.style.perspective = `${def.stage.perspectivePx}px`;
    this.root.appendChild(this.stage);
    this.inner = document.createElement('div');
    this.inner.className = 'scene-inner';
    this.stage.appendChild(this.inner);
    this.layers = new Map();
    const byParent = new Map();
    for (const l of def.layers) { const k = l.parentId || '__root'; if (!byParent.has(k)) byParent.set(k, []); byParent.get(k).push(l); }
    const build = (spec, parentEl) => {
      const el = document.createElement('div');
      el.className = 'scene-layer'; el.dataset.layerId = spec.id;
      el.style.zIndex = spec.zIndex ?? 0;
      parentEl.appendChild(el);
      const rec = { spec, el, canvas: null };
      this.layers.set(spec.id, rec);
      if (spec.type === 'backdrop') {
        el.classList.add('scene-backdrop');
        const img = new Image(); img.src = new URL(spec.asset, baseUrl); img.alt = spec.id; el.appendChild(img);
      } else if (spec.type === 'hinge_door') {
        el.classList.add('scene-door-leaf');
        const c = spec.crop;
        el.style.left = `${c.left * 100}%`; el.style.top = `${c.top * 100}%`;
        el.style.width = `${c.width * 100}%`; el.style.height = `${c.height * 100}%`;
        const holder = document.createElement('div'); holder.className = 'scene-leaf-canvas';
        holder.style.left = `${(-c.left / c.width) * 100}%`; holder.style.top = `${(-c.top / c.height) * 100}%`;
        holder.style.width = `${(1 / c.width) * 100}%`; holder.style.height = `${(1 / c.height) * 100}%`;
        el.appendChild(holder); rec.holder = holder;
        this.#loadKeyed(spec, baseUrl, holder, rec);
        el.addEventListener('click', ev => { ev.stopPropagation(); this.toggleDoor(spec); });
      } else {
        el.style.left = `${spec.position.x * 100}%`; el.style.top = `${spec.position.y * 100}%`;
        el.style.width = `${spec.scale * 100}%`;
        const filters = [];
        if (spec.colorGrade) filters.push(`brightness(${spec.colorGrade.brightness}) saturate(${spec.colorGrade.saturate})`);
        if (spec.groundShadow?.enabled) filters.push(`drop-shadow(0 ${spec.groundShadow.offsetY}px ${spec.groundShadow.blur}px rgba(0,0,0,${spec.groundShadow.opacity}))`);
        if (filters.length) el.style.filter = filters.join(' ');
        if (spec.transparent) this.#loadKeyed(spec, baseUrl, el, rec); else { const img = new Image(); img.src = new URL(spec.asset, baseUrl); el.appendChild(img); }
        if (spec.type === 'hinge_frame') { el.style.pointerEvents = 'auto'; el.style.cursor = 'pointer'; el.addEventListener('click', ev => { ev.stopPropagation(); const leaf = this.def.layers.find(l => l.parentId === spec.id && l.type === 'hinge_door'); if (leaf) this.toggleDoor(leaf); }); }
      }
      for (const child of byParent.get(spec.id) || []) build(child, el);
      return rec;
    };
    for (const spec of byParent.get('__root') || []) build(spec, this.inner);
    const motions = def.layers.map(l => l.motion).filter(Boolean);
    this.totalMs = Math.max(700, ...motions.map(m => (m.delayMs || 0) + (m.durationMs || 0)));
    this.stageMotion = motions.find(m => m.type === 'spread_open') || { fromAngleDeg: 32, toAngleDeg: 0, durationMs: 700 };
    this.apply(0);
  }
  #loadKeyed(spec, baseUrl, holder, rec) {
    const img = new Image();
    img.onload = () => { const c = chromaKeyCanvas(img, this.def.stage.chromaKey); c.className = 'scene-keyed'; holder.appendChild(c); rec.canvas = c; };
    img.src = new URL(spec.asset, baseUrl);
  }
  toggleDoor(spec) {
    const key = spec.interactive?.toggleState || spec.id;
    this.toggles[key] = !this.toggles[key];
    const rec = this.layers.get(spec.id);
    const closed = spec.interactive?.closedRotateYDeg ?? 0, open = spec.interactive?.openRotateYDeg ?? -108;
    rec.el.style.transform = `rotateY(${this.toggles[key] ? open : closed}deg)`;
    this.hooks.onToggle?.(spec, this.toggles[key]);
  }
  #prog(motion, t) { if (!motion) return 1; const start = (motion.delayMs || 0) / this.totalMs, dur = (motion.durationMs || 0) / this.totalMs || 1; return easeOutCubic(clamp01((t - start) / dur)); }
  apply(t) {
    const sp = this.#prog(this.stageMotion, t);
    this.inner.style.transform = `rotateX(${this.stageMotion.fromAngleDeg + (this.stageMotion.toAngleDeg - this.stageMotion.fromAngleDeg) * sp}deg)`;
    for (const { spec, el } of this.layers.values()) {
      if (spec.type === 'backdrop' || spec.type === 'hinge_door') continue;
      const a = spec.anchor || { x: 0.5, y: 0.5 };
      let x = spec.position.x, rotX = 0;
      const m = spec.motion, p = this.#prog(m, t);
      if (m?.type === 'pop_up_hinge') rotX = m.fromRotateXDeg + (m.toRotateXDeg - m.fromRotateXDeg) * p;
      if (m?.type === 'slide_and_rise') { x = m.fromPosition.x + (m.toPosition.x - m.fromPosition.x) * p; rotX = m.fromRotateXDeg + (m.toRotateXDeg - m.fromRotateXDeg) * p; el.style.left = `${(x * 100).toFixed(4)}%`; }
      el.style.transform = `translate(${-a.x * 100}%, ${-a.y * 100}%) rotateX(${rotX}deg)`;
      if (spec.motion?.transformOrigin) el.style.transformOrigin = spec.motion.transformOrigin;
      else el.style.transformOrigin = `${a.x * 100}% ${a.y * 100}%`;
    }
  }
  dispose() { this.root.remove(); this.layers.clear(); }
}
