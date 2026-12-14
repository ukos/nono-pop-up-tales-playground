# Raise Upon a Time ― A Book of Paper Worlds — v0.1 build notes

Title history: display title changed 2026-12-14 from "POP-UP TALES" to "Raise Upon a Time" (main title only; subtitle unchanged). Internal name `pop_up_tales`, directory, save key and repository names are intentionally unchanged.

PREMISE: This build represents the app as a whole (an interactive pop-up picture-book collection). It implements the engine foundation plus exactly one sample cartridge; it does not define the story catalogue.

## Source of truth
- Design: `popup-picture-book-architecture-2026-12-14.md` (Gemini design; integration/repo work is nono's side). Cartridge schemaVersion 1.2.0.
- Sample cartridge copied verbatim from the design doc into `cartridges/story_01_spread_02.json` (『霧の灯台と小さな山並み』), with ONE implementation-side addition, the `text` field below.

## Implemented (v0.1)
- `src/kinematics.js` — pure, Three.js-free deterministic kinematics: `rangeProgress`, `EASINGS` (linear/smoothstep/easeOutCubic/easeInOutCubic/blendedSmooth), `applyKinematics(cartridge, t, interaction)` returning page rotations and per-gimmick transform descriptors. Scrubbing to any t reproduces the same pose.
- `src/gimmicks.js` — `GIMMICK_REGISTRY` with all 4 types: `v_fold` (wings + dependent tiers, tap pitch delta), `parallelogram_link` (twin arms, prop kept level via counter-rotation), `pull_tab` (slide + tap extra slide), `flap` (hinge + tap extra angle).
- `src/cameraRig.js` — focus presets with exponential-damping interpolation, same-preset re-tap returns to overview, OrbitControls "start" cancels focus immediately.
- `src/manager.js` — `CartridgeManager` (shared vs owned disposables, traverse dispose incl. material textures, tapped-state reset) and `StoryNavigator` (catalogue, neighbour prefetch with cache pruning, `loadSeq` generation guard discarding stale loads).
- `src/sound.js` — `PaperSoundEngine`: Web Audio synthesis only, no audio files. Rustle tied to |Δt|/dt (gain + bandpass 1150–2100Hz, 70ms cooldown), per-type tap sounds (pull_tab sweep, flap highpass + thock, fold/link soft bandpass). AudioContext is created/resumed only inside click/touchend handlers. **No BGM code exists in this app** (BGM is undecided in the design; do not add until decided).
- `src/paper.js` — procedural paper textures (canvas roughnessMap grain, bumpMap fibre strokes, bumpScale 0.004), MeshStandardMaterial metalness 0 / roughness 1.
- Lighting per design §7: warm key DirectionalLight with shadows (bias/normalBias set), cool rim light, HemisphereLight, ACESFilmicToneMapping.
- UI: title screen per title-screen-menu-standard-2026-12-14 (safe-area+20px top, 56px buttons, 12px gaps, logo→buttons 20px, centred text, 「つづきから」 only when a save exists, 「はじめから」 asks 3 times in-page when a save exists). TOC screen lists catalogue spreads and navigates. Book screen: canvas, scrub slider for t, ひらく/とじる animation, 全体 (overview) button, tap gimmicks via raycast (drag threshold 6px so camera drags don't trigger taps).

## Implementation-side design decisions (recorded because the design doc is silent)
1. **Story text display**: the design has no text mechanism. Implementation: an optional cartridge field `text: { caption: string }`, rendered as a DOM overlay at the bottom of the book screen — never drawn into the 3D scene, so text stays crisp and independent of camera/spread state. Missing `text` renders an empty caption. This is an implementation proposal, open to replacement when the design side defines a text system.
2. **Orientation**: proposal = **landscape-primary, portrait-supported**. Rationale: a spread is wider than tall (2 × pageWidth 2.4 × pageDepth 3.2), so landscape frames the whole spread and focus presets as designed; portrait remains fully usable (title screen follows the portrait standard; the book camera still works, spread is letterboxed by distance). Title screen implements both: portrait = standard stacked layout, landscape = logo left pane / menu right pane (right pane scrolls only), per the standard.
3. **Save data**: localStorage `pop_up_tales_save_v1` = { storyId, spreadIndex, t }, written on spread open. Its existence alone drives 「つづきから」 visibility (standard-compliant).
4. **Three.js delivery**: ES modules via CDN import map (three@0.160.0, jsDelivr). No build step.
5. **flap hinge**: the sample uses `hingeEdge: "top"`, implemented as a pivot on the panel's back edge in spread space. Other edges are accepted by the schema but not yet given distinct geometry — future work, not silently faked.

## NOT decided / NOT implemented (do not invent)
- Story catalogue beyond the sample: undefined. TOC currently lists only the sample spread.
- BGM: undecided — no BGM code (see above).
- Illustrations: none, by design — coloured-paper 3D only.
- Logo image: prompt exists (`pop-up-tales-logo-prompt-en.md`); title screen currently uses a styled text lockup until a logo is adopted. App icons not yet generated (they follow logo adoption).
- GitHub push: awaiting user instruction. Repos ukos/nono-pop-up-tales (Private) / ukos/nono-pop-up-tales-playground (Public) were reported as being created on the planning side; not verified from this build environment (gh CLI not authenticated here).

## Verification
- `node tests/verify.mjs` — schema/gimmick-type coverage, apply(t) determinism (0.5 → 0.9 → 0.5 identical), page flattening monotonicity, range clamping, easing endpoints, tap isolation (only the tapped gimmick changes), every gimmick's focusPreset exists in the cartridge, StoryNavigator stale-load discard. All passed 2026-12-14.
- `node tests/verify-three.mjs` — headless Three.js check: all 4 gimmick builders build from the real cartridge, move between t=0 and t=1, change under tap state, and are deterministic in the scene graph. Passed 2026-12-14.
- **Browser rendering check: NOT completed.** The delegated browser could not reach the VM-local dev server (localhost is not reachable from the browser environment), so the actual rendered look (page posture, prop placement, caption rendering on device) remains unverified. It needs either the user's device check after a push (push awaits user instruction) or a user-side open of the local build. Do not read the headless checks as a visual verification.
