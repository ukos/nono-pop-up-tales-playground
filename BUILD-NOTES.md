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

## v0.2 — design update 2026-12-15 (Raise_Upon_a_Time.md)
Intake-checked against the v0.1 design: cartridge diff is value/colour changes plus `cartridgeId: story_01_spread_02 → story_01_spread_01`, `spreadIndex: 1 → 0`, title 『霧の灯台と小さな山並み』→『霧の灯台と山並み』, and REMOVED fields (`prop.id`, `parts[].kind`, `interactive.tapToggleSlide`, `interactive.tapToggleOpen`). No scale/range/angle changes; all IDs and focusPreset references still resolve. Toggle semantics updated: pull_tab/flap toggling is now implied by the presence of `extraSlide`/`extraAngleDeg`.
- §9 `GimmickInteractionController` (src/interaction.js): tap only when elapsed ≤450ms and moved ≤5px (mouse) / ≤10px (touch/pen) and no OrbitControls start; hover is mouse-only, frame-throttled, cursor grab/grabbing/pointer, warm highlight emissive 0xffdfad × 0.09 with save/restore; tap order = toggle → apply(currentT) → sound → toggleFocusPreset.
- §10 `IntroSequenceController` (src/intro.js): splash → opening (1.65s, easeInOutCubic, t=0 → defaultSpreadT, paper sound linked) → done; slider/story operations call cancelToInteractive; Title button performs openSplash() resets (taps cleared, interaction reset, snapTo overview, apply(0), tracker reset) and returns to the title screen. The title screen itself still follows the title-screen standard (はじめから/つづきから/もくじ, 3× confirmation) — the splash phase is that screen, and opening starts on はじめから.
- §11 minimal glass UI: click-through overlay, topbar (work title, spread title, story buttons with is-active, prev/next with disabled at bounds, page counter, Title, sound toggle with aria-pressed), bottom dock (Play/Pause autoplay, slider + numeric t in tabular-nums, Overview, Disposed/Cache counters), midnight-navy glass rgba(13,19,33,0.74) + blur(10px), gold accent #e6b370, max-width 640px adjustments. Autoplay interpretation (implementation-side): Play advances t toward 1 over ~6s and stops; at t=1 Play restarts from 0.
- §5 unload reworked: owned disposables disposed texture-slots first (TEXTURE_SLOTS), then material/geometry; paper maps, sharedEdgeMaterial, desk and the cached paper materials are shared and never disposed. Geometries are tracked at build time.
- §7: bumpScale 0.003, bumpMap fibre strokes ~1600, sharedEdgeMaterial on all card edges and page edges.
- §6: rustle threshold |Δt| > 0.003. Audio unlock remains click/touchend/input per the house iOS rule (design lists pointerdown too; pointerdown is not treated as an unlock gesture here — recorded deviation).
- Known leftover: the old cartridge file `cartridges/story_01_spread_02.json` remains on the playground repo (snapshot pushes cannot delete files); it is unreferenced by the catalogue.

## v0.3 — story library: 3 stories × 2 spreads (delivered 2026-12-15 via user)
Source: two chat definitions (story_01 三匹の子豚； story_02 桃太郎 / story_03 金太郎） plus the integrated-prototype ZIP (`raise-upon-a-time-prototype.zip`, Gemini environment). Intake: the ZIP's `data/stories.json` matched both chat definitions on every checked discriminator (titles, cartridgeIds, meta, tapPitchDeltaDeg straw 11 vs brick 8, hingeEdge pattern, focusPreset resolution), so the JSON was taken as the machine-readable source and split into per-spread cartridge files. The lighthouse sample cartridge is REPLACED (user instruction): story_01 is now 三匹の子豚； the former story_02 placeholder （夕暮れの港） in the first delivery was superseded by the second delivery's 桃太郎.
- Library: story_01 三匹の子豚 / story_02 桃太郎 / story_03 金太郎， 2 spreads each, 24 gimmicks total. Catalogue, TOC, story buttons, prev/next and neighbour preload all run off the same CATALOGUE table.
- **flap hingeEdge "left"** (3 of 6 flaps): previously unimplemented in our builder. Aligned to the delivered prototype's semantics: anchor = hinge point, panel extends +X for "left" (axis Z), +Z for "top" (axis X), front/back colours on +Y/−Y faces, shared edge material elsewhere.
- Captions: spreads arrived without text; implementation-side captions were added per spread under the existing `text.caption` mechanism (see v0.1 decision 1).
- Logo: the ZIP's splash SVG (`assets/raise-upon-a-time-logo.svg`) is shown on the title screen. It is a prototype-grade SVG wordmark, not the adopted logo artwork from the logo prompt — recorded as provisional.
- The ZIP's own index.html (single-file prototype) was NOT adopted; integration is into this repo's modular engine, per the standing routing (Gemini deliverables are integrated on nono's side; its stated behaviour was re-verified here via tests/verify-library.mjs + verify-three.mjs over all 6 spreads).

## v0.4 — prototype v2 library: 10 stories × 2 spreads = 20 (delivered 2026-12-15 via user)
Intake vs v1 prototype: stories 01–03 spreads are byte-equivalent in content (diff showed additions only); 7 stories added （山月記/白雪姫/赤ずきん/ロミオとジュリエット/赤壁の戦い/桃園の誓い/美女と野獣）, 14 new spreads, no new gimmick types, hinges only top/left, all focusPresets resolve, all ranges valid.
- **meta.emotions** (new, stories 04–10 only): per-character 5 axes (wrath/fear/respect/loyalty/ambition), all values verified in [0,1] with exactly those keys. The delivering prototype itself carries it as data only (no engine behaviour), and the design doc defines no behaviour for it in this app — so the engine preserves it in the cartridge files and does not act on it. Flagged as an open point below. Note the v2 README says the whole JSON has emotions, but stories 01–03 have none — recorded discrepancy, data as delivered wins.
- v2 ZIP dropped the logo SVG; the v1 SVG already integrated is kept.
- Captions for the 14 new spreads were added implementation-side (same text.caption mechanism).
- Open point: what should meta.emotions DO (display? narration tone? nothing)? Awaiting design/user decision — not invented here.

## v0.6 — unified book format (popup_book.json) adopted (delivered 2026-12-15)
The delivering side unified the scene format into one book JSON (bookId cardstock_popup_book, stage perspective 1200) with rect/transform-string layer specs, per-scene lines (initial/closedDoor/openDoor) and events (onDoorOpen/onDoorClose: moveLayer + lineKey). ScenePlayer was rewritten to this schema: poses interpolate between closedTransform/openTransform and rect/openRect under t; door toggles apply events and swap the caption line; scenes paginate with the app's prev/next buttons (counter シーン n / N). Includes scene_02_overlook_path, a preview spread reusing scene_01 assets with a hue-shifted backdrop (as delivered). The v0.5 single-scene JSON was superseded and removed locally (the orphaned copy on the playground is unreferenced).

## v0.5 — layer-scene format integrated (user decision 2026-12-15)
scene_01_hillside_cottage （丘の家） integrated as a second scene format beside the Three.js cartridges. This supersedes the standing "coloured-paper 3D only, no illustrations" premise for scenes the user explicitly delivers in this format — recorded as a user decision, not an implementation drift.
- `scenes/scene_01.json` (asset paths rewritten to scenes/assets/*.jpg) + `src/scene.js` ScenePlayer: DOM/CSS-3D layers built generically from the JSON (parentId nesting, zIndex, anchor/position/scale, colorGrade + groundShadow as CSS filters, magenta chroma keying on canvas with the delivered thresholds).
- Scenes are driven by the same spread openness t: each motion's delay/duration is normalized over the scene timeline (920ms for scene_01), so the slider, Play and the intro opening (to t=1) animate scenes deterministically and scrub-safely. CSS transitions from the prototype are replaced by t-computed transforms with easeOutCubic (implementation-side approximation of cubic-bezier(0.22,1,0.36,1)).
- The door leaf crop rectangle (14%/12%/72%/82%) existed only in the delivered HTML, not the JSON; it is recorded in scene_01.json as `crop` (implementation-side addition).
- Entry point: TOC （もくじ） lists scenes under "シーン: …（レイヤー方式）"; save format extended with {kind:'scene', sceneId, t} and 「つづきから」 restores scenes. Door tap plays the flap gimmick sound. In scene mode the WebGL canvas is hidden and prev/next are disabled.
- Verified by tests/verify-scene.mjs (DOM stub: 5 layers, timeline 920ms, folded at t=0 / upright at t=1, traveler slide 14%->30%, determinism, door toggle -108deg).

## Verification
- `node tests/verify.mjs` — schema/gimmick-type coverage, apply(t) determinism (0.5 → 0.9 → 0.5 identical), page flattening monotonicity, range clamping, easing endpoints, tap isolation (only the tapped gimmick changes), every gimmick's focusPreset exists in the cartridge, StoryNavigator stale-load discard. All passed 2026-12-14.
- `node tests/verify-three.mjs` — headless Three.js check: all 4 gimmick builders build from the real cartridge, move between t=0 and t=1, change under tap state, and are deterministic in the scene graph. Passed 2026-12-14.
- **Published v0.1 (2026-12-15, user instruction)**: pushed to `ukos/nono-pop-up-tales-playground` main, commit f6babc5000136119a34ae010d0614224b3139818. Live page at https://ukos.github.io/nono-pop-up-tales-playground/ verified byte-identical to the local index.html and cartridge JSON; src/main.js returns 200.
- **Browser rendering check: NOT completed by nono.** The delegated browser could not reach the VM-local dev server (localhost is not reachable from the browser environment), so the actual rendered look (page posture, prop placement, caption rendering) remains for the user's device check on the live URL above. Do not read the headless checks as a visual verification.

## scene_01_hillside_cottage — separate 2.5D layer prototype (delivered 2026-12-15, intake only)
A different paradigm from the cartridge engine: DOM/CSS-3D layers over generated paper-cut images with #FF00FF chroma keying (canvas pixel pass), delivered as scene JSON + single-file HTML + 4 images (stored in intake-scene01/ with the exact referenced GEM_PHOTO filenames; the second upload batch was byte-identical duplicates).
Intake verification: backdrop 1170x658 (no key); cottage/door/traveler 1170x1170 on pure magenta (corners (254,0,254)/(255,1,255)). Simulating the delivered keying thresholds in Python: full-transparent 65-79% of pixels, soft edge band only 0.10-0.16% (clean keying expected, little magenta fringe). Door leaf crop math is internally consistent (leaf 14%/12%/72%/82% <-> canvas offsets -19.44%/-14.63%/138.89%). Subject bboxes: cottage x .18-.82 y .16-.78; door x .26-.74 y .14-.87; traveler x .27-.72 y .13-.91.
NOT integrated into the app: this conflicts with the standing design decision (visuals = coloured-paper 3D only, no illustrations) and uses a different engine (CSS layers vs Three.js cartridges). Integration route is a user decision, asked 2026-12-15.

## Adding content — what to prepare (organized 2026-12-15, user request)
Two formats coexist; the preparation differs completely.
- **Cartridge format (the 10 stories)**: NO image assets at all. One story = 2 cartridge JSON files (schemaVersion 1.2.0; book/camera/focusPresets; exactly 4 gimmicks, one of each type; meta.storyId/spreadIndex/defaultSpreadT; optional meta.emotions) + a CATALOGUE row in src/main.js (regenerate from the story list) + a caption (implementation-side text.caption). Colours and geometry are all parameters — a new story is pure data.
- **Layer-scene format (popup_book.json)**: one scene = one entry in scenes[] (layers with rect/origin/closedTransform/openTransform/delay/duration/filter, lines, events) + the images its layers reference. Image rules: backdrop needs no key (full-bleed photo is fine); every transparent layer needs its subject on a pure #FF00FF background (1170x1170 as delivered); a hinge_door_group uses ONE image containing frame+leaf, with leafRect/leafCanvasStyle marking the leaf.
- **Reuse is expected and already proven**: scene_02 reuses scene_01's backdrop and traveler with only rect/filter changes (hue-rotate). Backdrops, standing characters and props can be shared across scenes freely — a new scene may need zero new images if its cast and setting already exist; new images are only needed for new subjects (a new house, a new character, a new door). Chroma-keyed canvases are cached per URL in ScenePlayer, so reuse also saves the keying cost.

## Logo adopted (corrected 2026-12-15)
The adopted logo artwork (raise-upon-a-time-logo.jpg, 1024x1024) and its icon set (512/192/180/32) had in fact been delivered earlier and were stored in the app-concepts files folder; the app kept using the provisional prototype wordmark SVG because that delivery was missed on this side. Corrected: title screen now shows the delivered logo, manifest icons and favicon/apple-touch-icon point at the delivered icon set, and the portal card image was switched to the same artwork. The provisional SVG is no longer referenced by the app.

## Asset ledger (delivered materials and adoption state)
- raise-upon-a-time-logo.jpg + icons 512/192/180/32 — delivered earlier via the planning side (stored in app-concepts files folder); ADOPTED 2026-12-15 (title screen, manifest, favicon, portal card). Was missed on the dev side until the user pointed it out — see AGENTS.md lesson of 2026-12-15.
- assets/raise-upon-a-time-logo.svg — provisional prototype wordmark from the v1 ZIP; no longer referenced.
- scenes/assets/*.jpg (4 images) — delivered 2026-12-15 with scene_01; in use by popup_book.json scenes 01–02.

## Bug fix 2026-12-15 — book invisible on device (user report + screenshot)
Root cause: resize() ran only once at startup, while the book screen (and its canvas) was still display:none, so the renderer was sized 0x0 and camera.aspect became NaN; opening the book never re-ran resize, leaving the canvas black even though UI, caption and cartridge loading all worked (Cache counter advanced). This had been latent since v0.1 — the device visual check was still pending, so it surfaced only now. Fix: resize() ignores zero sizes, and showScreen('book') re-runs resize on the next frame. Verified by a live browser re-test after push.

## v0.7.0 — visible version marker (user request 2026-12-15)
The app showed no version anywhere, so the user could not tell whether an update had arrived (compounded by Pages/browser caching). A small "v0.7.0" badge is now fixed at the bottom-right of the title screen. Rule going forward: every published change bumps this visible version.
