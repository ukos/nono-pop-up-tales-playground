// Gimmick registry: builders create Three.js objects; update() applies the pure
// kinematics descriptor from kinematics.js. Adding a type = adding a builder here.
import { gimmickTransform, deg } from './kinematics.js';

function card(THREE, w, h, d, front, back, mats) {
  // Box with the front/back prints on the large faces AND on the top/bottom
  // faces (v0.28.0, 案A): the plain edge material on +/-Y read as a blank
  // slab wherever a flat card lay face-up on the stage (the pull-tab's tab
  // was the worst case). Only the thin +/-X sides keep the cut-edge tone.
  const geo = new THREE.BoxGeometry(w, h, d);
  const fm = mats.mat(front), bm = mats.mat(back), em = mats.edge || mats.mat(back);
  const mesh = new THREE.Mesh(geo, [em, em, fm, bm, fm, bm]);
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
      if (spec.artTex) { const aw = p.wingWidth * 0.96, ah = p.wingHeight * 0.94; const ap = artPlane(THREE, aw, ah, halfTex(THREE, spec.artTex, sign < 0 ? 'left' : 'right', aw / ah)); ap.position.z = 0.016; wing.add(ap);
        // Back print (v0.28.0, 案A): the fold turns a wing's back toward the
        // reader on the outer sides, and the pale back print read as a blank
        // board — the largest blank in the scene. The same half-picture is
        // printed on the back, the way a real pop-up sheet is printed stock.
        const bp = artPlane(THREE, aw, ah, halfTex(THREE, spec.artTex, sign < 0 ? 'left' : 'right', aw / ah)); bp.rotation.y = Math.PI; bp.position.z = -0.016; wing.add(bp); }
      holder.add(wing); holder.rotation.y = sign * 0; pivot.add(holder);
      return holder;
    };
    const leftWing = mkWing(-1, p.leftColor), rightWing = mkWing(1, p.rightColor);
    const tiers = (spec.tiers || []).map(tier => {
      const tg = new THREE.Group(); tg.position.set(...(tier.offset || [0,0,0]));
      const tp = new THREE.Group(); tg.add(tp);
      const mesh = planeCard(THREE, tier.params.width, tier.params.height, tier.params.frontColor, tier.params.backColor, mats);
      mesh.position.set(0, tier.params.height / 2, 0); tp.add(mesh); group.add(tg);
      // Tier art (v0.28.0, 案A): tiers carried no picture at all, only the
      // pale colour prints, so they stood as blank boards inside the fold.
      // They now carry the fold's picture (centre crop) on both faces.
      if (spec.artTex) { const aw = tier.params.width * 0.96, ah = tier.params.height * 0.94;
        const ap = artPlane(THREE, aw, ah, coverTex(THREE, spec.artTex, aw / ah, 2)); ap.position.z = 0.016; mesh.add(ap);
        const bp = artPlane(THREE, aw, ah, coverTex(THREE, spec.artTex, aw / ah, 2)); bp.rotation.y = Math.PI; bp.position.z = -0.016; mesh.add(bp); }
      return { spec: tier, pivot: tp };
    });
    return { id: spec.id, spec, group, focusPreset: spec.interactive?.focusPreset,
      update(t, interaction) { const k = gimmickTransform(spec, t, interaction);
        // v0.42.0: folded, the wings lie toward the FRONT, on the page (they used to lie toward the back, hanging out past the book's back edge)
        pivot.rotation.x = k.pitchRad - 2 * (Math.PI / 180) * (p.closedPitchDeg ?? -88) * (1 - k.u);
        leftWing.rotation.y = k.foldRad; rightWing.rotation.y = -k.foldRad;
        for (const tr of tiers) { const tk = k.tiers.find(x => x.id === tr.spec.id); if (tk) tr.pivot.rotation.x = tk.pitchRad - 2 * (Math.PI / 180) * (tr.spec.params.closedPitchDeg ?? -86) * (1 - tk.u); } },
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
      // P1 pilot (story_05_spread_03): the building is a folded paper BOX,
      // not a flat picture — side walls hinged on the front wall's edges and
      // roof strips hinged on the gable's sloped edges fold flat against the
      // front (boxU=0) and form the volume as the prop stands (boxU=1).
      // Open-backed, theatre-style, like a real pop-up house. The front
      // die-cut plane stays the front wall and carries the art as texture.
      if (spec.box3d) {
        // Geometry fractions are per-building (B.*F override the pilot
        // cottage's values): a gable house has ridgeF > eavesF; a gate or
        // door (form 'flat' in the config tables) sets ridgeF == eavesF so
        // the two roof strips meet as one flat top slab.
        const B = spec.box3d, depth = ph * (B.depthF ?? 0.34), wallHalf = pw * (B.wallHalfF ?? 0.372), eavesY = ph * (B.eavesF ?? 0.50), ridgeY = ph * (B.ridgeF ?? 0.965);
        const cx = (minX + maxX) / 2;
        const mkWall = side => {
          const hinge = new THREE.Group(); hinge.position.set(cx + side * wallHalf, 0, -0.002);
          // B.baseF: some die arts carry scenery below the building (waves,
          // rocks, a fence) — the walls start at the building's own floor
          // line, not at the bottom of the picture.
          const wy0 = ph * (B.baseF ?? 0), wh = Math.max(eavesY - wy0, 0.02);
          const wall = planeCard(THREE, depth, wh, B.wallColor, B.wallColor, mats);
          wall.rotation.y = Math.PI / 2; wall.position.set(0, wy0 + wh / 2, -depth / 2);
          hinge.add(wall); propGroup.add(hinge); return hinge;
        };
        const wallL = mkWall(-1), wallR = mkWall(1);
        const eaveX = pw * (B.eaveF ?? 0.45), rise = ridgeY - eavesY, run = eaveX;
        const slopeLen = Math.hypot(run, rise);
        const mkRoof = side => {
          const hinge = new THREE.Group(); hinge.position.set(cx + side * eaveX, eavesY, 0.003);
          hinge.rotation.z = side < 0 ? Math.atan2(rise, run) : Math.atan2(rise, -run);
          const fold = new THREE.Group(); hinge.add(fold);
          const strip = planeCard(THREE, slopeLen, depth, B.roofColor, B.roofColor, mats);
          strip.rotation.x = -Math.PI / 2; strip.position.set(slopeLen / 2, 0, -depth / 2);
          fold.add(strip); propGroup.add(hinge); return { fold, side };
        };
        const roofL = mkRoof(-1), roofR = mkRoof(1);
        // Delivered print textures, when the spec carries them, replace the
        // flat colour materials on the side walls and roof strips. (wallL/R
        // are hinge groups and roofL/R are {fold} records — the materials
        // live on the card meshes inside them.)
        if (B.wallMat) for (const h of [wallL, wallR]) h.children[0].material = B.wallMat;
        if (B.roofMat) for (const r of [roofL, roofR]) r.fold.children[0].material = B.roofMat;
        // Optional balcony slab: a floor hinged on the front wall that
        // folds up flat against the front (boxU=0) and juts toward the
        // viewer when the building stands (boxU=1).
        let slab = null;
        if (B.slab) {
          const hinge = new THREE.Group(); hinge.position.set(cx, ph * B.slab.yF, 0.004);
          const m = planeCard(THREE, pw * (B.slab.wF ?? 0.8), B.slab.out, B.wallColor, B.wallColor, mats);
          if (B.wallMat) m.material = B.wallMat;
          m.rotation.x = Math.PI / 2; m.position.set(0, 0, B.slab.out / 2);
          hinge.add(m); propGroup.add(hinge); slab = hinge;
        }
        spec._box = { wallL, wallR, roofL, roofR, slab };
        // NOTE: no rigid base under the house here — anything rigid below the
        // front wall would poke through the page when the prop folds flat.
        // The base the house sits on is a step (段) built on the page itself
        // (see platforms in main.js).
      }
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
        // v0.35.0: folded book = folded prop. Until the arms start to lift it, the standee lies flat on the page (face up, top toward the back); it stands up as the page opens.
        const lieU = Math.min(1, Math.max(0, k.u / 0.45)); propGroup.rotation.x += -(Math.PI / 2) * (1 - lieU * lieU * (3 - 2 * lieU));
        if (spec._box) { const bu = lieU * lieU * (3 - 2 * lieU), f = (Math.PI / 2) * (1 - bu);
          spec._box.wallL.rotation.y = -f; spec._box.wallR.rotation.y = f;
          spec._box.roofL.fold.rotation.x = f; spec._box.roofR.fold.rotation.x = f;
          if (spec._box.slab) spec._box.slab.rotation.x = -f; }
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
    // +/-Z faces carry the prints too (v0.28.0, 案A): they are the faces a
    // reader actually sees once the flap stands open, and they were plain
    // edge material — a blank board in every spread.
    const panel = new THREE.Mesh(geo, [mats.edge, mats.edge, mats.mat(p.frontColor), mats.mat(p.backColor), mats.mat(p.frontColor), mats.mat(p.backColor)]);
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

// Building returns for a signature piece (user order 2026-12-17: every
// building is a solid, not a picture): side walls and a top slab set back
// from the front plane, textured with the building's materials, parented
// to the same pivot so they ride whatever the piece itself does (topple,
// split, rise). The front plane keeps the art; the returns give it depth.
// cfg: { depth, wallMat, roofMat, topF (top slab height as a fraction of
// h), sides: 'both' | 'outer' } in the piece's local frame, where the
// piece spans x in [x0, x0 + w] and y in [0, h].
function addReturns(THREE, parent, mats, x0, w, h, cfg) {
  const d = cfg.depth, topY = h * (cfg.topF ?? 0.94);
  const side = sx => {
    const m = planeCard(THREE, d, topY, '#8a7a5f', '#8a7a5f', mats);
    if (cfg.wallMat) m.material = cfg.wallMat;
    m.rotation.y = Math.PI / 2; m.position.set(sx, topY / 2, -d / 2);
    parent.add(m); return m;
  };
  side(x0 + 0.001); side(x0 + w - 0.001);
  const top = planeCard(THREE, w, d, '#8a7a5f', '#8a7a5f', mats);
  if (cfg.roofMat) top.material = cfg.roofMat;
  top.rotation.x = -Math.PI / 2; top.position.set(x0 + w / 2, topY, -d / 2);
  parent.add(top);
}

// A house shell for a piece that must stay a house while it moves as one
// rigid card (blow_wall's walls: they stand, lean and fall over). Side
// walls and gable roof strips in the link box's standing form, fixed —
// NOT addReturns' flat top slab, which bridges the three neighbouring
// houses into one beam and turns a fallen house into a plank. The shell
// rides the piece's pivot, so a fallen house falls as a house.
// cfg fractions are of the piece's own frame (x in [x0, x0+w], y in
// [0, h]): wallHalfF/eaveF where the walls and roof strips sit, eavesF/
// ridgeF the roof line, baseF lifts the walls above baked-in scenery.
function addShell(THREE, parent, mats, x0, w, h, cfg) {
  const depth = cfg.depth ?? 0.15;
  const cx = x0 + w / 2;
  const baseY = (cfg.baseF ?? 0) * h, eavesY = (cfg.eavesF ?? 0.5) * h, ridgeY = (cfg.ridgeF ?? 0.9) * h;
  const wallHalf = w * (cfg.wallHalfF ?? 0.38), eaveX = w * (cfg.eaveF ?? 0.45);
  const mk = mat => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat || new THREE.MeshStandardMaterial({ color: 0x8a7a5f, roughness: 0.95, side: THREE.DoubleSide })); m.castShadow = true; m.receiveShadow = true; return m; };
  for (const s of [-1, 1]) {
    const wall = mk(cfg.wallMat); wall.scale.set(depth, Math.max(eavesY - baseY, 0.02), 1);
    wall.rotation.y = Math.PI / 2; wall.position.set(cx + s * wallHalf, baseY + (eavesY - baseY) / 2, -depth / 2);
    parent.add(wall);
    const rise = ridgeY - eavesY, slopeLen = Math.hypot(eaveX, rise);
    const hinge = new THREE.Group(); hinge.position.set(cx + s * eaveX, eavesY, 0); hinge.rotation.z = s < 0 ? Math.atan2(rise, eaveX) : Math.atan2(rise, -eaveX);
    const strip = mk(cfg.roofMat); strip.scale.set(slopeLen, depth, 1); strip.rotation.x = -Math.PI / 2; strip.position.set(slopeLen / 2, 0, -depth / 2);
    hinge.add(strip); parent.add(hinge);
  }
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
        if (sig.returns) { const hw = H * aspect; addReturns(THREE, pivot, mats, sign < 0 ? -hw : 0, hw, H, sig.returns); }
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
    const strut = planeCard(THREE, 0.17, H - upperH + 0.14, '#b08954', '#8a6d3b', mats); // wood-tone print (v0.28.0, 案A; was pale blank cream)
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

// Signature batch 2 (2026-12-15): stories 1, 3, 4, 5, 7, 9, 10.
Object.assign(GIMMICK_REGISTRY, {
  // Story 1: the wolf's breath (paper ribbons) stretches out, then the
  // three houses go in material order — straw flat, wood leaning and
  // settling back, brick only shivering. Behaviour 'rise' reuses the
  // same hinges to build the houses instead (spreads 1 and 3).
  blow_wall(THREE, spec, mats) {
    const p = spec.params, sig = spec.sig || {}, group = new THREE.Group();
    group.position.set(...spec.anchor);
    const hits = [];
    const behaviour = p.behaviour || 'topple';
    const side = p.wolfSide === 'right' ? -1 : 1;
    let wolfRig = null; const ribbons = [];
    if (sig.wolf) {
      wolfRig = new THREE.Group(); wolfRig.position.set(-1.3 * side, 0, 0.02); group.add(wolfRig);
      const wolf = sigPiece(THREE, 0.62, sig.wolfAspect || 1.1, sig.wolf, mats);
      wolf.position.set(0, 0.31, 0); if (side < 0) wolf.scale.x = -1;
      wolfRig.add(wolf); hits.push(wolf);
      for (let i = 0; i < 3; i++) {
        const r = planeCard(THREE, 1, 0.055 - i * 0.01, '#d7ecfa', '#aecfe9', mats);
        r.visible = false; group.add(r); ribbons.push(r);
      }
    }
    const wallH = p.wallH ?? 0.8;
    const walls = [-0.62, 0.22, 1.0].map((x, i) => {
      const pivot = new THREE.Group(); pivot.position.set(x, 0, 0); group.add(pivot);
      const aspectI = (sig.wallAspects || [])[i] || 1.1;
      const m = sigPiece(THREE, wallH, aspectI, (sig.walls || [])[i], mats);
      m.position.set(0, wallH / 2, 0); pivot.add(m); hits.push(m);
      const sh = Array.isArray(sig.shells) ? sig.shells[i] : sig.shells;
      if (sh) addShell(THREE, pivot, mats, -wallH * aspectI / 2, wallH * aspectI, wallH, sh);
      return pivot;
    });
    return { id: spec.id, spec, group, focusPreset: spec.interactive?.focusPreset,
      update(t, interaction) { const k = gimmickTransform(spec, t, interaction);
        if (wolfRig) {
          const bu = Math.min(k.breathU, 1.1);
          wolfRig.rotation.z = -side * bu * 0.10;
          ribbons.forEach((r, i) => {
            const len = Math.max(bu - i * 0.14, 0) * (0.95 - i * 0.14);
            r.visible = len > 0.03;
            r.scale.x = Math.max(len, 0.001);
            r.position.set(-0.55 * side + side * len / 2, 0.36 - i * 0.1, 0.015);
            r.rotation.z = side * (i - 1) * 0.05;
          });
        }
        walls.forEach((pivot, i) => {
          const wu = (k.walls || [])[i] || 0;
          if (behaviour === 'rise') pivot.rotation.x = -deg(84) * (1 - wu); // v0.35.0: lies face up toward the back (was +84: hung over the front edge)
          else if (i === 0) pivot.rotation.x = deg(78) * wu;
          else if (i === 1) pivot.rotation.x = deg(55) * Math.sin(Math.min(wu, 1) * Math.PI * 0.85);
          else pivot.rotation.x = deg(3.2) * Math.sin(wu * 34) * wu;
        }); },
      hitMeshes: hits };
  },
  // Story 3: a throw over the top (the bear rides a rotor and lands
  // beyond the thrower), or mode 'leap': one piece jumps a parabola
  // (the koi climbing the waterfall).
  throw_arc(THREE, spec, mats) {
    const p = spec.params, sig = spec.sig || {}, group = new THREE.Group();
    group.position.set(...spec.anchor);
    const hits = [];
    if ((p.mode || 'throw') === 'leap') {
      const H = p.height ?? 0.6;
      const m = sigPiece(THREE, H, sig.pieceAspect || 1.2, sig.piece, mats);
      m.position.set(p.fromX ?? -0.8, H / 2, 0); group.add(m); hits.push(m);
      return { id: spec.id, spec, group, focusPreset: spec.interactive?.focusPreset,
        update(t, interaction) { const k = gimmickTransform(spec, t, interaction);
          const a = Math.min(k.arcU, 1);
          m.position.x = (p.fromX ?? -0.8) + ((p.toX ?? 0.8) - (p.fromX ?? -0.8)) * a;
          m.position.y = H / 2 + k.leapY;
          m.rotation.z = (0.5 - k.arcU) * 0.85; },
        hitMeshes: hits };
    }
    const throwerH = p.throwerH ?? 0.66, thrownH = p.thrownH ?? 0.6;
    const thrower = sigPiece(THREE, throwerH, sig.throwerAspect || 0.75, sig.thrower, mats);
    thrower.position.set(0.58, throwerH / 2, 0); group.add(thrower); hits.push(thrower);
    const rotor = new THREE.Group(); rotor.position.set(0.1, thrownH / 2 + 0.33, 0.012); group.add(rotor);
    const thrown = sigPiece(THREE, thrownH, sig.thrownAspect || 0.95, sig.thrown, mats);
    thrown.position.set(0.5, 0, 0); rotor.add(thrown); hits.push(thrown);
    return { id: spec.id, spec, group, focusPreset: spec.interactive?.focusPreset,
      update(t, interaction) { const k = gimmickTransform(spec, t, interaction);
        const a = Math.min(k.arcU, 1);
        rotor.rotation.z = k.arcU * Math.PI * (160 / 180);
        rotor.position.y = thrownH / 2 + 0.33 - a * a * 0.47; },
      hitMeshes: hits };
  },
  // Story 4 (and story 10's ending): a two-faced piece flips around its
  // vertical axis — man on one side, tiger on the other. The faces swap
  // visibility at the edge-on midpoint. A moonlight band sweeps across
  // while the flip runs.
  flip_turn(THREE, spec, mats) {
    const p = spec.params, sig = spec.sig || {}, group = new THREE.Group();
    group.position.set(...spec.anchor);
    const hits = [];
    const H = p.height ?? 0.92;
    const strut = planeCard(THREE, 0.17, H * 0.52, '#e8dcc2', '#d9c9a8', mats);
    strut.position.set(0.12, H * 0.26, -0.07); group.add(strut);
    const card = new THREE.Group(); group.add(card);
    const front = sigPiece(THREE, H, sig.frontAspect || 0.7, sig.front, mats);
    front.position.set(0, H / 2, 0.006); card.add(front); hits.push(front);
    const back = sigPiece(THREE, H, sig.backAspect || 0.9, sig.back, mats);
    back.position.set(0, H / 2, -0.006); back.rotation.y = Math.PI; back.visible = false;
    card.add(back); hits.push(back);
    const band = planeCard(THREE, 0.3, H * 1.12, '#f5ead0', '#e8d9ae', mats);
    band.position.set(-1.3, H * 0.55, 0.05); band.visible = false; group.add(band);
    return { id: spec.id, spec, group, focusPreset: spec.interactive?.focusPreset,
      update(t, interaction) { const k = gimmickTransform(spec, t, interaction);
        const fu = k.flipU;
        card.rotation.y = fu * Math.PI;
        const half = fu >= 0.5; front.visible = !half; back.visible = half;
        const mu = k.moonU || 0;
        band.visible = mu > 0.03 && mu < 0.97 && p.mode !== 'stall';
        band.position.x = -1.3 + mu * 2.6; band.rotation.z = 0.18; },
      hitMeshes: hits };
  },
  // Story 5: an oval mirror turns slowly; the face inside swaps queen
  // for princess at the edge-on midpoint. On apple spreads a paper
  // apple tumbles across the front and falls.
  mirror_turn(THREE, spec, mats) {
    const p = spec.params, sig = spec.sig || {}, group = new THREE.Group();
    group.position.set(...spec.anchor);
    const hits = [];
    const H = p.height ?? 1.0;
    const strut = planeCard(THREE, 0.16, H * 0.42, '#e8dcc2', '#d9c9a8', mats);
    strut.position.set(0.13, H * 0.21, -0.07); group.add(strut);
    const frame = sigPiece(THREE, H, sig.frameAspect || 0.87, sig.frame, mats);
    frame.position.set(0, H / 2, 0); group.add(frame); hits.push(frame);
    const spinner = new THREE.Group(); spinner.position.set(0, H * 0.53, 0.012); group.add(spinner);
    const faceH = H * 0.5;
    const faceA = sigPiece(THREE, faceH, sig.faceAAspect || 0.84, sig.faceA, mats);
    faceA.position.set(0, 0, 0.006); spinner.add(faceA); hits.push(faceA);
    const faceB = sigPiece(THREE, faceH, sig.faceBAspect || 0.93, sig.faceB, mats);
    faceB.position.set(0, 0, -0.006); faceB.rotation.y = Math.PI; faceB.visible = false;
    spinner.add(faceB);
    let apple = null;
    if (sig.apple) {
      apple = sigPiece(THREE, 0.3, sig.appleAspect || 0.96, sig.apple, mats);
      apple.visible = false; group.add(apple); hits.push(apple);
    }
    return { id: spec.id, spec, group, focusPreset: spec.interactive?.focusPreset,
      update(t, interaction) { const k = gimmickTransform(spec, t, interaction);
        spinner.rotation.y = (k.turnU || 0) * Math.PI;
        const half = (k.turnU || 0) >= 0.5; faceA.visible = !half; faceB.visible = half;
        if (apple) { const au = k.appleU || 0;
          apple.visible = au > 0.01;
          apple.position.set(-0.95 + au * 1.9, 1.06 - au * 0.82, 0.06);
          apple.rotation.z = au * 2.4; } },
      hitMeshes: hits };
  },
  // Story 7: a vine of folded segments unfolds joint by joint toward
  // the balcony; a rose opens at the tip. Mode 'drape' hangs the chain
  // downward instead (the tomb). growMax stops it short (the letter
  // that never arrives).
  vine_climb(THREE, spec, mats) {
    const p = spec.params, sig = spec.sig || {}, group = new THREE.Group();
    group.position.set(...spec.anchor);
    const hits = [];
    const N = p.segments ?? 5, segH = p.segH ?? 0.34, drape = p.mode === 'drape';
    const segs = [];
    let parent = group;
    for (let i = 0; i < N; i++) {
      const pivot = new THREE.Group();
      pivot.position.set(i === 0 ? 0 : (i % 2 ? 0.035 : -0.035), i === 0 ? 0 : segH * 0.82 * (drape ? -1 : 1), 0);
      parent.add(pivot);
      const m = sigPiece(THREE, segH, sig.segAspect || 0.56, sig.seg, mats);
      m.position.set(0, (segH / 2) * (drape ? -1 : 1), 0);
      if (drape) m.rotation.z = Math.PI;
      pivot.add(m); hits.push(m); segs.push(pivot); parent = pivot;
    }
    let rose = null;
    if (sig.rose) {
      rose = sigPiece(THREE, 0.3, sig.roseAspect || 0.95, sig.rose, mats);
      rose.position.set(0, segH * (drape ? -0.7 : 1.05), 0.012); rose.visible = false;
      parent.add(rose); hits.push(rose);
    }
    return { id: spec.id, spec, group, focusPreset: spec.interactive?.focusPreset,
      update(t, interaction) { const k = gimmickTransform(spec, t, interaction);
        segs.forEach((pivot, i) => {
          const raw = Math.max(0, Math.min(1, k.growU * N - i));
          const su = raw * raw * (3 - 2 * raw);
          pivot.rotation.x = deg(drape ? 96 : -96) * (1 - su);
          pivot.rotation.z = (k.tapU || 0) * 0.06 * (i % 2 ? 1 : -1);
        });
        if (rose) { rose.visible = k.roseU > 0.03; rose.scale.setScalar(Math.max(0.4 + 0.6 * k.roseU, 0.001)); } },
      hitMeshes: hits };
  },
  // Story 9: three cups slide in from three sides and meet at one
  // point while peach petals drift down. Mode 'fan': after meeting,
  // the cups open out into a triangle (the three kingdoms).
  cups_join(THREE, spec, mats) {
    const p = spec.params, sig = spec.sig || {}, group = new THREE.Group();
    group.position.set(...spec.anchor);
    const hits = [];
    const cupH = p.cupH ?? 0.3;
    const starts = [[-1.0, 0.5], [0, 0.74], [1.0, 0.5]];
    const joinPos = [[-0.17, 0.6], [0, 0.7], [0.17, 0.6]];
    const fanPos = [[-0.58, 0.48], [0, 0.9], [0.58, 0.48]];
    const cups = starts.map((s, i) => {
      const m = sigPiece(THREE, cupH, sig.cupAspect || 0.99, sig.cup, mats);
      m.position.set(s[0], cupH / 2, s[1]); group.add(m); hits.push(m); return m;
    });
    const petals = [];
    for (let i = 0; i < 5; i++) {
      const m = sigPiece(THREE, 0.16, sig.petalAspect || 0.76, sig.petal, mats);
      m.visible = false; group.add(m); petals.push(m);
    }
    return { id: spec.id, spec, group, focusPreset: spec.interactive?.focusPreset,
      update(t, interaction) { const k = gimmickTransform(spec, t, interaction);
        const ju = Math.min(k.joinU, 1), fu = p.mode === 'fan' ? (k.fanU || 0) : 0;
        cups.forEach((m, i) => {
          const tx = joinPos[i][0] + (fanPos[i][0] - joinPos[i][0]) * fu;
          const tz = joinPos[i][1] + (fanPos[i][1] - joinPos[i][1]) * fu;
          m.position.x = starts[i][0] + (tx - starts[i][0]) * ju;
          m.position.z = starts[i][1] + (tz - starts[i][1]) * ju;
          m.position.y = cupH / 2 + Math.sin(ju * Math.PI) * 0.04 + Math.max(k.joinU - 1, 0) * 0.3;
        });
        petals.forEach((m, i) => {
          const pu = (k.petals || [])[i] || 0;
          m.visible = pu > 0.02;
          m.position.set(Math.sin(i * 2.4) * 0.55 + Math.sin(pu * 5 + i) * 0.08, 1.25 - pu * 1.12, 0.62 + Math.cos(i * 2.4) * 0.15);
          m.rotation.z = pu * 3 + i;
        }); },
      hitMeshes: hits };
  },
  // Story 10: a rose petal spirals down — and stops just short of the
  // floor (the spell's last moment). The rose under its dome stands by;
  // on the final spread the Beast flips into the Prince beside it.
  petal_fall(THREE, spec, mats) {
    const p = spec.params, sig = spec.sig || {}, group = new THREE.Group();
    group.position.set(...spec.anchor);
    const hits = [];
    if (sig.roseProp) {
      const roseH = p.roseH ?? 0.85;
      const rp = sigPiece(THREE, roseH, sig.rosePropAspect || 1, sig.roseProp, mats);
      rp.position.set(-0.58, roseH / 2, 0); group.add(rp); hits.push(rp);
    }
    const petal = sigPiece(THREE, 0.2, sig.petalAspect || 0.81, sig.petal, mats);
    group.add(petal); hits.push(petal);
    let card = null, front = null, back = null;
    if (sig.flipFront) {
      const H = p.flipH ?? 0.8;
      card = new THREE.Group(); card.position.set(0.62, 0, 0.01); group.add(card);
      front = sigPiece(THREE, H, sig.flipFrontAspect || 0.62, sig.flipFront, mats);
      front.position.set(0, H / 2, 0.006); card.add(front); hits.push(front);
      back = sigPiece(THREE, H, sig.flipBackAspect || 0.37, sig.flipBack, mats);
      back.position.set(0, H / 2, -0.006); back.rotation.y = Math.PI; back.visible = false;
      card.add(back); hits.push(back);
    }
    return { id: spec.id, spec, group, focusPreset: spec.interactive?.focusPreset,
      update(t, interaction) { const k = gimmickTransform(spec, t, interaction);
        const fu = k.fallU;
        const ang = fu * (p.turns ?? 2.2) * Math.PI * 2;
        const rad = 0.34 * (1 - fu * 0.45);
        petal.position.set(-0.3 + Math.cos(ang) * rad + fu * 0.35, (p.topY ?? 1.15) - fu * (p.drop ?? 0.95) * (p.stopAt ?? 0.92), 0.05);
        petal.rotation.z = ang * 0.8; petal.rotation.x = Math.sin(ang) * 0.5;
        if (card) { const flu = Math.min(k.flipU || 0, 1);
          card.rotation.y = flu * Math.PI;
          const half = flu >= 0.5; front.visible = !half; back.visible = half; } },
      hitMeshes: hits };
  },
});

export function buildGimmick(THREE, spec, mats) {
  const b = GIMMICK_REGISTRY[spec.type];
  if (!b) throw new Error(`unregistered gimmick type: ${spec.type}`);
  return b(THREE, spec, mats);
}
