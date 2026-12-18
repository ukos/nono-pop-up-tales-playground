import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { applyKinematics, rangeProgress, EASINGS, deg } from './kinematics.js';
import { buildGimmick } from './gimmicks.js';
import { CameraRig } from './cameraRig.js';
import { PaperSoundEngine } from './sound.js';
import { CartridgeManager, StoryNavigator } from './manager.js';
import { makePaperTextures, paperMaterialFactory } from './paper.js';
import { GimmickInteractionController } from './interaction.js';
import { IntroSequenceController } from './intro.js';
import { ScenePlayer } from './scene.js';
import { DIE_DIMS } from './dieTrim.js';
import { SIG_DIMS } from './sigTrim.js';
import { DRESS_DIMS } from './dressTrim.js';
import { CHAR_DIMS } from './charTrim.js';

// Signature gimmicks (2026-12-15, several spreads per story): which art
// each signature cartridge uses. Pieces are die-cut PNGs; ship/whole
// pieces reuse other spreads' prop art.
const SIG_ART = {
  story_02_spread_01: { type: 'drift_split', pieces: { left: 'sig_s02_peach_left', right: 'sig_s02_peach_right', core: 'sig_s02_peach_core' } },
  story_02_spread_05: { type: 'drift_split', pieces: { left: 'sig_s02_gate_left', right: 'sig_s02_gate_right' }, returns: { depth: 0.15, topF: 0.88, wall: ['wood', 1, 1, 0, '#46538c'], roof: ['tile_indigo', 0.8, 1] } },
  story_02_spread_06: { type: 'drift_split', wholeProp: 'story_02_spread_06' },
  story_06_spread_04: { type: 'jaw_open', pieces: { upper: 'sig_s06_wolf_upper', jaw: 'sig_s06_wolf_jaw', ear: 'sig_s06_wolf_ear', eye: 'sig_s06_wolf_eye' } },
  story_06_spread_05: { type: 'jaw_open', pieces: { upper: 'sig_s06_wolf_upper', jaw: 'sig_s06_wolf_jaw', ear: 'sig_s06_wolf_ear', eye: 'sig_s06_wolf_eye' } },
  story_08_spread_03: { type: 'wind_ignite', shipProps: ['story_08_spread_03'] },
  story_08_spread_05: { type: 'wind_ignite', shipProps: ['story_08_spread_01', 'story_08_spread_02', 'story_08_spread_04'], flag: 'sig_s08_flag' },
  story_08_spread_06: { type: 'wind_ignite', shipProps: ['story_08_spread_01', 'story_08_spread_02', 'story_08_spread_04'], flag: 'sig_s08_flag', flame: 'sig_s08_flame' },
  // Batch 2 (2026-12-15): stories 1, 3, 4, 5, 7, 9, 10.
  story_01_spread_01: { type: 'blow_wall', wallProps: ['story_01_spread_01', 'story_01_spread_02', 'story_01_spread_03'], shells: [{ depth: 0.15, wall: ['thatch', 0.6, 1], roof: ['thatch_paper', 0.4, 1, Math.PI / 2], wallHalfF: 0.40, eaveF: 0.46, eavesF: 0.55, ridgeF: 0.88, baseF: 0.05 }, { depth: 0.15, wall: ['brick', 0.8, 1], roof: ['shingle', 0.8, 1, 0, '#e8a05c'], wallHalfF: 0.38, eaveF: 0.45, eavesF: 0.44, ridgeF: 0.80, baseF: 0.13 }, { depth: 0.15, wall: ['brick', 0.8, 1], roof: ['shingle', 0.8, 1, 0, '#e8a05c'], wallHalfF: 0.38, eaveF: 0.45, eavesF: 0.44, ridgeF: 0.80, baseF: 0.13 }] },
  story_01_spread_03: { type: 'blow_wall', wallProps: ['story_01_spread_01', 'story_01_spread_02', 'story_01_spread_03'], shells: [{ depth: 0.15, wall: ['thatch', 0.6, 1], roof: ['thatch_paper', 0.4, 1, Math.PI / 2], wallHalfF: 0.40, eaveF: 0.46, eavesF: 0.55, ridgeF: 0.88, baseF: 0.05 }, { depth: 0.15, wall: ['brick', 0.8, 1], roof: ['shingle', 0.8, 1, 0, '#e8a05c'], wallHalfF: 0.38, eaveF: 0.45, eavesF: 0.44, ridgeF: 0.80, baseF: 0.13 }, { depth: 0.15, wall: ['brick', 0.8, 1], roof: ['shingle', 0.8, 1, 0, '#e8a05c'], wallHalfF: 0.38, eaveF: 0.45, eavesF: 0.44, ridgeF: 0.80, baseF: 0.13 }] },
  story_01_spread_05: { type: 'blow_wall', pieces: { wolf: 'sig_s01_wolf_profile' }, wallProps: ['story_01_spread_01', 'story_01_spread_02', 'story_01_spread_03'], shells: [{ depth: 0.15, wall: ['thatch', 0.6, 1], roof: ['thatch_paper', 0.4, 1, Math.PI / 2], wallHalfF: 0.40, eaveF: 0.46, eavesF: 0.55, ridgeF: 0.88, baseF: 0.05 }, { depth: 0.15, wall: ['brick', 0.8, 1], roof: ['shingle', 0.8, 1, 0, '#e8a05c'], wallHalfF: 0.38, eaveF: 0.45, eavesF: 0.44, ridgeF: 0.80, baseF: 0.13 }, { depth: 0.15, wall: ['brick', 0.8, 1], roof: ['shingle', 0.8, 1, 0, '#e8a05c'], wallHalfF: 0.38, eaveF: 0.45, eavesF: 0.44, ridgeF: 0.80, baseF: 0.13 }] },
  story_03_spread_04: { type: 'throw_arc', castInSig: true, chars: { thrower: 'char_03_hero', thrown: 'char_03_partner' } },
  story_03_spread_05: { type: 'throw_arc', props: { piece: 'story_03_spread_05' } },
  story_04_spread_02: { type: 'flip_turn', castInSig: true, props: { front: 'story_04_spread_02' }, chars: { back: 'char_04_partner' } },
  story_04_spread_03: { type: 'flip_turn', castInSig: true, chars: { front: 'char_04_hero', back: 'char_04_partner' } },
  story_04_spread_06: { type: 'flip_turn', castInSig: true, chars: { front: 'char_04_partner', back: 'char_04_hero' } },
  story_05_spread_01: { type: 'mirror_turn', pieces: { frame: 'sig_s05_mirror_frame', faceA: 'sig_s05_face_queen', faceB: 'sig_s05_face_snow', apple: 'sig_s05_apple' } },
  story_05_spread_04: { type: 'mirror_turn', pieces: { frame: 'sig_s05_mirror_frame', faceA: 'sig_s05_face_queen', faceB: 'sig_s05_face_snow', apple: 'sig_s05_apple' } },
  story_05_spread_06: { type: 'mirror_turn', pieces: { frame: 'sig_s05_mirror_frame', faceA: 'sig_s05_face_snow', faceB: 'sig_s05_face_snow' } },
  story_07_spread_02: { type: 'vine_climb', pieces: { seg: 'sig_s07_vine' } },
  story_07_spread_03: { type: 'vine_climb', pieces: { seg: 'sig_s07_vine', rose: 'sig_s07_rose' } },
  story_07_spread_06: { type: 'vine_climb', pieces: { seg: 'sig_s07_vine' } },
  story_09_spread_02: { type: 'cups_join', pieces: { cup: 'sig_s09_cup', petal: 'sig_s09_petal' } },
  story_09_spread_04: { type: 'cups_join', pieces: { cup: 'sig_s09_cup', petal: 'sig_s09_petal' } },
  story_09_spread_06: { type: 'cups_join', pieces: { cup: 'sig_s09_cup', petal: 'sig_s09_petal' } },
  story_10_spread_02: { type: 'petal_fall', pieces: { petal: 'sig_s10_petal' }, props: { roseProp: 'story_10_spread_02' } },
  story_10_spread_04: { type: 'petal_fall', pieces: { petal: 'sig_s10_petal' } },
  story_10_spread_06: { type: 'petal_fall', castInSig: true, pieces: { petal: 'sig_s10_petal' }, props: { roseProp: 'story_10_spread_02' }, chars: { flipFront: 'char_10_hero' }, extraPieces: { flipBack: 'sig_s10_prince' } },
};
// Foreground dressing (user-delivered 2026-12-15): two small die-cut
// pieces stand at the front corners of every spread — the foreground
// layer of a real pop-up spread. [left, right, height] per story.
const DRESSING = {
  story_01: ['dress_grass', 'dress_fence', 0.42],
  story_02: ['dress_waves', 'dress_pine', 0.44],
  story_03: ['dress_rock', 'dress_pine', 0.46],
  story_04: ['dress_bush', 'dress_rock', 0.42],
  story_05: ['dress_tree', 'dress_flowers', 0.46],
  story_06: ['dress_flowers', 'dress_tree', 0.44],
  story_07: ['dress_flowers', 'dress_bush', 0.42],
  story_08: ['dress_waves', 'dress_rock', 0.42],
  story_09: ['dress_tree', 'dress_grass', 0.44],
  story_10: ['dress_bush', 'dress_books', 0.42],
};
// P1 pilot spread (user decision 2026-12-17): box-built cottage, layered
// tree foliage and backdrop-linked dressing/characters are trialled here
// only; every other spread keeps the current construction.
const PILOT_SPREAD = 'story_05_spread_03';
// Buildings as folded paper boxes (user order 2026-12-17: every building
// is a solid, not a picture). For each link-prop building: the materials
// for its side walls and roof/top, and the geometry fractions measured
// from its die art (wallHalfF/eaveF: where the side walls and roof strips
// hinge, as fractions of the die plane; eavesF/ridgeF: the roof line;
// ridgeF == eavesF gives a flat top for gates and doors; baseF lifts the
// walls above scenery baked into the bottom of the art). tex spec:
// [textureName, repeatX, repeatY, rotation, optionalTint].
const BOX3D = {
  story_01_spread_02: { wall: ['brick', 1, 1], roof: ['shingle', 1, 1, 0, '#e8a05c'], wallHalfF: 0.38, eaveF: 0.45, eavesF: 0.44, ridgeF: 0.80, baseF: 0.13, arm: 0.22 },
  story_01_spread_04: { wall: ['brick', 1, 1], roof: ['shingle', 1, 1, 0, '#e8a05c'], wallHalfF: 0.38, eaveF: 0.45, eavesF: 0.44, ridgeF: 0.80, baseF: 0.13, arm: 0.22 },
  story_01_spread_06: { wall: ['brick', 1, 1], roof: ['shingle', 1, 1, 0, '#e8a05c'], wallHalfF: 0.38, eaveF: 0.45, eavesF: 0.44, ridgeF: 0.80, baseF: 0.13, arm: 0.22 },
  story_02_spread_02: { wall: ['wood', 1, 1, 0, '#46538c'], roof: ['tile_indigo', 0.8, 1], wallHalfF: 0.34, eaveF: 0.38, eavesF: 0.52, ridgeF: 0.93, baseF: 0.17, depthF: 0.30, arm: 0.22 },
  story_03_spread_06: { wall: ['wood', 1, 1], roof: ['shingle', 1, 1], wallHalfF: 0.36, eaveF: 0.40, eavesF: 0.60, ridgeF: 0.95, baseF: 0.10, arm: 0.22 },
  story_05_spread_03: { wall: ['stone', 0.5, 1], roof: ['thatch_paper', 0.35, 1, Math.PI / 2], arm: 0.22 },
  story_07_spread_01: { wall: ['stone', 0.6, 1, 0, '#8b9bb4'], roof: ['stone', 0.6, 1, 0, '#8b9bb4'], wallHalfF: 0.35, eaveF: 0.37, eavesF: 0.96, ridgeF: 0.96, baseF: 0.12, slab: { yF: 0.34, wF: 0.86, out: 0.17 }, arm: 0.22 },
  story_07_spread_04: { wall: ['stone', 0.5, 1, 0, '#8b9bb4'], roof: ['stone', 0.5, 1, 0, '#8b9bb4'], wallHalfF: 0.40, eaveF: 0.42, eavesF: 0.90, ridgeF: 0.90, baseF: 0.02, depthF: 0.20, arm: 0.22 },
  story_07_spread_05: { wall: ['stone', 0.7, 1, 0, '#71809c'], roof: ['stone', 0.7, 1, 0, '#71809c'], wallHalfF: 0.40, eaveF: 0.42, eavesF: 0.80, ridgeF: 0.80, baseF: 0.02, depthF: 0.26, arm: 0.22 },
  story_09_spread_05: { wall: ['wood', 1, 1], roof: ['thatch', 0.5, 1, 0, '#7d9b52'], wallHalfF: 0.25, eaveF: 0.30, eavesF: 0.55, ridgeF: 0.90, baseF: 0.16, arm: 0.22 },
  story_10_spread_05: { wall: ['stone', 0.6, 1], roof: ['stone', 0.6, 1], wallHalfF: 0.40, eaveF: 0.42, eavesF: 0.88, ridgeF: 0.88, baseF: 0.03, depthF: 0.22, arm: 0.22 },
};
// The same boxes, shallower, for a building that appears as a back set
// piece on a NEIGHBOURING spread (the story's world, reused): keyed by
// the building's home spread. Signature-home buildings get their entries
// here directly.
const SETBOX = {};
for (const [id, cfg] of Object.entries(BOX3D)) SETBOX[id] = cfg;
SETBOX.story_05_spread_04 = { wall: ['stone', 0.5, 1, 0, '#7d94c4'], roof: ['thatch_paper', 0.35, 1, Math.PI / 2], wallHalfF: 0.36, eaveF: 0.44, eavesF: 0.52, ridgeF: 0.88, baseF: 0.06 };
SETBOX.story_06_spread_04 = { wall: ['stone', 0.6, 1], roof: ['shingle', 0.8, 1, 0, '#d89a58'], wallHalfF: 0.34, eaveF: 0.42, eavesF: 0.42, ridgeF: 0.97, baseF: 0.03 };
SETBOX.story_06_spread_05 = { wall: ['wood', 1, 1], roof: ['shingle', 1, 1], wallHalfF: 0.38, eaveF: 0.44, eavesF: 0.52, ridgeF: 0.86, baseF: 0.10 };
SETBOX.story_07_spread_03 = BOX3D.story_07_spread_01;
SETBOX.story_07_spread_02 = { wall: ['stone', 0.5, 1, 0, '#8b9bb4'], roof: ['stone', 0.5, 1, 0, '#8b9bb4'], wallHalfF: 0.35, eaveF: 0.37, eavesF: 0.93, ridgeF: 0.93, baseF: 0.05 };
SETBOX.story_09_spread_04 = { wall: ['stone', 0.6, 1], roof: ['wood', 1, 1], wallHalfF: 0.30, eaveF: 0.34, eavesF: 0.62, ridgeF: 0.80, baseF: 0.05 };
SETBOX.story_10_spread_06 = { wall: ['stone', 0.6, 1], roof: ['stone', 0.6, 1], wallHalfF: 0.36, eaveF: 0.38, eavesF: 0.70, ridgeF: 0.70, baseF: 0.03 };
// Buildings whose own spread's scene never shows them as an object (the
// signature gimmick fills the stage and the building lived only in the
// backdrop painting): the spread's own delivered prop art stands on the
// back row instead, boxed like the others. Surveyed 2026-12-17.
const PROP_BUILDINGS = {
  story_05_spread_04: { x: -0.92, z: -0.30, h: 0.50, depth: 0.18, box: SETBOX.story_05_spread_04 },
  story_06_spread_04: { x: 0.92, z: -0.30, h: 0.52, depth: 0.18, box: SETBOX.story_06_spread_04 },
  story_06_spread_05: { x: -0.92, z: -0.30, h: 0.50, depth: 0.18, box: SETBOX.story_06_spread_05 },
  story_07_spread_02: { x: -0.70, z: -0.30, h: 0.62, depth: 0.16, box: SETBOX.story_07_spread_02 },
  story_07_spread_03: { x: -0.75, z: -0.30, h: 0.58, depth: 0.16, box: BOX3D.story_07_spread_01 },
  story_09_spread_04: { x: 0.90, z: -0.30, h: 0.56, depth: 0.18, box: SETBOX.story_09_spread_04 },
  story_10_spread_06: { x: -0.95, z: -0.32, h: 0.60, depth: 0.20, box: SETBOX.story_10_spread_06 },
};
// Stepped page bases for the boxed link props: centre x and step widths
// (measured from the props at t=1 with the short arms: every base lands
// at y 0.249, z 0.95; the base group sits at z 0.69 like the pilot's).
const PLATFORMS = {
  story_05_spread_03: { x: -0.5, w1: 2.0, w2: 1.8 },
  story_01_spread_02: { x: 0.5, w1: 1.95, w2: 1.75 },
  story_01_spread_04: { x: 0.5, w1: 1.95, w2: 1.75 },
  story_01_spread_06: { x: 0.5, w1: 1.95, w2: 1.75 },
  story_02_spread_02: { x: 0.5, w1: 1.45, w2: 1.30 },
  story_03_spread_06: { x: 0.5, w1: 1.75, w2: 1.58 },
  story_07_spread_01: { x: -0.5, w1: 1.05, w2: 0.92 },
  story_07_spread_04: { x: 0.5, w1: 1.55, w2: 1.38 },
  story_07_spread_05: { x: -0.5, w1: 1.70, w2: 1.52 },
  story_09_spread_05: { x: -0.5, w1: 2.10, w2: 1.90 },
  story_10_spread_05: { x: -0.5, w1: 1.60, w2: 1.44 },
};
// Buildings that existed only in the backdrop paintings, promoted to
// standing pieces with delivered art (2026-12-17): placement on their
// spread's back row and their box config.
const BUILDINGS = {
  story_05_spread_01: { x: -0.88, z: -0.30, h: 0.50, depth: 0.20, box: { wall: ['stone', 0.5, 1], roof: ['thatch_paper', 0.35, 1, Math.PI / 2], wallHalfF: 0.42, eaveF: 0.47, eavesF: 0.54, ridgeF: 0.95, baseF: 0.03 } },
  story_06_spread_06: { x: 0.88, z: -0.30, h: 0.46, depth: 0.18, box: { wall: ['wood', 1, 1], roof: ['tile_indigo', 0.7, 1], wallHalfF: 0.42, eaveF: 0.46, eavesF: 0.48, ridgeF: 0.86, baseF: 0.02 } },
  story_07_spread_06: { x: 0, z: -0.34, h: 0.60, depth: 0.22, box: { wall: ['plaster', 1, 1], roof: ['shingle', 1, 1, 0, '#c96f3b'], wallHalfF: 0.47, eaveF: 0.48, eavesF: 0.97, ridgeF: 0.97, baseF: 0.01 } },
  story_09_spread_01: { x: -0.92, z: -0.30, h: 0.56, depth: 0.22, box: { wall: ['wood', 1, 1, 0, '#5a6480'], roof: ['tile_indigo', 0.8, 1, 0, '#8a8f99'], wallHalfF: 0.44, eaveF: 0.47, eavesF: 0.52, ridgeF: 0.97, baseF: 0.02 } },
  story_09_spread_06: { x: 0.92, z: -0.30, h: 0.48, depth: 0.18, box: { wall: ['plaster', 0.6, 1, 0, '#c9a86a'], roof: ['thatch_paper', 0.35, 1, Math.PI / 2], wallHalfF: 0.40, eaveF: 0.45, eavesF: 0.50, ridgeF: 0.95, baseF: 0.03 } },
  story_10_spread_01: { x: 0, z: -0.36, h: 0.78, depth: 0.30, box: { wall: ['stone', 0.7, 1], roof: ['stone', 0.7, 1], wallHalfF: 0.45, eaveF: 0.46, eavesF: 0.99, ridgeF: 0.99, baseF: 0.01 } },
  story_10_spread_03: { x: 0, z: -0.34, h: 0.72, depth: 0.14, box: { wall: ['stone', 0.7, 1, 0, '#ddd6c6'], roof: ['stone', 0.7, 1, 0, '#ddd6c6'], wallHalfF: 0.46, eaveF: 0.47, eavesF: 0.98, ridgeF: 0.98, baseF: 0.01 } },
  story_10_spread_04: { x: -0.30, z: -0.34, h: 0.70, depth: 0.14, box: { wall: ['wood', 1, 1], roof: ['wood', 1, 1], wallHalfF: 0.47, eaveF: 0.48, eavesF: 0.98, ridgeF: 0.98, baseF: 0.01 } },
};
// Second dressing pair per story (mid-side positions), same set of 12.
const DRESSING_EXTRA = {
  story_01: ['dress_wheat', 'dress_rock'],
  story_02: ['dress_flowers', 'dress_bush'],
  story_03: ['dress_bush', 'dress_wheat'],
  story_04: ['dress_snow', 'dress_pine'],
  story_05: ['dress_snow', 'dress_bush'],
  story_06: ['dress_bush', 'dress_rock'],
  story_07: ['dress_lantern', 'dress_flowers'],
  story_08: ['dress_rock', 'dress_waves'],
  story_09: ['dress_pine', 'dress_books'],
  story_10: ['dress_books', 'dress_lantern'],
};

const CATALOGUE = [
  { id: 'story_01', title: '1: 三匹の子豚', spreads: ['cartridges/story_01_spread_01.json', 'cartridges/story_01_spread_02.json', 'cartridges/story_01_spread_03.json', 'cartridges/story_01_spread_04.json', 'cartridges/story_01_spread_05.json', 'cartridges/story_01_spread_06.json'] },
  { id: 'story_02', title: '2: 桃太郎', spreads: ['cartridges/story_02_spread_01.json', 'cartridges/story_02_spread_02.json', 'cartridges/story_02_spread_03.json', 'cartridges/story_02_spread_04.json', 'cartridges/story_02_spread_05.json', 'cartridges/story_02_spread_06.json'] },
  { id: 'story_03', title: '3: 金太郎', spreads: ['cartridges/story_03_spread_01.json', 'cartridges/story_03_spread_02.json', 'cartridges/story_03_spread_03.json', 'cartridges/story_03_spread_04.json', 'cartridges/story_03_spread_05.json', 'cartridges/story_03_spread_06.json'] },
  { id: 'story_04', title: '4: 山月記', spreads: ['cartridges/story_04_spread_01.json', 'cartridges/story_04_spread_02.json', 'cartridges/story_04_spread_03.json', 'cartridges/story_04_spread_04.json', 'cartridges/story_04_spread_05.json', 'cartridges/story_04_spread_06.json'] },
  { id: 'story_05', title: '5: 白雪姫', spreads: ['cartridges/story_05_spread_01.json', 'cartridges/story_05_spread_02.json', 'cartridges/story_05_spread_03.json', 'cartridges/story_05_spread_04.json', 'cartridges/story_05_spread_05.json', 'cartridges/story_05_spread_06.json'] },
  { id: 'story_06', title: '6: 赤ずきん', spreads: ['cartridges/story_06_spread_01.json', 'cartridges/story_06_spread_02.json', 'cartridges/story_06_spread_03.json', 'cartridges/story_06_spread_04.json', 'cartridges/story_06_spread_05.json', 'cartridges/story_06_spread_06.json'] },
  { id: 'story_07', title: '7: ロミオとジュリエット', spreads: ['cartridges/story_07_spread_01.json', 'cartridges/story_07_spread_02.json', 'cartridges/story_07_spread_03.json', 'cartridges/story_07_spread_04.json', 'cartridges/story_07_spread_05.json', 'cartridges/story_07_spread_06.json'] },
  { id: 'story_08', title: '8: 赤壁の戦い', spreads: ['cartridges/story_08_spread_01.json', 'cartridges/story_08_spread_02.json', 'cartridges/story_08_spread_03.json', 'cartridges/story_08_spread_04.json', 'cartridges/story_08_spread_05.json', 'cartridges/story_08_spread_06.json'] },
  { id: 'story_09', title: '9: 桃園の誓い', spreads: ['cartridges/story_09_spread_01.json', 'cartridges/story_09_spread_02.json', 'cartridges/story_09_spread_03.json', 'cartridges/story_09_spread_04.json', 'cartridges/story_09_spread_05.json', 'cartridges/story_09_spread_06.json'] },
  { id: 'story_10', title: '10: 美女と野獣', spreads: ['cartridges/story_10_spread_01.json', 'cartridges/story_10_spread_02.json', 'cartridges/story_10_spread_03.json', 'cartridges/story_10_spread_04.json', 'cartridges/story_10_spread_05.json', 'cartridges/story_10_spread_06.json'] },
];
const BOOK_URL = 'scenes/popup_book.json';
let bookCache = null;
async function loadBook() { if (!bookCache) { const r = await fetch(BOOK_URL); if (!r.ok) return null; bookCache = await r.json(); } return bookCache; }
const SAVE_KEY = 'pop_up_tales_save_v1';
const $ = s => document.querySelector(s);

const sound = new PaperSoundEngine();
// Audio unlock inside click/touchend/input user gestures (house iOS rule: pointerdown alone is not used as the unlock gesture). BGM (v0.23.0, user decision 2026-12-15) starts with the first unlock and loops under everything; the ♪ toggle mutes BGM and SFX together via the master gain.
for (const ev of ['click', 'touchend', 'input']) window.addEventListener(ev, () => sound.unlock(), { passive: true });
// Page-zoom guards (v0.26.0, user report: double-tap zoomed the whole page): iOS pinch gesture + double-tap defaults are suppressed app-wide.
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });

const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
camera.position.set(0.2, 3.3, 6.2);
const controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.enablePan = false; controls.maxPolarAngle = Math.PI * 0.55; controls.minDistance = 2.2; controls.maxDistance = 18;
// pan off (v0.26.0): two-finger/right-drag panning let readers shove the book off-screen and lose it
const rig = new CameraRig(camera, controls);
const manager = new CartridgeManager(scene);

const key = new THREE.DirectionalLight(0xffe3b3, 2.6); key.position.set(4, 7, 3); key.castShadow = true;
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.mapSize.set(2048, 2048); scene.add(key);
const rim = new THREE.DirectionalLight(0x9db8e8, 0.9); rim.position.set(-5, 3, -4); scene.add(rim);
scene.add(new THREE.HemisphereLight(0xf5ead2, 0x2a2622, 0.75));
// No desk, no mat, no room (user instruction 2026-12-16): this is ONE
// pop-up book. The book alone stands against the story's background
// colour — every set-dressing object around it has been removed.

const textures = makePaperTextures(THREE);
manager.markShared(textures.roughnessMap); manager.markShared(textures.bumpMap);
const mats = paperMaterialFactory(THREE, textures);
manager.markShared(mats.edge);
// Delivered material textures (2026-12-17, per the texture instruction
// sheet): seamless prints for the folded-box houses' walls and roofs and
// for page-built bases. Loaded once, shared across spreads. mats.texMat
// hands out a paper-finished material over a repeat-configured clone.
const MAT_TEX = {};
for (const n of ['thatch', 'thatch_paper', 'stone', 'brick', 'wood', 'plaster', 'shingle', 'tile_indigo']) {
  const t = new THREE.TextureLoader().load(`art/textures/tex_${n}.jpg`);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  MAT_TEX[n] = t; manager.markShared(t);
}
// A delivered-texture material from a compact spec [name, rx, ry, rot,
// tint?]. texMat caches by texture+repeat, so box parts always get a
// clone: recoloured when a tint is given, and DoubleSide either way (a
// box's far wall is seen from its back whenever the near one is viewed
// from outside).
const texMatT = (spec) => {
  if (!spec) return null;
  const [name, rx = 1, ry = 1, rot = 0, tint = null] = spec;
  const c = mats.texMat(MAT_TEX[name], rx, ry, rot).clone();
  c.side = THREE.DoubleSide;
  if (tint) c.color.set(tint);
  manager.markShared(c); return c;
};
const buildBox3d = cfg => ({
  wallColor: '#a08b62', roofColor: '#8a6d3b',
  wallMat: texMatT(cfg.wall), roofMat: texMatT(cfg.roof),
  wallHalfF: cfg.wallHalfF, eaveF: cfg.eaveF, eavesF: cfg.eavesF, ridgeF: cfg.ridgeF, baseF: cfg.baseF, depthF: cfg.depthF, slab: cfg.slab,
});
// The same compact config resolved for a riser-standing building (set
// pieces and the promoted backdrop buildings): materials built, depth
// absolute (risers are not to the link prop's scale).
const resolveBox = (cfg, depth) => cfg ? { depth, wallMat: texMatT(cfg.wall), roofMat: texMatT(cfg.roof), wallHalfF: cfg.wallHalfF, eaveF: cfg.eaveF, eavesF: cfg.eavesF, ridgeF: cfg.ridgeF, baseF: cfg.baseF } : null;
{
  const texCache = new Map();
  mats.texMat = (tex, rx = 1, ry = 1, rot = 0) => {
    const k = tex.uuid + '@' + rx + 'x' + ry + 'r' + rot;
    if (!texCache.has(k)) {
      const t = tex.clone(); t.repeat.set(rx, ry); if (rot) { t.center.set(0.5, 0.5); t.rotation = rot; } t.needsUpdate = true; manager.markShared(t);
      const m = new THREE.MeshStandardMaterial({ map: t, roughness: 1.0, metalness: 0.0, roughnessMap: textures.roughnessMap, bumpMap: textures.bumpMap, bumpScale: 0.003, envMapIntensity: 0.45 });
      manager.markShared(m); texCache.set(k, m);
    }
    return texCache.get(k);
  };
}
let controllers = [], pagePivots = null, currentCartridge = null, spreadT = 0, autoplay = false, ornaments = [], characters = [], risers = [], platforms = [];
// Read-through Play (v0.28.0, user instruction): Play closes the current
// spread, opens it, holds, then turns to the next spread in order until
// the story's last spread. playThrough is the intent; autoTurning marks
// the loop's own page turns so openSpread does not cancel the intent.
let playThrough = false, playHold = 0, autoTurning = false;
let scenePlayer = null, currentSceneId = null;
let backdropCard = null, topCoverPivot = null, ridgeDeploys = [], bookFold = null; // bookFold: { W, T, spine } for the closed-book fold (v0.35.0)
// v0.46.0: cover title font = Shippori Mincho B1 ExtraBold (SIL OFL), subset to the titles' glyphs (assets/fonts/, ~40 KB)
const COVER_FONT = '"CoverMincho","Noto Serif JP","Yu Mincho","Hiragino Mincho ProN",serif';
let coverFontReady = false; const coverFontWaiters = [];
try { const ff = new FontFace('CoverMincho', 'url(assets/fonts/ShipporiMinchoB1-cover.woff)', { weight: '800' }); ff.load().then(f => { document.fonts.add(f); coverFontReady = true; coverFontWaiters.splice(0).forEach(fn => fn()); }).catch(() => {}); } catch {}
// v0.48.0: the page ground (下地) is a NONO GAMES ground texture per story (nono-hd2d lite gtex_*), not white paper
const GROUND = { story_01: ['grass_flower', '#9bb86a'], story_02: ['grass', '#a8c070'], story_03: ['forest', '#9bb080'], story_04: ['dirt', '#8e8070'], story_05: ['forest', '#92a87c'],
  story_06: ['forest', '#98a880'], story_07: ['stonefloor_light', '#c9bda0'], story_08: ['marsh', '#8fa088'], story_09: ['grass_flower', '#a4bd70'], story_10: ['stonefloor_dark', '#8a8a96'] };
let groundMat = null, groundTint = '#a8b080';
function makeGroundMat(storyId, W, D) {
  const [name, tint] = GROUND[storyId] || GROUND.story_01; groundTint = tint;
  const tex = new THREE.TextureLoader().load(`art/ground/${name}.jpg`); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(Math.max(1, W / 0.8), Math.max(1, D / 0.8)); tex.anisotropy = 4; manager.track(tex);
  groundMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0 }); return groundMat;
}
const TITLE_ROT = Math.PI;
// Page-turn state (v0.49.0): the "hold the new spread's insides" condition is
// DERIVED from this live transition in setSpreadT (held while the turn is
// loading, and while its flip leaf exists). It is never a free-standing flag:
// a stale async continuation of a superseded turn must not be able to release
// the hold of the turn that replaced it (the v0.48.1 defect: a second
// navigation during the loading phase cleared the flag mid-flip, so the next
// spread's backdrop and pop-ups showed through the turning leaf).
let transition = null; // { phase: 'fold'|'loading'|'flip'|'wait', t0, leaf, fromT, fromBook, onFolded, onFlipped }
const BACKDROP_LEAN = 0.10;   // lying pose: leans on the flat pop-ups a little so it clears them while the bottom edge stays on the pages
const Q_BACK_FLAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, Math.PI / 2)); // backdrop folded inside the closed book, long axis along the spread
const Q_BACK_STAND = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.05, 0, 0));
// Delivered backdrop art (instruction doc 2026-12-15): one framed picture card per
// spread, standing behind the book. All 10 stories delivered 2026-12-15 (60 of 60).
const ART = {};
// Piece art (v0.12): illustration pasted onto a gimmick's show face. Files follow
// the naming convention art/pieces/<cartridgeId>_vfold.jpg (first v_fold),
// <cartridgeId>_prop.jpg (first parallelogram_link) and <cartridgeId>_tab.jpg
// (pull_tab). PIECE_ART lists the cartridges whose art has been delivered and
// intake-checked; assignment to gimmick types is automatic.
const PIECE_ART = {
  vfold: new Set(["story_01_spread_01", "story_01_spread_02", "story_01_spread_03", "story_01_spread_04", "story_01_spread_05", "story_01_spread_06", "story_02_spread_01", "story_02_spread_02", "story_02_spread_03", "story_02_spread_04", "story_02_spread_05", "story_02_spread_06", "story_03_spread_01", "story_03_spread_02", "story_03_spread_03", "story_03_spread_04", "story_03_spread_05", "story_03_spread_06", "story_04_spread_01", "story_04_spread_02", "story_04_spread_03", "story_04_spread_04", "story_04_spread_05", "story_04_spread_06", "story_05_spread_01", "story_05_spread_02", "story_05_spread_03", "story_05_spread_04", "story_05_spread_05", "story_05_spread_06", "story_06_spread_01", "story_06_spread_02", "story_06_spread_03", "story_06_spread_04", "story_06_spread_05", "story_06_spread_06", "story_07_spread_01", "story_07_spread_02", "story_07_spread_03", "story_07_spread_04", "story_07_spread_05", "story_07_spread_06", "story_08_spread_01", "story_08_spread_02", "story_08_spread_03", "story_08_spread_04", "story_08_spread_05", "story_08_spread_06", "story_09_spread_01", "story_09_spread_02", "story_09_spread_03", "story_09_spread_04", "story_09_spread_05", "story_09_spread_06", "story_10_spread_01", "story_10_spread_02", "story_10_spread_03", "story_10_spread_04", "story_10_spread_05", "story_10_spread_06"]),
  prop: new Set(["story_01_spread_01", "story_01_spread_02", "story_01_spread_03", "story_01_spread_04", "story_01_spread_05", "story_01_spread_06", "story_02_spread_01", "story_02_spread_02", "story_02_spread_03", "story_02_spread_04", "story_02_spread_05", "story_02_spread_06", "story_03_spread_01", "story_03_spread_02", "story_03_spread_03", "story_03_spread_04", "story_03_spread_05", "story_03_spread_06", "story_04_spread_01", "story_04_spread_02", "story_04_spread_03", "story_04_spread_04", "story_04_spread_05", "story_04_spread_06", "story_05_spread_01", "story_05_spread_02", "story_05_spread_03", "story_05_spread_04", "story_05_spread_05", "story_05_spread_06", "story_06_spread_01", "story_06_spread_02", "story_06_spread_03", "story_06_spread_04", "story_06_spread_05", "story_06_spread_06", "story_07_spread_01", "story_07_spread_02", "story_07_spread_03", "story_07_spread_04", "story_07_spread_05", "story_07_spread_06", "story_08_spread_01", "story_08_spread_02", "story_08_spread_03", "story_08_spread_04", "story_08_spread_05", "story_08_spread_06", "story_09_spread_01", "story_09_spread_02", "story_09_spread_03", "story_09_spread_04", "story_09_spread_05", "story_09_spread_06", "story_10_spread_01", "story_10_spread_02", "story_10_spread_03", "story_10_spread_04", "story_10_spread_05", "story_10_spread_06"]),
  tab: new Set(["story_01", "story_02", "story_03", "story_04", "story_05", "story_06", "story_07", "story_08", "story_09", "story_10"]),
};
// Die-cut props (2026-12-15): keyed PNGs whose silhouette is the object's
// shape, replacing the box assembly + rectangular picture card. Prototype:
// story_01 only, pending the user's verdict on the look.
// Generic flap fronts (instruction doc set C), assigned per story theme.
const FLAP_ART = { story_01: 'door', story_02: 'gate', story_03: 'gate', story_04: 'curtain', story_05: 'window', story_06: 'door', story_07: 'curtain', story_08: 'gate', story_09: 'gate', story_10: 'book' };
const DIE_CUT = new Set(["story_01_spread_01", "story_01_spread_02", "story_01_spread_03", "story_01_spread_04", "story_01_spread_05", "story_01_spread_06", "story_02_spread_01", "story_02_spread_02", "story_02_spread_03", "story_02_spread_04", "story_02_spread_05", "story_02_spread_06", "story_03_spread_01", "story_03_spread_02", "story_03_spread_03", "story_03_spread_04", "story_03_spread_05", "story_03_spread_06", "story_04_spread_01", "story_04_spread_02", "story_04_spread_03", "story_04_spread_04", "story_04_spread_05", "story_04_spread_06", "story_05_spread_01", "story_05_spread_02", "story_05_spread_03", "story_05_spread_04", "story_05_spread_05", "story_05_spread_06", "story_06_spread_01", "story_06_spread_02", "story_06_spread_03", "story_06_spread_04", "story_06_spread_05", "story_06_spread_06", "story_07_spread_01", "story_07_spread_02", "story_07_spread_03", "story_07_spread_04", "story_07_spread_05", "story_07_spread_06", "story_08_spread_01", "story_08_spread_02", "story_08_spread_03", "story_08_spread_04", "story_08_spread_05", "story_08_spread_06", "story_09_spread_01", "story_09_spread_02", "story_09_spread_03", "story_09_spread_04", "story_09_spread_05", "story_09_spread_06", "story_10_spread_01", "story_10_spread_02", "story_10_spread_03", "story_10_spread_04", "story_10_spread_05", "story_10_spread_06"]);
for (const sid of ['story_01', 'story_02', 'story_03', 'story_04', 'story_05', 'story_06', 'story_07', 'story_08', 'story_09', 'story_10']) for (let n = 1; n <= 6; n++) ART[`${sid}_spread_0${n}`] = `art/${sid}_spread_0${n}.jpg`;
const interactionState = { tappedIds: new Set() };
const interactionProxy = () => Object.fromEntries([...interactionState.tappedIds].map(id => [id, true]));

const SIG_TYPES = new Set(['drift_split', 'jaw_open', 'wind_ignite', 'blow_wall', 'throw_arc', 'flip_turn', 'mirror_turn', 'vine_climb', 'cups_join', 'petal_fall']);
const COVER_RED = '#7a1f24'; // the one hardcover cloth, shared by every spread (user pick 2026-12-16)
function buildSpread(cart) {
  manager.unload();
  interaction.resetOnCartridgeChange();
  const root = new THREE.Group(); scene.add(root); manager.spreadRoot = root;
  const b = cart.book, W = b.pageWidth, D = b.pageDepth, T = b.pageThickness;
  topCoverPivot = null; ridgeDeploys = [];
  const gMat = makeGroundMat(cart.meta && cart.meta.storyId, W, D);
  const mkPage = side => {
    const pivot = new THREE.Group(); root.add(pivot);
    const geo = new THREE.BoxGeometry(W, T, D);
    const spec = side === 'left' ? b.leftPage : b.rightPage;
    const page = new THREE.Mesh(geo, [mats.edge, mats.edge, gMat, mats.edge, mats.edge, mats.mat(spec.backColor)]);
    page.position.set(side === 'left' ? -W / 2 : W / 2, T / 2, 0);
    page.castShadow = page.receiveShadow = true; pivot.add(page);
    return pivot;
  };
  pagePivots = { left: mkPage('left'), right: mkPage('right') };
  // v0.35.0 — a real book: closed it is ONE page wide (portrait, spine on the
  // long left edge); opening swings the left leaf (left page + its half of the
  // page block + the front cover, one rigid unit) over the spine to lie flat
  // on the left. The right unit (back board + right half of the block) stays.
  // One story = one book (v0.35.0): the closed book (cover) belongs to a story's FIRST spread only;
  // every later spread is a page of the already-open book.
  const isCover = (cart.meta && cart.meta.spreadIndex) === 0;
  const clothMat = new THREE.MeshStandardMaterial({ color: COVER_RED, roughness: 0.82, metalness: 0 });
  const BH = 0.10, BT = 0.03, CW = W + 0.16, CD = D + 0.16;   // half-block height, board thickness, board width/depth
  const backBoard = new THREE.Mesh(new THREE.BoxGeometry(CW, BT, CD), clothMat);
  backBoard.position.set(CW / 2 - 0.08, -BH - BT / 2, 0); backBoard.receiveShadow = true; root.add(backBoard);
  const rightBlock = new THREE.Mesh(new THREE.BoxGeometry(W - 0.03, BH, D - 0.04), mats.edge);
  rightBlock.position.set(W / 2, -BH / 2, 0); rightBlock.receiveShadow = true; root.add(rightBlock);
  const leftPv = pagePivots.left;
  const leftBlock = new THREE.Mesh(new THREE.BoxGeometry(W - 0.03, BH, D - 0.04), mats.edge);
  leftBlock.position.set(-W / 2, -BH / 2, 0); leftBlock.receiveShadow = true; leftPv.add(leftBlock);
  const frontBoard = new THREE.Mesh(new THREE.BoxGeometry(CW, BT, CD), clothMat);
  frontBoard.position.set(-(CW / 2 - 0.08), -BH - BT / 2, 0); frontBoard.castShadow = frontBoard.receiveShadow = true; leftPv.add(frontBoard);
  // outer face of the front board (local -y while closed): gold frame only (no picture on the cover, user 2026-12-16)
  const outerY = -BH - BT - 0.001;
  if (!isCover) { /* later pages: the board's outer face is underneath, never seen */ }
  else {
    const gold = new THREE.MeshStandardMaterial({ color: '#d9b45a', roughness: 0.35, metalness: 0.7 });
    const fx = CW - 0.4, fz = CD - 0.4, lw = 0.026;
    for (const [w, d, x, z] of [[fx, lw, 0, -fz / 2], [fx, lw, 0, fz / 2], [lw, fz, -fx / 2, 0], [lw, fz, fx / 2, 0]]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.004, d), gold); bar.position.set(-(CW / 2 - 0.08) + x, outerY, z); leftPv.add(bar);
    }
    // v0.46.0: the story title in gold, set horizontally (yokogaki) inside the frame
    const sid = cart.meta && cart.meta.storyId, st = CATALOGUE.find(x => x.id === sid);
    const name = st ? st.title.replace(/^\d+:\s*/, '') : '';
    if (name) {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.max(256, Math.round(512 * fz / fx));
      const draw = () => {
        const cx = cv.getContext('2d'); cx.clearRect(0, 0, cv.width, cv.height);
        // one size for every title, small enough that the longest title ("ロミオとジュリエット") fits on a single line (user 2026-12-17)
        const longest = Math.max(...CATALOGUE.map(x => [...x.title.replace(/^\d+:\s*/, '')].length));
        const size = cv.width * 0.84 / (longest * 1.08); cx.font = `800 ${size}px ${COVER_FONT}`;
        cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = '#e2bf6a'; cx.shadowColor = 'rgba(60,30,0,0.55)'; cx.shadowBlur = 2; cx.shadowOffsetY = 2;
        if ('letterSpacing' in cx) cx.letterSpacing = `${Math.round(size * 0.08)}px`;
        cx.fillText(name, cv.width / 2, cv.height / 2);
      };
      draw();
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; manager.track(tex);
      if (!coverFontReady) coverFontWaiters.push(() => { draw(); tex.needsUpdate = true; });
      const tp = new THREE.Mesh(new THREE.PlaneGeometry(fx, fz), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.4, metalness: 0.3, emissive: '#6a4a10', emissiveIntensity: 0.25, depthWrite: false }));
      tp.rotation.x = Math.PI / 2; tp.rotation.z = TITLE_ROT; tp.position.set(-(CW / 2 - 0.08), outerY - 0.001, 0); leftPv.add(tp);
    }
  }
  // the spine joins the two boards while the book is closed (shrinks away as it opens)
  const spineH = BH * 2 + BT * 2 + 0.07;
  const spineGrp = new THREE.Group(); spineGrp.position.set(-0.075, -BH - BT, 0); root.add(spineGrp);
  const spineMesh = new THREE.Mesh(new THREE.BoxGeometry(0.05, spineH, CD), clothMat);
  spineMesh.position.y = spineH / 2; spineMesh.castShadow = spineMesh.receiveShadow = true; spineGrp.add(spineMesh);
  bookFold = { W, T, spine: spineGrp, isCover: isCover };
  // Page stacks and back-edge paper ridges belong to the book itself.
  // (The under-board "mat", its gold trim and the hanging star ornaments
  // were removed in v0.30.0 — one book, no set dressing.)
  // Back-edge ridges (user instructions 2026-12-17): the form must be the
  // thing it represents — masonry grounds get blocks, green grounds a
  // conifer treeline, earth/marsh grounds a mountain range — and since
  // v0.55.0 every kind deploys into a real 3D form (folding box /
  // crossed-plane trees / pyramids) that folds flat into the closed book.
  const groundName = (GROUND[cart.meta.storyId] || GROUND.story_01)[0];
  const ridgeKind = /stonefloor/.test(groundName) ? 'block' : /grass|forest/.test(groundName) ? 'forest' : 'mountain';
  const ridgeTint = new THREE.Color(groundTint);
  if (ridgeKind === 'block') ridgeTint.multiplyScalar(0.7);
  else if (ridgeKind === 'forest') ridgeTint.offsetHSL(0, 0.15, -0.18);   // saturated green: 'meadow' print, not stone blocks
  else ridgeTint.offsetHSL(0, 0, -0.30);                                  // dark rock tone: plain print
  // Back scenery deploys into real 3D forms for every kind (user decision
  // 2026-12-17, confirmed after an A/B comparison against classic pop-up
  // reference photos): blocks are folding boxes, forest is crossed-plane
  // trees, mountains are pyramids. Every part rides on base hinges and
  // folds flat; setSpreadT drives all hinges from the one u schedule.
  const deployMat = (base) => { const m = base.clone(); m.side = THREE.DoubleSide; manager.track(m); return m; };
  const buildDeployRidge = (g, h, i) => {
    const items = [];
    const hinge = (parent, x, y, z, axis, from, to) => { const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p); items.push({ obj: p, axis, from, to }); return p; };
    if (ridgeKind === 'block') {
      // Folding box: four faces on base hinges — front tips forward, back
      // folds forward over the box, the sides tip outward.
      const mat = deployMat(ridgeBlockMat), D = 0.26, W2 = 0.48;
      const face = (w, px, pz, ry, axis, from, to) => {
        const p = hinge(g, px, 0, pz, axis, from, to);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
        m.rotation.y = ry; m.position.y = h / 2; m.castShadow = true; m.receiveShadow = true; p.add(m);
      };
      face(0.96, 0, D / 2, 0, 'x', 1.45, 0);
      face(0.96, 0, -D / 2, 0, 'x', 1.45, 0);
      face(D, -W2, 0, Math.PI / 2, 'z', 1.45, 0);
      face(D, W2, 0, Math.PI / 2, 'z', -1.45, 0);
    } else if (ridgeKind === 'forest') {
      // Crossed-plane pines: two silhouette planes per tree; the second
      // yaws from coplanar (folded, stacked on the first) to 90° (open).
      const pine = [[-0.03, 0], [-0.03, 0.10], [-0.20, 0.10], [-0.09, 0.30], [-0.24, 0.32], [-0.10, 0.55], [-0.26, 0.58], [0, 1.0], [0.26, 0.58], [0.10, 0.55], [0.24, 0.32], [0.09, 0.30], [0.20, 0.10], [0.03, 0.10], [0.03, 0]];
      const sh = new THREE.Shape(); sh.moveTo(pine[0][0], pine[0][1]); for (const [x, y] of pine.slice(1)) sh.lineTo(x, y); sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.015, bevelEnabled: false });
      // v0.60.0 (user instruction via the CHASM chat): the treeline stands
      // taller and denser — five trees per segment instead of three, and
      // the height factor rises from 1.3 to 1.75 (width 1.7 to 1.85, so
      // they grow up more than out). Both ridge rows use this branch, so
      // the front row grows too but stays the shorter layer.
      [[-0.38, 0.88, 0], [-0.19, 1.08, 1], [0, 1.22, 2], [0.19, 0.98, 1], [0.38, 1.12, 0]].forEach(([tx, ts, mi]) => {
        const base = hinge(g, tx, 0, 0, 'x', 1.45, 0);
        const a = new THREE.Mesh(geo, ridgeLayerMats[mi]); a.scale.set(h * ts * 1.85, h * ts * 1.75, 1); a.castShadow = true; base.add(a);
        const yaw = hinge(base, 0, 0, 0, 'y', 0, Math.PI / 2);
        const b = new THREE.Mesh(geo, ridgeLayerMats[mi]); b.scale.set(h * ts * 1.85, h * ts * 1.75, 1); b.castShadow = true; yaw.add(b);
      });
    } else {
      // Pyramid: four triangular faces, each on its own base hinge. All
      // four apexes land on the same point and the sloped edges coincide —
      // a closed pyramid with no gaps that still folds flat (front/back
      // faces tip forward, the side faces tip outward). Small cap
      // triangles form the snow top.
      const W = 0.92, D = 0.34, H = h;
      const mat = deployMat(ridgeLayerMats[1]), capMat = deployMat(mats.mat('#dfe6ea'));
      const tri = (bw, L, cap) => {
        const s = new THREE.Shape(); s.moveTo(-bw / 2, 0); s.lineTo(bw / 2, 0); s.lineTo(0, L); s.closePath();
        const grp = new THREE.Group();
        const m = new THREE.Mesh(new THREE.ShapeGeometry(s), mat); m.castShadow = true; m.receiveShadow = true; grp.add(m);
        if (cap) { const cs = new THREE.Shape(); cs.moveTo(-bw * 0.15, L * 0.74); cs.lineTo(bw * 0.15, L * 0.74); cs.lineTo(0, L); cs.closePath(); const cm = new THREE.Mesh(new THREE.ShapeGeometry(cs), capMat); cm.position.z = 0.002; grp.add(cm); }
        return grp;
      };
      const Lfb = Math.hypot(H, D / 2), bfb = Math.atan2(D / 2, H);
      const fF = hinge(g, 0, 0, D / 2, 'x', 1.45, -bfb); fF.add(tri(W, Lfb, true));
      const fB = hinge(g, 0, 0, -D / 2, 'x', 1.45, bfb); fB.add(tri(W, Lfb, true));
      const Lsd = Math.hypot(H, W / 2), bsd = Math.atan2(W / 2, H);
      const fL = hinge(g, -W / 2, 0, 0, 'z', 1.45, -bsd); const tl = tri(D, Lsd, true); tl.rotation.y = Math.PI / 2; fL.add(tl);
      const fR = hinge(g, W / 2, 0, 0, 'z', -1.45, bsd); const tr = tri(D, Lsd, true); tr.rotation.y = Math.PI / 2; fR.add(tr);
    }
    g.userData.deploy = items;
  };
  const ridgeBlockMat = mats.mat('#' + ridgeTint.getHexString());
  const ridgeLayerMats = ridgeKind === 'block' ? [] : [0, 1, 2].map(i => { const c = ridgeTint.clone(); c.offsetHSL(0, 0, (i - 1) * 0.055); return mats.mat('#' + c.getHexString()); });
  const buildRidge = (h, i) => {
    const g = new THREE.Group();
    buildDeployRidge(g, h, i);
    return g;
  };
  for (const side of ['left', 'right']) {
    const spec = side === 'left' ? b.leftPage : b.rightPage;
    const pivot = pagePivots[side], cx = side === 'left' ? -W / 2 : W / 2;
    for (let i = 1; i <= 2; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(W * (1 - i * 0.012), T * 0.7, D * (1 - i * 0.012)), mats.edge); st.position.set(cx, T / 2 - i * 0.011, 0); st.receiveShadow = true; pivot.add(st); }
    [[-0.3, 0.34], [0, 0.52], [0.3, 0.4]].forEach(([fx, h], i) => {
      const r = buildRidge(h, i);
      r.scale.x = W * 0.34; r.position.set(cx + fx * W, T, -D / 2 + 0.22); pivot.add(r);
      ridgeDeploys.push(r);
    });
    // Depth for the back scenery (user instruction 2026-12-18: one row
    // along the back edge looked lonely). Forest gains a second row of
    // trees — interleaved with the back row, one step toward the viewer,
    // a little shorter — while blocks and mountains instead step ONE
    // object per page forward to mid-ground, a balanced symmetric pair,
    // so the composition is not all weight at the back.
    if (ridgeKind === 'forest') {
      [[-0.15, 0.44], [0.15, 0.33]].forEach(([fx, h], i) => {
        const r = buildRidge(side === 'right' ? [0.33, 0.44][i] : h, i + 3);
        r.scale.x = W * 0.34; r.position.set(cx + fx * W, T, -D / 2 + 0.58); pivot.add(r);
        ridgeDeploys.push(r);
      });
    } else {
      const r = buildRidge(0.42, 3);
      r.scale.x = W * 0.34; r.position.set(cx + (side === 'left' ? 0.02 : -0.02) * W, T, -D / 2 + 0.88); pivot.add(r);
      ridgeDeploys.push(r);
    }
  }
  ornaments = [];
  backdropCard = null;
  // v0.42.0: a spread-wide landscape backdrop, folded in half at the centre crease (the spine line) and lying on the two pages
  // as the very first thing that happens when a spread opens: it swings up on its back-edge hinge, then the right half opens out
  // left-to-right. It is entirely inside the two pages (never outside the book), and all pop-ups stay folded flat underneath until it
  // has finished (their time is remapped, see setSpreadT), so nothing is swept. (tests/check-backdrop-collision.py checks it.)
  {
    const bUrl = `art/backdrops/${cart.cartridgeId}.jpg`;
    const bw = W * 2, bh = bw / 2.02;
    const g = new THREE.Group(); g.position.set(0, 2 * T + 0.006, -D / 2);   // v0.43.0: the bottom edge sits ON the pages, along the back edge of the left and right page, and never leaves them
    const texR = new THREE.TextureLoader().load(bUrl); texR.colorSpace = THREE.SRGBColorSpace; manager.track(texR);
    const texL = texR.clone(); texL.needsUpdate = true; manager.track(texL);   // same image, two halves via UV
    texL.repeat.set(0.5, 1); texL.offset.set(0, 0); texR.repeat.set(0.5, 1); texR.offset.set(0.5, 0);
    const paper = new THREE.MeshStandardMaterial({ color: '#6f6a58', roughness: 1 });
    const mkPanel = (tex, cx) => {
      const pn = new THREE.Group();
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(W, bh), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.35 }));
      pic.position.set(cx, bh / 2, 0); pic.receiveShadow = true; pn.add(pic);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(W, bh), paper);
      back.position.set(cx, bh / 2, -0.003); back.rotation.y = Math.PI; pn.add(back);
      return pn;
    };
    g.add(mkPanel(texL, -W / 2));                                        // left half: fixed to the hinge
    const rightHinge = new THREE.Group(); rightHinge.position.z = 0;
    rightHinge.add(mkPanel(texR, W / 2)); g.add(rightHinge);
    g.name = 'backdropFold'; root.add(g); backdropCard = g; backdropCard.userData.rightHinge = rightHinge;
  }
  topCoverPivot = null;
  const pieceKind = { v_fold: 'vfold', parallelogram_link: 'prop', pull_tab: 'tab' };
  const pieceUsed = new Set();
  const loadTex = url => { const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; manager.track(t); return t; };
  // v_fold is abolished on every spread (user instruction 2026-12-17): its
  // two standing wings read as a folding screen behind the main prop.
  controllers = (cart.gimmicks || []).filter(g => g.type !== 'v_fold').map(spec0 => {
    let spec = spec0;
    const sigCfg = SIG_ART[cart.cartridgeId];
    if (sigCfg && spec0.type === sigCfg.type) {
      const sig = {};
      for (const [k, name] of Object.entries(sigCfg.pieces || {})) { sig[k] = loadTex(`art/pieces/${name}.png`); sig[k + 'Aspect'] = SIG_DIMS[name] || 1; }
      if (sigCfg.wholeProp) { const d = DIE_DIMS[sigCfg.wholeProp]; sig.whole = loadTex(`art/pieces/${sigCfg.wholeProp}_prop.png`); sig.wholeAspect = d ? d[0] / d[1] : 1; }
      if (sigCfg.shipProps) { sig.ships = sigCfg.shipProps.map(id => loadTex(`art/pieces/${id}_prop.png`)); sig.shipAspects = sigCfg.shipProps.map(id => { const d = DIE_DIMS[id]; return d ? d[0] / d[1] : 1.2; }); }
      if (sigCfg.flame) { sig.flame = loadTex(`art/pieces/${sigCfg.flame}.png`); sig.flameAspect = SIG_DIMS[sigCfg.flame] || 0.85; }
      if (sigCfg.flag) { sig.flag = loadTex(`art/pieces/${sigCfg.flag}.png`); sig.flagAspect = SIG_DIMS[sigCfg.flag] || 0.5; }
      if (sigCfg.wallProps) { sig.walls = sigCfg.wallProps.map(id => loadTex(`art/pieces/${id}_prop.png`)); sig.wallAspects = sigCfg.wallProps.map(id => { const d = DIE_DIMS[id]; return d ? d[0] / d[1] : 1.1; }); }
      if (sigCfg.props) for (const [k, id] of Object.entries(sigCfg.props)) { sig[k] = loadTex(`art/pieces/${id}_prop.png`); const d = DIE_DIMS[id]; sig[k + 'Aspect'] = d ? d[0] / d[1] : 1.2; }
      if (sigCfg.chars) for (const [k, name] of Object.entries(sigCfg.chars)) { sig[k] = loadTex(`art/pieces/${name}.png`); sig[k + 'Aspect'] = CHAR_DIMS[name] || 0.7; }
      if (sigCfg.extraPieces) for (const [k, name] of Object.entries(sigCfg.extraPieces)) { sig[k] = loadTex(`art/pieces/${name}.png`); sig[k + 'Aspect'] = SIG_DIMS[name] || 1; }
      if (sigCfg.returns) { const conv = r => ({ depth: r.depth, topF: r.topF, wallMat: texMatT(r.wall), roofMat: texMatT(r.roof) }); sig.returns = Array.isArray(sigCfg.returns) ? sigCfg.returns.map(conv) : conv(sigCfg.returns); }
      if (sigCfg.shells) { const conv = r => ({ depth: r.depth, wallMat: texMatT(r.wall), roofMat: texMatT(r.roof), wallHalfF: r.wallHalfF, eaveF: r.eaveF, eavesF: r.eavesF, ridgeF: r.ridgeF, baseF: r.baseF }); sig.shells = sigCfg.shells.map(conv); }
      spec = { ...spec0, sig };
    }
    const kind = pieceKind[spec0.type];
    const storyId = cart.cartridgeId.split('_spread_')[0];
    if (spec0.type === 'flap' && FLAP_ART[storyId] && !pieceUsed.has('flap')) {
      pieceUsed.add('flap');
      const tex = new THREE.TextureLoader().load(`art/pieces/flap_${FLAP_ART[storyId]}.jpg`);
      tex.colorSpace = THREE.SRGBColorSpace; manager.track(tex);
      spec = { ...spec0, artTex: tex };
    } else if (kind === 'tab' && PIECE_ART.tab.has(storyId) && !pieceUsed.has(kind)) {
      pieceUsed.add(kind);
      const tex = new THREE.TextureLoader().load(`art/pieces/${storyId}_tab.jpg`);
      tex.colorSpace = THREE.SRGBColorSpace; manager.track(tex);
      spec = { ...spec0, artTex: tex };
    } else if (kind === 'prop' && DIE_CUT.has(cart.cartridgeId) && !pieceUsed.has(kind)) {
      pieceUsed.add(kind);
      const tex = new THREE.TextureLoader().load(`art/pieces/${cart.cartridgeId}_prop.png`);
      tex.colorSpace = THREE.SRGBColorSpace; manager.track(tex);
      const dims = DIE_DIMS[cart.cartridgeId];
      spec = { ...spec0, dieTex: tex, dieAspect: dims ? dims[0] / dims[1] : 1 };
      const bc = BOX3D[cart.cartridgeId];
      if (bc) spec = { ...spec, ...(bc.arm ? { params: { ...spec.params, armLength: bc.arm } } : {}), box3d: buildBox3d(bc) };   // buildings are folded paper boxes, not flat pictures (pilot story_05_spread_03 first, rolled out to every link-prop building 2026-12-17)
    } else if (kind && PIECE_ART[kind].has(cart.cartridgeId) && !pieceUsed.has(kind)) {
      pieceUsed.add(kind);
      const tex = new THREE.TextureLoader().load(`art/pieces/${cart.cartridgeId}_${kind}.jpg`);
      tex.colorSpace = THREE.SRGBColorSpace; manager.track(tex);
      spec = { ...spec0, artTex: tex };
    }
    const c = buildGimmick(THREE, spec, mats); root.add(c.group); c.group.traverse(o => { o.userData.gimmickId = spec.id; }); return c;
  });
  // ---- staging (density pass, user feedback 2026-12-15: too much empty
  // page, too few objects). The spread is a stage set of die-cut pieces
  // on tent folds ("risers"), each rising over its own t-range so the
  // set assembles in a cascade: ground patches -> back set pieces ->
  // side dressing -> front dressing -> characters.
  risers = []; characters = []; platforms = [];
  const dieMesh = (tex, w, h) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, alphaTest: 0.45, side: THREE.DoubleSide }));
    m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.45 });
    m.castShadow = true; m.receiveShadow = true; m.position.y = h / 2;
    return m;
  };
  // Standing box for a riser building: side walls and roof strips behind
  // the front die plane, in the pivot's frame (the pivot's own rise from
  // flat to standing carries the whole box). Static angles — a riser does
  // not fold its volume the way the link prop does.
  const addBoxReturns = (pivot, w, h, cfg) => {
    const depth = cfg.depth ?? 0.18;
    const baseY = (cfg.baseF ?? 0) * h, eavesY = (cfg.eavesF ?? 0.55) * h, ridgeY = (cfg.ridgeF ?? cfg.eavesF ?? 0.55) * h;
    const wallHalf = w * (cfg.wallHalfF ?? 0.38), eaveHalf = w * (cfg.eaveF ?? 0.44);
    const mk = mat => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat || new THREE.MeshStandardMaterial({ color: 0x8a7a5f, roughness: 0.95, side: THREE.DoubleSide })); m.castShadow = true; m.receiveShadow = true; manager.track(m.geometry); return m; };
    for (const s of [-1, 1]) {
      const wall = mk(cfg.wallMat); wall.scale.set(depth, Math.max(eavesY - baseY, 0.02), 1);
      wall.rotation.y = Math.PI / 2; wall.position.set(s * wallHalf, baseY + (eavesY - baseY) / 2, -depth / 2);
      pivot.add(wall);
      const rise = ridgeY - eavesY, slopeLen = Math.hypot(eaveHalf, rise);
      const hinge = new THREE.Group(); hinge.position.set(s * eaveHalf, eavesY, 0); hinge.rotation.z = s < 0 ? Math.atan2(rise, eaveHalf) : Math.atan2(rise, -eaveHalf);
      const strip = mk(cfg.roofMat); strip.scale.set(slopeLen, depth, 1); strip.rotation.x = -Math.PI / 2; strip.position.set(slopeLen / 2, 0, -depth / 2);
      hinge.add(strip); pivot.add(hinge);
    }
  };
  const addRiser = (name, dims, h, x, z, range, fromDeg, toDeg, opts = {}) => {
    const tex = loadTex(`art/pieces/${name}.png`);
    const g = new THREE.Group(); g.position.set(x, 0.03, z);
    const pivot = new THREE.Group(); g.add(pivot);
    if (opts.tree) {
      // P1 pilot: the tree's foliage is a multi-layer structure — the full
      // tree at the back, then two canopy-only layers stepped toward the
      // viewer at rising tints — not one flat plane.
      const w = h * (dims[name] || 1);
      pivot.add(dieMesh(tex, w, h));
      const layer = (repY, offY, sc, zz, tint) => {
        const t2 = tex.clone(); t2.needsUpdate = true; t2.repeat.set(1, repY); t2.offset.set(0, offY); manager.track(t2);
        const m = dieMesh(t2, w * sc, h * sc); m.material.color.setScalar(tint);
        m.position.y += (h - h * sc) * 0.55; m.position.z = zz;
        pivot.add(m);
      };
      layer(0.66, 0.34, 0.92, 0.045, 0.88);
      layer(0.52, 0.48, 0.78, 0.09, 0.97);
    } else {
      const w0 = h * (dims[name] || 1);
      pivot.add(dieMesh(tex, w0, h));
      if (opts.box) addBoxReturns(pivot, w0, h, opts.box);
    }
    const rec = { pivot, range, from: fromDeg, to: toDeg, link: !!opts.link };
    if (opts.link) {
      // P1 pilot: paper link arms slant from the piece back toward the
      // backdrop layer, and the piece's pitch is driven by the backdrop's
      // unfolding (see setSpreadT), not by the piece's own t-range.
      const armMat = new THREE.MeshStandardMaterial({ color: 0x8a7a5f, roughness: 0.95, side: THREE.DoubleSide });
      manager.track(armMat);
      for (const s of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 0.62), armMat);
        arm.castShadow = true;
        arm.position.set(s * h * 0.44, 0.05, -0.24); arm.rotation.x = -1.12;
        pivot.add(arm);
      }
    }
    root.add(g); risers.push(rec);
    return { group: g, pivot };
  };
  const storyId = cart.meta.storyId, idx = cart.meta.spreadIndex, num = storyId.slice(-2);
  const pilot = cart.cartridgeId === PILOT_SPREAD;
  const dressCfg = DRESSING[storyId];
  if (dressCfg) {
    // ground patches: the story's pair laid nearly flat in the mid-ground
    addRiser(dressCfg[0], DRESS_DIMS, 0.55, -0.95, 0.42, [0.15, 0.60], -88, -76);
    addRiser(dressCfg[1], DRESS_DIMS, 0.55, 0.95, 0.42, [0.20, 0.65], -88, -76);
    // side dressing (second pair), slightly smaller, mid-page
    const extra = DRESSING_EXTRA[storyId] || [];
    if (extra[0]) addRiser(extra[0], DRESS_DIMS, dressCfg[2] * 0.8, -1.66, 0.55, [0.40, 0.92], -84, 0, { link: pilot });
    if (extra[1]) addRiser(extra[1], DRESS_DIMS, dressCfg[2] * 0.8, 1.66, 0.55, [0.44, 0.95], -84, 0, { link: pilot });
    // front dressing (first pair), front corners
    addRiser(dressCfg[0], DRESS_DIMS, dressCfg[2], -1.38, 1.30, [0.35, 0.95], -84, 0, { link: pilot, tree: pilot && dressCfg[0] === 'dress_tree' });
    addRiser(dressCfg[1], DRESS_DIMS, dressCfg[2], 1.38, 1.30, [0.38, 0.95], -84, 0, { link: pilot });
  }
  // back set pieces: two of the story's own props (sibling spreads),
  // smaller, standing at the back corners — the story's world, reused.
  {
    const sib = n => `${storyId}_spread_${String(n + 1).padStart(2, '0')}`;
    const sibA = sib((idx + 1) % 6), sibB = sib((idx + 3) % 6);
    const dims = {}; for (const id of [sibA, sibB]) { const d = DIE_DIMS[id]; dims[`${id}_prop`] = d ? d[0] / d[1] : 1.2; }
    addRiser(`${sibA}_prop`, dims, 0.54, -1.55, -0.28, [0.28, 0.80], -84, -6, { link: pilot, box: resolveBox(SETBOX[sibA], 0.15) });
    addRiser(`${sibB}_prop`, dims, 0.54, 1.55, -0.28, [0.36, 0.88], -84, -6, { link: pilot, box: resolveBox(SETBOX[sibB], 0.15) });
  }
  // promoted backdrop buildings (delivered art 2026-12-17): a building
  // that only existed in the backdrop painting now stands on the page.
  {
    const bp = BUILDINGS[cart.cartridgeId];
    const bd = DIE_DIMS[`${cart.cartridgeId}_building`];
    if (bp && bd) addRiser(`${cart.cartridgeId}_building`, { [`${cart.cartridgeId}_building`]: bd[0] / bd[1] }, bp.h, bp.x, bp.z, [0.30, 0.85], -84, -4, { box: resolveBox(bp.box, bp.depth) });
    const pb = PROP_BUILDINGS[cart.cartridgeId];
    const pd = DIE_DIMS[cart.cartridgeId];
    if (pb && pd) addRiser(`${cart.cartridgeId}_prop`, { [`${cart.cartridgeId}_prop`]: pd[0] / pd[1] }, pb.h, pb.x, pb.z, [0.30, 0.85], -84, -4, { box: resolveBox(pb.box, pb.depth) });
  }
  // characters (drawn by nono 2026-12-15 after external AIs declined):
  // the hero stands beside the hero prop on every spread; the partner
  // joins from the third spread on. Both bob and tilt gently as a pure
  // function of t (the cast is alive, the mechanism stays deterministic).
  {
    const anchorG = (cart.gimmicks || []).find(g => ['drift_split', 'jaw_open', 'wind_ignite', 'blow_wall', 'throw_arc', 'flip_turn', 'mirror_turn', 'vine_climb', 'cups_join', 'petal_fall'].includes(g.type))
      || (cart.gimmicks || []).find(g => g.type === 'parallelogram_link');
    const ax = anchorG ? anchorG.anchor[0] : 0;
    const heroX = ax <= 0 ? ax + 1.04 : ax - 1.04;
    const mkChar = (name, x, h, phase, z) => {
      const r = addRiser(name, CHAR_DIMS, h, x, z, [0.45, 0.97], -84, 0, { link: pilot });
      characters.push({ group: r.group, pivot: r.pivot, phase });
    };
    // The cast stands in the front-most layer (z 1.22+): the pull-tab's
    // standing card otherwise hides the partner behind a dark sliver.
    if (!(SIG_ART[cart.cartridgeId] || {}).castInSig) {
      mkChar(`char_${num}_hero`, heroX, 0.60, 0, 1.22);
      if (idx >= 2) { const px = -heroX * 0.98; mkChar(`char_${num}_partner`, px + Math.sign(px) * 0.12, num === '04' ? 0.50 : 0.62, 2.1, 1.24); }
    }
  }
  const plat = PLATFORMS[cart.cartridgeId];
  if (plat) {
    // The building sits ON a stepped base (段) built on the page: two stone
    // steps that are flat at t=0 and rise with the link gimmick's own
    // schedule, so the building's base lands on the top step exactly when
    // it stands. (A base rigidly attached to the building would poke
    // through the page when it folds flat — the base belongs to the page.)
    // First built for the pilot cottage (user order 2026-12-17: a house
    // must not float); with the short link arms every boxed prop's base
    // measures y=0.249 at (cx, z 0.95), so one base design serves all.
    const linkSpec = (cart.gimmicks || []).find(g => g.type === 'parallelogram_link');
    const pg = new THREE.Group(); pg.position.set(plat.x, 0.032, 0.69); root.add(pg);
    const mkStep = (w, h, d) => {
      const m = mats.texMat(MAT_TEX.stone, w, h);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 1, d), m);
      mesh.castShadow = mesh.receiveShadow = true; pg.add(mesh);
      return { mesh, h, tex: m.map };
    };
    platforms.push({ group: pg, range: linkSpec ? linkSpec.range : [0.3, 0.9], steps: [mkStep(plat.w1, 0.13, 0.72), mkStep(plat.w2, 0.22, 0.62)] });
  }
  root.traverse(o => { if (o.geometry) manager.track(o.geometry); });
  for (const m of mats.cache.values()) manager.markShared(m);
  scene.background = new THREE.Color(cart.environment.backgroundColor);
  scene.fog = new THREE.Fog(cart.environment.fog.color, cart.environment.fog.near, cart.environment.fog.far);
  rig.configure(cart.camera); rig.snapTo('overview');
  currentCartridge = cart;
  sound.setMoodFromEmotions(cart.meta && cart.meta.emotions);
  $('#caption').textContent = cart.text?.caption || '';
  $('#spreadTitle').textContent = cart.title;
  updateNavUi();
}

function setSpreadT(t, instant = false) {
  spreadT = Math.min(1, Math.max(0, t));
  $('#scrub').value = String(Math.round(spreadT * 1000));
  $('#tValue').textContent = spreadT.toFixed(2);
  if (scenePlayer) { scenePlayer.apply(spreadT); if (instant) sound.resetSpreadTracker(spreadT); return; }
  if (!currentCartridge) return;
  const k = applyKinematics(currentCartridge, spreadT, interactionProxy());
  // v0.35.0 closed-book fold: u = how far the left leaf has swung over the spine (done by t=0.12).
  const fu0 = Math.min(1, Math.max(0, spreadT / 0.12)), fu = (bookFold && !bookFold.isCover) ? 1 : EASINGS.smootherstep(fu0);
  pagePivots.left.rotation.z = -k.pages.left - Math.PI * (1 - fu);
  pagePivots.left.position.y = bookFold ? (1 - fu) * (2 * bookFold.T + 0.012) : 0;   // lift so the folded page lies on the right page
  pagePivots.right.rotation.z = k.pages.right;
  if (bookFold) {
    manager.spreadRoot.position.x = -(bookFold.W / 2) * (1 - fu);   // closed book sits centred; opening slides it so the spread is centred
    bookFold.spine.scale.y = Math.max(0.001, 1 - fu);
  }
  // v0.42.0: the backdrop unfolds first (t 0→0.36); every pop-up's own timeline starts after that (ts: 0→1 over t 0.36→1).
  // v0.49.0: on a cover spread the leaf swing itself occupies t 0→0.12, so the whole
  // unfolding (backdrop rise, then the pop-ups) is shifted by that much — the backdrop
  // neither shows nor starts to rise until the cover leaf has fully swung down.
  const tShift = (bookFold && bookFold.isCover) ? 0.12 : 0;
  const ts = Math.max(0, (spreadT - 0.36 - tShift) / (0.64 - tShift));
  for (const c of controllers) c.update(ts, interactionProxy());
  // v0.35.0: a closed pop-up book keeps its standing pieces folded flat (face up, laid toward the back);
  // they stand up as the page opens (done by t=0.3). blow_wall 'rise' walls already lie flat on their own pivots. v_fold / pull_tab / flap / link already start flat.
  { const fu0 = Math.min(1, Math.max(0, ts / 0.3)), standU = EASINGS.smootherstep(fu0);
    for (const c of controllers) if (SIG_TYPES.has(c.spec.type) && c.group && !(c.spec.params && c.spec.params.behaviour === 'rise')) c.group.rotation.x = -(Math.PI / 2) * (1 - standU); }
  // P1 pilot: linked pieces take their pitch from the backdrop's unfolding
  // (rise + open complete by t 0.36), so their posture is constrained by the
  // back layer instead of standing free on their own schedule.
  const bdU = EASINGS.smoothstep(Math.min(1, Math.max(0, (spreadT - tShift) / 0.36)));
  for (const r of risers) { const u = r.link ? bdU : EASINGS.smoothstep(rangeProgress(ts, r.range)); r.pivot.rotation.x = deg(r.from + (r.to - r.from) * u); }
  for (const p of platforms) { const u = EASINGS.smoothstep(rangeProgress(ts, p.range)); for (const s of p.steps) { const h = Math.max(0.001, s.h * u); s.mesh.scale.y = h; s.mesh.position.y = h / 2; s.tex.repeat.y = h; } }
  for (const c of characters) {
    const sway = EASINGS.smoothstep(rangeProgress(ts, [0.5, 1]));
    c.group.position.y = 0.03 + Math.abs(Math.sin(spreadT * Math.PI * 2 + c.phase)) * 0.03 * sway;
    c.pivot.rotation.z = Math.sin(spreadT * Math.PI * 3 + c.phase) * 0.04 * sway;
  }

  if (backdropCard) {
    // t 0.00→0.20 (plus tShift on a cover spread): swings up on the back hinge from lying folded over the pages (rx +90°) to standing; t 0.14→0.36: the right half opens out
    // (π → 0), left to right, about the centre crease. It stays above the flat pop-ups and in front of nothing: they only start once it has finished.
    const ease = u => EASINGS.smootherstep(u);
    const rise = ease((spreadT - tShift) / 0.20), open = ease((spreadT - 0.14 - tShift) / 0.22);
    backdropCard.rotation.x = (Math.PI / 2 - BACKDROP_LEAN) * (1 - rise) - 0.03 * rise;   // bottom edge stays on both pages; only the top swings up
    backdropCard.userData.rightHinge.rotation.y = 0;
  }
  // Deployable back scenery rides one schedule (u = spreadT/0.25): every
  // hinge lerps from its folded angle to its deployed angle.
  {
    const u = EASINGS.smootherstep(Math.min(1, spreadT / 0.30));
    for (const g of ridgeDeploys) { const D = g.userData.deploy || []; for (const it of D) it.obj.rotation[it.axis] = it.from + (it.to - it.from) * u; }
  }
  // A closed book shows no insides (user's reference photo): nothing of
  // the spread is visible until the cover leaf has fully swung down.
  // v0.49.0: while a page turn is loading or its leaf is still in the air,
  // the incoming spread's insides are held invisible and still — derived
  // from the live transition, so no stale continuation can release it.
  const insidesHeld = !!transition && (transition.phase === 'loading' || !!transition.leaf);
  const insidesVisible = fu > 0.999 && !insidesHeld;   // (later pages: fu is always 1, so only the turn hold gates them)
  for (const c of controllers) if (c.group) c.group.visible = insidesVisible;
  if (backdropCard) backdropCard.visible = insidesVisible;
  for (const c of characters) if (c.group) c.group.visible = insidesVisible;
  // Risers and characters are plain records, not scene objects: the flag
  // must land on their THREE groups (riser group = the pivot's parent),
  // or the die-cut planes stay standing inside the closed book.
  for (const r of risers) if (r.pivot && r.pivot.parent) r.pivot.parent.visible = insidesVisible;
  for (const p of platforms) p.group.visible = insidesVisible;
  // The folded backdrop is larger than the book's own footprint: while
  // the book is closed (or barely opening) its frame corners poke out
  // of the slab, so it stays hidden until it actually starts to rise.
  if (instant) sound.resetSpreadTracker(spreadT);
}

// tap sequence (design §9.3): toggle -> apply at currentT -> sound -> camera focus
const interaction = new GimmickInteractionController(canvas, camera, controls, {
  controllers: () => controllers,
  onOrbitStart: () => rig.cancelFocus(),
  onTap: c => {
    intro.cancelToInteractive(spreadT);
    if (interactionState.tappedIds.has(c.id)) interactionState.tappedIds.delete(c.id); else interactionState.tappedIds.add(c.id);
    manager.tappedIds = interactionState.tappedIds;
    setSpreadT(spreadT);
    sound.onGimmickTap(c.spec.type, interactionState.tappedIds.has(c.id));
    if (c.focusPreset) rig.toggleFocusPreset(c.focusPreset);
  },
});
const intro = new IntroSequenceController({ durationSec: 2.6, onApplyT: t => setSpreadT(t), soundEngine: sound });

const nav = new StoryNavigator(CATALOGUE, async url => { const r = await fetch(url); if (!r.ok) throw new Error(url); return r.json(); });
// Page turn (v0.35.0): within one story, the next spread arrives by turning the page —
// the open spread's pop-ups fold flat, its right page swings over the spine, the next
// spread's pop-ups rise by themselves. A story's first spread is the closed book (cover).
function cancelTransition() {
  if (!transition) return;
  if (transition.leaf) { transition.leaf.parent && transition.leaf.parent.remove(transition.leaf); }
  transition = null;
}
function makeFlipLeaf(book, root) {
  const W = book.pageWidth, D = book.pageDepth, T = book.pageThickness;
  const pivot = new THREE.Group(); pivot.position.set(0, 2 * T + 0.004, 0); root.add(pivot);
  // v0.59.0: the turning leaf is paper, not a slab — two segmented skins
  // (top and bottom of the page) that bendLeaf() bows mid-turn, so the
  // page flexes (しなる) as it goes over instead of swinging as a rigid
  // board. Both faces carry the ground print (v0.48.1).
  const mat = groundMat || mats.mat(book.rightPage.frontColor);
  const parts = [];
  for (const [rotX, y] of [[-Math.PI / 2, T], [Math.PI / 2, 0]]) {
    const geo = new THREE.PlaneGeometry(W, D, 20, 1);
    geo.rotateX(rotX); geo.translate(W / 2, y, 0);
    const skin = new THREE.Mesh(geo, mat);
    skin.castShadow = skin.receiveShadow = true; pivot.add(skin);
    parts.push({ geo, base: geo.attributes.position.array.slice() });
  }
  pivot.userData.flex = { parts, W };
  return pivot;
}
// Bow the turning leaf: the belly of the page lifts and the free edge
// trails a little, both peaking mid-turn and vanishing at the ends, so
// the page leaves and lands flat but flexes while it is in the air.
function bendLeaf(pivot, e) {
  const flex = pivot.userData.flex; if (!flex) return;
  const bow = Math.sin(Math.PI * e);
  const amp = 0.17 * bow, droop = 0.05 * bow;
  for (const part of flex.parts) {
    const pos = part.geo.attributes.position, base = part.base;
    for (let i = 0; i < pos.count; i++) {
      const s = base[i * 3] / flex.W;   // 0 at the spine, 1 at the free edge
      pos.setY(i, base[i * 3 + 1] + amp * Math.sin(Math.PI * Math.pow(s, 0.85)) - droop * s * s * s * s);
    }
    pos.needsUpdate = true; part.geo.computeVertexNormals();
  }
}
async function playPageTurn(storyId, idx) {
  const hadBook = !!currentCartridge;
  const fromBook = hadBook ? currentCartridge.book : null, fromT = spreadT;
  const tr = transition = { phase: 'fold', t0: performance.now(), leaf: null, fromT, fromBook };
  intro.phase = 'done';
  if (hadBook && fromT > 0.02) await new Promise(res => { tr.onFolded = res; });   // loop folds the pop-ups flat (see tickTransition)
  if (transition !== tr) return;
  tr.phase = 'loading';
  const res = await nav.load(storyId, idx);
  if (transition !== tr) return;   // superseded while loading: leave the live turn's hold untouched (v0.49.0)
  if (!res) { transition = null; return; }
  buildSpread(res.data); saveProgress(); updateCounters();
  setSpreadT(0, true);
  tr.fromBook = fromBook || res.data.book;
  tr.leaf = makeFlipLeaf(tr.fromBook, manager.spreadRoot); tr.phase = 'flip'; tr.t0 = performance.now();
  await new Promise(r2 => { tr.onFlipped = r2; });
  if (transition !== tr) return;
  cancelTransition();   // the leaf is removed FIRST
  intro.startOpening(1);   // only then does the new spread unfold (backdrop first, then the pop-ups)
}
function tickTransition() {
  const tr = transition; if (!tr) return;
  const el = (performance.now() - tr.t0) / 1000;
  if (tr.phase === 'fold') {
    const u = Math.min(1, el / 0.7), e = EASINGS.smootherstep(u);
    setSpreadT(tr.fromT * (1 - e));
    if (u >= 1) { tr.phase = 'wait'; tr.onFolded && tr.onFolded(); }
  } else if (tr.phase === 'flip') {
    const u = Math.min(1, el / 1.2), e = EASINGS.smootherstep(u);
    tr.leaf.rotation.z = Math.PI * e;
    tr.leaf.position.y = (2 * tr.fromBook.pageThickness + 0.004) + Math.sin(Math.PI * e) * 0.10;
    bendLeaf(tr.leaf, e);
    if (u >= 1) { tr.phase = 'wait'; tr.onFlipped && tr.onFlipped(); }   // playPageTurn removes the leaf, then starts the opening
  }
}
async function openSpread(storyId, idx, { withIntro = false, closed = false } = {}) {
  if (closed) idx = 0;   // v0.48.0: arriving from the title / contents always shows the story's closed book, nothing turns by itself
  if (!autoTurning) { playThrough = false; autoplay = false; playHold = 0; $('#btnPlay').textContent = 'Play'; } // manual navigation cancels read-through Play
  const cur = nav.current;
  const turn = idx > 0 && !currentSceneId && !scenePlayer; // v0.36.0: every page after a story's first is reached by turning a page (forward, jump or resume)
  cancelTransition();
  if (turn) { await playPageTurn(storyId, idx); return; }
  if (scenePlayer) { scenePlayer.dispose(); scenePlayer = null; currentSceneId = null; $('#sceneStage').hidden = true; canvas.style.display = ''; }
  const res = await nav.load(storyId, idx); if (!res) return;
  buildSpread(res.data); saveProgress(); updateCounters();
  // A story's first spread is the closed book (the reader opens it: Play / slider / めくる).
  // Any later page arrives open and its pop-ups rise by themselves.
  if (res.data.meta.spreadIndex === 0) { intro.phase = 'done'; setSpreadT(0, true); }
  else intro.startOpening(1);
}
async function openScene(sceneId, { withIntro = false } = {}) {
  const book = await loadBook(); if (!book) return;
  const idx = book.scenes.findIndex(x => x.sceneId === sceneId); if (idx < 0) return;
  const def = book.scenes[idx];
  if (scenePlayer) { scenePlayer.dispose(); scenePlayer = null; }
  canvas.style.display = 'none'; const stage = $('#sceneStage'); stage.hidden = false; stage.innerHTML = '';
  scenePlayer = new ScenePlayer(stage, book, def, new URL(BOOK_URL, location.href), { onToggle: () => sound.onGimmickTap('flap', true), onLine: line => { $('#caption').textContent = line; } });
  currentSceneId = sceneId; currentCartridge = null;
  sound.setMoodFromEmotions(null);
  $('#spreadTitle').textContent = def.title || sceneId;
  document.querySelectorAll('.story-btn').forEach(b => b.classList.remove('is-active'));
  saveProgress(); updateCounters();
  if (withIntro) intro.startOpening(0); else { intro.phase = 'done'; setSpreadT(0, true); }
}
async function stepScene(dir) { const book = await loadBook(); if (!book || !currentSceneId) return; const idx = book.scenes.findIndex(x => x.sceneId === currentSceneId); const next = book.scenes[idx + dir]; if (next) openScene(next.sceneId, { withIntro: true }); }
function updateNavUi() {
  if (currentSceneId) return;
  if (!nav.current) return;
  document.querySelectorAll('.story-btn').forEach(b => b.classList.toggle('is-active', b.dataset.story === nav.current.storyId));
}
function updateCounters() { $('#statDisposed').textContent = `Disposed ${manager.disposedCount}`; $('#statCache').textContent = `Cache ${nav.cache.size}`; }
function saveProgress() { try { const data = currentSceneId ? { kind: 'scene', sceneId: currentSceneId, t: spreadT } : { storyId: nav.current.storyId, spreadIndex: nav.current.spreadIndex, t: spreadT }; localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch {} refreshContinue(); }
function readSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { return null; } }
function refreshContinue() { $('#btnContinue').style.display = readSave() ? '' : 'none'; }

$('#scrub').addEventListener('input', e => { cancelTransition(); intro.cancelToInteractive(spreadT); autoplay = false; playThrough = false; playHold = 0; $('#btnPlay').textContent = 'Play'; setSpreadT(Number(e.target.value) / 1000); sound.onSpreadProgress(spreadT, 0.016); });
$('#btnPlay').addEventListener('click', () => { cancelTransition(); intro.cancelToInteractive(spreadT);
  if (!playThrough) { // start the read-through: this spread from CLOSED, then page by page to the story's end (v0.28.0)
    playThrough = true; autoplay = true; playHold = 0; setSpreadT(0, true); sound.resetSpreadTracker(0); $('#btnPlay').textContent = 'Pause';
  } else { playThrough = false; autoplay = false; playHold = 0; $('#btnPlay').textContent = 'Play'; } });
$('#btnOverview').addEventListener('click', () => rig.snapTo('overview')); // Overview = a decisive reset to the full-book view (v0.26.0; the old toggle-focus could read as 'no reaction')
// めくる (v0.28.0, user layout instruction; sits where Overview was in the
// dock): turn one page forward. Crosses into the next story at a story's
// end, and at the very last page of the book returns to the first page,
// so the button never reads as dead.
$('#btnTurn').addEventListener('click', () => { if (currentSceneId) { stepScene(1); return; }
  const cur = nav.current; if (!cur) return;
  if (bookFold && bookFold.isCover && spreadT < 0.12 && intro.phase !== 'opening' && !transition) { intro.startOpening(1); return; } // closed book: open the cover
  const si = CATALOGUE.findIndex(x => x.id === cur.storyId); const story = CATALOGUE[si]; if (!story) return;
  if (cur.spreadIndex + 1 < story.spreads.length) openSpread(cur.storyId, cur.spreadIndex + 1);
  else if (si + 1 < CATALOGUE.length) openSpread(CATALOGUE[si + 1].id, 0);
  else openSpread(CATALOGUE[0].id, 0); });
$('#btnSound').addEventListener('click', e => { const muted = sound.muted !== true; sound.setMuted(muted); e.currentTarget.setAttribute('aria-pressed', String(muted)); e.currentTarget.textContent = muted ? '♪ off' : '♪ on'; });
// Title return = openSplash() (design §10): clear taps, reset interaction, snap overview, apply(0), reset tracker, show splash
let closing = false;
$('#btnTitle').addEventListener('click', () => {
  if (closing) return;
  interactionState.tappedIds.clear(); interaction.resetOnCartridgeChange(); rig.snapTo('overview');
  autoplay = false; playThrough = false; playHold = 0; $('#btnPlay').textContent = 'Play'; cancelTransition();
  const finish = () => { closing = false; setSpreadT(0, true); sound.resetSpreadTracker(0); intro.reset(); showScreen('title'); };
  const from = spreadT;
  if (!currentCartridge || from <= 0.02) { finish(); return; }
  // v0.44.0: returning to the title folds the book shut first (pop-ups fold flat, backdrop lies down, the cover closes on a cover spread)
  closing = true; intro.phase = 'done'; const t0 = performance.now();
  const step = () => { const u = Math.min(1, (performance.now() - t0) / 900), e = u * u * (3 - 2 * u); setSpreadT(from * (1 - e)); if (u < 1) requestAnimationFrame(step); else finish(); };
  requestAnimationFrame(step);
});
$('#btnToc').addEventListener('click', () => showScreen('toc'));
$('#btnTocBack').addEventListener('click', () => showScreen(currentCartridge ? 'book' : 'title'));
// Continue restores the PLACE only: every spread starts closed (v0.26.0, user report — the saved t made spreads open mid-way)
$('#btnContinue').addEventListener('click', async () => { const s = readSave(); showScreen('book'); if (s?.kind === 'scene') { await openScene(s.sceneId); return; } await openSpread(s?.storyId || 'story_01', 0, { closed: true }); });
// 3-step confirmation as a modal dialog (title-screen standard v1.1, user decision
// 2026-12-15: dialog style unified; in-page text insertion is no longer used).
let confirmStep = 0;
function showConfirmDialog() {
  $('#confirmText').textContent = `セーブデータが消えます。よろしいですか？（確認 ${confirmStep} / 3）`;
  $('#confirmModal').hidden = false;
}
function hideConfirmDialog() { $('#confirmModal').hidden = true; confirmStep = 0; }
async function startFromBeginning() { hideConfirmDialog(); try { localStorage.removeItem(SAVE_KEY); } catch {} showScreen('book'); await openSpread('story_01', 0, { withIntro: true }); }
$('#btnStart').addEventListener('click', () => {
  if (!readSave()) { showScreen('book'); openSpread('story_01', 0, { withIntro: true }); return; }
  confirmStep = 1; showConfirmDialog();
});
$('#btnConfirmYes').addEventListener('click', () => { if (confirmStep >= 3) { startFromBeginning(); return; } confirmStep++; showConfirmDialog(); });
$('#btnConfirmNo').addEventListener('click', hideConfirmDialog);
function showScreen(name) {
  for (const s of ['title', 'toc', 'book']) $('#screen-' + s).style.display = s === name ? '' : 'none';
  if (name === 'toc') buildToc();
  if (name === 'title') sound.setMoodFromEmotions(null);
 if (name === 'book') requestAnimationFrame(resize); }
function buildToc() {
  // Grouped by story with compact text links (user instruction 2026-12-15: the
  // per-spread button list neither fit nor scrolled). Story heading + numbered
  // text links; scenes grouped at the end. The list itself scrolls as a safety.
  const el = $('#tocList'); el.innerHTML = '';
  for (const story of CATALOGUE) {
    const h = document.createElement('div'); h.className = 'toc-story'; h.textContent = story.title; el.appendChild(h);
    const row = document.createElement('div'); row.className = 'toc-links';
    story.spreads.forEach((_, i) => {
      const a = document.createElement('button'); a.className = 'toc-link'; a.textContent = `見開き${i + 1}`;
      a.addEventListener('click', async () => { showScreen('book'); await openSpread(story.id, i, { closed: true }); });
      row.appendChild(a);
    });
    el.appendChild(row);
  }
  loadBook().then(book => { if (!book) return;
    const h = document.createElement('div'); h.className = 'toc-story'; h.textContent = 'レイヤーシーン'; el.appendChild(h);
    const row = document.createElement('div'); row.className = 'toc-links';
    for (const sc of book.scenes) {
      const a = document.createElement('button'); a.className = 'toc-link'; a.textContent = sc.title;
      a.addEventListener('click', async () => { showScreen('book'); await openScene(sc.sceneId, { withIntro: true }); });
      row.appendChild(a);
    }
    el.appendChild(row);
  });
  // story select buttons in the topbar
  const bar = $('#storyBtns'); bar.innerHTML = '';
  for (const story of CATALOGUE) { const b = document.createElement('button'); b.className = 'story-btn'; b.dataset.story = story.id; b.textContent = story.title; b.addEventListener('click', () => openSpread(story.id, 0)); bar.appendChild(b); }
  updateNavUi();
}
buildToc();
function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); rig.setAspect(w / h); }
window.addEventListener('resize', resize); resize(); refreshContinue(); showScreen('title');
let last = performance.now();
(function loop(now) { requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000); last = now;
  intro.update(dt); tickTransition();
  if (autoplay && intro.phase !== 'opening' && !transition) {
    if (spreadT < 1) { playHold = 0; const nt = spreadT + dt / 6; if (nt >= 1) setSpreadT(1); else { setSpreadT(nt); sound.onSpreadProgress(spreadT, dt); } }
    else if (playThrough && !currentSceneId) { // fully open: hold, then turn the page in order (v0.28.0)
      playHold += dt;
      if (playHold >= 1.6) { playHold = 0; const cur = nav.current, story = CATALOGUE.find(s => s.id === cur?.storyId);
        if (cur && story && cur.spreadIndex + 1 < story.spreads.length) { autoTurning = true; openSpread(cur.storyId, cur.spreadIndex + 1).then(() => { autoTurning = false; }); }
        else { playThrough = false; autoplay = false; $('#btnPlay').textContent = 'Play'; } }
    } else { autoplay = false; $('#btnPlay').textContent = 'Play'; }
  }
  interaction.update(); rig.update(dt); controls.update(); renderer.render(scene, camera); })(last);
window.__popup = { get transition() { return transition; }, applyKinematics, setSpreadT, get spreadT() { return spreadT; }, nav, manager, controllers: () => controllers, openSpread, intro, interaction, THREE, scene, camera };
