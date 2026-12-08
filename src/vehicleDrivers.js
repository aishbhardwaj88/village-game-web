/**
 * 3 Dec (owner: "No moving vehicle should be empty"): fitted, seated drivers / riders for the roaming traffic, baked AT LOAD (no offline files).
 * Per rider kind: the rider GLB is loaded once through assetSlots into a hidden group, recoloured with its charVariants spec, then for every vehicle
 * type it rides it is seated and IK-fitted exactly as in the compare view (compareVehicles.js seatActor + fitRider: buttocks on the seat, hands on the
 * grips / wheel, feet on the pegs / floor / pedals), and the posed skin is baked to a plain static BufferGeometry in the vehicle frame.
 * Every roaming vehicle of that type then shares that geometry and the rider's own material: one plain Mesh per rider part, no skinning, no mixer.
 * Bicycle: the crank is frozen at the baked angle and the two pedals + arms are baked into the rider (static pose, acceptable for traffic).
 * Mapping: bicycle / motorbike / moped -> seatrider (two colour variants: SEAT_VARIANTS bike + cycle); auto_rickshaw / tuk_tuk -> autodriver.
 * Moped and tuk tuk points were measured from their own vertices (tmp/vmeasure.mjs, 3 Dec, game frame after VEHICLE_FIT scale):
 *   moped: cushion top 1.07 at z -0.3, bar grips (+-0.30, 1.24, 0.12), floorboard 0.27..0.34 at z 0..0.1.
 *   tuk tuk: cushion top 0.63 at z 0..0.4, floor 0.22..0.25, handlebar 0.92 at z 0.7..0.8.
 */
import * as THREE from 'three';
import { VEHICLES, seatActor, fitRider } from './compareVehicles.js';
import { applyVariant, SEAT_VARIANTS, clothVec4 } from './charVariants.js';
import { reserve, claimOutfit, releaseOutfit } from './outfitUnique.js'; // 8 Dec (row 28): every live rider claims a unique outfit
import { computeOcclusion, patchAOMaterial } from './bakeAO.js';

const vdef = (id) => VEHICLES.find((d) => d.id === id);
const over = (id, o) => ({ ...vdef(id), ...o });
// roaming file -> vehicle def (compare table, or measured overrides) + rider variants
export const TYPES = {
  bicycle: { def: () => over('cycle', { sit: { y: 0.91, z: -0.29, c: -0.22 } }), riders: ['seat_cycle', 'seat_bike'] },
  motorbike: { def: () => vdef('bike'), riders: ['seat_bike', 'seat_cycle'] },
  moped: { def: () => over('bike', { seat: { x: 0, y: 0.95, z: -0.28 }, sit: { y: 0.815, z: -0.28, c: -0.28 }, grip: { x: 0.37, y: 1.0, z: 0.12 }, foot: { x: 0.17, y: 0.31, z: -0.03 }, pitch: 0.1 }), riders: ['seat_bike', 'seat_cycle'] }, // 3 Dec (rider-contact): len 1.5 frame, points measured from the baked moped (seat top 0.80-0.83 at z -0.15..-0.40, bar ends x 0.38-0.42 y 1.0 z 0.06-0.19, floorboard top 0.31 at |x| 0.12-0.21 z -0.4..0.06)
  auto_rickshaw: { def: () => over('auto', { seat: { x: 0, y: 0.92, z: 0.22 }, pitch: 0.15, arm: 1.3, grip: { x: 0.26, y: 0.90, z: 0.71 } }), riders: ['seat_auto'] }, // 3 Dec (rider-contact): the compare table's grip (z 0.52) hung in the air 30 cm from the vehicle; real bar ends measured x 0.15-0.34 y 0.81-0.95 z 0.67-0.76
  old_tractor: { def: () => vdef('tractor'), riders: ['seat_tractor'] }, // 4 Dec: roaming tractor + trolley rig (src/cartCargo.js); fit values live in compareVehicles.js 'tractor'
  tuk_tuk: { def: () => over('auto', { seat: { x: 0, y: 0.89, z: 0.22 }, grip: { x: 0.27, y: 0.92, z: 0.70 }, foot: { x: 0.155, y: 0.24, z: 0.60 } }), riders: ['seat_auto'] },
};
// 3 Dec (owner: some moving vehicles carry passengers): passenger seats, baked exactly like the drivers (veh = the vehicle model the bake frame uses).
// Points measured from the vehicle triangles (tmp/pax_measure.mjs): auto rear bench top 0.63 at z -0.5..-0.7 (backrest z -0.9), floor 0.28; tuk tuk bench top 0.68, floor ~0.30; moped seat top 0.83 at z -0.1..-0.4.
// Hands rest on the cushion beside the thighs, feet on the floor / floorboard.
export const PAX = { auto_rickshaw: ['auto_rickshaw_pax', 'auto_rickshaw_pax2'], tuk_tuk: ['tuk_tuk_pax', 'tuk_tuk_pax2'], moped: ['moped_pillion'] };
const autoPax = (id, ride, o) => ({ veh: id, def: () => over('auto', { seat: { x: 0, y: 0.77, z: -0.62 }, pitch: 0, grip: { x: 0.3, y: 0.63, z: -0.5 }, foot: { x: 0.16, y: 0.28, z: -0.2 }, wrist: { x: 0, y: -0.1, z: 0 }, arm: 1.3, ...o }), riders: [ride] }); // baked at x 0, shifted +-0.17 at runtime
const TUK = { seat: { x: 0, y: 1.05, z: -0.62 }, grip: { x: 0.3, y: 0.84, z: -0.5 }, foot: { x: 0.16, y: 0.38, z: -0.25 } };
Object.assign(TYPES, {
  auto_rickshaw_pax: autoPax('auto_rickshaw', 'seat_bike'), auto_rickshaw_pax2: autoPax('auto_rickshaw', 'seat_cycle'),
  tuk_tuk_pax: autoPax('tuk_tuk', 'seat_bike', TUK), tuk_tuk_pax2: autoPax('tuk_tuk', 'seat_cycle', TUK),
  moped_pillion: { veh: 'moped', def: () => over('bike', { seat: { x: 0, y: 0.97, z: -0.4 }, sit: { y: 0.835, z: -0.4, c: -0.28 }, grip: { x: 0.08, y: 0.82, z: -0.3 }, wrist: { x: 0, y: -0.09, z: 0 }, arm: 1.3, foot: { x: 0.17, y: 0.3, z: -0.32 }, pitch: 0.05 }), riders: ['seat_cycle', 'seat_bike'] },
});
// 3 Dec (owner: the PLAYER's rider on the welcome-gate bicycle was a capsule): the player's own cycle (assets/models/player_cycle_v2.glb, src/playerCycle.js) gets the same baked seatrider_lo.
// Frame = the cycle model's own (origin between the wheels on the ground, nose +z). Points measured from tools/blender/build_player_cycle.py: saddle top 0.99 at z -0.30 (post / clip z -0.19..-0.375),
// swept-back bar grips x +-0.28 y 1.02-1.03 z 0.03-0.125, bottom bracket (y 0.275, z -0.06), crank 0.17, pedal block centre |x| 0.142. The cranks turn in the game, so the rider is baked at PHASES crank angles
// (legs follow the pedals) and playerCycle.js swaps the geometry by crank angle; the cycle draws its own pedals (bakeNoPedalMesh), so none are welded into the rider.
export const PLAYER_PHASES = 12;
TYPES.player_cycle = { def: () => over('cycle', { sit: { y: 0.995, z: -0.30, c: -0.22 }, grip: { x: 0.28, y: 1.03, z: 0.07 }, crank: { y: 0.275, z: -0.06, r: 0.17, x: 0.142 }, bakeNoPedalMesh: true, pitch: 0.33 }), riders: ['seat_pcycle'], phases: PLAYER_PHASES };
const SPEC = Object.fromEntries(SEAT_VARIANTS.map((s) => [`seat_${s.id}`, s]));
// 8 Dec (row 28): the PLAYER wore the same mint shirt + blue trousers as the roaming cyclist (it copied seat_cycle). Own outfit now, RESERVED in the registry so no roaming rider, crowd person or event spawn may match it.
export const PLAYER_MAN = { shirt: '#3f8a86', trousers: '#4b3f35' };
SPEC.seat_pcycle = { ...SPEC.seat_cycle, ...PLAYER_MAN, id: 'pcycle', label: 'PLAYER CYCLE RIDER', h: 1.4 };
reserve('player:man', 'm35', PLAYER_MAN.shirt, PLAYER_MAN.trousers);
reserve('player:girl', 'w35', '#d9d0c4', '#d6c8bb'); // the girl rider is the native bys_w35 body (colours measured from the GLB, tmp/herocolors.mjs) // taller man for the taller player cycle (saddle 0.99 against the roaming roadster's ~0.90)
// 4 Dec (her order: the player chooses man or girl): the girl rider is baked from the existing woman bystander (bys_w35_lo), posed on the same cycle with the same 12 crank phases.
// She is a standing mesh, so the fit uses the standing path (leg IK to the pedals, arms to the grips), not the seated-as-modelled one. Only the chosen rider is ever loaded (opts.character).
SPEC.seat_pcycle_w = { id: 'pcycle_w', label: 'PLAYER CYCLE RIDER (GIRL)', file: 'bys_w35', native: true, h: 1.72 };
export const PLAYER_GIRL_DEF = { seated: false, upright: 0.33, elbow: [0.8, 0.4], knee: [0.4, 0.15], torso: 1 };
const CYCLE_CRANK = 0.5; // rad: frozen crank angle the bicycle rider is baked at

/** 8 Dec (row 28): wanted colours for roaming riders (shirt x trousers), wide hue spread; claimOutfit steps to a free, clearly different signature when taken */
// 8 Dec 8:45 PM (row 55): no roaming shirt within 60 RGB of the player's teal #3f8a86 (#2f7a76 and #3f6f9a were 28 and 34 away: a teal cyclist beside the player read as the same shirt although the trousers differed)
export const RIDER_SHIRTS = ['#8f3540', '#c9a95e', '#7a3a2a', '#6e7d48', '#b0623a', '#7a5a8a', '#a8456f', '#b59a3a', '#c8822a', '#8a8f7e', '#5e2236', '#6b8aa8', '#a89268', '#4f7a4a', '#b87a7a', '#c4b27a', '#37466a', '#9a6a3a'];
export const RIDER_TROUSERS = ['#41536f', '#3b3e47', '#9b8b6b', '#4a5a73', '#6a5a46', '#2f3a2f', '#7a6a58', '#55565a', '#2d3d5a', '#8a7a62'];
const _hx = (q) => [1, 3, 5].map((i) => parseInt(q.slice(i, i + 2), 16));
const SHIRTS_OK = RIDER_SHIRTS.filter((q) => Math.hypot(..._hx(q).map((v, i) => v - _hx(PLAYER_MAN.shirt)[i])) >= 60); // row 55: never within 60 RGB of the player's teal
let liveN = 0;
const nativeLive = new Set(); // native-coloured riders (auto, tractor): only one alive at a time, their clothes cannot be recoloured
/** a unique live outfit {top, bot} for one roaming rider (id `rider:N`); give the id back with releaseRider */
export function claimRider() {
  const n = liveN++, id = 'rider:live' + n, c = claimOutfit(id, 'm35', { top: SHIRTS_OK[(n * 7 + 3) % SHIRTS_OK.length], bot: RIDER_TROUSERS[(n * 3 + 1) % RIDER_TROUSERS.length], pats: [0], patsB: [0] });
  return { id, top: c.top, bot: c.bot };
}
function outfitMaterial(base, top, bot) {
  const m = base.clone(); m.onBeforeCompile = base.onBeforeCompile; m.customProgramCacheKey = base.customProgramCacheKey;
  const tv = clothVec4(top), bv = clothVec4(bot), prev = base.onBeforeCompile;
  m.onBeforeCompile = (sh, rd) => { if (prev) prev(sh, rd); sh.uniforms.uTop = { value: tv }; sh.uniforms.uBot = { value: bv }; };
  return m;
}

export function createVehicleDrivers(assetSlots, opts = {}) { // opts (tools/rider-contact.mjs only): extra = more vehicle types, vehicle(file) = the vehicle model to put in the bake frame, probe(file,key,it,g) = called with the final posed rider
  const T = { ...TYPES, ...(opts.extra || {}) };
  if (opts.player && T.player_cycle && opts.character === 'girl') T.player_cycle = { ...T.player_cycle, def: () => ({ ...TYPES.player_cycle.def(), ...PLAYER_GIRL_DEF }), riders: ['seat_pcycle_w'] }; // 4 Dec: the unchosen rider is never in the queue, so never loaded
  if (!opts.player) delete T.player_cycle; // only playerCycle.js (and tools/rider-contact.mjs) bake the player's cycle: roaming traffic never queues the 12 crank phases
  if (opts.only) for (const k of Object.keys(T)) if (!opts.only.includes(k)) delete T[k]; // the player's own bake: just its cycle, so it never queues (or double-registers) the roaming riders
  const riders = new Map(); // variant key -> Promise<group> (hidden, posable)
  const baked = new Map(); // `${file}|${key}` -> [{ geometry, material }]
  const stats = { baked: 0, tris: 0, failed: [] };
  const hold = new THREE.Group(); hold.name = 'vehicle_driver_bake'; hold.visible = false;

  function loadRider(key) {
    if (riders.has(key)) return riders.get(key);
    const spec = SPEC[key], slot = `${opts.slotPrefix || 'vdrv_'}${key}`, g = new THREE.Group(); g.name = slot; hold.add(g);
    assetSlots.register(slot, { file: `${spec.file || 'seatrider'}_lo`, dimensions: { w: 2.4, h: spec.h, d: 2.4 }, placements: [{ container: g, position: new THREE.Vector3(opts.slotPos ? opts.slotPos.x : 0, 0, opts.slotPos ? opts.slotPos.z : 0), rotationY: 0 }] }); // slotPos: the player's rider counts as a start-area slot (it must be there at the welcome gate, before Play)
    const p = assetSlots.resolveOne(slot).then(() => {
      const root = g.getObjectByName(`${slot}_model`); if (!root) throw new Error(`no model ${slot}`);
      if (!spec.native) applyVariant(root, 'seat', spec);
      return g;
    });
    riders.set(key, p); return p;
  }

  /** ONE geometry + ONE material per rider: the skinned body plus the extras (moustache, bicycle pedals / arms) welded in; extras sample the texture's darkest texel (no extra material) */
  function mergeParts(parts) {
    const body = parts.find((x) => x.body) || parts[0], mat = body.material, uvDark = darkUV(mat.map);
    let nv = 0, ni = 0; for (const x of parts) { nv += x.geo.attributes.position.count; ni += x.geo.index ? x.geo.index.count : x.geo.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), tint = new Float32Array(nv * 3), reg = new Float32Array(nv * 4), ix = new Uint32Array(ni);
    let vo = 0, io = 0;
    for (const x of parts) {
      const a = x.geo.attributes, c = a.position.count, hasUV = !!a.uv && x === body;
      pos.set(a.position.array, vo * 3); if (a.normal) nor.set(a.normal.array, vo * 3);
      for (let i = 0; i < c; i++) { uv[(vo + i) * 2] = hasUV ? a.uv.getX(i) : uvDark[0]; uv[(vo + i) * 2 + 1] = hasUV ? a.uv.getY(i) : uvDark[1]; }
      if (x === body && a.aTint) tint.set(a.aTint.array, vo * 3); if (x === body && a.aReg) reg.set(a.aReg.array, vo * 4);
      if (x.geo.index) for (let i = 0; i < x.geo.index.count; i++) ix[io++] = x.geo.index.getX(i) + vo; else for (let i = 0; i < c; i++) ix[io++] = vo + i;
      vo += c;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.setAttribute('aTint', new THREE.BufferAttribute(tint, 3)); geometry.setAttribute('aReg', new THREE.BufferAttribute(reg, 4)); geometry.setIndex(new THREE.BufferAttribute(ix, 1));
    geometry.computeBoundingSphere(); geometry.computeBoundingBox();
    return { geometry, material: mat };
  }
  const darkCache = new WeakMap();
  function darkUV(map) {
    if (!map || !map.image) return [0, 0]; if (darkCache.has(map)) return darkCache.get(map);
    let r = [0, 0];
    try { const S = 64, cv = document.createElement('canvas'); cv.width = cv.height = S; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(map.image, 0, 0, S, S); const d = cx.getImageData(0, 0, S, S).data; let best = 1e9;
      for (let i = 0; i < S * S; i++) { const l = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11; if (l < best) { best = l; r = [((i % S) + 0.5) / S, (Math.floor(i / S) + 0.5) / S]; } } } catch (e) { /* no canvas: texel (0,0) */ }
    darkCache.set(map, r); return r;
  }

  /** pose the rider on a fake vehicle frame at the origin and bake every visible mesh (vehicle-local) */
  function bake(file, key, g, crank = CYCLE_CRANK) {
    const def = T[file].def(), vroot = new THREE.Group(), it = { def, root: vroot, model: vroot, pedals: null };
    if (def.pedals) {
      const mat = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.6, metalness: 0.5 }), P = [];
      for (const sx of [1, -1]) { const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 0.1), mat), arm = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.02, 1), mat); vroot.add(pedal, arm); P.push({ sx, pedal, arm }); }
      it.pedals = P; it.freezeCrank = crank;
    }
    if (opts.vehicle) vroot.add(opts.vehicle(T[file].veh || file));
    const scene = new THREE.Group(); scene.add(vroot); const parent = g.parent; scene.add(g);
    const bones = []; g.traverse((o) => { if (o.isBone) bones.push(o); });
    if (!g.userData.rest) g.userData.rest = bones.map((b) => [b.position.clone(), b.quaternion.clone()]); // the modelled (seated) pose, restored before each vehicle's fit
    else bones.forEach((b, i) => { b.position.copy(g.userData.rest[i][0]); b.quaternion.copy(g.userData.rest[i][1]); });
    g.userData.fitQ = null; g.userData.baseQ = null; g.userData.butt = null; g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); // fresh fit for each vehicle type
    let hips = null; g.traverse((o) => { if (!hips && o.isBone && /(^|rig|:)Hips$/.test(o.name)) hips = o; });
    for (let k = 0; k < 3; k++) { fitRider(it, g); seatActor(it, g, hips, 0, 0); } fitRider(it, g);
    scene.updateMatrixWorld(true);
    if (opts.probe) opts.probe(file, key, it, g);
    const inv = vroot.matrixWorld.clone().invert(), out = [], v = new THREE.Vector3(), n = new THREE.Vector3(), M = new THREE.Matrix4(), S = new THREE.Matrix4();
    const take = (m, skinned) => {
      const src = m.geometry, P = src.attributes.position, N = src.attributes.normal, geo = new THREE.BufferGeometry();
      const pos = new Float32Array(P.count * 3), nor = new Float32Array(P.count * 3);
      for (let i = 0; i < P.count; i++) {
        if (skinned) { // skin matrix = bindMatrixInverse * sum(w * bone.matrixWorld * boneInverse) * bindMatrix, then the mesh's world matrix
          S.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); const SI = src.attributes.skinIndex, SW = src.attributes.skinWeight, sk = m.skeleton;
          for (let j = 0; j < 4; j++) { const w = SW.getComponent(i, j); if (!w) continue; const b = SI.getComponent(i, j); M.multiplyMatrices(sk.bones[b].matrixWorld, sk.boneInverses[b]); for (let e = 0; e < 16; e++) S.elements[e] += M.elements[e] * w; }
          M.copy(inv).multiply(m.matrixWorld).multiply(m.bindMatrixInverse).multiply(S).multiply(m.bindMatrix);
        } else M.copy(inv).multiply(m.matrixWorld);
        v.fromBufferAttribute(P, i).applyMatrix4(M); pos.set([v.x, v.y, v.z], i * 3);
        if (N) { n.fromBufferAttribute(N, i).transformDirection(M); nor.set([n.x, n.y, n.z], i * 3); }
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      if (N) geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); else geo.computeVertexNormals();
      for (const a of ['uv', 'aTint', 'aReg']) if (src.attributes[a]) geo.setAttribute(a, src.attributes[a]); // aTint / aReg = the variant shader's region data (shirt / trousers tint), same as the compare view
      if (src.index) geo.setIndex(src.index);
      out.push({ geo, material: m.material, body: skinned });
    };
    const shown = (o, top) => { for (; o && o !== top; o = o.parent) if (!o.visible) return false; return true; };
    g.traverse((m) => { if (m.isMesh && shown(m, g)) take(m, !!m.isSkinnedMesh); });
    if (it.pedals && !def.bakeNoPedalMesh) for (const p of it.pedals) { take(p.pedal, false); take(p.arm, false); }
    if (parent) parent.add(g); else scene.remove(g);
    const merged = mergeParts(out); addAO(`${file}|${key}`, merged); stats.baked++; stats.tris += merged.geometry.index.count / 3; return [merged];
  }

  // 5 Dec (player rider: white glow on the lap fold): per-vertex AO baked once per rider + vehicle (the crank phases share topology, so phase 0's AO is reused)
  const aoCache = new Map(); stats.aoMs = 0;
  function addAO(k, merged) {
    const geo = merged.geometry, n = geo.attributes.position.count; let occ = aoCache.get(k);
    if (!occ || occ.length !== n) { const t0 = performance.now(); occ = computeOcclusion(geo.attributes.position.array, geo.attributes.normal.array, geo.index.array); stats.aoMs += performance.now() - t0; aoCache.set(k, occ); }
    geo.setAttribute('aOcc', new THREE.BufferAttribute(occ, 1)); patchAOMaterial(merged.material);
  }

  // bake one rider kind at a time for every vehicle type that uses it (the fit mutates the shared posable group)
  const queue = {}; for (const [file, t] of Object.entries(T)) for (const key of t.riders) (queue[key] = queue[key] || []).push(file);
  (async () => {
    for (const [key, files] of Object.entries(queue)) {
      try { const g = await loadRider(key); for (const f of files) { try { baked.set(`${f}|${key}`, bake(f, key, g)); const n = T[f].phases; if (n) for (let i = 0; i < n; i++) baked.set(`${f}|${key}#${i}`, bake(f, key, g, (i / n) * Math.PI * 2)); } catch (e) { stats.failed.push(`${f}|${key}: ${e.message}`); console.warn('[vehicleDrivers] bake', f, key, e); } } }
      catch (e) { stats.failed.push(`${key}: ${e.message}`); console.warn('[vehicleDrivers] load', key, e); }
    }
  })();

  /** true once at least one rider for this vehicle file is baked (traffic only spawns a vehicle that can carry a driver) */
  const ready = (file) => !!T[file] && T[file].riders.some((k) => baked.has(`${file}|${k}`));
  /** a new rider group for this vehicle (vehicle-local frame: put it straight under the vehicle's sway group), or null */
  function make(file, r = Math.random(), force = false) {
    const ks = T[file] ? T[file].riders.filter((k) => baked.has(`${file}|${k}`)) : []; if (!ks.length) return null;
    const key = ks[Math.floor(r * ks.length) % ks.length], parts = baked.get(`${file}|${key}`), grp = new THREE.Group(); grp.name = `driver_${file}`;
    const spec = SPEC[key], native = !!spec.native, recolour = !native && key !== 'seat_pcycle'; // the player's own rider (seat_pcycle) keeps its reserved outfit
    if (native) { if (nativeLive.has(key) && !force) return null; nativeLive.add(key); grp.userData.nativeKey = key; } // one native-coloured person alive at a time: nobody else may wear the same clothes
    let oc = null; if (recolour) { oc = claimRider(); grp.userData.outfitId = oc.id; grp.userData.outfit = oc; }
    for (const p of parts) { const mat = oc ? outfitMaterial(p.material, oc.top, oc.bot) : p.material; const m = new THREE.Mesh(p.geometry, mat); m.castShadow = false; m.receiveShadow = true; grp.add(m); if (oc) (grp.userData.mats = grp.userData.mats || []).push(mat); }
    grp.userData.driver = true; return grp;
  }
  /** give a rider's outfit (and native slot) back when its vehicle despawns, so a respawn can reuse the signature */
  function release(grp) {
    if (!grp || !grp.userData) return; const u = grp.userData;
    if (u.outfitId) { releaseOutfit(u.outfitId); u.outfitId = null; if (u.mats) { for (const m of u.mats) m.dispose(); u.mats = null; } }
    if (u.nativeKey) { nativeLive.delete(u.nativeKey); u.nativeKey = null; }
  }
  /** passenger groups for this vehicle file (0 to 2, vehicle-local frame, shared baked geometry); n = how many are wanted, capped by the seats baked */
  function makePassengers(file, n) {
    const out = [], list = (PAX[file] || []).filter((pf) => ready(pf)).slice(0, n);
    list.forEach((pf, i) => { const g = make(pf, Math.random()); if (!g) return; g.name = `passenger_${pf}`; g.userData.driver = false; g.userData.passenger = true; if (file !== 'moped') g.position.x = list.length > 1 ? (i ? 0.17 : -0.17) : 0; out.push(g); });
    return out;
  }
  /** a rider whose legs follow a turning crank: `phase(a)` swaps the shared baked geometry for the one baked nearest to the GAME crank angle a (playerCycle.js convention: pedal(side, a)). Null until baked. */
  function makeCranked(file) {
    const T0 = T[file], key = T0 && T0.riders.find((k) => baked.has(`${file}|${k}#0`)); if (!key || !T0.phases) return null;
    const n = T0.phases, sets = []; for (let i = 0; i < n; i++) sets.push(baked.get(`${file}|${key}#${i}`)); if (sets.some((x) => !x)) return null;
    const grp = new THREE.Group(); grp.name = `driver_${file}`; const m = new THREE.Mesh(sets[0][0].geometry, sets[0][0].material); m.castShadow = false; m.receiveShadow = true; grp.add(m);
    let cur = 0; // baked crank angle (compare convention) = -game angle
    grp.userData.phase = (a) => { const t = (((-a / (Math.PI * 2)) % 1) + 1) % 1, i = Math.round(t * n) % n; if (i !== cur) { cur = i; m.geometry = sets[i][0].geometry; } };
    return grp;
  }
  const paxCount = (file) => (PAX[file] || []).filter((pf) => ready(pf)).length;
  if (typeof window !== 'undefined') window.__drivers = { stats, ready, keys: () => [...baked.keys()] };
  return { ready, make, release, makeCranked, makePassengers, paxCount, stats, hold };
}
