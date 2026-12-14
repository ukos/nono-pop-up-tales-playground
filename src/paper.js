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
    if (!cache.has(color)) cache.set(color, new THREE.MeshStandardMaterial({ color, roughness: 1.0, metalness: 0.0, roughnessMap: textures.roughnessMap, bumpMap: textures.bumpMap, bumpScale: 0.003, envMapIntensity: 0.45 }));
    return cache.get(color);
  }, cache,
  // sharedEdgeMaterial (design §7): one shared material for cut edges of every card.
  edge: new THREE.MeshStandardMaterial({ color: 0xe8dcc2, roughness: 1.0, metalness: 0.0 }) };
}
