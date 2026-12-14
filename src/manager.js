// CartridgeManager (dispose management) + StoryNavigator (catalogue, neighbour preload, loadSeq race guard).
// Design 2026-12-15 §5: shared assets (paper maps, sharedEdgeMaterial, desk, cached paper materials)
// are never disposed on switch; owned disposables are disposed texture-slots first, then material/geometry.
export const TEXTURE_SLOTS = ['map', 'roughnessMap', 'bumpMap', 'normalMap', 'alphaMap', 'emissiveMap'];
export class CartridgeManager {
  constructor(scene) { this.scene = scene; this.spreadRoot = null; this.owned = new Set(); this.shared = new Set(); this.tappedIds = new Set(); this.disposedCount = 0; }
  markShared(obj) { this.shared.add(obj); return obj; }
  track(obj) { if (obj && !this.shared.has(obj)) this.owned.add(obj); return obj; }
  unload() {
    if (this.spreadRoot) { this.scene.remove(this.spreadRoot); this.spreadRoot = null; }
    for (const o of this.owned) {
      if (o && o.isMaterial) for (const k of TEXTURE_SLOTS) if (o[k] && !this.shared.has(o[k])) { o[k].dispose(); this.disposedCount++; }
      if (o && o.dispose) { o.dispose(); this.disposedCount++; }
    }
    this.owned.clear(); this.tappedIds.clear();
  }
}
export class StoryNavigator {
  // catalogue: [{id, title, spreads: [cartridgeUrl,...]}]; fetcher injectable for tests/preload.
  constructor(catalogue, fetcher) { this.catalogue = catalogue; this.fetcher = fetcher; this._loadSeq = 0; this.cache = new Map(); this.current = null; }
  async load(storyId, spreadIndex) {
    const seq = ++this._loadSeq;
    const story = this.catalogue.find(s => s.id === storyId); if (!story) throw new Error(`unknown story ${storyId}`);
    const url = story.spreads[spreadIndex]; if (!url) throw new Error(`spread out of range ${spreadIndex}`);
    const data = this.cache.get(url) || await this.fetcher(url);
    if (seq !== this._loadSeq) return null; // stale load: discard
    this.cache.set(url, data); this.current = { storyId, spreadIndex, data };
    this.prefetchNeighbors(story, spreadIndex);
    return this.current;
  }
  prefetchNeighbors(story, idx) {
    for (const n of [idx - 1, idx + 1]) {
      const url = story.spreads[n]; if (!url || this.cache.has(url)) continue;
      Promise.resolve(this.fetcher(url)).then(d => this.cache.set(url, d)).catch(() => {});
    }
    // prune cache to current spread + neighbours (design §8)
    const keep = new Set([story.spreads[idx - 1], story.spreads[idx], story.spreads[idx + 1]].filter(Boolean));
    for (const k of [...this.cache.keys()]) if (!keep.has(k)) this.cache.delete(k);
  }
}
