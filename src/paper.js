// Procedural paper textures (canvas): roughnessMap with grain 0.84-0.96, bumpMap with fibre strokes.
export function makePaperTextures(THREE) {
  const S = 256;
  const rough = document.createElement('canvas'); rough.width = rough.height = S;
  const rc = rough.getContext('2d'); rc.fillStyle = '#ededed'; rc.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) { const v = 215 + Math.floor(Math.random() * 30); rc.fillStyle = `rgb(${v},${v},${v})`; rc.fillRect(Math.random() * S, Math.random() * S, 1.6, 1.6); }
  const bump = document.createElement('canvas'); bump.width = bump.height = S;
  const bc = bump.getContext('2d'); bc.fillStyle = '#808080'; bc.fillRect(0, 0, S, S);
  bc.strokeStyle = 'rgba(255,255,255,0.25)'; bc.lineWidth = 0.7;
  for (let i = 0; i < 1600; i++) { const x = Math.random() * S, y = Math.random() * S, a = Math.random() * Math.PI, l = 4 + Math.random() * 9; bc.beginPath(); bc.moveTo(x, y); bc.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); bc.stroke(); }
  const mk = c => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t; };
  return { roughnessMap: mk(rough), bumpMap: mk(bump) };
}
export function paperMaterialFactory(THREE, textures) {
  const cache = new Map();
  return { mat(color) {
    if (!cache.has(color)) {
      const pattern = patternForColor(color);
      const map = makePrintTexture(THREE, color, pattern);
      cache.set(color, new THREE.MeshStandardMaterial({ color: 0xffffff, map, roughness: 1.0, metalness: 0.0, roughnessMap: textures.roughnessMap, bumpMap: textures.bumpMap, bumpScale: 0.003, envMapIntensity: 0.45 }));
    }
    return cache.get(color);
  }, cache,
  // sharedEdgeMaterial (design §7): one shared material for cut edges of every card.
  edge: new THREE.MeshStandardMaterial({ color: 0xe8dcc2, roughness: 1.0, metalness: 0.0 }) };
}

// Printed-paper patterns (v0.8 enrichment, user instruction 2026-12-15: this is a
// picture book, not a game — flat low-poly alone is too plain). Each gimmick/page
// colour family gets a canvas-printed pattern used as the material map, so every
// surface carries paper-craft print detail. Seeded RNG keeps prints reproducible.
function mulberry32(a) { return function() { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hexToHsl(hex) { const n = parseInt(hex.slice(1), 16); const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); const l = (mx + mn) / 2; if (mx === mn) return [0, 0, l]; const d = mx - mn; const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); let h; if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)); else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; return [h * 60, s, l]; }
export function patternForColor(hex) {
  const [h, s, l] = hexToHsl(hex);
  if (l < 0.16) return 'night';
  if (s < 0.18) return 'plain';
  if (h >= 75 && h < 165) return 'meadow';
  if (h >= 185 && h < 255) return 'water';
  if (h >= 18 && h < 48 && l < 0.55) return 'wood';
  if ((h < 16 || h >= 335) && s > 0.28) return 'brick';
  return 'plain';
}
export function makePrintTexture(THREE, baseHex, pattern) {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const x = cv.getContext('2d'); x.fillStyle = baseHex; x.fillRect(0, 0, S, S);
  const rnd = mulberry32([...baseHex].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7));
  x.globalAlpha = 0.16; x.strokeStyle = '#ffffff'; x.fillStyle = '#ffffff';
  if (pattern === 'meadow') { for (let i = 0; i < 500; i++) { x.fillRect(rnd() * S, rnd() * S, 2, 3 + rnd() * 4); } x.globalAlpha = 0.5; for (let i = 0; i < 26; i++) { x.beginPath(); x.arc(rnd() * S, rnd() * S, 1.6, 0, 7); x.fill(); } }
  else if (pattern === 'water') { x.lineWidth = 2; for (let r = 0; r < 8; r++) for (let cx = 0; cx < 4; cx++) { x.beginPath(); x.arc(cx * 72 + (r % 2) * 36, r * 34 + 16, 16, Math.PI * 0.15, Math.PI * 0.85); x.stroke(); } }
  else if (pattern === 'wood') { x.lineWidth = 1.4; for (let i = 0; i < 22; i++) { const y = rnd() * S; x.beginPath(); x.moveTo(0, y); for (let px = 0; px <= S; px += 32) x.lineTo(px, y + Math.sin(px * 0.05 + i) * 2.4); x.stroke(); } }
  else if (pattern === 'brick') { x.lineWidth = 2; const bh = 32, bw = 64; for (let r = 0; r < S / bh; r++) { x.beginPath(); x.moveTo(0, r * bh); x.lineTo(S, r * bh); x.stroke(); for (let cx = 0; cx <= S / bw; cx++) { const ox = (r % 2) * bw / 2; x.beginPath(); x.moveTo(cx * bw + ox, r * bh); x.lineTo(cx * bw + ox, r * bh + bh); x.stroke(); } } }
  else if (pattern === 'night') { x.globalAlpha = 0.75; for (let i = 0; i < 90; i++) { const px = rnd() * S, py = rnd() * S, r = 0.8 + rnd() * 1.6; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); } }
  else { x.globalAlpha = 0.10; for (let i = 0; i < 2600; i++) { x.fillRect(rnd() * S, rnd() * S, 1.5, 1.5); } }
  x.globalAlpha = 0.05; x.fillStyle = '#000000'; for (let i = 0; i < 1600; i++) x.fillRect(rnd() * S, rnd() * S, 1.4, 1.4);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
