// Gimmick registry: builders create Three.js objects; update() applies the pure
// kinematics descriptor from kinematics.js. Adding a type = adding a builder here.
import { gimmickTransform, deg } from './kinematics.js';

function card(THREE, w, h, d, front, back, mats) {
  // Box with front/back tones on the large faces; edges use a slightly darker tone via materials array.
  const geo = new THREE.BoxGeometry(w, h, d);
  const fm = mats.mat(front), bm = mats.mat(back), em = mats.edge || mats.mat(back);
  const mesh = new THREE.Mesh(geo, [em, em, em, em, fm, bm]);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}
function planeCard(THREE, w, h, front, back, mats) {
  const geo = new THREE.BoxGeometry(w, h, 0.024);
  const fm = mats.mat(front), bm = mats.mat(back), em = mats.edge || mats.mat(back);
  const mesh = new THREE.Mesh(geo, [em, em, em, em, fm, bm]);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

// Printed-art attachment (v0.12): an art texture is pasted onto the gimmick's
// show face, like a real pop-up book where the mechanism itself carries the
// illustration. v_fold wings show the left/right halves of one wide picture.
function artPlane(THREE, w, h, tex) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, transparent: true }));
  m.receiveShadow = true; return m;
}
// Cover-fit crop: piece art is delivered square (v-fold art is 2:1, shown as two
// square halves), but the show faces are not square. Crop the centre of the
// picture to the face's aspect instead of stretching it (2026-12-15 audit:
// 16 of 60 prop faces had aspect >2, worst 11.5 — a square picture pasted
// whole would have been squashed into a strip).
function coverTex(THREE, tex, planeAspect, sourceAspect = 1) {
  const t = tex.clone(); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  if (planeAspect > sourceAspect) { const ry = sourceAspect / planeAspect; t.repeat.set(1, ry); t.offset.set(0, (1 - ry) / 2); }
  else { const rx = planeAspect / sourceAspect; t.repeat.set(rx, 1); t.offset.set((1 - rx) / 2, 0); }
  t.needsUpdate = true; return t;
}
// A die-cut paper piece: the picture's keyed silhouette IS the object's
// shape (real pop-up book technique), not a rectangle with a picture on it.
function diePlane(THREE, w, h, tex) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, alphaTest: 0.45, side: THREE.DoubleSide }));
  m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.45 });
  m.castShadow = true; m.receiveShadow = true; return m;
}
function halfTex(THREE, tex, side, planeAspect) {
  // Each wing shows one half of the 2:1 picture; cover-crop within that half.
  const t = tex.clone(); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  const base = side === 'left' ? 0 : 0.5;
  if (planeAspect > 1) { const ry = 1 / planeAspect; t.repeat.set(0.5, ry); t.offset.set(base, (1 - ry) / 2); }
  else { const rx = 0.5 * planeAspect; t.repeat.set(rx, 1); t.offset.set(base + (0.5 - rx) / 2, 0); }
  t.needsUpdate = true; return t;
}

export const GIMMICK_REGISTRY = {
  v_fold(THREE, spec, mats) {
    const p = spec.params, group = new THREE.Group();
    group.position.set(...spec.anchor);
    const pivot = new THREE.Group(); group.add(pivot);
    const mkWing = (sign, color) => {
      const holder = new THREE.Group();
      const wing = planeCard(THREE, p.wingWidth, p.wingHeight, color, p.backColor, mats);
      wing.position.set(sign * p.wingWidth / 2, p.wingHeight / 2, 0);
      if (spec.artTex) { const aw = p.wingWidth * 0.96, ah = p.wingHeight * 0.94; const ap = artPlane(THREE, aw, ah, halfTex(THREE, spec.artTex, sign < 0 ? 'left' : 'right', aw / ah)); ap.position.z = 0.016; wing.add(ap); }
      holder.add(wing); holder.rotation.y = sign * 0; pivot.add(holder);
      return holder;
    };
    const leftWing = mkWing(-1, p.leftColor), rightWing = mkWing(1, p.rightColor);
    const tiers = (spec.tiers || []).map(tier => {
      const tg = new THREE.Group(); tg.position.set(...(tier.offset || [0,0,0]));
      const tp = new THREE.Group(); tg.add(tp);
      const mesh = planeCard(THREE, tier.params.width, tier.params.height, tier.params.frontColor, tier.params.backColor, mats);
      mesh.position.set(0, tier.params.height / 2, 0); tp.add(mesh); group.add(tg);
      return { spec: tier, pivot: tp };
    });
    return { id: spec.id, spec, group, focusPreset: spec.interactive?.focusPreset,
      update(t, interaction) { const k = gimmickTransform(spec, t, interaction);
        pivot.rotation.x = k.pitchRad;
        leftWing.rotation.y = k.foldRad; rightWing.rotation.y = -k.foldRad;
        for (const tr of tiers) { const tk = k.tiers.find(x => x.id === tr.spec.id); if (tk) tr.pivot.rotation.x = tk.pitchRad; } },
      hitMeshes: [leftWing.children[0], rightWing.children[0]] };
  },
  parallelogram_link(THREE, spec, mats) {
    const p = spec.params, group = new THREE.Group(); group.position.set(...spec.anchor);
    const mkArm = (z, color) => {
      const holder = new THREE.Group(); holder.position.set(0, 0, z);
      const arm = planeCard(THREE, 0.09, p.armLength, color, color, mats);
      arm.rotation.x = Math.PI / 2; // arm lies along Z when pitch=0 in local frame; length along Y of holder via mesh offset below
      arm.position.set(0, p.armLength / 2, 0); arm.rotation.set(0, 0, 0);
      holder.add(arm); group.add(holder); return holder;
    };
    const armA = mkArm(-p.armSpacingZ / 2, p.armAColor), armB = mkArm(p.armSpacingZ / 2, p.armBColor);
    const propGroup = new THREE.Group(); group.add(propGroup);
    const parts = spec.prop?.parts || [];
    if (spec.dieTex && parts.length) {
      // Die-cut piece (user requirement 2026-12-15: the object must have the
      // object's shape). The keyed picture stands alone on the arms — no box
      // assembly, no rectangular picture card behind or in front of it.
      const minX = Math.min(...parts.map(q => q.pivotOffset[0] - q.size[0] / 2));
      const maxX = Math.max(...parts.map(q => q.pivotOffset[0] + q.size[0] / 2));
      const minY = Math.min(...parts.map(q => q.pivotOffset[1] - q.size[1] / 2));
      const maxY = Math.max(...parts.map(q => q.pivotOffset[1] + q.size[1] / 2));
      const aw = maxX - minX, ah = maxY - minY;
      // The texture is pre-cropped to the piece itself (cream border baked
      // in), so the plane takes the piece's own aspect and stands on the
      // prop's base line — no float margin, no squash.
      const aspect = spec.dieAspect || 1;
      let pw = ah * aspect, ph = ah;
      if (pw > aw * 1.6) { pw = aw * 1.6; ph = pw / aspect; }
      const dp = diePlane(THREE, pw, ph, spec.dieTex);
      // The piece stands ON the arm tips (the prop group's origin), the way
      // a motif's glue tabs meet its struts — not on the old box assembly's
      // lowest part, which left it floating with a visible gap.
      dp.position.set((minX + maxX) / 2, ph / 2, 0);
      propGroup.add(dp);
      // Foreground presence (2026-12-15 restage): the die-cut piece is the
      // spread's foreground actor, so it stands larger than the old box
      // assembly's footprint; anchors moved it forward and off-centre.
      propGroup.scale.setScalar(1.3);
    } else {
      for (const part of parts) {
        const [w, h, d] = part.size;
        const mesh = card(THREE, w, Math.max(h, 0.024), d, part.frontColor, part.backColor, mats);
        // parts stack upward from the prop base (pivotOffset.y is the centre height)
        mesh.position.set(part.pivotOffset[0], part.pivotOffset[1], part.pivotOffset[2]);
        propGroup.add(mesh);
      }
      if (spec.artTex && parts.length) {
        // The front picture stands as one printed card over the whole prop's
        // bounding box (instruction doc: 正面いっぱい). Pasting it on the largest
        // single part squashed it on gate/bridge props, whose largest part is a
        // thin lintel strip (aspect up to 11.5; audit 2026-12-15).
        const minX = Math.min(...parts.map(q => q.pivotOffset[0] - q.size[0] / 2));
        const maxX = Math.max(...parts.map(q => q.pivotOffset[0] + q.size[0] / 2));
        const minY = Math.min(...parts.map(q => q.pivotOffset[1] - q.size[1] / 2));
        const maxY = Math.max(...parts.map(q => q.pivotOffset[1] + q.size[1] / 2));
        const frontZ = Math.max(...parts.map(q => q.pivotOffset[2] + q.size[2] / 2));
        const aw = (maxX - minX) * 0.96, ah = (maxY - minY) * 0.96;
        const ap = artPlane(THREE, aw, ah, coverTex(THREE, spec.artTex, aw / ah));
        ap.position.set((minX + maxX) / 2, (minY + maxY) / 2, frontZ + 0.004);
        propGroup.add(ap);
      }
    }
    return { id: spec.id, spec, group, focusPreset: spec.interactive?.focusPreset,
      update(t, interaction) { const k = gimmickTransform(spec, t, interaction);
        armA.rotation.x = k.pitchRad; armB.rotation.x = k.pitchRad;
        // prop rides the arm tips: forward by armLength along the pitch direction, kept level
        const r = p.armLength;
        propGroup.position.set(0, Math.cos(k.pitchRad) * r, -Math.sin(k.pitchRad) * r + 0);
        propGroup.rotation.x = k.propCounterPitchRad + k.pitchRad; // net 0 when keepPropLevel
        if (!p.keepPropLevel) propGroup.rotation.x = 0;
      },
      hitMeshes: propGroup.children };
  },
  pull_tab(THREE, spec, mats) {
    const p = spec.params, group = new THREE.Group(); group.position.set(...spec.anchor);
    const tab = card(THREE, p.tabWidth, p.tabHeight, p.tabDepth, p.frontColor, p.backColor, mats);
    tab.position.set(p.tabWidth / 2, p.tabHeight / 2, 0); group.add(tab);
    // a small boat card riding the tab
    const boat = planeCard(THREE, 0.34, 0.3, '#faf5ec', '#e4dac9', mats);
    boat.position.set(0.1, 0.17, 0);
    if (spec.artTex) { const ap = artPlane(THREE, 0.32, 0.28, coverTex(THREE, spec.artTex, 0.32 / 0.28)); ap.position.z = 0.016; boat.add(ap); }
    group.add(boat);
    return { id: spec.id, spec, group, focusPreset: spec.interactive?.focusPreset,
      update(t, interaction) { const k = gimmickTransform(spec, t, interaction); group.position.set(spec.anchor[0] + k.offset[0], spec.anchor[1] + k.offset[1], spec.anchor[2] + k.offset[2]); },
      hitMeshes: [tab, boat] };
  },
  flap(THREE, spec, mats) {
    // Hinge semantics aligned with the delivered data (design §3 + prototype): the anchor is the
    // hinge point; the panel extends away from it; axis is X for top/bottom, Z for left/right;
    // front/back colours go on the +Y / -Y faces of the horizontal panel.
    const p = spec.params, group = new THREE.Group(); group.position.set(...spec.anchor);
    const pivot = new THREE.Group(); group.add(pivot);
    let axis = 'x', offset = [0, p.height / 2, p.depth / 2];
    if (p.hingeEdge === 'bottom') { axis = 'x'; offset = [0, p.height / 2, -p.depth / 2]; }
    else if (p.hingeEdge === 'left') { axis = 'z'; offset = [p.width / 2, p.height / 2, 0]; }
    else if (p.hingeEdge === 'right') { axis = 'z'; offset = [-p.width / 2, p.height / 2, 0]; }
    const geo = new THREE.BoxGeometry(p.width, p.height, p.depth);
    const panel = new THREE.Mesh(geo, [mats.edge, mats.edge, mats.mat(p.frontColor), mats.mat(p.backColor), mats.edge, mats.edge]);
    panel.castShadow = panel.receiveShadow = true;
    if (spec.artTex) { const ap = artPlane(THREE, p.width * 0.92, p.depth * 0.92, coverTex(THREE, spec.artTex, p.width / p.depth)); ap.rotation.x = -Math.PI / 2; ap.position.y = p.height / 2 + 0.003; panel.add(ap); }
    panel.position.set(...offset); pivot.add(panel);
    return { id: spec.id, spec, group, focusPreset: spec.interactive?.focusPreset,
      update(t, interaction) { const k = gimmickTransform(spec, t, interaction); pivot.rotation.x = 0; pivot.rotation.z = 0; pivot.rotation[axis] = k.angleRad; },
      hitMeshes: [panel] };
  },
};
export function buildGimmick(THREE, spec, mats) {
  const b = GIMMICK_REGISTRY[spec.type];
  if (!b) throw new Error(`unregistered gimmick type: ${spec.type}`);
  return b(THREE, spec, mats);
}
