/**
 * Slim free-model placement engine (5 Dec 2026). The 116 KEEP/FIX models staged in public/assets/slim/ (tools/slim-assets-copy.mjs,
 * list + tiers in public/assets/slim/slim-manifest.json) are placed with:
 *   placeSlim(key, items[{x,z,yaw?,scale?,y?}], opts)       opts: { zone, height|length, radius, tint, jitter, stripTextures, groundAt }
 * `key` is a manifest name or any unique tail of one (e.g. 'kettle', 'tata_ace'). Nothing here loads before Play: src/main.js imports this
 * file after the Play gate (farGo) and src/slimPlacements.js (the table the zone batches fill) is registered then.
 *
 * - Static models: ONE InstancedMesh per sub-mesh per model (same pattern as src/natureModels.js addNature / src/realPlants.js), fit-scaled to a
 *   real-world height (SIZES, metres), standing on the terrain (dipHeightRaw), per-instance tint + a few % scale jitter, matte materials.
 * - Animated models (skinned or node-animated): one SkeletonUtils clone per item; an AnimationMixer plays only within 30 m, max 8 at once.
 * - Loading: tier core one model at a time in idle time; tier area only once an item of it is within 80 m of the player. Items hide beyond
 *   `radius` (default 120 m, 200 m for big things), density thinning past 55% / 80% like natureModels. Vehicles have no lower-detail file, so they hide.
 * - Shadows: models taller than 1 m cast only from instances within 40 m (a second, colour-less instanced draw); everything else casts none.
 * - Materials: cloned once per model, roughness >= 0.8, metalness <= 0.2, emissive removed, 7% desaturation (shader patch), no lights added.
 * - FIX models (brand / text): manifest stripTextures (or opts.stripTextures) swaps every texture for a plain weathered painted colour taken from
 *   the model's own average colour (a shared runtime-made mottle, no file).
 * Debug: window.__slim = { loaded, instances, animated, queue, entries }.
 */
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getGLTFLoader, assetUrl } from './loaders.js';
import { mipBiasMaterial, mipBiasObject } from './characterLight.js';
import { dipHeightRaw } from './dips.js';
import { getPlantFocus } from './realPlants.js';
import { gate } from './decorRegistry.js';
import { getQuality } from './edition.js';
import { mergeStrippedByAppearance } from './mergeStatic.js';
import { chunkItems, chunkSphere, chunkDist2 } from './spatialChunks.js';

/** Real-world sizes in metres: { h: height } or { l: longest horizontal side }. First match wins (substring of the manifest name). */
export const SIZES = [
  // vehicles (length)
  ['indian_bus', { l: 10.5 }], ['locomotive', { l: 17 }], ['indian_train', { l: 22 }], ['tractor_tire', { h: 1.4 }], ['tractor', { l: 3.4 }], ['trailer', { l: 5.5 }], ['tanker', { l: 4.5 }],
  ['jeep', { l: 3.4 }], ['mini_truck', { l: 4.2 }], ['eicher', { l: 6.5 }], ['tata_ace', { l: 3.8 }], ['tuk_tuk', { l: 2.65 }], ['rx100', { l: 2.0 }], ['scooty', { l: 1.8 }], ['motorbike', { l: 2.0 }],
  ['bicycle', { l: 1.75 }], ['bull_cart', { l: 3.4 }], ['bhelpuri', { h: 2.4 }], ['ice_cream_thela', { h: 2.0 }], ['fruit_cart', { h: 1.6 }], ['pani_puri', { h: 2.1 }], ['street_food', { h: 2.2 }], ['thela', { l: 2.4 }],
  // animals
  ['butterfly', { h: 0.06 }], ['sparrow', { h: 0.14 }], ['crow', { h: 0.45 }], ['parrot', { h: 0.3 }], ['squirrel', { h: 0.2 }], ['frog', { h: 0.08 }], ['goose', { h: 0.7 }], ['cat', { h: 0.3 }],
  ['dog', { h: 1.1 }], ['monkey', { h: 0.55 }], ['farm_cow', { h: 1.35 }], ['zebu', { h: 1.5 }], ['bull', { h: 1.5 }], ['52cffc22', { h: 0.6 }],
  // people (animated)
  ['girl', { h: 1.35 }], ['teen_boy', { h: 1.55 }], ['people_', { h: 1.65 }],
  // trees, crops, flowers
  ['mango_tree', { h: 9 }], ['acaciatree', { h: 7 }], ['eggplant', { h: 0.6 }], ['crops_mango', { h: 0.1 }], ['onion', { h: 0.07 }], ['zinnia', { h: 0.6 }], ['hibiscous', { h: 0.65 }],
  // farm, shop, street
  ['haystack', { h: 2.4 }], ['hay_bales', { h: 0.9 }], ['fence_pack', { h: 1.1 }], ['bus_stop_shelter', { h: 2.6 }], ['bus_sign', { h: 2.4 }], ['road_barrier', { h: 1.0 }],
  ['signpost', { h: 2.3 }], ['road_sign', { h: 2.4 }], ['warning_signs', { h: 2.2 }], ['railway_station', { l: 40 }], ['railway_track', { l: 20 }],
  ['barber_chair', { h: 1.0 }], ['apron', { h: 0.7 }], ['mannequin', { h: 1.75 }], ['dress_form', { h: 1.5 }], ['mats_', { l: 1.8 }],
  ['grind_stone', { h: 0.35 }], ['handpump', { h: 1.2 }], ['charpayi', { l: 1.9 }], ['matka', { h: 0.45 }], ['kerosene', { h: 0.28 }], ['kettle', { h: 0.22 }], ['kite', { h: 0.8 }],
  ['milk_can', { h: 0.55 }], ['milk_churn', { h: 0.7 }], ['old_radio', { h: 0.25 }], ['village_well', { h: 1.0 }], ['pitchfork', { h: 1.6 }], ['pressure_cooker', { h: 0.25 }],
  ['sickle', { h: 0.4 }], ['trunk', { h: 0.5 }], ['sewing_machine', { h: 0.45 }], ['wheelbarrow', { h: 0.7 }], ['bucket', { h: 0.35 }], ['wooden_chair', { h: 0.9 }], ['wooden_gate', { h: 1.3 }],
  ['tractor_tire', { h: 1.4 }], ['old_tire', { h: 0.7 }], ['clothesline', { h: 1.8 }], ['airer', { h: 1.0 }], ['hangers', { h: 0.9 }], ['shirt_on_hanger', { h: 0.7 }], ['burlap_sack', { h: 0.8 }],
  ['cooking_pot', { h: 0.3 }], ['handi', { h: 0.3 }], ['thali', { h: 0.04 }], ['bangles', { h: 0.08 }], ['chappal', { h: 0.05 }], ['slipper', { h: 0.05 }], ['flip_flop', { h: 0.05 }], ['leather_shoes', { h: 0.12 }],
  ['bags_', { h: 0.35 }], ['backpack', { h: 0.45 }],
];
const sizeFor = (name) => { for (const [k, v] of SIZES) if (name.includes(k)) return v; return { h: 0.5 }; }; // unknown: 0.5 m, pass opts.height to fix

const VEHICLE_RE = /^vehicles_/;
const M = { near: 80, hide: 120, bigHide: 200, shadow: 40, animNear: 30, maxAnim: 8, tick: 250, moveRefresh: 3 };

// ------------------------------------------------------------------ manifest + registry
let manifest = null; // name -> entry
const manifestReady = () => (manifest ? Promise.resolve(manifest) : fetch(assetUrl('assets/slim/slim-manifest.json')).then((r) => r.json()).then((a) => { manifest = new Map(a.map((e) => [e.name, e])); return manifest; }));
const resolveName = (key) => { if (manifest.has(key)) return key; const hits = [...manifest.keys()].filter((n) => n.endsWith(key) || n.includes(key)); return hits.length === 1 ? hits[0] : (hits.find((n) => n.endsWith(`_${key}`)) || null); };

const entries = []; // { name, zone, items, opts, tier, animated, state: 'idle'|'loading'|'ready'|'failed', set }
const stats = { loaded: 0, instances: 0, animated: 0, queue: 0, entries, failed: [] };
let scene = null, rootGroup = null, groundAt = (x, z) => dipHeightRaw(x, z), started = false;

// ------------------------------------------------------------------ materials
const patched = new WeakSet();
function mottle() { // one shared 64 px weathered-paint mottle, made at runtime (no file)
  if (mottle.tex) return mottle.tex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), img = g.createImageData(64, 64);
  for (let i = 0; i < 4096; i++) { const v = 214 + Math.floor(((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * 30) - ((i % 64) * (i >> 6) % 7); img.data.set([v, v, v, 255], i * 4); }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return (mottle.tex = t);
}
function avgColour(tex) {
  try {
    const im = tex.image, c = document.createElement('canvas'); c.width = c.height = 4;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0, 4, 4);
    const d = g.getImageData(0, 0, 4, 4).data; let r = 0, gg = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 8) continue; r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
    if (n) return new THREE.Color().setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace);
  } catch (e) { /* fall through */ }
  return new THREE.Color().setRGB(0.55, 0.5, 0.42, THREE.SRGBColorSpace);
}
function matteMaterial(src, strip) {
  const m = src.clone();
  if (strip) {
    const base = m.map ? avgColour(m.map).multiply(m.color) : m.color.clone();
    base.multiplyScalar(0.92); // weathered, a touch darker
    m.map = mottle(); m.color.copy(base);
    m.normalMap = m.roughnessMap = m.metalnessMap = m.aoMap = m.emissiveMap = m.alphaMap = null;
    m.alphaTest = 0; m.transparent = false; m.opacity = 1; m.depthWrite = true;
  }
  if ('roughness' in m) { m.roughness = Math.max(0.8, m.roughness ?? 1); m.metalness = Math.min(0.2, m.metalness ?? 0); }
  if (m.emissive) { m.emissive.setRGB(0, 0, 0); m.emissiveMap = null; m.emissiveIntensity = 0; }
  if (m.envMapIntensity !== undefined) m.envMapIntensity = Math.min(m.envMapIntensity, 0.8);
  m.userData.slimMatte = true;
  m.customProgramCacheKey = () => 'slimdesat7';
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114))), 0.07);'); };
  patched.add(m);
  return m;
}

/** Some staged files still use KHR_materials_pbrSpecularGlossiness, which three r186 dropped: read the diffuse colour and texture from it instead. */
let sgRegistered = false;
class SpecGlossFallback {
  constructor(parser) { this.parser = parser; this.name = 'KHR_materials_pbrSpecularGlossiness'; }
  getMaterialType() { return THREE.MeshStandardMaterial; }
  extendMaterialParams(i, params) {
    const def = this.parser.json.materials[i], ext = def.extensions && def.extensions[this.name];
    if (!ext) return Promise.resolve();
    const jobs = [];
    params.color = new THREE.Color(1, 1, 1); params.opacity = 1;
    const f = ext.diffuseFactor; if (f) { params.color.setRGB(f[0], f[1], f[2], THREE.LinearSRGBColorSpace); params.opacity = f[3]; }
    if (ext.diffuseTexture) jobs.push(this.parser.assignTexture(params, 'map', ext.diffuseTexture, THREE.SRGBColorSpace));
    params.roughness = 0.9; params.metalness = 0;
    return Promise.all(jobs);
  }
}

// ------------------------------------------------------------------ model loading (one at a time, cached)
const modelCache = new Map();
function loadModel(name, strip) {
  if (!modelCache.has(name)) {
    const loader = getGLTFLoader();
    if (!sgRegistered) { sgRegistered = true; loader.register((p) => new SpecGlossFallback(p)); }
    modelCache.set(name, loader.loadAsync(assetUrl(`assets/slim/${name}.glb`)).then((gltf) => {
      const mats = new Map();
      gltf.scene.traverse((o) => { if (o.isMesh) { const arr = Array.isArray(o.material) ? o.material : [o.material]; const out = arr.map((m) => { if (!mats.has(m)) mats.set(m, matteMaterial(m, strip)); return mats.get(m); }); o.material = Array.isArray(o.material) ? out : out[0]; } });
      if (strip && !(gltf.animations && gltf.animations.length)) mergeStrippedByAppearance(gltf.scene); // 7 Dec: stripped = one flat colour per part, so one draw call per model (src/mergeStatic.js)
      if (/^animals_/.test(name)) mipBiasObject(gltf.scene);
      return gltf;
    }));
  }
  return modelCache.get(name);
}

// ------------------------------------------------------------------ placed sets
const sets = new Set();
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const rndFrom = (seed) => { let s = seed * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; };
let seedN = 700;

function fitOf(name, box, opts) {
  const sz = box.getSize(new THREE.Vector3()), spec = opts.height ? { h: opts.height } : opts.length ? { l: opts.length } : sizeFor(name);
  const k = spec.l ? spec.l / Math.max(0.001, Math.max(sz.x, sz.z)) : spec.h / Math.max(0.001, sz.y);
  return { k, tall: sz.y * k > 1.0 };
}

function buildStatic(e, gltf) {
  const { items, opts, name } = e;
  gltf.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(gltf.scene), c = box.getCenter(new THREE.Vector3());
  const { k, tall } = fitOf(name, box, opts);
  const fit = new THREE.Matrix4().makeScale(k, k, k).setPosition(-c.x * k, -box.min.y * k, -c.z * k);
  const parts = [];
  gltf.scene.traverse((m) => { if (m.isMesh && !m.isSkinnedMesh) parts.push({ geometry: m.geometry, material: m.material, matrix: new THREE.Matrix4().multiplyMatrices(fit, m.matrixWorld) }); });
  const rnd = rndFrom(++seedN), rolls = items.map(() => [rnd(), rnd(), rnd(), rnd()]);
  const jitter = opts.jitter ?? 0.04, tint = opts.tint ?? 0.12;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const mats = parts.map((p) => items.map((it, i) => {
    const r = rolls[i], s = (it.scale ?? 1) * (1 + (r[0] - 0.5) * 2 * jitter);
    eu.set(0, it.yaw ?? r[2] * Math.PI * 2, 0); q.setFromEuler(eu); sc.set(s, s, s);
    return m4.compose(v.set(it.x, (it.y ?? 0) + (opts.groundAt || groundAt)(it.x, it.z), it.z), q, sc).multiply(p.matrix).clone();
  }));
  const cols = items.map((it, i) => { const [, r1, r2, r3] = rolls[i]; const t = 1 - tint * r2; return new THREE.Color(t, t * (0.97 + r3 * 0.05), t * 0.95 * (1 - 0.04 * r1)); });
  if (typeof window !== 'undefined' && window.__plantAudit) window.__plantAudit.push({ file: 'slim:' + name, group: rootGroup, parts, mats, items }); // live-plant-audit hook
  const group = new THREE.Group(); group.name = `slim_${name}`; rootGroup.add(group);
  const chunks = chunkItems(items);
  const big = tall && (k * (box.max.y - box.min.y) > 5 || (opts.length || 0) > 8);
  const webHide = getQuality().slimHide; // 7 Dec jitter pass: web hides small decoration at 70 m (vehicles and big things keep their range: they would visibly pop)
  const R = opts.radius ?? (VEHICLE_RE.test(name) ? M.hide : !big ? (webHide || M.hide) : M.bigHide);
  // one InstancedMesh per chunk per part (static bounding sphere, so off-screen chunks are frustum culled); shadow casters get the same split
  const make = (cast) => chunks.map((ch) => parts.map((p, pi) => {
    const mat = cast ? p.material.clone() : p.material;
    if (cast) { mat.colorWrite = false; mat.depthWrite = false; mat.onBeforeCompile = () => {}; mat.customProgramCacheKey = () => 'slimshadow'; }
    const inst = new THREE.InstancedMesh(p.geometry, mat, ch.idx.length);
    inst.castShadow = cast; inst.receiveShadow = !cast; inst.userData.mergedStatic = true; inst.name = `slim_${name}${cast ? '_shadow' : ''}`;
    inst.boundingSphere = chunkSphere(p.geometry, mats[pi], ch.idx);
    inst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(ch.idx.length * 3), 3); // up front: one shader variant per material
    inst.count = 0; inst.visible = false; group.add(inst); return inst;
  }));
  const insts = make(false), shadows = tall ? make(true) : [];
  const r2lim = R * R, r2mid = r2lim * 0.3, r2far = r2lim * 0.64, rs2 = M.shadow * M.shadow;
  const set = {
    name, count: 0, lastX: 1e9, lastZ: 1e9,
    refresh(fx, fz, force) {
      if (!force && Math.hypot(fx - this.lastX, fz - this.lastZ) < M.moveRefresh) return false;
      this.lastX = fx; this.lastZ = fz;
      let total = 0;
      chunks.forEach((ch, ci) => {
        const near = [], sh = [];
        if (chunkDist2(ch, fx, fz) <= r2lim) {
          for (const i of ch.idx) {
            const d2 = (items[i].x - fx) ** 2 + (items[i].z - fz) ** 2;
            if (d2 > r2lim) continue;
            if (d2 > r2mid && rolls[i][3] >= (d2 > r2far ? 0.25 : 0.5)) continue;
            near.push(i); if (tall && d2 <= rs2) sh.push(i);
          }
        }
        total += near.length;
        if (!near.length && !ch.shown) return; // untouched and already hidden
        ch.shown = near.length > 0;
        const fill = (list, idx) => list.forEach((inst, pi) => { idx.forEach((i, slot) => { inst.setMatrixAt(slot, mats[pi][i]); inst.setColorAt(slot, cols[i]); }); inst.count = idx.length; inst.visible = idx.length > 0; if (idx.length) { inst.instanceMatrix.needsUpdate = true; inst.instanceColor.needsUpdate = true; } });
        fill(insts[ci], near); if (tall) fill(shadows[ci], sh);
      });
      this.count = total; return true;
    },
    dispose() { group.removeFromParent(); },
  };
  sets.add(set); stats.instances += items.length;
  const f = getPlantFocus(); set.refresh(f[0], f[1], true);
  return set;
}

// ---- animated: individual clones, mixers only near
const animSets = new Set(); let rafId = 0, lastT = 0;
function buildAnimated(e, gltf) {
  const { items, opts, name } = e;
  gltf.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(gltf.scene), c = box.getCenter(new THREE.Vector3());
  const { k, tall } = fitOf(name, box, opts);
  const group = new THREE.Group(); group.name = `slim_${name}`; rootGroup.add(group);
  const rnd = rndFrom(++seedN), clip = gltf.animations && gltf.animations[0];
  const tint = opts.tint ?? 0.1;
  const objs = items.map((it) => {
    const holder = new THREE.Group(), body = cloneSkinned(gltf.scene), r = [rnd(), rnd(), rnd()];
    const s = k * (it.scale ?? 1) * (1 + (r[0] - 0.5) * 0.08);
    body.position.set(-c.x, -box.min.y, -c.z); holder.add(body);
    holder.scale.setScalar(s); holder.rotation.y = it.yaw ?? r[1] * Math.PI * 2;
    holder.position.set(it.x, (it.y ?? 0) + (opts.groundAt || groundAt)(it.x, it.z), it.z);
    body.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; } });
    holder.visible = false; group.add(holder);
    return { holder, body, mixer: null, x: it.x, z: it.z, phase: r[2] * 10, shadowOn: false };
  });
  const R = opts.radius ?? M.hide, set = {
    name, count: 0, anim: !!clip, objs,
    refresh(fx, fz) {
      let n = 0; const cand = [];
      for (const o of objs) {
        const d = Math.hypot(o.x - fx, o.z - fz); o.d = d;
        o.holder.visible = d <= R; if (o.holder.visible) n++;
        const want = tall && d <= M.shadow;
        if (want !== o.shadowOn) { o.shadowOn = want; o.body.traverse((m) => { if (m.isMesh) m.castShadow = want; }); }
        if (clip && d <= M.animNear) cand.push(o);
      }
      this.count = n;
      this.near = cand.sort((a, b) => a.d - b.d); // the global cap of 8 is applied in updateMixers across all sets
    },
    dispose() { group.removeFromParent(); },
  };
  set.clip = clip; sets.add(set); stats.instances += items.length; if (clip) animSets.add(set);
  const f = getPlantFocus(); set.refresh(f[0], f[1], true);
  return set;
}
function updateMixers(dt) {
  const all = []; for (const s of animSets) for (const o of (s.near || [])) all.push([o, s]);
  all.sort((a, b) => a[0].d - b[0].d);
  const on = new Set(all.slice(0, M.maxAnim).map((p) => p[0]));
  let n = 0;
  for (const s of animSets) for (const o of s.objs) {
    if (on.has(o)) {
      if (!o.mixer) { o.mixer = new THREE.AnimationMixer(o.body); const a = o.mixer.clipAction(s.clip); a.play(); a.time = o.phase % Math.max(0.1, s.clip.duration); }
      o.mixer.update(dt); n++;
    } else if (o.mixer) { o.mixer.stopAllAction(); o.mixer.uncacheRoot(o.body); o.mixer = null; }
  }
  stats.animated = n;
}
function rafLoop(t) {
  const dt = Math.min(0.1, (t - lastT) / 1000 || 0); lastT = t;
  if (animSets.size && document.visibilityState !== 'hidden') updateMixers(dt);
  rafId = requestAnimationFrame(rafLoop);
}

// ------------------------------------------------------------------ scheduling
const idle = (fn) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 60));
let pumping = false;
function nearestItem(e, fx, fz) { let d = 1e9; for (const it of e.items) d = Math.min(d, Math.hypot(it.x - fx, it.z - fz)); return d; }
function nextEntry() {
  const f = getPlantFocus(); let pick = null;
  for (const e of entries) {
    if (e.state !== 'idle') continue;
    if (e.tier === 'area' && nearestItem(e, f[0], f[1]) > M.near) continue;
    // core first; 9 Dec (Fable load plan #1, no-look-change version): among core files, nearest to the player first
    if (!pick || (pick.tier === 'area' && e.tier === 'core') || (pick.tier === e.tier && nearestItem(e, f[0], f[1]) < nearestItem(pick, f[0], f[1]))) pick = e;
  }
  return pick;
}
function pump() {
  if (pumping) return;
  const e = nextEntry(); stats.queue = entries.filter((x) => x.state === 'idle').length;
  if (!e) return;
  pumping = true; e.state = 'loading';
  idle(() => loadModel(e.name, e.opts.stripTextures ?? e.strip).then((gltf) => {
    e.set = (e.animated ? buildAnimated : buildStatic)(e, gltf); e.state = 'ready'; stats.loaded++;
    if (e.animated && !rafId) rafId = requestAnimationFrame(rafLoop);
  }).catch((err) => { e.state = 'failed'; stats.failed.push(e.name); console.warn('[slim] failed', e.name, err); }).finally(() => { pumping = false; setTimeout(pump, 120); }));
}
let lastTickAt = 0;
function tick() {
  const f = getPlantFocus(); if (f[0] > 1e8) return; // main.js has not reported a player position yet
  { const t0 = performance.now(); for (const s of sets) { if (s.refresh(f[0], f[1], false) && performance.now() - t0 > 2) break; } } // 2 ms frame budget: a skipped set keeps its old lastX/lastZ and refreshes next tick
  if (performance.now() - lastTickAt > 1000) { lastTickAt = performance.now(); pump(); }
}

// ------------------------------------------------------------------ public API
/** Registers one placement. Safe to call before or after initSlim; models load later in idle time (see the file header). */
export function placeSlim(key, items, opts = {}) {
  if (!items || !items.length) return null;
  items = gate(key, items, 'placeSlim'); // 9 Dec: pots / plants only through the one registry
  if (!items.length) return null;
  const add = () => {
    const name = resolveName(key);
    if (!name) { console.warn('[slim] no model for key', key); stats.failed.push(key); return null; }
    const m = manifest.get(name), e = { key, name, zone: opts.zone || m.zone, items: items.slice(), opts, tier: m.tier === 'core' ? 'core' : 'area', animated: !!m.animated, strip: !!m.stripTextures, state: 'idle', set: null };
    entries.push(e); stats.queue++; if (started) setTimeout(pump, 0); return e;
  };
  if (manifest) return add();
  manifestReady().then(add).catch((err) => console.warn('[slim] manifest', err));
  return null;
}
/** Called once after Play (src/main.js). `opts.groundAt(x,z)` can replace the default terrain height (dipHeightRaw). */
export async function initSlim(parent, opts = {}) {
  if (started) return;
  started = true; scene = parent; if (opts.groundAt) groundAt = opts.groundAt;
  rootGroup = new THREE.Group(); rootGroup.name = 'slim_assets'; scene.add(rootGroup);
  await manifestReady();
  const { SLIM_PLACEMENTS } = await import('./slimPlacements.js');
  const { isLivePlantKey, plantSoilFilter, plantWallFilter, GROUND_POT_KEY, groundPotFilter } = await import('./plantSurface.js'); // 8 Dec row 20: living plants never stand on paving
  const { isDecorPlantKey } = await import('./decorPlants.js');
  for (const p of SLIM_PLACEMENTS) if (!isDecorPlantKey(p.key)) placeSlim(p.key, isLivePlantKey(p.key) ? plantWallFilter(plantSoilFilter(p.items)) : GROUND_POT_KEY.test(p.key) ? groundPotFilter(p.items) : p.items, { zone: p.zone, ...(p.opts || {}) });
  setInterval(tick, M.tick);
  setTimeout(pump, 2500); // first model only a few seconds after Play
}
if (typeof window !== 'undefined') window.__slim = stats;
