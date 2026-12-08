/**
 * 3 Dec: PARKED-VEHICLE OWNERS. Owner: "No vehicle should be empty... on static vehicles, a person can stand beside."
 * One bystander (bys_m35 / bys_m55 / bys_w35 / bys_w50, idle clip) stands 0.6-1.0 m beside the driver's side or the rear of every parked vehicle:
 *   - villageVehicles.js: registerOwner({ holder, ... }) per vehicle. The person lives in the scene (not in the streamed holder, whose disposeTree would
 *     free shared geometry) and follows the holder: hidden with it, removed when its site group leaves the scene. Built 1 per frame, hidden, so no hitch.
 *   - the player's own vehicles (bicycle, tractor, bullock cart, src/vehicles.js): the owner stands on the side AWAY from where the player steps off;
 *     when the player gets on he walks ~4.5 m away and idles; when the player gets off he walks back beside it (teleports only when unseen, src/canSwap.js).
 *   - the jeep (src/jeep.js): registerOwner({ persistent: true }).
 * Cheap: 10 shared look-variants (4 men bases x up to 3, 2 women x 2, one material each, shared by every person of that variant, no moustache / watch / bangles),
 * mixer + shadow only within NEAR_M of the camera and on screen, frustum culling on with a bounding sphere measured from the posed skeleton.
 * Spots are picked clear of every static collider (src/collision.js), every parked vehicle box, other owners and the carriageway (roam paths), then
 * registered in the crowd registry (src/crowd.js) so walkers keep off them. window.__owners = { list, stats } for checks.
 */
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { applyCharLight, flatFaceLight } from './characterLight.js';
import { measure, womanSpec, applyWoman, WOMAN_FILES } from './womenBystanders.js';
import { manSpec, applyMan, MAN_FILES } from './menBystanders.js';
import { buildRoamPaths } from './roamingTraffic.js';
import { staticBoxesNear, circleHitsAnyBox, resolveCollisions } from './collision.js';
import { canSwap, inFrustum, getSwapCamera } from './canSwap.js';
import * as crowd from './crowd.js';

const NEAR_M = 35, WALK_SPEED = 1.25, AWAY_M = 4.5, TELEPORT_M = 30;
const BASES = ['m35', 'm55', 'm35', 'm55', 'm35', 'm55', 'w35', 'w50']; // 6 of 8 men
const VARIANTS = 3;
const list = [], stats = { vehicles: 0, built: 0, placed: 0, noSpot: 0, loaded: [], err: null, drawCalls: 0, tris: 0 };
if (typeof window !== 'undefined') window.__owners = { list, stats };

let scene = null, groundAt = (x, z) => 0, camera = null, started = false, last = 0;
const tpls = {}, protos = {}, loading = {};
let roads = null;

export function initParkedOwners(s, ground, cam) { scene = s; if (ground) groundAt = ground; if (cam) camera = cam; start(); }
export function setOwnersCamera(c) { camera = c; }
let released = false; /** 4 Dec load time: the two ~650 KB walker models are fetched only after the Play gate opens (main.js farGo), never before */
let nearPts = null; /** 9 Dec (load time): before Play only owners within 60 m of a gate spawn (the first frames' view + walking range) fetch their model; releaseParkedOwners() with no points opens it for all, after Play */
export function releaseParkedOwners(pts) { if (pts && pts.length) nearPts = pts; else { nearPts = null; released = true; } }
const nearGate = (r) => nearPts && nearPts.some((q) => Math.hypot(q.x - r.cx, q.z - r.cz) < 60);

// ---- templates ----------------------------------------------------------------------------------------------------------------------------
async function load(key) {
  if (tpls[key]) return tpls[key];
  if (loading[key]) return loading[key];
  const info = MAN_FILES[key] || WOMAN_FILES[key];
  return (loading[key] = (async () => {
    try {
      const { fetchModel, getGLTFLoader, assetUrl, exemptModelUrls } = await import('./loaders.js');
      const url = assetUrl(`assets/models/${info.file}.glb`); exemptModelUrls.add(url);
      const g = await getGLTFLoader().parseAsync(await fetchModel(url), url.slice(0, url.lastIndexOf('/') + 1));
      const root = g.scene; root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; [].concat(o.material).forEach(applyCharLight); } });
      root.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(root), k = info.h / (box.max.y - box.min.y);
      root.scale.setScalar(k); root.position.y = -box.min.y * k; root.updateMatrixWorld(true);
      flatFaceLight(root, info.file); measure(root);
      tpls[key] = { root, clips: g.animations }; stats.loaded.push(key); return tpls[key];
    } catch (e) { stats.err = `${key}: ${e && e.message || e}`; console.warn('[owners]', e); return null; }
  })());
}
/** one look-variant prototype per (base, v): own material (shader-patched), shared by every person cloned from it */
function proto(base, v) {
  const k = base + v; if (protos[k]) return protos[k];
  const t = tpls[base]; if (!t) return null;
  const body = cloneSkinned(t.root), man = !!MAN_FILES[base], i = 11 + v * 5 + (base.endsWith('55') || base === 'w50' ? 2 : 0);
  if (man) { const s = manSpec(i, base, 'owner:'); s.moustache = null; s.gamchha = null; s.watch = false; applyMan(body, s, { cloneMaterial: true }); }
  else { const s = womanSpec(i, base, 'owner:'); s.bangles = null; applyWoman(body, s, { cloneMaterial: true }); }
  return (protos[k] = { body, clips: t.clips });
}

// ---- spot picking -------------------------------------------------------------------------------------------------------------------------
function distToRoad(x, z) {
  if (!roads) { try { roads = buildRoamPaths().filter((p) => p.len > 20); } catch (e) { roads = []; } }
  let best = 1e9;
  for (const p of roads) {
    if (Math.abs(p.pts[0][0] - x) > p.len + 20 && Math.abs(p.pts[0][1] - z) > p.len + 20) continue;
    for (let i = 1; i < p.pts.length; i++) {
      const ax = p.pts[i - 1][0], az = p.pts[i - 1][1], bx = p.pts[i][0], bz = p.pts[i][1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), d = Math.hypot(x - (ax + dx * t), z - (az + dz * t)) - p.w / 2;
      if (d < best) best = d;
    }
  }
  return best;
}
const _pt = { x: 0, z: 0 };
function staticFree(x, z, r = 0.4) { _pt.x = x; _pt.z = z; return !circleHitsAnyBox(_pt, r, staticBoxesNear(x, z, r + 0.5)); }
/** inside the oriented box of a vehicle (centre cx, cz, long axis (sin yaw, cos yaw), half extents) grown by m */
function inObb(x, z, o, m) {
  const dx = x - o.cx, dz = z - o.cz, s = Math.sin(o.yaw), c = Math.cos(o.yaw), along = dx * s + dz * c, side = dx * c - dz * s;
  return Math.abs(along) < o.hl + m && Math.abs(side) < o.hw + m;
}
function spotOk(x, z, self) {
  if (!staticFree(x, z)) return false;
  for (const o of list) { if (o === self) continue; if (inObb(x, z, o, 0.45)) return false; if (o.spot && Math.hypot(o.spot.x - x, o.spot.z - z) < 0.9) return false; }
  if (self && inObb(x, z, self, 0.4)) return false;
  return distToRoad(x, z) > 0.35;
}
/** candidates in the vehicle frame (side = along the right axis, along = long axis), nearest first; `pref` = 1 side, -1 other side, 0 rear first */
function pickSpot(o, pref, seed) {
  const s = Math.sin(o.yaw), c = Math.cos(o.yaw), hl = o.hl, hw = o.hw, out = [];
  const add = (side, along) => out.push([o.cx + side * c + along * s, o.cz - side * s + along * c]);
  const sides = pref === 0 ? [1, -1] : [pref, -pref];
  for (const gap of [0.65, 0.85, 1.05, 1.5, 2.2]) {
    const off = hw + gap, a0 = hl * 0.2 * (seed % 2 ? 1 : -1);
    if (pref === 0) { add(0, -(hl + gap)); add(0, hl + gap); }
    for (const sd of sides) { add(sd * off, a0); add(sd * off, -hl * 0.55); add(sd * off, hl * 0.55); }
    if (pref !== 0) { add(0, -(hl + gap)); add(0, hl + gap); }
  }
  for (const [x, z] of out) if (spotOk(x, z, o)) return { x, z };
  return null;
}

// ---- registration -------------------------------------------------------------------------------------------------------------------------
/** o: { id, x, z, yaw (long axis = (sin yaw, cos yaw)), halfL, halfW, holder? (streamed holder: follow it), persistent? (always there), player? (Vehicle) } */
export function registerOwner(o) {
  const n = list.length, rec = {
    id: o.id || `owner_${n}`, cx: o.x, cz: o.z, yaw: o.yaw, hl: o.halfL, hw: o.halfW, holder: o.holder || null, persistent: !!o.persistent, veh: o.player || null,
    key: n, spot: null, p: null, state: 'wait', cool: 0,
  };
  rec.base = BASES[(n * 5 + 3) % BASES.length]; rec.variant = n; // 7 Dec (row 19): one look per owner, never shared (was n*7+1 mod 3)
  if (o.skip) rec.state = 'dead'; // a trailer: only its box counts (its tractor's owner stands beside the pair)
  list.push(rec); stats.vehicles = list.length; start();
  const w = typeof window !== 'undefined' ? window : null; if (w) w.__owners.list = list;
  return rec;
}

function makePerson(rec) {
  const t = tpls[rec.base], pr = proto(rec.base, rec.variant); if (!t || !pr) return false;
  const outer = new THREE.Group(); outer.name = `parked_owner_${rec.key}`; const body = cloneSkinned(pr.body); outer.add(body);
  const sc = 0.97 + (rec.key % 5) * 0.015; body.scale.multiplyScalar(sc);
  const mixer = new THREE.AnimationMixer(body), pick = (re) => t.clips.find((c) => re.test(c.name)) || t.clips[0];
  const idle = mixer.clipAction(pick(/idle/i)), walk = mixer.clipAction(pick(/walk/i));
  idle.play(); walk.play(); walk.setEffectiveWeight(0); idle.time = ((rec.key * 0.37) % 1) * idle.getClip().duration; mixer.update(0);
  body.updateMatrixWorld(true);
  body.traverse((o) => { if (o.isSkinnedMesh) { o.skeleton.update(); o.computeBoundingSphere(); if (o.boundingSphere) o.boundingSphere.radius = o.boundingSphere.radius * 1.4 + 0.3; o.frustumCulled = true; o.castShadow = false; } });
  outer.visible = false; scene.add(outer);
  rec.p = { outer, body, mixer, idle, walk, cw: crowd.person(2), yaw: 0, wW: 0, near: false, wasMounted: false, away: null, target: null };
  stats.built++; return true;
}
function place(rec) {
  const pref = rec.key % 4 === 3 ? 0 : (rec.key % 2 ? 1 : -1) * (rec.veh ? -1 : 1);
  const sp = pickSpot(rec, rec.veh ? -1 : pref, rec.key);
  if (!sp) { stats.noSpot++; return false; }
  rec.spot = sp; const p = rec.p, face = Math.atan2(rec.cx - sp.x, rec.cz - sp.z) + (rec.key % 3 === 0 ? 0.5 : (rec.key % 3 === 1 ? -0.35 : 0.1)) + (rec.key % 7 === 0 ? Math.PI * 0.7 : 0);
  p.yaw = face; p.outer.position.set(sp.x, groundAt(sp.x, sp.z), sp.z); p.outer.rotation.y = face;
  if (!p.cw.on) crowd.register(p.cw, sp.x, sp.z); else crowd.update(p.cw, sp.x, sp.z);
  stats.placed++; return true;
}
function drop(rec) {
  const p = rec.p; if (!p) return;
  crowd.remove(p.cw); scene.remove(p.outer); p.mixer.stopAllAction(); rec.p = null; rec.spot = null; rec.state = 'wait';
}

// ---- per frame ----------------------------------------------------------------------------------------------------------------------------
const camP = new THREE.Vector3(), _res = { x: 0, y: 0, z: 0 };
function vehicleFrame(rec) { // keep the box and the beside-spot in step with a player vehicle that has moved
  const v = rec.veh, g = v.group, b = v.preset.body, a = v.preset.assembly, yaw = g.rotation.y;
  const cz = a ? a.cz : 0; rec.yaw = yaw + Math.PI; rec.cx = g.position.x + cz * Math.sin(yaw); rec.cz = g.position.z + cz * Math.cos(yaw);
  rec.yaw = yaw; rec.hl = (a ? a.hd : b.d / 2) + (v.trolley ? 0 : 0); rec.hw = a ? a.hw : b.w / 2;
}
function stepPlayerOwner(rec, dt) {
  const p = rec.p, v = rec.veh, now = performance.now(), mounted = now - (v._lastUpdate || 0) < 300;
  vehicleFrame(rec);
  if (mounted && !p.wasMounted) { // the player got on: walk ~4.5 m away from the vehicle and idle there
    const dx = p.outer.position.x - rec.cx, dz = p.outer.position.z - rec.cz, l = Math.hypot(dx, dz) || 1;
    const base = Math.atan2(dx / l, dz / l);
    for (const da of [0, 0.5, -0.5, 1.0, -1.0, 1.6]) {
      const ang = base + da, x = rec.cx + Math.sin(ang) * (rec.hw + AWAY_M), z = rec.cz + Math.cos(ang) * (rec.hw + AWAY_M);
      if (staticFree(x, z) && distToRoad(x, z) > 0.35) { p.target = { x, z, face: Math.atan2(rec.cx - x, rec.cz - z) }; break; }
    }
  } else if (!mounted && p.wasMounted) { // the player got off: come back beside it (new spot)
    rec.spot = null; const sp = pickSpot(rec, -1, rec.key); if (sp) p.target = { x: sp.x, z: sp.z, face: Math.atan2(rec.cx - sp.x, rec.cz - sp.z) + 0.2, back: true };
    if (p.target && Math.hypot(p.target.x - p.outer.position.x, p.target.z - p.outer.position.z) > TELEPORT_M && canSwap(p.outer.position, 2)) { p.outer.position.set(p.target.x, groundAt(p.target.x, p.target.z), p.target.z); crowd.update(p.cw, p.target.x, p.target.z); p.target = null; }
  }
  p.wasMounted = mounted;
  let moving = false;
  if (p.target) {
    const pos = p.outer.position, dx = p.target.x - pos.x, dz = p.target.z - pos.z, d = Math.hypot(dx, dz);
    if (d < 0.15) { p.yaw = p.target.face; p.outer.rotation.y = p.yaw; p.target = null; }
    else {
      moving = true; const st = Math.min(d, WALK_SPEED * dt); _res.x = pos.x + dx / d * st; _res.z = pos.z + dz / d * st; _res.y = 0;
      resolveCollisions(_res, 0.32);
      pos.x = _res.x; pos.z = _res.z; pos.y = groundAt(pos.x, pos.z); crowd.update(p.cw, pos.x, pos.z);
      let dy = Math.atan2(dx, dz) - p.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; p.yaw += dy * Math.min(1, dt * 6); p.outer.rotation.y = p.yaw;
    }
  }
  p.wW += ((moving ? 1 : 0) - p.wW) * Math.min(1, dt * 5); p.walk.setEffectiveWeight(p.wW); p.idle.setEffectiveWeight(1 - p.wW);
  return moving;
}

function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (t - last) / 1000 || 0.016); last = t; if (!scene) return;
  if (!camera) camera = getSwapCamera(); if (camera) camera.getWorldPosition(camP);
  // 1 person built per frame (hidden), templates load on demand
  const need = new Set(); for (const r of list) if (!r.p && r.state !== 'dead' && (!r.holder || (r.holder.parent && r.holder.parent.parent))) need.add(r.base);
  if (released) { for (const b of need) if (!tpls[b]) load(b); } else if (nearPts) { for (const r of list) if (!r.p && r.state !== 'dead' && !tpls[r.base] && nearGate(r) && (!r.holder || (r.holder.parent && r.holder.parent.parent))) load(r.base); }
  let built = 0;
  for (let li = list.length - 1; li >= 0; li--) {
    const rec = list[li];
    if (rec.holder && !(rec.holder.parent && rec.holder.parent.parent)) { if (rec.p) drop(rec); list.splice(li, 1); continue; } // site freed: its owner and box go with it
    if (rec.state === 'dead') continue;
    if (!rec.p) { if (built < 1 && tpls[rec.base] && makePerson(rec)) { built++; if (!rec.veh && !place(rec)) { drop(rec); rec.state = 'dead'; } else if (rec.veh) { vehicleFrame(rec); if (!place(rec)) { drop(rec); rec.state = 'dead'; } } } continue; }
    const p = rec.p;
    let moving = false;
    if (rec.veh) moving = stepPlayerOwner(rec, dt);
    const show = rec.holder ? rec.holder.visible : true;
    p.outer.visible = show;
    if (!show) continue;
    const pos = p.outer.position, d = camera ? Math.hypot(pos.x - camP.x, pos.z - camP.z) : 0;
    const near = d < NEAR_M && inFrustum(pos.x, pos.y + 1, pos.z, 1.2);
    if (near !== p.near) { p.near = near; p.body.traverse((o) => { if (o.isSkinnedMesh) o.castShadow = near && d < NEAR_M; }); }
    if (near) p.mixer.update(dt);
  }
  stats.drawCalls = 0; for (const r of list) if (r.p && r.p.outer.visible && r.p.near) stats.drawCalls++;
}
function start() { if (started || typeof requestAnimationFrame === 'undefined') return; started = true; requestAnimationFrame(frame); }

/** the player's own vehicles (src/vehicles.js spawnVehicles): bicycle, tractor, bullock cart */
export function registerPlayerVehicles(vehicles) {
  for (const v of vehicles) {
    const b = v.preset.body, a = v.preset.assembly;
    registerOwner({ id: `owner_${v.preset.kind}`, x: v.group.position.x, z: v.group.position.z, yaw: v.group.rotation.y, halfL: a ? a.hd : b.d / 2, halfW: a ? a.hw : b.w / 2, persistent: true, player: v });
  }
}
