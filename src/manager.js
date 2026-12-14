// CartridgeManager (dispose management) + StoryNavigator (catalogue, neighbour preload, loadSeq race guard).
export class CartridgeManager {
  constructor(scene) { this.scene = scene; this.spreadRoot = null; this.owned = new Set(); this.shared = new Set(); this.tappedIds = new Set(); }
  markShared(obj) { this.shared.add(obj); return obj; }
  track(obj) { if (!this.shared.has(obj)) this.owned.add(obj); return obj; }
  unload() {
    if (this.spreadRoot) {
      this.scene.remove(this.spreadRoot);
      this.spreadRoot.traverse(o => {
        if (o.geometry && !this.shared.has(o.geometry)) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
        for (const m of mats) { if (this.shared.has(m)) continue; for (const k of ['map','roughnessMap','bumpMap','normalMap']) if (m[k] && !this.shared.has(m[k])) m[k].dispose(); m.dispose(); }
      });
      this.spreadRoot = null;
    }
    for (const o of this.owned) if (o.dispose) o.dispose();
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
    // prune cache to current story's spreads to bound memory
    const keep = new Set(story.spreads);
    for (const k of [...this.cache.keys()]) if (!keep.has(k)) this.cache.delete(k);
  }
}
