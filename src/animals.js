import * as THREE from 'three';
import { loadRealAnimal, realAnimalMesh, emptyMeshGeometry } from './realAnimals.js';
import { stepGait } from './livestockGait.js';
import { keepOnGround, markFigure, settleDy, groundAt } from './standOn.js';
import * as agents from './agents.js'; // 5 Dec: animals report to the shared registry; vehicles never hit them
import { drawnRoadClearance, roadEmptyPush, ROAD_EMPTY_MARGIN } from './mapRoads.js';

// 25 Nov, her order (ROADS MUST BE EMPTY): no animal stands or roams on a road. Every placement is pushed straight away from the nearest road
// until its body (the collider box corners) is 0.3 m beyond the drawn edge, and the slow roam never picks a spot closer than that.
// An animal that cannot be pushed clear within ROAD_EMPTY_MAX_MOVE is removed (set ROAD_EMPTY_REMOVE false to put them back).
const ROAD_EMPTY_MAX_MOVE = 4;
const ROAD_EMPTY_REMOVE = true;
export const ROAD_EMPTY_LOG = [];
function roadEmptyPlacements(list, halfLen, halfWid, kind) {
  const out = [];
  for (const p of list) {
    const ry = p.rotationY ?? 0, fx = Math.sin(ry), fz = Math.cos(ry), sx = fz, sz = -fx;
    const hl = typeof halfLen === 'function' ? halfLen(p) : halfLen, hw = typeof halfWid === 'function' ? halfWid(p) : halfWid;
    const probes = [[0, 0]];
    for (const a of [-1, 0, 1]) for (const b of [-1, 1]) probes.push([fx * hl * a + sx * hw * b, fz * hl * a + sz * hw * b]);
    const r = roadEmptyPush(p.x, p.z, probes, ROAD_EMPTY_MAX_MOVE, 0.6);
    if (r && r.moved === 0) { out.push(p); continue; }
    if (r) { ROAD_EMPTY_LOG.push({ kind, from: [+p.x.toFixed(2), +p.z.toFixed(2)], to: [+r.x.toFixed(2), +r.z.toFixed(2)], moved: +r.moved.toFixed(2) }); out.push({ ...p, x: r.x, z: r.z }); continue; }
    ROAD_EMPTY_LOG.push({ kind, from: [+p.x.toFixed(2), +p.z.toFixed(2)], removed: true }); // removed 25 Nov: stood on road, her order
    if (!ROAD_EMPTY_REMOVE) out.push(p);
  }
  return out;
}

// docs/FINISH_LINE.md Animals line: "the M6 monkey as a recognisable monkey" — it was
// a scaled-down generic humanoid capsule (src/npc.js's createNPC, tinted brown), not a
// monkey shape at all. Built here instead, same one-Mesh/one-shared-vertex-coloured-
// material convention src/vehicles.js's pmesh/bakeColor uses, so swapping it in costs
// zero extra draw calls: it replaces the capsule 1-for-1 in the same group slot (only
// ever visible during the M6 chase), and the result is still exactly one merged Mesh.
//
// Built at real-world size directly (no external .scale.setScalar hack) — a medium
// rural macaque/langur, ~0.5m body, running on all fours, tail arcing up behind it.
// Local +Z is the front, matching src/npcRoutines.js's atan2(dx, dz) rotation
// convention (NOT src/vehicles.js's -Z-front convention).

const HIDE = 0x6b5338;

/** Returns a Mesh of the real monkey scan (public/assets/animals/monkey.glb, sitting macaque, nose on +Z). The mesh draws nothing until the
 * file arrives, then takes the real geometry and textured material (one shared copy; the roof / tank / nostalgia monkeys instance it). */
export function buildMonkeyMesh() {
  const mesh = new THREE.Mesh(emptyMeshGeometry(), new THREE.MeshStandardMaterial({ color: HIDE }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  loadRealAnimal('monkey').then((m) => { if (m) { mesh.geometry = m.geometry; mesh.material = m.material; } else mesh.visible = false; });
  return mesh;
}

/** Drop-in replacement for src/npc.js's createNPC(), for the monkey only. */
export function createMonkeyNPC(position, rotationY = 0, name = 'npc_monkey') {
  const group = new THREE.Group();
  group.name = name;
  const mesh = buildMonkeyMesh();
  group.add(mesh);
  group.userData.mesh = mesh;
  group.position.set(position.x, 0, position.z);
  group.rotation.y = rotationY;
  markFigure(mesh);
  keepOnGround(group, (scene) => { const dy = settleDy(scene, mesh); if (Math.abs(dy) < 1.2) mesh.position.y += dy; }, true); // paws on the surface (src/standOn.js)
  return group;
}

// ---------------------------------------------------------------------------
// FINISH_LINE.md Animals line: "cows/buffalo, street dogs". Both are built as a
// single shared geometry fed into an InstancedMesh (the src/bazaarLife.js pattern —
// one draw call regardless of herd size), not one Mesh per animal. A neutral
// near-white vertex colour on the hide (horns/hooves stay their own dark baked
// tint) leaves room for InstancedMesh.setColorAt to supply the real per-instance
// colour — cows tan/white, buffalo dark grey/black — so ONE bovine mesh covers
// both animals MAP.md asks for, at the cost of one draw call rather than two.
// Both are standing/idle only (no leg animation) — a real roaming/moving herd is a
// bigger feature than this pass's "recognisable, present in the world" bar, same
// trade-off this session already made for the monkey's running pose being static
// per-frame rather than animated.
// ---------------------------------------------------------------------------

/** Shared hide material (grain map + bump) for a single, non-instanced bovine mesh, e.g. the bullock cart's pair.
 * `tint` multiplies the near-white vertex colours, like setColorAt does for the herd. */
export function createHideMaterial(tint) {
  const hide = hideTextures();
  return new THREE.MeshStandardMaterial({ vertexColors: true, color: tint, roughness: 0.92, map: hide.map, bumpMap: hide.bump, bumpScale: 1.2, roughnessMap: hide.bump });
}

let _hideTex = null;
/** Procedural hide: short-hair grain + soft blotches, as a mid-grey multiplier over vertex/instance colour. Shared. */
function hideTextures() {
  if (_hideTex) return _hideTex;
  const N = 256;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
  const map = mk(), bump = mk();
  const cm = map.getContext('2d'), cb = bump.getContext('2d');
  cm.fillStyle = '#c8c8c8'; cm.fillRect(0, 0, N, N);
  cb.fillStyle = '#808080'; cb.fillRect(0, 0, N, N);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // soft blotches (wrapped so the tile is seamless)
  for (let i = 0; i < 26; i++) {
    const x = rnd() * N, y = rnd() * N, r = 20 + rnd() * 40, d = rnd() < 0.5 ? 0 : 255;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      const g = cm.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      g.addColorStop(0, `rgba(${d},${d},${d},0.16)`); g.addColorStop(1, `rgba(${d},${d},${d},0)`);
      cm.fillStyle = g; cm.fillRect(0, 0, N, N);
    }
  }
  // hair strokes along the body (mostly vertical flow)
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * N, y = rnd() * N, l = 3 + rnd() * 5, v = Math.floor(rnd() * 255);
    cm.strokeStyle = `rgba(${v},${v},${v},0.10)`; cm.lineWidth = 1;
    cm.beginPath(); cm.moveTo(x, y); cm.lineTo(x + (rnd() - 0.5) * 2, (y + l) % N); cm.stroke();
    cb.strokeStyle = `rgba(${v},${v},${v},0.5)`;
    cb.beginPath(); cb.moveTo(x, y); cb.lineTo(x + (rnd() - 0.5) * 2, y + l); cb.stroke();
  }
  const t = (c, srgb) => { const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 4; if (srgb) tx.colorSpace = THREE.SRGBColorSpace; return tx; };
  _hideTex = { map: t(map, true), bump: t(bump, false) };
  return _hideTex;
}

const animalHash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const COW_TINTS = [0xd9c9a0, 0xe8e0d0, 0xc4a876]; // tan/white — cow
const BUFFALO_TINTS = [0x3a3a38, 0x2a2a28]; // dark grey/black — buffalo
const DOG_TINTS = [0xb08858, 0x8a6a42, 0xc9b088];

/** Axis-aligned world box around a stationary animal (body runs along local z, yaw `rotY`),
 * so the player, NPCs and vehicles go around it instead of through it (A0 collision, FEEDBACK 0c).
 * `animalBox` lets the dev penetration guard skip an animal's own box. */
function animalColliderBox(x, z, rotY, halfLen, halfWid) {
  const s = Math.abs(Math.sin(rotY)), c = Math.abs(Math.cos(rotY));
  const hx = s * halfLen + c * halfWid, hz = c * halfLen + s * halfWid;
  return { minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, animalBox: true };
}

const _herdMat = new THREE.Matrix4();
const _herdPos = new THREE.Vector3();
const _herdQuat = new THREE.Quaternion();
const _herdScale = new THREE.Vector3();
const _herdEuler = new THREE.Euler();

/** Every herd/pack mesh created, with its footprint radius, so the dev-mode penetration guard
 * (devCheckPenetration in src/main.js) can test animals against the real colliders. Streamed zones
 * detach their meshes, so the guard only checks meshes still in the scene (mesh.parent). */

// ---- 5 Dec: shared agents registry + waiting for vehicles ---------------------------------------------------------------------------------------------
// Each animal keeps a cached id and its previous spot; one agents.put per animal per frame, no allocation. Roamers never wander onto a road (ROAD_EMPTY_MARGIN),
// but one that is about to step towards a moving vehicle's lane holds for up to 4 s (or until a vehicle has stopped for it: agents.yieldedTo), then goes on.
const _veh = [], _avBuf = []; let _vehT = -1e9;
/** every vehicle the animals must respect, refreshed every 250 ms: the roaming traffic (window.__traffic) AND the shared registry (6 Dec: the scripted tractor = 5 circles r 1.5, the player's cycle / tractor / cart with its true body hl / hw / yaw).
 *  { x, z, sp (m/s), hl, hw (half length / width; a circle entry = square of half-side r), s, c (sin / cos of the heading; forward = (s, c)) } */
function movingVehicles(now) {
  if (now - _vehT < 250) return _veh; _vehT = now; _veh.length = 0;
  const src = typeof window !== 'undefined' && window.__traffic && window.__traffic.vehicles, list = typeof src === 'function' ? src() : src;
  if (list) for (const v of list) { const px = v.pos ? v.pos.x : v.x, pz = v.pos ? v.pos.z : v.z; if (px === undefined) continue; const h = v.heading !== undefined ? v.heading : (v.yaw || 0); _veh.push({ x: px, z: pz, sp: v.speed || 0, hl: v.halfLen || 1, hw: v.halfWid || 0.5, s: Math.sin(h), c: Math.cos(h) }); }
  agents.near(0, 0, 1e5, _avBuf);
  for (const e of _avBuf) {
    const body = e.hl > 0 && e.hw > 0; if (!(e.kind === 'vehicle' || (e.kind === 'player' && body))) continue;
    const sp = Math.hypot(e.vx || 0, e.vz || 0); _veh.push({ x: e.x, z: e.z, sp, hl: body ? e.hl : e.r, hw: body ? e.hw : e.r, s: body ? Math.sin(e.yaw || 0) : (sp > 0.3 ? e.vx / sp : 0), c: body ? Math.cos(e.yaw || 0) : (sp > 0.3 ? e.vz / sp : 1) });
  }
  return _veh;
}
/** true when a moving vehicle will be within 3 s / near (x, z), or one that could not stop short of it (v*v/14 m plus its length) is heading at it */
function vehicleSoon(x, z, now) {
  for (const v of movingVehicles(now)) {
    if (!(v.sp > 0.3)) continue; const dx = x - v.x, dz = z - v.z, R = Math.min(30, Math.max(v.sp * 3 + 5, v.sp * v.sp / 14 + v.hl + 5));
    if (dx * dx + dz * dz < R * R) return true;
  }
  return false;
}
/** a moving vehicle heading at (x, z) that cannot stop short of it (free gap < v*v/14 + 1 m, the stop distance of src/yieldCore.js MAXDEC 7): an animal never starts across, whatever its wait timer says */
function vehicleCantStop(x, z, now) {
  for (const v of movingVehicles(now)) { if (!(v.sp > 0.3)) continue; const dx = x - v.x, dz = z - v.z, a = dx * v.s + dz * v.c; if (a < -v.hl || Math.abs(dx * v.c - dz * v.s) > v.hw + 1.5) continue; if (a - v.hl < v.sp * v.sp / 14 + 1) return true; }
  return false;
}
/** true when (x, z) is within `clear` m of any vehicle body, stopped or moving (6 Dec: an animal never steps into a body; keeps 0.6 m + its own radius) */
function vehicleBody(x, z, clear, now) {
  for (const v of movingVehicles(now)) { const dx = x - v.x, dz = z - v.z; if (dx * dx + dz * dz > 400) continue; if (Math.abs(dx * v.c - dz * v.s) < v.hw + clear && Math.abs(dx * v.s + dz * v.c) < v.hl + clear) return true; }
  return false;
}
/** shared with src/roadEvents.js / animalsExtra.js (6 Dec): is (x, z) within `clear` m of any vehicle body / is a vehicle heading at it that cannot stop */
export function vehicleBodyNear(x, z, clear) { return vehicleBody(x, z, clear, performance.now()); }
export function vehicleCantStopAt(x, z) { return vehicleCantStop(x, z, performance.now()); }
const _AG_VMIN = 0.05;
export function initAgentIds(instances, prefix) { for (let i = 0; i < instances.length; i++) { const n = instances[i]; n.aid = prefix + ':' + i; n.px = n.x; n.pz = n.z; n.vw = 0; } }
/** one put per animal; velocity from the previous frame; resting animals are static. Exported for tools/agents-writers-check.mjs */
export function reportAnimal(n, kind, r, dt) {
  let vx = 0, vz = 0; if (dt > 0) { vx = (n.x - n.px) / dt; vz = (n.z - n.pz) / dt; } n.px = n.x; n.pz = n.z;
  const still = vx * vx + vz * vz < _AG_VMIN * _AG_VMIN;
  agents.put(n.aid, kind, n.x, n.z, r, still ? 0 : vx, still ? 0 : vz, still);
}

export const ANIMAL_MESHES = [];
const COW_FOOTPRINT_RADIUS = 0.9;
// Exported so any other moving-dog routine (e.g. src/cyclistEvents.js's follow/home dog) uses the
// same footprint as the real dog_pack instances instead of inventing its own radius.
export const DOG_FOOTPRINT_RADIUS = 0.8; // 7 Dec: dogs doubled in size (was 0.4)


// Slow roaming (visual only; the static collider box stays at the animal's home, so the roam radius is kept small).
// Each animal picks a point inside its radius, turns toward it and walks, then stands a while. Only runs while the mesh was
// actually rendered in the last ~0.25 s and its camera is within ROAM_NEAR metres, so off-screen and far herds cost nothing.
const ROAM_NEAR = 60; // 8 Dec (row 38): animals only move and sway within 60 m of the camera (was 30)
function makeRoamer(mesh, instances, { radius, speed, pauseMin, pauseMax, bodyR = 1 }) {
  if (!instances.length) return () => false; // every animal of this herd may have been removed off a road (25 Nov)
  const cam = new THREE.Vector3();
  let seenAt = -1e9;
  mesh.onBeforeRender = (r, sc, camera) => { seenAt = performance.now(); camera.getWorldPosition(cam); };
  for (let i = 0; i < instances.length; i++) { const n = instances[i]; n.hx = n.x; n.hz = n.z; n.tx = n.x; n.tz = n.z; n.wait = 2 + ((i * 7) % 5); n.seed = i * 13.7 + 1; }
  return function roam(dt) {
    if (performance.now() - seenAt > 250) return false;
    const dx0 = cam.x - instances[0].hx, dz0 = cam.z - instances[0].hz;
    if (dx0 * dx0 + dz0 * dz0 > ROAM_NEAR * ROAM_NEAR) return false;
    for (let i = 0; i < instances.length; i++) {
      const n = instances[i];
      if (n.wait > 0) { n.wait -= dt; if (n.wait <= 0) { n.seed = (n.seed * 16807 + 11) % 2147483647; const a = (n.seed % 6283) / 1000, d = Math.sqrt((n.seed % 997) / 997) * (n.rr ?? radius); n.tx = n.hx + Math.cos(a) * d; n.tz = n.hz + Math.sin(a) * d; if (drawnRoadClearance(n.tx, n.tz) < ROAD_EMPTY_MARGIN + bodyR || drawnRoadClearance((n.tx + n.x) / 2, (n.tz + n.z) / 2) < ROAD_EMPTY_MARGIN + bodyR) { n.tx = n.hx; n.tz = n.hz; } /* 25 Nov: never roam onto a road */ } continue; }
      const dx = n.tx - n.x, dz = n.tz - n.z, dist = Math.hypot(dx, dz);
      if (dist < 0.08) { n.seed = (n.seed * 16807 + 5) % 2147483647; n.wait = pauseMin + (n.seed % 1000) / 1000 * (pauseMax - pauseMin); continue; }
      let da = Math.atan2(dx, dz) - n.rotY; da = Math.atan2(Math.sin(da), Math.cos(da));
      n.rotY += da * Math.min(1, dt * 2.5);
      if (Math.abs(da) < 0.7) {
        const nowMs = performance.now();
        // 6 Dec: never walk into a vehicle body (stopped or moving): stand, then pick a new spot after the wait (= go round); a body right at the animal's own spot lets it step away freely
        if (n.aid && vehicleBody(n.x + (dx / dist) * Math.min(dist, 0.8), n.z + (dz / dist) * Math.min(dist, 0.8), 0.6 + bodyR, nowMs) && !vehicleBody(n.x, n.z, 0.6 + bodyR, nowMs)) { n.tx = n.x; n.tz = n.z; n.wait = 1 + (n.seed % 3); n.vw = 0; continue; }
        if (n.aid && vehicleSoon(n.x + (dx / dist) * 1.5, n.z + (dz / dist) * 1.5, nowMs)) { n.vw += dt; if ((n.vw < 4 && !agents.yieldedTo(n.aid)) || vehicleCantStop(n.x + (dx / dist) * 1.5, n.z + (dz / dist) * 1.5, nowMs)) continue; } else if (n.vw > 0) n.vw = Math.max(0, n.vw - dt * 2);
        const st = Math.min(dist, speed * dt); n.x += (dx / dist) * st; n.z += (dz / dist) * st; }
    }
    return true;
  };
}

/** One herd of one real kind ('cow' | 'buffalo'): one InstancedMesh of the real scan (src/realAnimals.js), per-animal size, tint and brightness from
 * its own position, slow roam and idle sway (both only within ROAM_NEAR = 30 m of the camera), every animal reporting to the shared agents registry. */
function realHerd(list, kind) {
  const buf = kind === 'buffalo';
  const mesh = realAnimalMesh(kind, list.length, { name: 'cattle_herd', tintBlend: buf ? 0.85 : 0.45, gait: true });
  mesh.userData.colliderBoxes = list.map((p) => animalColliderBox(p.x, p.z, p.rotationY ?? 0, buf ? 1.05 : 0.95, buf ? 0.5 : 0.42));
  ANIMAL_MESHES.push({ mesh, placements: list, radius: COW_FOOTPRINT_RADIUS });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const color = new THREE.Color();
  const instances = list.map((p, i) => {
    // 25 Nov variety: size, tint pick and brightness come from the animal's own position (deterministic, no two neighbours alike)
    const h1 = animalHash(p.x, p.z), h2 = animalHash(p.z + 3.1, p.x), h3 = animalHash(p.x * 0.7 + 1, p.z * 1.3 + 2);
    const sz = (0.92 + 0.16 * h1) * (p.s ?? 1); // body size +-8%, a little leaner or heavier
    const scale = { x: sz, y: sz, z: sz * (0.96 + 0.08 * h2) };
    const tints = buf ? BUFFALO_TINTS : COW_TINTS;
    mesh.setColorAt(i, color.setHex(tints[Math.floor(h3 * tints.length) % tints.length]).multiplyScalar(0.88 + 0.24 * h2));
    return { buf, rr: p.roam, x: p.x, y: p.y ?? 0, z: p.z, rotY: p.rotationY ?? 0, scale, gp: i * 1.3, ga: 0, px: p.x, pz: p.z, t: i * 1.7 + (buf ? 3 : 0), rate: 0.35 + (i % 3) * 0.05 };
  });
  // Idle motion keeps all four hooves planted: a slow shift of the head side to side and the barrel breathing.
  function applyInstance(i, inst, graze) {
    _herdEuler.set(0, inst.rotY + graze * 0.035, 0);
    _herdQuat.setFromEuler(_herdEuler);
    _herdPos.set(inst.x, inst.y, inst.z); // inst.y: settled on the surface under the hooves (src/standOn.js)
    const br = 1 + graze * 0.012;
    _herdScale.set(inst.scale.x * br, inst.scale.y, inst.scale.z);
    _herdMat.compose(_herdPos, _herdQuat, _herdScale);
    mesh.setMatrixAt(i, _herdMat);
  }
  instances.forEach((inst, i) => applyInstance(i, inst, 0));
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  markFigure(mesh);
  let herdScene = null;
  keepOnGround(mesh, (scene) => {
    herdScene = scene;
    instances.forEach((inst, i) => { applyInstance(i, inst, 0); mesh.instanceMatrix.needsUpdate = true; const dy = settleDy(scene, mesh, i); if (Math.abs(dy) < 1.2) inst.y += dy; applyInstance(i, inst, 0); inst.gx = inst.x; inst.gz = inst.z; });
  });
  initAgentIds(instances, buf ? 'buffalo' : 'cow');
  const roam = makeRoamer(mesh, instances, { radius: 1.6, speed: 0.3, pauseMin: 8, pauseMax: 20, bodyR: 1.1 });
  function update(dt) {
    const near = roam(dt);
    for (let i = 0; i < instances.length; i++) {
      const inst = instances[i];
      reportAnimal(inst, 'animal', inst.buf ? 0.9 : 0.8, dt);
      if (!near) continue; // beyond 30 m (or off screen): no animation, no matrix writes
      // 8 Dec (row 64): follow the ground while walking. The pond pair stand on the dug bank: walking up the slope with a fixed height buried their legs in the bank (looked like gliding)
      if (herdScene && inst.gx !== undefined && Math.abs(inst.x - inst.gx) + Math.abs(inst.z - inst.gz) > 0.12) { const y = groundAt(herdScene, inst.x, inst.z, inst.y, false); if (Number.isFinite(y) && Math.abs(y - inst.y) < 1.2) inst.y = y; inst.gx = inst.x; inst.gz = inst.z; }
      inst.t += dt * inst.rate;
      applyInstance(i, inst, Math.sin(inst.t));
      // 8 Dec row 50: legs swing while it walks (distance moved this frame), stand still when it does not
      const gt = mesh.userData.gait, d = Math.hypot(inst.x - inst.px, inst.z - inst.pz); inst.px = inst.x; inst.pz = inst.z;
      const tr = Math.atan2(Math.sin(inst.rotY - (inst.pr ?? inst.rotY)), Math.cos(inst.rotY - (inst.pr ?? inst.rotY))); inst.pr = inst.rotY; // row 61: turning steps too
      stepGait(inst, d, d > 1e-5, dt, inst.scale.x, gt.legLen, tr); gt.attr.array[i * 2] = inst.gp; gt.attr.array[i * 2 + 1] = inst.ga;
    }
    if (near) { mesh.instanceMatrix.needsUpdate = true; mesh.userData.gait.attr.needsUpdate = true; }
  }
  return { mesh, update };
}

/** A stationary herd of REAL cattle: placements is a flat [{x, z, rotationY, buffalo?, s?}] list. Cows use the real cow scan, `buffalo: true` the real water
 * buffalo scan (two InstancedMeshes at most, so at most two draw calls). Returns `{ mesh, update(dt) }`; `mesh` is a Group holding them (callers add it, name it
 * and update it as before). */
export function createCattleHerd(placements) {
  placements = roadEmptyPlacements(placements, (p) => (p.buffalo ? 1.05 : 0.95), (p) => (p.buffalo ? 0.5 : 0.42), 'cattle');
  const group = new THREE.Group();
  group.name = 'cattle_herd';
  const subs = [];
  for (const kind of ['cow', 'buffalo']) {
    const list = placements.filter((p) => !!p.buffalo === (kind === 'buffalo'));
    if (!list.length) continue;
    const h = realHerd(list, kind);
    h.mesh.name = `cattle_herd_${kind}`;
    group.add(h.mesh);
    subs.push(h);
  }
  return { mesh: group, update: (dt) => { for (const h of subs) h.update(dt); } };
}

/** A pack of stationary street dogs: the real dog scan, one InstancedMesh, slow roam and idle sway within 30 m. Returns `{ mesh, update(dt) }`. */
export function createDogPack(placements) {
  placements = roadEmptyPlacements(placements, 0.84, 0.4, 'dog');
  const mesh = realAnimalMesh('dog', placements.length, { name: 'dog_pack', tintBlend: 0.5, gait: true }); // row 61: legs step while it roams
  mesh.userData.colliderBoxes = placements.map((p) => animalColliderBox(p.x, p.z, p.rotationY ?? 0, 0.84, 0.4));
  ANIMAL_MESHES.push({ mesh, placements, radius: DOG_FOOTPRINT_RADIUS });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const color = new THREE.Color();
  const instances = placements.map((p, i) => {
    const h1 = animalHash(p.x, p.z), h2 = animalHash(p.z + 3.1, p.x);
    mesh.setColorAt(i, color.setHex(DOG_TINTS[Math.floor(h2 * DOG_TINTS.length) % DOG_TINTS.length]).multiplyScalar(0.88 + 0.24 * h1));
    return { x: p.x, y: p.y ?? 0, z: p.z, rotY: p.rotationY ?? 0, size: 0.9 + 0.2 * h1, t: i * 2.1, rate: 0.5 + (i % 2) * 0.1, gp: i * 1.7, ga: 0, px: p.x, pz: p.z, pr: p.rotationY ?? 0 };
  });
  function applyInstance(i, inst, sniff) {
    _herdEuler.set(0, inst.rotY + sniff * 0.12, 0);
    _herdQuat.setFromEuler(_herdEuler);
    _herdPos.set(inst.x, inst.y, inst.z);
    _herdScale.setScalar(inst.size);
    _herdMat.compose(_herdPos, _herdQuat, _herdScale);
    mesh.setMatrixAt(i, _herdMat);
  }
  instances.forEach((inst, i) => applyInstance(i, inst, 0));
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  markFigure(mesh);
  keepOnGround(mesh, (scene) => {
    instances.forEach((inst, i) => { applyInstance(i, inst, 0); const dy = settleDy(scene, mesh, i); if (Math.abs(dy) < 1.2) inst.y += dy; applyInstance(i, inst, 0); });
  });
  initAgentIds(instances, 'dog');
  const roam = makeRoamer(mesh, instances, { radius: 3, speed: 0.7, pauseMin: 4, pauseMax: 11, bodyR: 0.9 });
  function update(dt) {
    const near = roam(dt);
    for (let i = 0; i < instances.length; i++) {
      const inst = instances[i];
      reportAnimal(inst, 'animal', 0.35, dt);
      if (!near) continue;
      inst.t += dt * inst.rate;
      applyInstance(i, inst, Math.sin(inst.t));
      const gt = mesh.userData.gait, d = Math.hypot(inst.x - inst.px, inst.z - inst.pz); inst.px = inst.x; inst.pz = inst.z;
      const tr = Math.atan2(Math.sin(inst.rotY - inst.pr), Math.cos(inst.rotY - inst.pr)); inst.pr = inst.rotY;
      stepGait(inst, d, d > 1e-5, dt, inst.size, gt.legLen, tr); gt.attr.array[i * 2] = inst.gp; gt.attr.array[i * 2 + 1] = inst.ga;
    }
    if (near) { mesh.instanceMatrix.needsUpdate = true; mesh.userData.gait.attr.needsUpdate = true; }
  }
  return { mesh, update };
}
