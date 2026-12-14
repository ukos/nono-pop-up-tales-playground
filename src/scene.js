// ScenePlayer — renders one scene of the unified layer-scene book format
// (popup_book.json, delivered 2026-12-15) inside the app. DOM/CSS-3D layers over
// paper-cut images with #FF00FF chroma keying. Driven by the same spread
// openness t as the Three.js cartridges: each layer's delay/duration window is
// normalized onto t over the scene timeline, and rect/transform interpolate
// between the JSON's closed and open poses, so the slider, Play and the intro
// opening drive scenes deterministically (the delivered prototype used CSS
// transitions; poses and timings are the same). Door toggles fire the scene's
// events (moveLayer + lineKey) and report the new line via hooks.onLine.
const clamp01 = v => Math.min(1, Math.max(0, v));
const easeOutCubic = p => 1 - Math.pow(1 - p, 3);
const pct = s => parseFloat(s) || 0;
const rotXOf = s => { const m = /rotateX\((-?[\d.]+)deg\)/.exec(s || ''); return m ? parseFloat(m[1]) : 0; };
const translateOf = s => { const m = /translate\(([^)]+)\)/.exec(s || ''); return m ? m[1] : null; };

function chromaKeyCanvas(img, keyHex) {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  if ((keyHex || '').toUpperCase() !== '#FF00FF') return canvas;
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
const keyCache = new Map();
function loadKeyed(url, keyHex, onReady) {
  if (keyCache.has(url)) { const c = keyCache.get(url); if (c) onReady(c); else pending(url, onReady); return; }
  keyCache.set(url, null); pending(url, onReady);
  const img = new Image();
  img.onload = () => { const c = chromaKeyCanvas(img, keyHex); keyCache.set(url, c); for (const fn of pendingMap.get(url) || []) fn(c); pendingMap.delete(url); };
  img.src = url;
}
const pendingMap = new Map();
function pending(url, fn) { if (!pendingMap.has(url)) pendingMap.set(url, []); pendingMap.get(url).push(fn); }
function cloneCanvas(src) { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return c; }

export class ScenePlayer {
  constructor(container, book, sceneDef, baseUrl, hooks = {}) {
    this.book = book; this.def = sceneDef; this.hooks = hooks; this.flags = {};
    this.root = document.createElement('div'); this.root.className = 'scene-book';
    const [aw, ah] = (book.stage.aspectRatio || '16:9').split(':').map(Number);
    this.root.style.aspectRatio = `${aw} / ${ah}`;
    container.appendChild(this.root);
    this.stageEl = document.createElement('div'); this.stageEl.className = 'scene-stage3d';
    this.stageEl.style.perspective = `${book.stage.perspectivePx || 1200}px`;
    this.root.appendChild(this.stageEl);
    this.inner = document.createElement('div'); this.inner.className = 'scene-inner';
    this.stageEl.appendChild(this.inner);
    this.layers = new Map();
    const byId = new Map(sceneDef.layers.map(l => [l.id, l]));
    const build = (spec, parentEl) => {
      const el = document.createElement('div');
      el.className = 'scene-layer'; el.dataset.layerId = spec.id; el.style.zIndex = spec.zIndex ?? 0;
      parentEl.appendChild(el);
      const rec = { spec, el };
      this.layers.set(spec.id, rec);
      const setRect = r => { if (!r) return; for (const k of ['left', 'top', 'width', 'height']) if (r[k] !== undefined) el.style[k] = r[k]; };
      if (spec.type === 'backdrop') { el.classList.add('scene-backdrop'); setRect(spec.rect); if (spec.filter) el.style.filter = spec.filter; const img = new Image(); img.src = new URL(spec.asset, baseUrl); img.alt = spec.id; el.appendChild(img); }
      else if (spec.type === 'hinge_door_group') {
        setRect(spec.rect); el.style.transform = spec.transform || ''; el.style.pointerEvents = 'auto'; el.style.cursor = 'pointer';
        this.#keyedInto(spec, baseUrl, el, null);
        const leaf = document.createElement('div'); leaf.className = 'scene-door-leaf';
        const lr = spec.leafRect || { left: '14%', top: '12%', width: '72%', height: '82%' };
        for (const k of ['left', 'top', 'width', 'height']) leaf.style[k] = lr[k];
        el.appendChild(leaf); rec.leafEl = leaf;
        const cs = spec.leafCanvasStyle || {};
        this.#keyedInto(spec, baseUrl, leaf, cs);
        const toggle = ev => { ev?.stopPropagation?.(); this.toggleDoor(spec); };
        el.addEventListener('click', toggle); leaf.addEventListener('click', toggle);
      } else {
        setRect(spec.rect);
        if (spec.origin) el.style.transformOrigin = spec.origin;
        if (spec.filter) el.style.filter = spec.filter;
        if (spec.transparent) this.#keyedInto(spec, baseUrl, el, null);
        else { const img = new Image(); img.src = new URL(spec.asset, baseUrl); el.appendChild(img); }
      }
      for (const child of sceneDef.layers.filter(l => l.parentId === spec.id)) build(child, el);
      return rec;
    };
    for (const spec of sceneDef.layers.filter(l => !l.parentId)) build(spec, this.inner);
    const motions = sceneDef.layers.filter(l => l.durationMs);
    this.totalMs = Math.max(650, ...motions.map(m => (m.delayMs || 0) + m.durationMs));
    this.apply(0);
    this.hooks.onLine?.(sceneDef.lines?.initial || '');
  }
  #keyedInto(spec, baseUrl, holder, styleObj) {
    loadKeyed(new URL(spec.asset, baseUrl).href, this.book.stage.chromaKey, base => {
      const c = cloneCanvas(base); c.className = 'scene-keyed';
      if (styleObj) { c.style.position = 'absolute'; for (const k of ['left', 'top', 'width']) if (styleObj[k] !== undefined) c.style[k] = styleObj[k]; }
      holder.appendChild(c);
    });
  }
  toggleDoor(spec) {
    const flag = spec.toggleFlag || 'doorOpen';
    const open = !(this.flags[flag] === true); this.flags[flag] = open;
    const rec = this.layers.get(spec.id);
    if (rec?.leafEl) rec.leafEl.style.transform = `rotateY(${open ? (spec.openAngleDeg ?? -108) : 0}deg)`;
    const ev = open ? this.def.events?.onDoorOpen : this.def.events?.onDoorClose;
    if (ev?.moveLayer) { const t = this.layers.get(ev.moveLayer.id); if (t) for (const k of ['left', 'top', 'width', 'height']) if (ev.moveLayer[k] !== undefined) { t.el.style[k] = ev.moveLayer[k]; t.movedByEvent = true; } }
    const line = this.def.lines?.[ev?.lineKey || (open ? 'openDoor' : 'closedDoor')];
    if (line) this.hooks.onLine?.(line);
    this.hooks.onToggle?.(spec, open);
  }
  #prog(spec, t) { const start = (spec.delayMs || 0) / this.totalMs, dur = (spec.durationMs || 0) / this.totalMs; if (!dur) return 1; return easeOutCubic(clamp01((t - start) / dur)); }
  apply(t) {
    const sp = easeOutCubic(clamp01(t / (650 / this.totalMs)));
    this.inner.style.transform = `rotateX(${32 * (1 - sp)}deg)`;
    for (const { spec, el } of this.layers.values()) {
      if (spec.type === 'backdrop' || spec.type === 'hinge_door_group') continue;
      const rec = this.layers.get(spec.id);
      if (rec.movedByEvent && spec.id !== 'actor_traveler') { /* event moves persist */ }
      const p = this.#prog(spec, t);
      if (spec.openRect && !rec.movedByEvent) {
        for (const k of ['left', 'top']) {
          if (spec.rect?.[k] !== undefined && spec.openRect[k] !== undefined) el.style[k] = `${(pct(spec.rect[k]) + (pct(spec.openRect[k]) - pct(spec.rect[k])) * p).toFixed(4)}%`;
        }
      }
      if (spec.closedTransform || spec.openTransform) {
        const tr = translateOf(spec.closedTransform) || translateOf(spec.openTransform) || '0%, 0%';
        const a0 = rotXOf(spec.closedTransform), a1 = rotXOf(spec.openTransform);
        el.style.transform = `translate(${tr}) rotateX(${(a0 + (a1 - a0) * p).toFixed(4)}deg)`;
      }
    }
  }
  dispose() { this.root.remove(); this.layers.clear(); }
}
