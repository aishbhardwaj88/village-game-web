/**
 * S7 (21 Nov): distance tiers for the rigged Tripo characters (docs/s7/characters.md, budget in docs/s7/SPRINT.md).
 *
 * Limits come from getQuality() in src/edition.js (full, in use: 40 m / 24 people / 80 m; light web edition later: 25 m / 12 / 50 m).
 *   near  (<= NEAR, on screen)   fully animated, blink + smile. At most MAX_FULL at once, nearest first; the rest drop to mid.
 *   mid   (NEAR-FAR, on screen)  animation stepped MID_HZ times a second instead of every frame; blink/smile switched off.
 *   off screen (<= FAR)          animation paused (still drawn, so a shadow at the screen edge is never missing).
 *   far   (> FAR)                hidden and paused (not drawn, no shadow).
 *
 * How it hooks in without touching other files: src/characterAnim.js gives every character its own
 * THREE.AnimationMixer and calls mixer.update(dt) once per frame. initCharacterLOD() wraps AnimationMixer.update ONCE:
 * a mixer whose root holds a SkinnedMesh is registered as a character on its first update, and from then on its update
 * is passed through, stepped at MID_HZ, or skipped, by tier. Mixers without a skinned mesh are untouched. Tiers are worked
 * out once per frame from the camera (distance + view frustum). A small hysteresis (2 m) stops anyone flickering at a
 * boundary. Visibility: a character is hidden only by this module and only shown again by this module, so any other
 * code that hides a model keeps control of it.
 *
 * Loading (22 Nov, integrator): no character file is downloaded before Play. initCharacterLOD wraps assetSlots.register:
 * a character slot (the cast files below, ?gather=1 actors, `<key>#<n>` side-job people) is marked "already resolved"
 * so the title screen never waits for it and nothing downloads at boot (the code-built stand-in stays visible). After
 * Play, characters within LOAD_RADIUS of the camera are loaded nearest first, two at a time; anyone further away loads
 * when the camera comes within range. With the tiers off they still wait for Play, then all load nearest first.
 *
 * `?charlod=0` turns the tiers off (for before/after measurements). window.__charLOD exposes counts for tests.
 */
import { setCharPrewarmCamera } from './charPrewarm.js';
import { notePop } from './canSwap.js';
import * as THREE from 'three';
import { getQuality, getQualityPreset } from './edition.js';

// ONE config for every limit: getQuality() in src/edition.js (keys charNear, charMaxFull, charFar, charMidHz,
// charLoadRadius). 'full' (in use everywhere today): 40 m / 24 / 80 m / 20 Hz / load within 90 m. 'light' (the later web
// edition): 25 m / 12 / 50 m / 12 Hz / 55 m. `?quality=light` in the address switches, for testing (edition.js).
// HYST (boundary margin) and LOAD_AT_ONCE (parallel downloads) are this module's own.
export const LOD = { NEAR: 40, FAR: 80, MAX_FULL: 24, MID_HZ: 20, HYST: 2, LOAD_RADIUS: 90, LOAD_AT_ONCE: 2 };
/** 8 Dec hero budget stopgap: at most this many high-poly hero GLBs are drawn / loaded at once (tools/hero-budget-check.mjs reads this line). Reversible: set to 99 to switch off. */
export const HERO_MAX_LOADED = 4;
const HERO_NEAR_M = 6; // a hero the player stands within this of (name card, dialogue, mission) always stays and counts first
const HERO_SWAP_M = 25, HERO_SWAP_GAIN = 5; // swap out only when out of frustum or beyond 25 m; swap in only when a candidate is 5 m nearer than the farthest kept
const HERO_RE = /(^|_)(hero|maa|dadi|pitaji|dada|postman|teacher|sister|halwai)(_|$|#)/i;
function isHero(e) { for (let o = e.root, n = 0; o && n < 4; o = o.parent, n++) if (o.name && HERO_RE.test(o.name)) return true; return false; }
let heroKept = [];
const hsph = new THREE.Sphere();
function heroOutOfSight(e) { // swap rule (same idea as canSwap.js): beyond 25 m, or outside the camera view
  if (e.dist > HERO_SWAP_M) return true;
  e.root.parent.getWorldPosition(pos); hsph.center.copy(pos); hsph.center.y += e.height * 0.5; hsph.radius = e.height * 0.75 + 1;
  return !frustum.intersectsSphere(hsph);
}
function setCapped(e, cap) {
  if (cap && !e.cappedByHero) { if (!heroOutOfSight(e)) return false; e.cappedByHero = true; e.root.visible = false; }
  else if (!cap && e.cappedByHero) { e.cappedByHero = false; if (!e.hiddenByLod) e.root.visible = true; }
  return true;
}
/** keep the HERO_MAX_LOADED nearest heroes drawn (anyone within 6 m always counts first); the rest are hidden, never mid-view */
function applyHeroCap() {
  const heroes = entries.filter((e) => (e.hero === undefined ? (e.hero = isHero(e)) : e.hero) && e.root.parent);
  const kept = heroKept.filter((e) => heroes.includes(e));
  for (const e of heroes.sort((a, b) => a.dist - b.dist)) {
    if (kept.includes(e)) continue;
    if (e.dist <= HERO_NEAR_M) { kept.push(e); continue; } // forced in, may exceed the cap
    if (kept.length < HERO_MAX_LOADED) { kept.push(e); continue; }
    const far = kept.filter((k) => k.dist > HERO_NEAR_M).sort((a, b) => b.dist - a.dist)[0];
    if (far && e.dist + HERO_SWAP_GAIN < far.dist && heroOutOfSight(far)) kept[kept.indexOf(far)] = e; // hysteresis: only when 5 m nearer, and the loser is out of sight
  }
  heroKept = kept;
  for (const e of heroes) setCapped(e, !kept.includes(e));
}
/** how many heroes may start downloading: loaded (kept) count below the cap, or the candidate is within 6 m */
export function heroLoadAllowed(distToPlayer, isHeroFile) { return !isHeroFile || distToPlayer <= HERO_NEAR_M || heroKept.length < HERO_MAX_LOADED; }
function applyQuality(q) {
  if (!q) return;
  if (q.charNear) LOD.NEAR = q.charNear;
  if (q.charFar) LOD.FAR = q.charFar;
  if (q.charMaxFull) LOD.MAX_FULL = q.charMaxFull;
  if (q.charMidHz) LOD.MID_HZ = q.charMidHz;
  if (q.charLoadRadius) LOD.LOAD_RADIUS = q.charLoadRadius;
}
// Character model files (public/assets/models/<file>.glb). Slots named gather_* or <key>#<n> count as characters too.
// A new Tripo character wired some other way: add its file name here so it waits for Play instead of loading at boot.
export const CHARACTER_FILES = new Set(['maa', 'dadi', 'pitaji', 'sarpanch', 'dada', 'postman', 'sister', 'brother', 'teacher', 'parlour_didi',
  'halwai', 'doodhwala', 'kulfiwala', 'chaatwala', 'bantawala', 'shopkeeper', 'villager_aunty', 'kid_a', 'kid_b', 'kid_c', 'kid_d',
  'tvaunty', 'tvdaughter', 'tvuncle_sm', 'milkman', 'cyberboy', 'darzi', 'kirana', 'pehelwan', 'sabziwala', 'nai', 'bystander']); // 8 Dec (row 33): the placed hero cast, src/heroCastData.js
/** Characters are PARKED (art director, until she unparks them): no character model downloads after Play, the capsule
 * stand-ins stay. Flip to true when she unparks them. Test and review pages (?chars=1, ?gather, ?lineup, ?face, ?play=) still load them. */
export const CHARACTERS_UNPARKED = true; // 8 Dec (row 33, her order: place the main characters in the village): the 29 Oct parking date has passed; false = capsule / baked stand-ins only
const unparked = () => CHARACTERS_UNPARKED || (typeof window !== 'undefined' && ['chars', 'gather', 'lineup', 'face', 'play', 'compare'].some((k) => new URLSearchParams(window.location.search).has(k)));
const FULL = 0, MID = 1, PAUSED = 2, HIDDEN = 3;
const NAMES = ['full', 'mid', 'paused', 'hidden'];

const entries = [];
const seen = new WeakSet();
const frustum = new THREE.Frustum();
const projView = new THREE.Matrix4();
const camPos = new THREE.Vector3(), pos = new THREE.Vector3();
const sphere = new THREE.Sphere();
let installed = false;
const stats = { total: 0, full: 0, mid: 0, paused: 0, hidden: 0, mixerUpdates: 0, mixerSkips: 0, waiting: 0, loading: 0, loaded: 0 };
const pending = []; // { name, slot } character slots not downloaded yet
let loadingNow = 0;

function register(mixer) {
  const root = mixer.getRoot();
  if (!root || !root.isObject3D) return null;
  let skinned = false;
  const faces = [];
  root.traverse((o) => {
    if (o.isSkinnedMesh) skinned = true;
    if (o.isMesh && o.morphTargetInfluences && o.morphTargetInfluences.length) faces.push(o);
  });
  if (!skinned) return null;
  // height from the (bind pose) box, in the root's own scale; used for the on-screen sphere
  root.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(root);
  const e = { mixer, root, faces, height: Math.max(0.5, box.max.y - box.min.y), base: box.min.y - (root.parent || root).getWorldPosition(pos).y, tier: FULL, acc: 0, hiddenByLod: false, dist: 0, stepped: true };
  // blink/smile off below the near tier: zeroed right before this mesh is drawn (characterAnim writes them every frame)
  for (const m of faces) {
    const prev = m.onBeforeRender;
    m.onBeforeRender = function (...args) {
      if (e.tier !== FULL) this.morphTargetInfluences.fill(0);
      return prev.apply(this, args);
    };
  }
  root.userData.charLOD = e;
  entries.push(e);
  return e;
}

/** in the scene, and every parent visible (the root itself may be hidden by us) */
function live(root) {
  let o = root.parent, top = root;
  while (o) { if (!o.visible) return false; top = o; o = o.parent; }
  return top.isScene === true;
}

function setHidden(e, hide) {
  if (hide) {
    if (e.root.visible) { const q = e.root.parent; if (q) { q.getWorldPosition(pos); notePop('lod:' + (q.name || '?'), pos, 2); } e.root.visible = false; e.hiddenByLod = true; }
  } else if (e.hiddenByLod) {
    e.root.visible = true; e.hiddenByLod = false;
  }
}

function assign(camera) {
  camera.updateMatrixWorld();
  projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(projView);
  camera.getWorldPosition(camPos);
  const near = [];
  stats.full = stats.mid = stats.paused = stats.hidden = 0;
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    if (!e.root.parent) { entries.splice(i, 1); continue; } // model taken out of the scene for good
    if (!live(e.root)) { e.tier = PAUSED; continue; } // a hidden container (missions, interiors) draws nothing anyway
    e.root.parent.getWorldPosition(pos); // the container that moves (the model root itself only carries its centring offset)
    const d = pos.distanceTo(camPos);
    e.dist = d;
    const wasHidden = e.tier === HIDDEN, wasNear = e.tier === FULL;
    sphere.center.set(pos.x, pos.y + e.base + e.height * 0.5, pos.z);
    sphere.radius = e.height * 0.75 + 1.0; // arms out, plus a margin so shadows at the screen edge keep moving
    // 3 Dec: owner rule, nobody vanishes in view: a far character is hidden only while off-screen (or already hidden); it never pops out in front of the camera
    if (d > LOD.FAR + (wasHidden ? -LOD.HYST : LOD.HYST) && !/bystander/.test(e.root.parent.name || '') && (wasHidden || !frustum.intersectsSphere(sphere))) {
      e.tier = HIDDEN; setHidden(e, true); continue; }
    setHidden(e, false);
    if (!frustum.intersectsSphere(sphere)) { e.tier = PAUSED; continue; }
    if (d <= LOD.NEAR + (wasNear ? LOD.HYST : 0)) near.push(e);
    else e.tier = MID;
  }
  near.sort((a, b) => a.dist - b.dist);
  near.forEach((e, k) => { e.tier = k < LOD.MAX_FULL ? FULL : MID; });
  applyHeroCap();
  for (const e of entries) stats[NAMES[e.tier]]++;
  stats.total = entries.length;
}

function isCharacterSlot(name, slot) {
  if (name === 'player') return false; // ?play=<name>: the player's own body loads with the game
  return CHARACTER_FILES.has(slot.file || slot.name) || /^gather_/.test(name) || /#\d+$/.test(name);
}

function deferCharacterLoads(assetSlots) {
  const register = assetSlots.register;
  assetSlots.register = function (name, opts) {
    const r = register.call(this, name, opts);
    const slot = assetSlots.slots.get(name);
    if (slot && !slot.resolvePromise && isCharacterSlot(name, slot)) {
      // assetSlots.resolveSlot returns this instead of loading: the title screen and resolveAll() see it as done
      slot.resolvePromise = Promise.resolve({ name, replaced: false, deferred: true });
      pending.push({ name, slot });
    }
    return r;
  };
}

const started = () => { const o = typeof document !== 'undefined' && document.getElementById('start-overlay'); return !o || o.classList.contains('hidden'); };
function inScene(o) { while (o.parent) o = o.parent; return o.isScene === true; }

function loadNearest(assetSlots, radius) {
  if (!pending.length || loadingNow >= LOD.LOAD_AT_ONCE || !started()) return;
  let best = -1, bestD = Infinity;
  for (let i = 0; i < pending.length; i++) {
    const c = pending[i].slot.placements[0].container;
    if (!inScene(c)) continue;
    const d = c.getWorldPosition(pos).distanceTo(camPos);
    if (d <= radius && d < bestD && heroLoadAllowed(d, HERO_RE.test(pending[i].name) || HERO_RE.test(c.name || ''))) { bestD = d; best = i; }
  }
  if (best < 0) return;
  const { name, slot } = pending.splice(best, 1)[0];
  delete slot.resolvePromise; // let assetSlots load it for real now
  loadingNow++; stats.loading = loadingNow;
  assetSlots.resolveOne(name).catch(() => {}).finally(() => { loadingNow--; stats.loading = loadingNow; stats.loaded++; });
}

/** `quality`: a preset name ('full' | 'light') for tools/benchmarks; the game passes nothing and gets getQuality(). */
export function initCharacterLOD({ camera, assetSlots, quality }) {
  if (installed) return;
  installed = true;
  setCharPrewarmCamera(camera); // 9 Dec: for the pre-upload / shader compile before a character shows (src/charPrewarm.js)
  const charsOn = unparked(); // evaluated once
  const preset = (quality && getQualityPreset(quality)) || getQuality();
  applyQuality(preset);
  const q = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const tiersOn = q.get('charlod') !== '0';
  if (assetSlots) deferCharacterLoads(assetSlots);
  const loop = () => {
    requestAnimationFrame(loop);
    if (tiersOn && entries.length) assign(camera);
    if (assetSlots && pending.length && charsOn) {
      camera.getWorldPosition(camPos);
      for (let k = 0; k < LOD.LOAD_AT_ONCE; k++) loadNearest(assetSlots, tiersOn ? LOD.LOAD_RADIUS : Infinity);
    }
    stats.waiting = pending.length;
  };
  requestAnimationFrame(loop);
  if (typeof window !== 'undefined') window.__charLOD = { LOD, quality: preset && preset.name, stats, entries: () => entries.map((e) => ({ name: e.root.name, dist: +e.dist.toFixed(1), tier: NAMES[e.tier] })), waiting: () => pending.map((p) => p.name) };
  if (!tiersOn) return;
  const update = THREE.AnimationMixer.prototype.update;
  THREE.AnimationMixer.prototype.update = function (dt) {
    let e = this.__charLOD;
    if (e === undefined) {
      if (!seen.has(this)) { seen.add(this); e = register(this); this.__charLOD = e || null; }
      else e = null;
    }
    if (!e) return update.call(this, dt);
    e.stepped = false; // read by characterAnim (see "Wiring needed" in docs/s7/characters.md): skip the neck fix when the pose did not change
    if (e.tier === FULL) { const t = dt + e.acc; e.acc = 0; e.stepped = true; stats.mixerUpdates++; return update.call(this, t); }
    if (e.tier === MID) {
      e.acc += dt;
      if (e.acc >= 1 / LOD.MID_HZ) { const t = e.acc; e.acc = 0; e.stepped = true; stats.mixerUpdates++; return update.call(this, t); }
      stats.mixerSkips++; return this;
    }
    // paused / hidden: time stands still for this character (it is not seen), no catch-up when it comes back
    e.acc = 0; stats.mixerSkips++; return this;
  };
}
