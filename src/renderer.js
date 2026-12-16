import * as THREE from 'three';
import { buildContactShadows } from './contactShadows.js';
import { currentLayout, worldBounds } from './zoneManager.js';
import { getQuality } from './edition.js'; // S7 (desktop): distances and caps come from the quality preset
import { DYN, configureDynamicRes, dynamicRatio, createDynamicResSentinel } from './dynamicRes.js';

const QUALITY = getQuality();

const MAX_PIXEL_RATIO = QUALITY.pixelRatioMax; // S7: 'full' 2, 'light' 1.5 (was a fixed 1.5)
// Phone perf pass (queue item 5): touch devices cap lower — 1.5x on a high-DPI phone
// GPU is a lot more pixels to shade than the same ratio on a desktop dGPU. Recorded
// alongside the other mobile settings in docs/look-standard.md.
const MAX_PIXEL_RATIO_TOUCH = 1.0;

function maxPixelRatioFor(isTouch) {
  return isTouch ? MAX_PIXEL_RATIO_TOUCH : MAX_PIXEL_RATIO;
}

export function createRenderer(canvas, isTouch = false) {
  // Web edition: the scene is drawn by the composer into its own buffer (no multisampling), so the canvas's own MSAA never
  // touched it; it only covers ?off=post, which draws straight to the canvas. Off there keeps AA, off elsewhere saves the buffer.
  let postOff = false;
  try { postOff = (new URLSearchParams(location.search).get('off') || '').split(',').includes('post'); } catch (e) { /* node */ }
  const antialias = QUALITY.canvasAA !== false || postOff;
  configureDynamicRes({ enabled: QUALITY.adaptiveRes && !isTouch, base: QUALITY.pixelRatioMax, upMax: QUALITY.pixelRatioUpMax || QUALITY.pixelRatioMax });
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias,
    powerPreference: 'high-performance',
  });

  // 16 Dec (stutter): checking every new shader's info log made the browser finish its compile on the spot (getProgramInfoLog was
  // 3.3 s of a 60 s ride profile). Players never see that log; ?dev=1 and ?shadercheck keep it for debugging.
  try { const q = new URLSearchParams(location.search); renderer.debug.checkShaderErrors = q.has('dev') || q.has('shadercheck'); } catch (e) { /* node */ }
  // 17 Dec (ride stutter): zones and prop sites dispose their materials on stream-out, which frees the shader program, so the
  // next house of the same kind compiled it again (40 s ride: 374 compiles, only 117 different). Pin every program once made;
  // the set is bounded by the distinct material kinds (~250), so this costs a little GPU memory, no frames.
  const progs = renderer.info.programs, render = renderer.render.bind(renderer);
  let pinned = 0;
  renderer.render = (s, c) => { render(s, c); if (progs.length !== pinned) { for (const p of progs) if (!p.dpPin) { p.dpPin = true; p.usedTimes++; } pinned = progs.length; } };
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatioFor(isTouch)));
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  // Colour: the difference between real and flat.
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  // 1.0 blew the horizon/sun-glow out to flat clipped white in review screenshots.
  // 0.8 keeps the sky holding its blue/amber gradient and the sun glow bright without
  // clipping. See docs/look-standard.md / docs/parked.md.
  renderer.toneMappingExposure = 0.55;

  renderer.shadowMap.enabled = true;
  // three.js r186 removed PCFSoftShadowMap (silently falls back to PCFShadowMap with a
  // console warning) — use PCFShadowMap directly. See docs/parked.md.
  renderer.shadowMap.type = THREE.PCFShadowMap;

  return renderer;
}

export function resizeRendererToDisplaySize(renderer, camera, isTouch = false) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  // NOTE (found 24 Nov): main.js passes a pixel-ratio NUMBER here, which is truthy, so on desktop 'full' this has always
  // resolved to the touch cap of 1.0, whatever the preset says. Left as is for 'full' so ?quality=full is exactly yesterday.
  // The web edition's adaptive resolution (src/dynamicRes.js) owns the ratio instead.
  const ratio = DYN.enabled || DYN.forced ? dynamicRatio() : maxPixelRatioFor(isTouch);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ratio));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------------------------------------
// S7 perf (docs/s7/perf.md): distance shadows + the world growing east for ?layout=new.
// One init call from main.js (the `// S7 WIRING (perf)` block): initPerfS7({ scene, sun, player }).
// ---------------------------------------------------------------------------------------------

const SHADOW_RADIUS = QUALITY.shadowRadius; // S7: 'full' 120, 'light' 60. Metres: things further than this from the player stop casting real sun shadows
const CHAR_SHADOW_RADIUS = QUALITY.charShadowRadius; // S7: 'full' 30, 'light' 15. Characters further than this get a soft blob under the feet instead
const BLOB_MAX_DISTANCE = QUALITY.blobMaxDistance; // S7: 'full' 80, 'light' 50. Characters beyond this are hidden by the character tiers anyway
const MIN_CASTER_M = QUALITY.shadowMinCasterM || 0; // S7 web: nothing smaller than this casts a real sun shadow (0 = no limit)
const BLOB_SLOTS = QUALITY.blobMaxDistance > 50 ? 64 : 40; // S7: more room for blobs when characters show further out
const RESCAN_MS = 2000; // full scene walk for new casters (zones stream in and out)
const TICK_MS = 500; // distance test on the cached list (low rate: casters only flip when the player has moved a fair way)
const HYST_M = 10; // a caster already casting keeps casting until it is this much further than the switch-on radius (no flicker at the edge)

const _v = new THREE.Vector3();
const _sph = new THREE.Sphere();
const _sc = new THREE.Vector3();

/** Longest side of a mesh in metres (its geometry box times its world scale; instanced meshes: one instance at scale 1). Cached. */
function casterSize(o) {
  if (o.userData.casterSizeM !== undefined) return o.userData.casterSizeM;
  const g = o.geometry;
  if (!g) return (o.userData.casterSizeM = Infinity);
  if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox;
  const side = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
  o.updateWorldMatrix(true, false);
  _sc.setFromMatrixScale(o.matrixWorld);
  return (o.userData.casterSizeM = side * (o.isInstancedMesh ? 1 : Math.max(_sc.x, _sc.y, _sc.z)));
}

const _bs = new THREE.Sphere();
/** BatchedMesh spans many places, so its own sphere is useless: it casts while ANY visible instance is within thr of (px, pz).
 *  Reads the matrix texture's array directly (no allocation) and uses a conservative radius: sphere radius + centre offset, times the largest axis scale. */
function batchNear(o, px, pz, thr) {
  const info = o._instanceInfo, data = o._matricesTexture && o._matricesTexture.image && o._matricesTexture.image.data;
  if (!info || !data || !o.getBoundingSphereAt) return true; // unknown layout: keep casting, never lose a shadow
  const cache = o.userData.batchRadii || (o.userData.batchRadii = new Map());
  o.updateWorldMatrix(true, false);
  const w = o.matrixWorld.elements, ox = w[12], oz = w[14];
  for (let i = 0; i < info.length; i++) {
    const inf = info[i];
    if (!inf || inf.active === false || inf.visible === false) continue;
    let r = cache.get(inf.geometryIndex);
    if (r === undefined) { r = o.getBoundingSphereAt(inf.geometryIndex, _bs) ? _bs.radius + _bs.center.length() : Infinity; cache.set(inf.geometryIndex, r); }
    const k = i * 16;
    const sx = Math.hypot(data[k], data[k + 1], data[k + 2]), sy = Math.hypot(data[k + 4], data[k + 5], data[k + 6]), sz = Math.hypot(data[k + 8], data[k + 9], data[k + 10]);
    const m = r * Math.max(sx, sy, sz);
    if (Math.hypot(data[k + 12] + ox - px, data[k + 14] + oz - pz) - m <= thr) return true;
  }
  return false;
}

function shownInScene(o) {
  for (let p = o; p; p = p.parent) { if (!p.visible) return false; if (p.isScene) return true; }
  return false;
}

/**
 * Turns real sun shadows off for everything further than SHADOW_RADIUS from the player (each mesh or
 * InstancedMesh chunk keeps its own wish in userData.wantsShadow, so it comes back when the player nears),
 * and gives characters beyond CHAR_SHADOW_RADIUS a soft contact blob instead of a real shadow.
 * Runs itself from a zero-draw-call sentinel during rendering; does nothing while the sun casts no shadow.
 * `?shadowdist=0` turns it off (for before/after measurements).
 */
export function createShadowDistanceManager({ scene, sun, player, radius = SHADOW_RADIUS, charRadius = CHAR_SHADOW_RADIUS }) {
  const casters = []; // { o, char }
  const known = new WeakSet();
  const chars = new Map(); // character root -> skinned meshes
  let lastScan = -Infinity, lastTick = -Infinity, wasOn = false;
  const blobs = buildContactShadows([], BLOB_SLOTS);
  blobs.mesh.name = 'perf_character_blobs';
  blobs.mesh.userData.noCollide = true;
  scene.add(blobs.mesh);
  const FP_SLOTS = 120; // 5 Dec (Q6): footprint blobs for big casters beyond the sun-shadow radius and for small casters under the size limit (ONE instanced draw)
  const fpBlobs = buildContactShadows([], FP_SLOTS); fpBlobs.mesh.name = 'perf_footprint_blobs'; fpBlobs.mesh.userData.noCollide = true; scene.add(fpBlobs.mesh);
  const fpEntries = Array.from({ length: FP_SLOTS }, () => ({ x: 0, z: -9999, radiusX: 0, radiusZ: 0 })), fpCand = [], _fb = new THREE.Box3();
  const blobEntries = Array.from({ length: BLOB_SLOTS }, () => ({ x: 0, z: -9999, radiusX: 0, radiusZ: 0 }));
  const stats = { casters: 0, castingNow: 0, tinySkipped: 0, characters: 0, blobs: 0, lastTickMs: 0 };

  function visit(o) {
    if (known.has(o)) return;
    if (o.isSkinnedMesh) {
      known.add(o);
      const root = o.parent || o;
      if (!chars.has(root)) chars.set(root, []);
      chars.get(root).push(o);
      if (o.userData.wantsShadow === undefined) o.userData.wantsShadow = o.castShadow;
      casters.push({ o, char: true });
    } else if ((o.isMesh || o.isInstancedMesh) && (o.castShadow || o.userData.wantsShadow)) {
      known.add(o);
      if (o.userData.wantsShadow === undefined) o.userData.wantsShadow = o.castShadow;
      casters.push({ o, char: false });
    }
  }
  // Time-sliced scene walk (7 Dec, jitter): the old scene.traverse ran whole every 2 s and was one long frame. The same visit now runs
  // SCAN_NODES_PER_FRAME nodes per frame on an explicit stack; the walk finishes over a few frames and the 2 s clock restarts from its end.
  // Which objects become casters is unchanged (same predicate, same objects); a node added mid-walk is caught by the next walk.
  const SCAN_NODES_PER_FRAME = 1500;
  let scanStack = null;
  function scanSlice(budget) { // returns true when the walk is finished
    if (!scanStack) scanStack = [scene];
    let n = 0;
    while (scanStack.length && n < budget) {
      const o = scanStack.pop(); n++;
      visit(o);
      const ch = o.children;
      for (let i = ch.length - 1; i >= 0; i--) scanStack.push(ch[i]);
    }
    if (scanStack.length) return false;
    scanStack = null; return true;
  }
  function scan() { while (!scanSlice(Infinity)); } // forced / first scan: the whole walk at once, exactly the old behaviour

  const FAR_BLOB_M = 170, TINY_BLOB_M = 32;
  function farBlob(o, px, pz) { // static footprint of a big mesh (axis aligned world box, ellipse at 0.85 of it)
    _fb.copy(o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox)).applyMatrix4(o.matrixWorld);
    const cx = (_fb.min.x + _fb.max.x) / 2, cz = (_fb.min.z + _fb.max.z) / 2, d = Math.hypot(cx - px, cz - pz);
    if (d > FAR_BLOB_M) return;
    fpCand.push({ d, x: cx, z: cz, rx: Math.max(0.6, (_fb.max.x - _fb.min.x) * 0.5 * 0.85 + 0.3), rz: Math.max(0.6, (_fb.max.z - _fb.min.z) * 0.5 * 0.85 + 0.3) });
  }
  function tinyBlob(o, px, pz) { // small prop that casts no real shadow: blob of its own size (instanced: every instance near the player)
    const r = Math.max(0.25, casterSize(o) * 0.55);
    if (o.isInstancedMesh) {
      const a = o.instanceMatrix.array, n = Math.min(o.count, a.length / 16);
      for (let i = 0; i < n; i++) { _v.set(a[i * 16 + 12], a[i * 16 + 13], a[i * 16 + 14]).applyMatrix4(o.matrixWorld); const d = Math.hypot(_v.x - px, _v.z - pz); if (d <= TINY_BLOB_M && _v.y < 0.6 && a[i * 16] !== 0) fpCand.push({ d, x: _v.x, z: _v.z, rx: r, rz: r }); }
    } else { o.getWorldPosition(_v); const d = Math.hypot(_v.x - px, _v.z - pz); if (d <= TINY_BLOB_M && _v.y < 0.6) fpCand.push({ d, x: _v.x, z: _v.z, rx: r, rz: r }); }
  }

  // Time-sliced distance test (7 Dec, jitter): the old tick tested every cached caster in one frame every 500 ms (measured about 7 ms warm per
  // 18,000 casters in tmp/shadow-bench.mjs). It now walks the list newest-to-oldest TICK_PER_FRAME casters per frame from the player position
  // taken when the pass began, then does the blob pass in one go. Each caster still gets exactly the same test; a pass just takes a few frames.
  const TICK_PER_FRAME = 700;
  let tickI = -1, tickPx = 0, tickPz = 0, tickCasting = 0, tickTiny = 0, tickAccMs = 0;
  function tickSlice(budget) { // returns true when the pass (including the blob update) finished
    const t0 = performance.now();
    if (tickI < 0) { tickI = casters.length - 1; tickPx = player.position.x; tickPz = player.position.z; tickCasting = 0; tickTiny = 0; tickAccMs = 0; fpCand.length = 0; }
    const px = tickPx, pz = tickPz;
    let casting = tickCasting, tiny = tickTiny, done = 0;
    for (; tickI >= 0 && done < budget; tickI--, done++) {
      const i = tickI;
      const c = casters[i], o = c.o;
      if (!o.parent) { casters.splice(i, 1); known.delete(o); continue; } // torn down with its zone
      if (!o.userData.wantsShadow) { if (o.castShadow) o.castShadow = false; continue; }
      let near;
      if (c.char) {
        o.getWorldPosition(_v);
        near = Math.hypot(_v.x - px, _v.z - pz) <= charRadius + (o.castShadow ? 5 : 0);
      } else if (MIN_CASTER_M > 0 && casterSize(o) < MIN_CASTER_M) {
        near = false; // under the limit: costs a shadow draw, so it gets a soft contact blob instead (below)
        tiny++;
        if (casterSize(o) >= 0.2 && shownInScene(o)) tinyBlob(o, px, pz);
      } else if (o.isBatchedMesh) {
        near = batchNear(o, px, pz, radius + (o.castShadow ? HYST_M : 0));
      } else {
        const bs = o.isInstancedMesh ? (o.boundingSphere || (o.computeBoundingSphere(), o.boundingSphere)) : (o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere));
        _sph.copy(bs).applyMatrix4(o.matrixWorld);
        near = Math.hypot(_sph.center.x - px, _sph.center.z - pz) - _sph.radius <= radius + (o.castShadow ? HYST_M : 0);
      }
      if (o.castShadow !== near) o.castShadow = near;
      if (near) casting++;
      else if (!c.char && !o.isBatchedMesh && !o.isInstancedMesh && o.geometry && casterSize(o) >= 2.5 && shownInScene(o)) farBlob(o, px, pz); // a building past the shadow radius: footprint blob
    }
    tickCasting = casting; tickTiny = tiny;
    tickAccMs += performance.now() - t0;
    if (tickI >= 0) return false;
    // blobs for characters between charRadius and BLOB_MAX_DISTANCE that are actually shown
    let n = 0;
    for (const [root, meshes] of chars) {
      if (!meshes.some((m) => m.parent)) { chars.delete(root); continue; }
      if (n >= BLOB_SLOTS || !shownInScene(root)) continue;
      root.getWorldPosition(_v);
      const d = Math.hypot(_v.x - px, _v.z - pz);
      if (d <= charRadius || d > BLOB_MAX_DISTANCE) continue;
      const e = blobEntries[n++];
      e.x = _v.x; e.z = _v.z; e.radiusX = 0.42; e.radiusZ = 0.42;
    }
    for (let i = n; i < BLOB_SLOTS; i++) { const e = blobEntries[i]; e.x = 0; e.z = -9999; e.radiusX = 0; e.radiusZ = 0; }
    blobs.update(blobEntries);
    fpCand.sort((a, b) => a.d - b.d);
    for (let i = 0; i < FP_SLOTS; i++) { const e = fpEntries[i], q = fpCand[i]; if (q) { e.x = q.x; e.z = q.z; e.radiusX = q.rx; e.radiusZ = q.rz; } else { e.x = 0; e.z = -9999; e.radiusX = 0; e.radiusZ = 0; } }
    fpBlobs.update(fpEntries); stats.footprintBlobs = Math.min(FP_SLOTS, fpCand.length);
    stats.casters = casters.length; stats.castingNow = casting; stats.tinySkipped = tiny; stats.characters = chars.size; stats.blobs = n;
    stats.lastTickMs = +tickAccMs.toFixed(2);
    return true;
  }
  function tick() { while (!tickSlice(Infinity)); } // forced: whole pass at once

  function restoreAll() {
    for (const c of casters) if (c.o.userData.wantsShadow) c.o.castShadow = true;
    for (const e of blobEntries) { e.x = 0; e.z = -9999; e.radiusX = 0; e.radiusZ = 0; }
    blobs.update(blobEntries);
    for (const e of fpEntries) { e.x = 0; e.z = -9999; e.radiusX = 0; e.radiusZ = 0; }
    fpBlobs.update(fpEntries);
  }

  const enabled = typeof location === 'undefined' || new URLSearchParams(location.search).get('shadowdist') !== '0';
  function update(force = false) {
    if (!enabled) return;
    const on = !!(sun && sun.castShadow);
    if (!on) { if (wasOn) { restoreAll(); wasOn = false; tickI = -1; scanStack = null; } return; }
    wasOn = true;
    const now = performance.now();
    if (force) { scanStack = null; scan(); lastScan = performance.now(); }
    else if (scanStack || now - lastScan > RESCAN_MS) { if (scanSlice(lastScan === -Infinity ? Infinity : SCAN_NODES_PER_FRAME)) lastScan = performance.now(); } // first scan whole (so the first tick sees every caster), later ones sliced
    if (force) { tickI = -1; tick(); lastTick = performance.now(); }
    else if (tickI >= 0 || now - lastTick > TICK_MS) { if (tickSlice(lastTick === -Infinity ? Infinity : TICK_PER_FRAME)) lastTick = performance.now(); }
  }

  const sentinel = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 0, colorWrite: false, depthWrite: false, depthTest: false }));
  sentinel.name = 'perf_shadow_distance_sentinel';
  sentinel.frustumCulled = false;
  sentinel.raycast = () => {};
  sentinel.userData.noCollide = true;
  sentinel.onBeforeRender = () => update();
  scene.add(sentinel);

  return { update, stats, enabled };
}

/**
 * ?layout=new grows the world east (canal at x ~824, fields to x ~1090, field band z -345..350): the one
 * ground plane is re-cut to cover worldBounds().ground with the same texture scale and the same texture
 * position as today, so the village ground looks identical and nothing at the east edge shows the world's end.
 * ?layout=old: untouched.
 */
export function extendGroundForLayout(scene, layout = currentLayout()) {
  if (layout !== 'new') return null;
  const ground = scene.getObjectByName('ground');
  if (!ground || !ground.geometry || !ground.geometry.parameters) return null;
  const old = ground.geometry.parameters; // PlaneGeometry(drawn, drawn)
  const W0 = old.width, H0 = old.height;
  const g = worldBounds('new').ground;
  // Plane local x = world x, local y = -world z (the plane is turned -90 deg about x).
  const w = g.maxX - g.minX, h = g.maxZ - g.minZ;
  const geo = new THREE.PlaneGeometry(w, h, 1, 1);
  geo.translate((g.minX + g.maxX) / 2, -(g.minZ + g.maxZ) / 2, 0);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + W0 / 2) / W0, (pos.getY(i) + H0 / 2) / H0); // the old plane's own uv formula, extended
  for (const name of Object.keys(ground.geometry.attributes)) {
    if (name.startsWith('uv') && name !== 'uv') geo.setAttribute(name, uv.clone());
  }
  geo.computeBoundingSphere();
  ground.geometry.dispose();
  ground.geometry = geo;
  ground.userData.layoutExtended = true;
  return ground;
}

/** The one call main.js makes (S7 WIRING (perf) block). Returns { shadows } for dev tools. */
export function initPerfS7({ scene, sun, player }) {
  extendGroundForLayout(scene);
  const shadows = createShadowDistanceManager({ scene, sun, player });
  if (DYN.enabled) createDynamicResSentinel(scene);
  if (typeof window !== 'undefined') window.__perfS7 = { shadows: shadows.stats, update: shadows.update, enabled: shadows.enabled, dynres: DYN, layout: currentLayout(), bounds: worldBounds() };
  return { shadows };
}
