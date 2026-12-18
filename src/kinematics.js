// Pure, Three.js-free kinematics. Deterministic: same (t, interaction) -> same transforms.
// This is the testable core of apply(t, interactionState).
export const EASINGS = {
  linear: x => x,
  smoothstep: x => x * x * (3 - 2 * x),
  // Zero first AND second derivatives at both ends: the softest standard
  // ease — motion gathers and settles without a jerk at either end.
  smootherstep: x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); },
  easeOutCubic: x => 1 - Math.pow(1 - x, 3),
  easeInCubic: x => x * x * x,
  easeInOutSine: x => -(Math.cos(Math.PI * x) - 1) / 2,
  easeInOutCubic: x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  blendedSmooth: x => {
    const s = x * x * (3 - 2 * x);
    return s * 0.7 + (1 - Math.pow(1 - x, 3)) * 0.3;
  },
};
export function easingByName(name) { return EASINGS[name] || EASINGS.smoothstep; }
export function clamp01(x) { return Math.min(1, Math.max(0, x)); }
export function rangeProgress(t, range) {
  if (!range) return clamp01(t);
  const [a, b] = range;
  if (b <= a) return t >= b ? 1 : 0;
  return clamp01((t - a) / (b - a));
}
export function localU(t, spec) { return easingByName(spec.easing)(rangeProgress(t, spec.range)); }
export const deg = d => (d * Math.PI) / 180;

// Page pitch: pages lie FLAT at every t (user decision 2026-12-15, device
// report on v0.26.0). The original model rotated both pages up by
// maxClosedAngleDeg (88) toward the centre at t=0; on the table-top stage
// that read as a tall sheet standing in the middle of the book, not as a
// closed book. Closed means flat: the opening motion is carried by the
// gimmicks rising and the backdrop card rising.
export function pageRotationY(t, pageSpec, maxClosedAngleDeg, side) {
  return 0;
}

// Per-gimmick deterministic transform descriptors (no scene objects here).
export function gimmickTransform(spec, t, interaction = {}) {
  const u = localU(t, spec);
  const active = !!interaction[spec.id];
  const p = spec.params || {};
  switch (spec.type) {
    case 'v_fold': {
      const pitch = deg(p.closedPitchDeg ?? -88) * (1 - u) + (active ? deg((spec.interactive?.tapPitchDeltaDeg) || 0) : 0);
      return { u, pitchRad: pitch, foldRad: deg(p.foldAngleDeg ?? 38) * u,
        tiers: (spec.tiers || []).map(tier => ({ id: tier.id, u: localU(t, tier), pitchRad: deg(tier.params.closedPitchDeg ?? -86) * (1 - localU(t, tier)) })) };
    }
    case 'parallelogram_link': {
      const pitch = deg(p.closedPitchDeg ?? 86) + (deg(p.openPitchDeg ?? 14) - deg(p.closedPitchDeg ?? 86)) * u
        + (active ? deg((spec.interactive?.tapPitchDeltaDeg) || 0) : 0);
      return { u, pitchRad: pitch, propCounterPitchRad: p.keepPropLevel ? -pitch : 0 };
    }
    case 'pull_tab': {
      const base = (p.closedOffset || [0,0,0]).map((c, i) => c + ((p.openOffset || [0,0,0])[i] - c) * u);
      // Design v2026-12-15: toggle is implied by the presence of extraSlide (no tapToggleSlide flag).
      const extra = active ? (spec.interactive?.extraSlide || [0,0,0]) : [0,0,0];
      return { u, offset: base.map((c, i) => c + extra[i]) };
    }
    case 'flap': {
      const angle = deg(p.closedAngleDeg ?? 0) + (deg(p.openAngleDeg ?? -115) - deg(p.closedAngleDeg ?? 0)) * u
        + (active ? deg(spec.interactive?.extraAngleDeg || 0) : 0);
      return { u, angleRad: angle };
    }
    // Signature gimmicks (2026-12-15): per-story mechanisms, several spreads
    // per story. All phases are pure functions of t; a tap nudges the main
    // phase forward, like the other types' tap deltas.
    case 'drift_split': {
      const driftU = easingByName(spec.easing)(rangeProgress(t, p.driftRange || [0.08, 0.55]));
      let splitU = p.splitRange ? EASINGS.smoothstep(rangeProgress(t, p.splitRange)) : 0;
      // A tap overshoots the split a little (may exceed 1; the builder
      // clamps the parts that must stay in range).
      if (active) splitU += 0.18;
      return { u, driftU, splitU, bobY: Math.sin(driftU * Math.PI) * (p.bobAmp ?? 0) };
    }
    case 'jaw_open': {
      let jawU = EASINGS.smoothstep(rangeProgress(t, p.jawRange || [0.3, 0.92]));
      if (active) jawU += 0.18; // tap overshoot, as above
      return { u, jawU,
        earU: EASINGS.smoothstep(rangeProgress(t, p.earRange || [0.45, 0.72])),
        eyeU: EASINGS.smoothstep(rangeProgress(t, p.eyeRange || [0.58, 0.85])) };
    }
    case 'wind_ignite': {
      let leanU = EASINGS.smoothstep(rangeProgress(t, p.leanRange || [0.12, 0.45]));
      if (active) leanU += 0.12; // tap overshoot, as above
      const flames = [0, 1, 2].map(i => (p.ignite
        ? EASINGS.easeOutCubic(rangeProgress(t, [(p.igniteStart ?? 0.5) + i * (p.igniteStep ?? 0.13), (p.igniteStart ?? 0.5) + i * (p.igniteStep ?? 0.13) + (p.igniteDur ?? 0.16)]))
        : 0));
      return { u, leanU, flames };
    }
    // Signature batch 2 (2026-12-15): the remaining seven stories.
    case 'blow_wall': {
      // The wolf's breath stretches out first; then the walls go, weakest
      // first (per-wall delay). A tap puffs the breath further.
      let breathU = EASINGS.smoothstep(rangeProgress(t, p.breathRange || [0.12, 0.45]));
      if (active) breathU += 0.15;
      const delays = p.wallDelays || [0.4, 0.52, 0.64], dur = p.wallDur ?? 0.26;
      const walls = delays.map(d => EASINGS.smoothstep(rangeProgress(t, [d, d + dur])));
      return { u, breathU, walls };
    }
    case 'throw_arc': {
      // One smooth arc: a throw over the top, or (mode leap) a parabolic
      // jump. arcU is the shared progress; the builder shapes the path.
      let arcU = EASINGS.smoothstep(rangeProgress(t, p.arcRange || [0.25, 0.9]));
      if (active) arcU = Math.min(arcU + 0.12, 1.15);
      return { u, arcU, leapY: Math.sin(Math.min(arcU, 1) * Math.PI) * (p.leapH ?? 0.55) };
    }
    case 'flip_turn': {
      // A card flips around its vertical axis. Mode 'stall': the flip
      // climbs part-way and falls back — the change that cannot complete.
      const fu = EASINGS.smoothstep(rangeProgress(t, p.flipRange || [0.3, 0.85]));
      const flipU = (p.mode === 'stall' ? Math.sin(fu * Math.PI) * 0.85 : fu) + (active ? 0.15 : 0);
      return { u, flipU, moonU: rangeProgress(t, p.flipRange || [0.3, 0.85]) };
    }
    case 'mirror_turn': {
      const turnU = rangeProgress(t, p.turnRange || [0.2, 0.9]) + (active ? 0.12 : 0);
      return { u, turnU, appleU: p.apple ? EASINGS.easeInCubic(rangeProgress(t, p.appleRange || [0.55, 0.95])) : 0 };
    }
    case 'vine_climb': {
      let growU = rangeProgress(t, p.growRange || [0.15, 0.9]);
      if (p.growMax) growU = Math.min(growU, p.growMax);
      if (active) growU = Math.min(growU + 0.1, 1);
      return { u, growU, tapU: active ? 1 : 0, roseU: Math.min(EASINGS.smoothstep(rangeProgress(t, p.roseRange || [0.8, 0.97])) + (active ? 0.2 : 0), 1.25) };
    }
    case 'cups_join': {
      let joinU = EASINGS.smoothstep(rangeProgress(t, p.joinRange || [0.2, 0.8]));
      if (active) joinU += 0.15;
      const petals = [0, 1, 2, 3, 4].map(i => EASINGS.easeOutCubic(rangeProgress(t, [(p.petalStart ?? 0.55) + i * 0.07, (p.petalStart ?? 0.55) + i * 0.07 + 0.3])));
      return { u, joinU, fanU: EASINGS.smoothstep(rangeProgress(t, p.fanRange || [0.82, 0.97])), petals };
    }
    case 'petal_fall': {
      const fallU = EASINGS.easeInOutSine(rangeProgress(t, p.fallRange || [0.15, 0.95])) + (active ? 0.1 : 0);
      return { u, fallU,
        domeU: EASINGS.smoothstep(rangeProgress(t, p.domeRange || [0.55, 0.9])),
        flipU: p.flip ? EASINGS.smoothstep(rangeProgress(t, p.flipRange || [0.7, 0.97])) + (active ? 0.15 : 0) : 0 };
    }
    default: throw new Error(`unknown gimmick type: ${spec.type}`);
  }
}
export function applyKinematics(cartridge, t, interaction = {}) {
  const out = { t, pages: {}, gimmicks: {} };
  out.pages.left = pageRotationY(t, cartridge.book.leftPage, cartridge.book.maxClosedAngleDeg, 'left');
  out.pages.right = pageRotationY(t, cartridge.book.rightPage, cartridge.book.maxClosedAngleDeg, 'right');
  for (const g of cartridge.gimmicks || []) out.gimmicks[g.id] = gimmickTransform(g, t, interaction);
  return out;
}
