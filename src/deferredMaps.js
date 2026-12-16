import * as THREE from 'three';

// 26 Nov (gate3): the normal, roughness and ao maps of the shared texture library are fetched only once the Play button has
// unlocked, not before it (about 3.3 MB of the old 6.8 MB web bytes before Play). loadRaw() (src/materials.js) hands out an
// empty Texture for them; every clone shares its Source, so when the image lands here, every material already holding it is
// updated in place (no new material, no shader change: the program was compiled with the map slot already set).
// The first 3D frame is held until they have all landed (main.js onStart, renderOK), so nothing she sees changes: the title
// is opaque, and on a laptop the maps are in before the button can be pressed. `?nodefer=1` loads them before Play as before.
const OFF = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('nodefer');
const RX = /_(normal|roughness|ao)\.webp$/;
const queue = []; // [url, fill, target Texture or Source]
let open = false, pending = 0, prioPending = 0, prioSet = false;
const waiters = [], prioWaiters = [];
// the game's TextureLoader (bitmap-patched in src/frameQueue.js: off-thread decode, one fetch per url shared with every caller)
const loader = () => new THREE.TextureLoader();

/** True when this url should wait for releaseDeferredMaps(). */
export const shouldDefer = (url, srgb) => !OFF && !open && !srgb && RX.test(url);

/** An empty texture now; its image arrives after releaseDeferredMaps(). `busted` is the versioned request url. */
export function deferredTexture(busted) {
  const tex = new THREE.Texture();
  queue.push([busted, (t) => { tex.image = t.image; tex.flipY = t.flipY; tex.needsUpdate = true; }, tex]);
  return tex;
}

/** Same for a shared Source (src/sharedTextures.js, the relinked Blender models): filled in place, before its first upload. */
export function deferredSource(busted) {
  const src = new THREE.Source(null);
  queue.push([busted, (t) => { src.data = t.image; src.needsUpdate = true; }, src]);
  return src;
}

const tasks = []; // async jobs (house atlas n/r canvases, src/kit/housesMaterial.js) that fetch + draw their own maps after the unlock
/** Runs fn() now when deferral is off or already released (returns its promise); otherwise holds it for releaseDeferredMaps(). */
export function deferredTask(fn) {
  if (OFF || open) return Promise.resolve(fn());
  tasks.push(fn);
  return Promise.resolve();
}

function settle(prio) {
  if (prio && --prioPending === 0 && open) prioWaiters.splice(0).forEach((f) => f());
  if (--pending === 0 && open) waiters.splice(0).forEach((f) => f());
}

/** Called once when the Play button unlocks: starts every held download (shared materials are updated in place).
 *  9 Dec: `priority` (optional Set of the Textures/Sources the opening view uses) is fetched FIRST and priorityMapsReady()
 *  resolves when those (plus the house atlas jobs) have landed; the rest still download right after, just not awaited by the gate. */
export function releaseDeferredMaps(priority) {
  if (open) return;
  open = true;
  const items = queue.splice(0);
  const isPrio = (it) => !!priority && (priority.has(it[2]) || (it[2].source && priority.has(it[2].source)));
  const first = [], rest = [];
  for (const it of items) (isPrio(it) ? first : rest).push(it);
  prioSet = !!priority;
  pending = items.length + tasks.length + 1;
  prioPending = (priority ? first.length : items.length) + tasks.length + 1;
  if (typeof window !== 'undefined') { const m = (window.__loadMarks = window.__loadMarks || {}); m.deferredMaps = items.length; m.priorityMaps = priority ? first.length : items.length; }
  const L = loader();
  const go = (it, prio) => L.load(it[0], (t) => { it[1](t); settle(prio); }, undefined, () => settle(prio)); // a failed file counts as done, like the other loaders
  for (const it of priority ? first : items) go(it, true);
  for (const fn of tasks.splice(0)) Promise.resolve().then(fn).catch(() => {}).then(() => settle(true));
  if (priority) { // 9 Dec (Fable load plan #4): late maps 3 at a time in their listed order, instead of all at once during play
    let i = 0; const next = () => { if (i < rest.length) { const it = rest[i++]; L.load(it[0], (t) => { it[1](t); settle(false); next(); }, undefined, () => { settle(false); next(); }); } };
    for (let k = 0; k < 3; k++) next();
  }
  settle(true);
}

export const deferredMapsDone = () => open && pending === 0;
/** Resolves once every held map has landed (or failed). */
export const deferredMapsReady = () => (deferredMapsDone() ? Promise.resolve() : new Promise((r) => waiters.push(r)));
/** Resolves once the priority maps and the held atlas jobs have landed (everything, when no priority set was given). */
export const priorityMapsReady = () => (open && prioPending === 0 ? Promise.resolve() : new Promise((r) => prioWaiters.push(r)));
