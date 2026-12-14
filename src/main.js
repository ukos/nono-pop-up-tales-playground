import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { applyKinematics } from './kinematics.js';
import { buildGimmick } from './gimmicks.js';
import { CameraRig } from './cameraRig.js';
import { PaperSoundEngine } from './sound.js';
import { CartridgeManager, StoryNavigator } from './manager.js';
import { makePaperTextures, paperMaterialFactory } from './paper.js';

const CATALOGUE = [{ id: 'story_01', title: '霧の灯台と小さな山並み', spreads: ['cartridges/story_01_spread_02.json'] }];
const SAVE_KEY = 'pop_up_tales_save_v1';
const $ = s => document.querySelector(s);

const sound = new PaperSoundEngine();
// Audio unlock strictly inside click/touchend (iOS rule). No BGM anywhere in this app (undecided -> no BGM code).
for (const ev of ['click', 'touchend']) window.addEventListener(ev, () => sound.unlock(), { passive: true });

const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
camera.position.set(0.2, 3.3, 6.2);
const controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.55; controls.minDistance = 2.2; controls.maxDistance = 12;
const rig = new CameraRig(camera, controls);
const manager = new CartridgeManager(scene);

// lights
const key = new THREE.DirectionalLight(0xffe3b3, 2.6); key.position.set(4, 7, 3); key.castShadow = true;
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.mapSize.set(2048, 2048); scene.add(key);
const rim = new THREE.DirectionalLight(0x9db8e8, 0.9); rim.position.set(-5, 3, -4); scene.add(rim);
scene.add(new THREE.HemisphereLight(0xf5ead2, 0x2a2622, 0.75));
// desk (shared asset: never disposed on cartridge switch)
const desk = new THREE.Mesh(new THREE.BoxGeometry(9, 0.18, 7), new THREE.MeshStandardMaterial({ color: 0x4a3826, roughness: 0.9 }));
desk.position.y = -0.12; desk.receiveShadow = true; scene.add(desk); manager.markShared(desk.geometry); manager.markShared(desk.material);

const textures = makePaperTextures(THREE);
const mats = paperMaterialFactory(THREE, textures);
let controllers = [], pagePivots = null, currentCartridge = null, spreadT = 0, anim = null;
const interaction = {};

function buildSpread(cart) {
  manager.unload();
  const root = new THREE.Group(); scene.add(root); manager.spreadRoot = root;
  const b = cart.book, W = b.pageWidth, D = b.pageDepth, T = b.pageThickness;
  const mkPage = side => {
    const pivot = new THREE.Group(); pivot.position.set(0, 0, 0); root.add(pivot);
    const geo = new THREE.BoxGeometry(W, T, D);
    const spec = side === 'left' ? b.leftPage : b.rightPage;
    const fm = mats.mat(spec.frontColor), bm = mats.mat(spec.backColor);
    const page = new THREE.Mesh(geo, [bm, bm, fm, bm, bm, bm]);
    page.position.set(side === 'left' ? -W / 2 : W / 2, T / 2, 0);
    page.castShadow = page.receiveShadow = true; pivot.add(page);
    // gimmicks sit on the page surface in spread space (v0.1: attached to root at page height)
    return pivot;
  };
  pagePivots = { left: mkPage('left'), right: mkPage('right') };
  // cover under the pages
  const cover = new THREE.Mesh(new THREE.BoxGeometry(W * 2 + 0.16, 0.02, D + 0.16), mats.mat(b.leftPage.backColor));
  cover.position.y = -0.012; cover.receiveShadow = true; root.add(cover);
  controllers = (cart.gimmicks || []).map(spec => { const c = buildGimmick(THREE, spec, mats); root.add(c.group); c.group.traverse(o => { o.userData.gimmickId = spec.id; }); return c; });
  scene.background = new THREE.Color(cart.environment.backgroundColor);
  scene.fog = new THREE.Fog(cart.environment.fog.color, cart.environment.fog.near, cart.environment.fog.far);
  rig.configure(cart.camera);
  camera.position.set(...cart.camera.basePosition); controls.target.set(...cart.camera.baseTarget); camera.fov = cart.camera.fov; camera.updateProjectionMatrix();
  currentCartridge = cart;
  setSpreadT(cart.meta.defaultSpreadT ?? 0.82, true);
  $('#caption').textContent = cart.text?.caption || '';
  $('#spreadTitle').textContent = cart.title;
}

function setSpreadT(t, instant = false) {
  spreadT = Math.min(1, Math.max(0, t));
  $('#scrub').value = String(Math.round(spreadT * 1000));
  if (!currentCartridge) return;
  const k = applyKinematics(currentCartridge, spreadT, interaction);
  // Pages: rotate pivots around the spine (Z axis in this layout: pages lie in XZ, spine along Z)
  pagePivots.left.rotation.z = -k.pages.left; pagePivots.right.rotation.z = k.pages.right;
  for (const c of controllers) c.update(spreadT, interaction);
  if (instant) sound.resetSpreadTracker(spreadT);
}
function animateTo(target) {
  if (anim) cancelAnimationFrame(anim.raf);
  const from = spreadT, start = performance.now();
  const step = now => { const u = Math.min(1, (now - start) / 700); const e = 1 - Math.pow(1 - u, 3); const prev = spreadT; setSpreadT(from + (target - from) * e); sound.onSpreadProgress(spreadT, Math.max(1, now - (anim.last || start)) / 1000); anim.last = now; if (u < 1) anim.raf = requestAnimationFrame(step); else anim = null; };
  anim = { raf: requestAnimationFrame(step), last: start };
}

const nav = new StoryNavigator(CATALOGUE, async url => { const r = await fetch(url); if (!r.ok) throw new Error(url); return r.json(); });
async function openSpread(storyId, idx) {
  const res = await nav.load(storyId, idx); if (!res) return; // stale load discarded
  buildSpread(res.data); saveProgress();
}
function saveProgress() { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ storyId: nav.current.storyId, spreadIndex: nav.current.spreadIndex, t: spreadT })); } catch {} refreshContinue(); }
function readSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { return null; } }
function refreshContinue() { $('#btnContinue').style.display = readSave() ? '' : 'none'; }

// tap = raycast to gimmick, toggle its interaction state, focus its preset, play its paper sound
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(); let downAt = null;
canvas.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', e => {
  if (!downAt) return; const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]); downAt = null;
  if (moved > 6) return; // it was a camera drag, not a tap
  ptr.set((e.clientX / canvas.clientWidth) * 2 - 1, -(e.clientY / canvas.clientHeight) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const hits = ray.intersectObjects(controllers.flatMap(c => c.hitMeshes), false);
  if (!hits.length) return;
  const id = hits[0].object.userData.gimmickId; const c = controllers.find(x => x.id === id); if (!c) return;
  interaction[id] = !interaction[id];
  sound.onGimmickTap(c.spec.type, interaction[id]);
  if (c.focusPreset) rig.focus(c.focusPreset);
  setSpreadT(spreadT);
});

$('#scrub').addEventListener('input', e => { const prev = spreadT; setSpreadT(Number(e.target.value) / 1000); sound.onSpreadProgress(spreadT, 0.016); });
$('#btnOpen').addEventListener('click', () => animateTo(1));
$('#btnClose').addEventListener('click', () => animateTo(0));
$('#btnOverview').addEventListener('click', () => rig.focus('overview'));
$('#btnToc').addEventListener('click', () => { showScreen('toc'); });
$('#btnTocBack').addEventListener('click', () => showScreen(currentCartridge ? 'book' : 'title'));
$('#btnStart').addEventListener('click', async () => { showScreen('book'); if (!currentCartridge) await openSpread('story_01', 0); });
$('#btnContinue').addEventListener('click', async () => { const s = readSave(); showScreen('book'); await openSpread(s?.storyId || 'story_01', s?.spreadIndex || 0); if (s && typeof s.t === 'number') setSpreadT(s.t, true); });
// "はじめから" with an existing save: in-page confirmation, 3 times (title-screen standard; native dialogs forbidden)
let confirmStep = 0;
const startBtn = $('#btnStart');
startBtn.addEventListener('click', e => {
  if (!readSave()) return;
  e.stopImmediatePropagation();
  confirmStep++;
  if (confirmStep < 3) { $('#confirmNote').textContent = `セーブデータが消えます。よろしいですか？（確認 ${confirmStep} / 3）`; return; }
  confirmStep = 0; $('#confirmNote').textContent = ''; try { localStorage.removeItem(SAVE_KEY); } catch {}
  showScreen('book'); openSpread('story_01', 0);
}, true);

function showScreen(name) {
  for (const s of ['title', 'toc', 'book']) $('#screen-' + s).style.display = s === name ? '' : 'none';
  if (name === 'toc') buildToc();
}
function buildToc() {
  const el = $('#tocList'); el.innerHTML = '';
  for (const story of CATALOGUE) story.spreads.forEach((_, i) => {
    const b = document.createElement('button'); b.className = 'menu-btn'; b.textContent = story.title;
    b.addEventListener('click', async () => { showScreen('book'); await openSpread(story.id, i); });
    el.appendChild(b);
  });
}
function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
window.addEventListener('resize', resize); resize(); refreshContinue(); showScreen('title');
let last = performance.now();
(function loop(now) { requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000); last = now; rig.update(dt); controls.update(); renderer.render(scene, camera); })(last);
// test/debug surface (used by scripted verification)
window.__popup = { applyKinematics, setSpreadT, get spreadT() { return spreadT; }, nav, manager, controllers: () => controllers, openSpread, THREE, scene, camera };
