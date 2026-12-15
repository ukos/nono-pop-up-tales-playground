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
  if (h >= 200 && h < 255 && s >= 0.12 && l >= 0.22 && l < 0.5) return 'tile';
  if (h >= 40 && h < 62 && s > 0.35 && l >= 0.5) return 'thatch';
  if (s < 0.18) return (l >= 0.3 && l < 0.68) ? 'stone' : 'plain';
  if (h >= 75 && h < 165) return 'meadow';
  if (h >= 185 && h < 255) return 'water';
  if (h >= 18 && h < 48 && l < 0.55) return 'wood';
  if ((h < 16 || h >= 335) && s > 0.28) return 'brick';
  return 'plain';
}
export function makePrintTexture(THREE, baseHex, pattern) {
  // Printed artwork for every paper surface (v0.12, user instruction: texture the
  // gimmicks properly — no plain low-poly). 512px prints with per-element tone
  // jitter, mortar/grain lines and fibre noise, seeded per colour for stability.
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const x = cv.getContext('2d'); x.fillStyle = baseHex; x.fillRect(0, 0, S, S);
  const rnd = mulberry32([...baseHex].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7));
  const jit = (amt) => (rnd() - 0.5) * 2 * amt;
  x.lineJoin = 'round';
  if (pattern === 'brick') {
    const bh = 42, bw = 106;
    for (let r = 0; r * bh < S + bh; r++) for (let cx = -1; cx * bw < S + bw; cx++) {
      const ox = cx * bw + (r % 2) * bw / 2, oy = r * bh;
      x.fillStyle = `rgba(${jit(255) > 0 ? '255,255,255' : '0,0,0'},${Math.abs(jit(0.14)).toFixed(3)})`; x.fillRect(ox + 2, oy + 2, bw - 4, bh - 4);
      x.fillStyle = 'rgba(255,255,255,0.10)'; x.fillRect(ox + 2, oy + 2, bw - 4, 5);
    }
    x.strokeStyle = 'rgba(60,30,20,0.55)'; x.lineWidth = 3;
    for (let r = 0; r * bh <= S; r++) { x.beginPath(); x.moveTo(0, r * bh); x.lineTo(S, r * bh); x.stroke(); }
    for (let r = 0; r * bh < S; r++) for (let cx = 0; cx * bw <= S + bw; cx++) { const ox = cx * bw + (r % 2) * bw / 2; x.beginPath(); x.moveTo(ox, r * bh); x.lineTo(ox, r * bh + bh); x.stroke(); }
  } else if (pattern === 'tile') {
    const tw = 64, th = 46;
    for (let r = 0; r * th < S + th; r++) { x.fillStyle = `rgba(0,0,0,${(0.05 + rnd() * 0.08).toFixed(3)})`; x.fillRect(0, r * th, S, 8); for (let cx = -1; cx * tw < S + tw; cx++) { const ox = cx * tw + (r % 2) * tw / 2; x.beginPath(); x.arc(ox + tw / 2, r * th + th, tw / 2 - 2, Math.PI, 0); x.strokeStyle = 'rgba(20,24,40,0.5)'; x.lineWidth = 3; x.stroke(); x.fillStyle = `rgba(255,255,255,${(rnd() * 0.09).toFixed(3)})`; x.beginPath(); x.arc(ox + tw / 2, r * th + th, tw / 2 - 5, Math.PI * 1.15, Math.PI * 1.6); x.fill(); } }
  } else if (pattern === 'thatch') {
    x.lineWidth = 2.4;
    for (let i = 0; i < 2600; i++) { const px = rnd() * S, py = rnd() * S, l = 12 + rnd() * 22, a = Math.PI / 2 + (rnd() - 0.5) * 0.5; x.strokeStyle = rnd() > 0.5 ? 'rgba(255,240,190,0.20)' : 'rgba(120,85,20,0.20)'; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
    x.fillStyle = 'rgba(120,85,20,0.16)'; for (let r = 0; r < 9; r++) x.fillRect(0, r * 58 + 54, S, 4);
  } else if (pattern === 'stone') {
    const bh = 74, bw = 128;
    for (let r = 0; r * bh < S + bh; r++) for (let cx = -1; cx * bw < S + bw; cx++) { const ox = cx * bw + (r % 2) * bw / 2 + jit(6), oy = r * bh + jit(4); x.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${(rnd() * 0.13).toFixed(3)})`; x.beginPath(); x.roundRect(ox + 3, oy + 3, bw - 6, bh - 6, 14); x.fill(); x.strokeStyle = 'rgba(30,30,36,0.45)'; x.lineWidth = 3; x.stroke(); }
  } else if (pattern === 'wood') {
    const pw = 128;
    for (let px = 0; px < S; px += pw) { x.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${(rnd() * 0.10).toFixed(3)})`; x.fillRect(px, 0, pw, S); }
    x.lineWidth = 1.6;
    for (let i = 0; i < 90; i++) { const px = rnd() * S; x.strokeStyle = `rgba(60,35,15,${(0.10 + rnd() * 0.14).toFixed(3)})`; x.beginPath(); x.moveTo(px, 0); for (let py = 0; py <= S; py += 42) x.lineTo(px + Math.sin(py * 0.02 + i) * 3.2, py); x.stroke(); }
    for (let i = 0; i < 7; i++) { const kx = rnd() * S, ky = rnd() * S; x.strokeStyle = 'rgba(60,35,15,0.35)'; for (let rr = 3; rr < 13; rr += 3.4) { x.beginPath(); x.arc(kx, ky, rr, 0, 7); x.stroke(); } }
    x.fillStyle = 'rgba(40,22,8,0.55)'; for (let px = 0; px <= S; px += pw) x.fillRect(px - 1.5, 0, 3, S);
  } else if (pattern === 'water') {
    // Ink follows the base (v0.28.0, 案A): white motifs on a pale base were
    // invisible, so pale card backs read as blank grey boards. Light bases
    // get deep blue-grey ink instead.
    const [bh, bs, bl] = hexToHsl(baseHex); const ink = bl > 0.6 ? '38,48,84' : '255,255,255';
    x.lineWidth = 3;
    for (let r = 0; r < 11; r++) for (let cx = 0; cx < 6; cx++) { x.strokeStyle = `rgba(${ink},${(0.16 + rnd() * 0.16).toFixed(3)})`; x.beginPath(); x.arc(cx * 96 + (r % 2) * 48, r * 48 + 22, 24, Math.PI * 0.12, Math.PI * 0.88); x.stroke(); }
    x.fillStyle = `rgba(${ink},0.22)`; for (let i = 0; i < 130; i++) { x.beginPath(); x.arc(rnd() * S, rnd() * S, 1 + rnd() * 1.8, 0, 7); x.fill(); }
  } else if (pattern === 'meadow') {
    x.lineWidth = 2;
    for (let i = 0; i < 1500; i++) { const px = rnd() * S, py = rnd() * S, l = 6 + rnd() * 9; x.strokeStyle = rnd() > 0.45 ? 'rgba(255,255,230,0.13)' : 'rgba(10,50,16,0.16)'; x.beginPath(); x.moveTo(px, py); x.lineTo(px + jit(2.4), py - l); x.stroke(); }
    for (let i = 0; i < 60; i++) { const px = rnd() * S, py = rnd() * S; x.fillStyle = 'rgba(255,255,255,0.5)'; for (let pt = 0; pt < 5; pt++) { const a = pt / 5 * Math.PI * 2; x.beginPath(); x.arc(px + Math.cos(a) * 2.6, py + Math.sin(a) * 2.6, 1.7, 0, 7); x.fill(); } x.fillStyle = 'rgba(255,205,60,0.65)'; x.beginPath(); x.arc(px, py, 1.5, 0, 7); x.fill(); }
  } else if (pattern === 'night') {
    x.globalAlpha = 0.8; x.fillStyle = '#ffffff';
    for (let i = 0; i < 170; i++) { const px = rnd() * S, py = rnd() * S, r = 0.8 + rnd() * 1.9; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }
    x.globalAlpha = 1;
  } else {
    x.globalAlpha = 0.10; x.fillStyle = '#ffffff'; for (let i = 0; i < 2600; i++) x.fillRect(rnd() * S, rnd() * S, 1.5, 1.5); x.globalAlpha = 1;
    // Light bases also get dark fibre speckle (v0.28.0, 案A) so a pale face
    // still reads as printed paper stock, never as a blank board.
    const [, , bl2] = hexToHsl(baseHex);
    if (bl2 > 0.6) { x.fillStyle = 'rgba(52,44,28,0.13)'; for (let i = 0; i < 2000; i++) x.fillRect(rnd() * S, rnd() * S, 1.6, 1.6); }
  }
  x.globalAlpha = 0.05; x.fillStyle = '#000000'; for (let i = 0; i < 2400; i++) x.fillRect(rnd() * S, rnd() * S, 1.4, 1.4); x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
