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
// Signature-gimmick piece: a die-cut plane when art is wired, a plain paper
// card otherwise (headless tests build cartridges without textures).
function sigPiece(THREE, h, aspect, tex, mats, fallback = '#e8dcc2') {
  if (tex) return diePlane(THREE, h * aspect, h, tex);
  return planeCard(THREE, h * aspect, h, fallback, fallback, mats);
}

Object.assign(GIMMICK_REGISTRY, {
  // Drifts sideways with the opening, then (optionally) splits into two
  // hinged halves with a core piece appearing between them. Story 2:
  // peach (drift+split+core), Onigashima gate (split only), treasure
  // boat (drift only, whole piece).
  drift_split(THREE, spec, mats) {
    const p = spec.params, sig = spec.sig || {}, group = new THREE.Group();
    group.position.set(...spec.anchor);
    const rig = new THREE.Group(); group.add(rig);
    const H = p.height ?? 0.95;
    const hits = [];
    let leftPivot = null, rightPivot = null, core = null, whole = null;
    if (sig.left && sig.right) {
      const mkHalf = (tex, aspect, sign) => {
        const pivot = new THREE.Group(); pivot.position.set(0, 0, 0.001);
        const m = sigPiece(THREE, H, aspect, tex, mats);
        m.position.set(sign * (H * aspect) / 2, H / 2, 0);
        pivot.add(m); rig.add(pivot); hits.push(m);
        return pivot;
      };
      leftPivot = mkHalf(sig.left, sig.leftAspect || 0.45, -1);
      rightPivot = mkHalf(sig.right, sig.rightAspect || 0.45, 1);
      if (sig.core) {
        core = sigPiece(THREE, H * 0.66, sig.coreAspect || 0.9, sig.core, mats);
        core.position.set(0, (H * 0.66) / 2, 0.02); core.visible = false;
        rig.add(core); hits.push(core);
      }
    } else {
      // Whole-piece drift (treasure boat), or a plain fallback when no art
      // is wired (headless tests build cartridges without textures).
      whole = sigPiece(THREE, H, sig.wholeAspect || 1, sig.whole, mats);
      whole.position.set(0, H / 2, 0); rig.add(whole); hits.push(whole);
    }
    return { id: spec.id, spec, group, focusPreset: spec.interactive?.focusPreset,
      update(t, interaction) { const k = gimmickTransform(spec, t, interaction);
        rig.position.x = (p.fromX ?? 0) + ((p.toX ?? 0) - (p.fromX ?? 0)) * k.driftU;
        rig.position.y = k.bobY || 0;
        if (leftPivot) { const s = k.splitU, open = s * 0.62, sc = Math.min(s, 1);
          leftPivot.rotation.y = -open; rightPivot.rotation.y = open;
          leftPivot.position.x = -sc * 0.10; rightPivot.position.x = sc * 0.10;
          if (core) { const cs = 0.35 + 0.65 * sc; core.scale.setScalar(cs); core.visible = sc > 0.02; }
        } },
      hitMeshes: hits };
  },
  // The wolf's jaw scissors open; the ear and the eye pop out in sequence
  // (the tale's "what big ears / what big eyes" as a mechanism). Story 6.
  jaw_open(THREE, spec, mats) {
    const p = spec.params, sig = spec.sig || {}, group = new THREE.Group();
    group.position.set(...spec.anchor);
    const H = p.headH ?? 1.05, hits = [];
    const upperH = H * 0.68, upperW = upperH * (sig.upperAspect || 1);
    // A plain paper strut carries the head (the standard pop-up support,
    // hidden behind the head itself).
    const strut = planeCard(THREE, 0.17, H - upperH + 0.14, '#e8dcc2', '#d9c9a8', mats);
    strut.position.set(upperW * 0.18, (H - upperH + 0.14) / 2, -0.06); group.add(strut);
    const upper = sigPiece(THREE, upperH, sig.upperAspect || 1, sig.upper, mats);
    upper.position.set(0, H - upperH / 2, 0); group.add(upper); hits.push(upper);
    const ear = sigPiece(THREE, H * 0.34, sig.earAspect || 0.77, sig.ear, mats);
    ear.position.set(-upperW * 0.16, H * 0.34, -0.014); group.add(ear); hits.push(ear);
    const jawPivot = new THREE.Group();
    jawPivot.position.set(upperW * 0.30, H - upperH + 0.10, 0.004); group.add(jawPivot);
    const jawH = H * 0.26, jawW = jawH * (sig.jawAspect || 2.2);
    const jaw = sigPiece(THREE, jawH, sig.jawAspect || 2.2, sig.jaw, mats);
    jaw.position.set(-jawW * 0.36, -jawH / 2 + 0.02, 0); jawPivot.add(jaw); hits.push(jaw);
    const eye = sigPiece(THREE, H * 0.21, sig.eyeAspect || 1, sig.eye, mats);
    eye.position.set(-upperW * 0.13, H * 0.62, 0.016); eye.visible = false;
    group.add(eye); hits.push(eye);
    return { id: spec.id, spec, group, focusPreset: spec.interactive?.focusPreset,
      update(t, interaction) { const k = gimmickTransform(spec, t, interaction);
        jawPivot.rotation.z = k.jawU * deg(p.jawDeg ?? 36);
        ear.position.y = H * 0.34 + k.earU * H * 0.52;
        eye.visible = k.eyeU > 0.03;
        eye.scale.setScalar(0.5 + 0.5 * k.eyeU); },
      hitMeshes: hits };
  },
  // Ships lean together in the south-east wind; then flames ignite ship
  // to ship with a phase lag (causality as a mechanism). Story 8.
  wind_ignite(THREE, spec, mats) {
    const p = spec.params, sig = spec.sig || {}, group = new THREE.Group();
    group.position.set(...spec.anchor);
    const heights = p.shipH || [0.62];
    const xs = heights.length === 1 ? [0] : heights.map((_, i) => (i - (heights.length - 1) / 2) * 0.92);
    const hits = [], ships = [];
    heights.forEach((sh, i) => {
      const rig = new THREE.Group(); rig.position.set(xs[i], 0, i === 1 ? 0 : 0.10); group.add(rig);
      const ship = sigPiece(THREE, sh, (sig.shipAspects || [])[i] || 1.2, (sig.ships || [])[i], mats);
      ship.position.set(0, sh / 2, 0); rig.add(ship); hits.push(ship);
      let flame = null;
      if (sig.flame) {
        flame = sigPiece(THREE, sh * 0.9, sig.flameAspect || 0.85, sig.flame, mats);
        flame.position.set(0.04, sh * 0.66 + (sh * 0.9) / 2, 0.012); flame.visible = false;
        rig.add(flame); hits.push(flame);
      }
      let flag = null;
      if (sig.flag && i === Math.floor(heights.length / 2)) {
        flag = sigPiece(THREE, sh * 0.85, sig.flagAspect || 0.5, sig.flag, mats);
        flag.position.set(0.16, sh + (sh * 0.85) / 2 - 0.06, 0.006);
        rig.add(flag); hits.push(flag);
      }
      ships.push({ rig, flame, flag });
    });
    return { id: spec.id, spec, group, focusPreset: spec.interactive?.focusPreset,
      update(t, interaction) { const k = gimmickTransform(spec, t, interaction);
        ships.forEach((s, i) => {
          s.rig.rotation.z = -k.leanU * deg(6);
          if (s.flame) { const fu = (k.flames || [])[i] || 0;
            const sc = fu * (1 + 0.07 * Math.sin(t * 43 + i * 2.3));
            s.flame.visible = sc > 0.02; s.flame.scale.setScalar(Math.max(sc, 0.001));
            s.flame.rotation.z = -k.leanU * 0.30; }
          if (s.flag) s.flag.rotation.z = -k.leanU * 0.20;
        }); },
      hitMeshes: hits };
  },
});

export function buildGimmick(THREE, spec, mats) {
  const b = GIMMICK_REGISTRY[spec.type];
  if (!b) throw new Error(`unregistered gimmick type: ${spec.type}`);
  return b(THREE, spec, mats);
}
