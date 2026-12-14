// Pure, Three.js-free kinematics. Deterministic: same (t, interaction) -> same transforms.
// This is the testable core of apply(t, interactionState).
export const EASINGS = {
  linear: x => x,
  smoothstep: x => x * x * (3 - 2 * x),
  easeOutCubic: x => 1 - Math.pow(1 - x, 3),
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

// Page pitch: at t=0 pages are closed (rotated up by maxClosedAngleDeg toward centre), at t=1 flat.
export function pageRotationY(t, pageSpec, maxClosedAngleDeg, side) {
  const u = localU(t, pageSpec);
  const closed = deg(maxClosedAngleDeg);
  // left page rotates + , right page rotates - , both flatten to 0
  return side === 'left' ? closed * (1 - u) : -closed * (1 - u);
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
