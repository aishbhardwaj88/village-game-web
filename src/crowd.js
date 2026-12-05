/**
 * 3 Dec: CROWD. One registry of every moving person (women, men, kids bystanders + the player) so people never walk through objects or each other.
 * Owner: "People are crossing from objects and from each other, which is not possible in real life."
 * - 4 m spatial hash: register / update / remove / query(x, z, r).
 * - step(p, tx, tz, nx, nz, ...) takes the ideal spot on the path (tx, tz), the path's left normal (nx, nz) and the walking direction, and returns the
 *   nearest CLEAR spot sideways (lateral offsets, nearest first, preferring the walker's LEFT = India). Clear = no static collider (src/collision.js),
 *   no roaming vehicle box (window.__traffic.vehicles), >= MIN_GAP from every other person. The lateral shift is smoothed (no snapping).
 *   If nothing is clear: hold still (slow = 0); blocked for long: p.turn = true (caller reverses its direction).
 *   A person ahead in the same direction on the same line slows the follower (p.slow).
 * - Vehicles within VEH_NEAR m: people stay off the carriageway (|offset| >= half road width + 0.2) and never overlap a vehicle box.
 * - window.__crowdCheck = { insideCollider, pairsUnder05, vehicleOverlaps, frames, avgMs, maxMs, people }, accumulated per frame over all people.
 */
import { staticBoxesNear, circleHitsAnyBox, resolveCollisions, colliderStats } from './collision.js';
import { getRoads } from './layout/layout.js';
import { pointAt } from './roamingTraffic.js';
import * as THREE from 'three';
import * as agents from './agents.js'; // 5 Dec: every person reports to the shared registry (vehicles never hit anyone)
import { YC } from './yieldCore.js'; // 6 Dec: MAXDEC gives the vehicle's stop distance v*v/(2*MAXDEC) = v*v/14 (read only)

const CELL = 4, R = 0.35, MIN_GAP = 0.6, VEH_NEAR = 15, STATIC_R = 0.4;
const LAT = [0, 0.3, 0.6, 0.9, 1.3]; // 3 Dec (art director: people drift and merge): at most 1.3 m sideways, eased slowly, never a jump
const _cd = [], PRED = [0.6, 1.2], PRED_GAP = 0.85, MAXV = 2.6, LAT_RATE = 0.8, EASE_STEP = 0.05, SLOW_R = 1.0, STOP_R = 0.6;
const grid = new Map(), people = new Set();
const key = (cx, cz) => cx * 73856093 ^ cz * 19349663;
const chk = (typeof window !== 'undefined') ? (window.__crowdCheck = window.__crowdCheck || { insideCollider: 0, pairsUnder05: 0, vehicleOverlaps: 0, frames: 0, avgMs: 0, maxMs: 0, people: 0 }) : { insideCollider: 0, pairsUnder05: 0, vehicleOverlaps: 0, frames: 0, avgMs: 0, maxMs: 0, people: 0 };
let frame = 0, nextId = 1, msSum = 0, stepMs = 0, vehs = [], vehStamp = -1, pl = null;

/** a person handle: x, z (current), vx, vz, dl (lateral shift), slow (0..1 speed factor), turn (reverse request) */
export function person(group) { const id = nextId++; return { id, aid: 'crowd:' + id, pt: 0, avx: 0, avz: 0, vwait: 0, group: group || 0, x: 0, z: 0, hx: 0, hz: 0, dl: 0, slow: 1, turn: false, blockT: 0, on: false, cell: null, yaw: 0, mvx: 0, mvz: 0, spd: 0, face: undefined }; }
function cellOf(x, z) { return key(Math.floor(x / CELL), Math.floor(z / CELL)); }
export function register(p, x, z) { p.pt = 0; agents.put(p.aid, 'person', x, z, p.group === 2 ? 0.3 : 0.35, 0, 0, true); p.seen = frame; p.x = x; p.z = z; p.on = true; people.add(p); const k = cellOf(x, z); p.cell = k; let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(p); }
const AG_MIN_V = 0.15;
/** 5 Dec: one agents.put per person per call (no allocation: velocity is low-passed on the handle, id string is cached on it) */
function report(p, x, z) {
  const now = performance.now(), dt = (now - p.pt) / 1000; let vx = p.avx, vz = p.avz;
  if (p.pt && dt > 0.001 && dt < 0.5) { const k = Math.min(1, dt * 8); vx += ((x - p.x) / dt - vx) * k; vz += ((z - p.z) / dt - vz) * k; } else { vx = 0; vz = 0; }
  p.pt = now; p.avx = vx; p.avz = vz;
  const sp2 = vx * vx + vz * vz, still = sp2 < AG_MIN_V * AG_MIN_V;
  agents.put(p.aid, 'person', x, z, p.group === 2 ? 0.3 : 0.35, still ? 0 : vx, still ? 0 : vz, still);
}
export function update(p, x, z) {
  report(p, x, z);
  p.seen = frame; p.x = x; p.z = z; const k = cellOf(x, z); if (k === p.cell) return;
  const o = grid.get(p.cell); if (o) { const i = o.indexOf(p); if (i >= 0) o.splice(i, 1); }
  let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(p); p.cell = k;
}
export function remove(p) { if (!p.on) return; agents.remove(p.aid); p.pt = 0; p.on = false; people.delete(p); const o = grid.get(p.cell); if (o) { const i = o.indexOf(p); if (i >= 0) o.splice(i, 1); } p.cell = null; p.blockT = 0; p.turn = false; }
const _q = [];
/** people within r of (x, z), reused array (the player is included as a handle with group -1) */
export function query(x, z, r) {
  _q.length = 0; const r2 = r * r;
  for (let gx = Math.floor((x - r) / CELL); gx <= Math.floor((x + r) / CELL); gx++) for (let gz = Math.floor((z - r) / CELL); gz <= Math.floor((z + r) / CELL); gz++) {
    const a = grid.get(key(gx, gz)); if (!a) continue;
    for (const q of a) { const dx = q.x - x, dz = q.z - z; if (dx * dx + dz * dz <= r2) _q.push(q); }
  }
  if (pl) { const dx = pl.x - x, dz = pl.z - z; if (dx * dx + dz * dz <= r2) _q.push(pl); }
  return _q;
}
const plH = { id: 0, group: -1, x: 0, z: 0, hx: 0, hz: 0, on: true };
/** 7 Dec (Q7c): the hero's heading, low-passed from his own movement per call (setPlayer runs once a frame), so walkers can keep out of the corridor he is about to walk into */
export const HERO = { hx: 0, hz: 1, moving: false, still: 0, ok: false, px: NaN, pz: NaN, speed: 0 };
export function setPlayer(x, z) {
  if (x === undefined) { pl = null; HERO.ok = false; return; }
  if (HERO.ok) { const dx = x - HERO.px, dz = z - HERO.pz, d = Math.hypot(dx, dz); if (d > 0.004 && d < 3) { const k = 0.2; let nx = HERO.hx + (dx / d - HERO.hx) * k, nz = HERO.hz + (dz / d - HERO.hz) * k; const l = Math.hypot(nx, nz) || 1; HERO.hx = nx / l; HERO.hz = nz / l; HERO.moving = true; HERO.still = 0; HERO.speed = d; } else { HERO.still++; HERO.speed *= 0.9; if (HERO.still > 20) HERO.moving = false; } }
  HERO.ok = true; HERO.px = x; HERO.pz = z; plH.x = x; plH.z = z; pl = plH;
}

// ---- static clearness: EXACT, at the exact spot, against the live collider grid (3 Dec fix). The old 0.25 m-cell cache answered for a whole cell from
// whichever point asked first, so a spot up to 0.25 m (0.35 m diagonal) closer to a wall inherited a 'clear': people stood 0.19 m from a box (insideCollider).
// A few hundred exact tests per frame cost well under 0.1 ms, and there is no cache to go stale when zone streaming swaps colliders in.
function staticClear(x, z) { _pt.x = x; _pt.z = z; return !circleHitsAnyBox(_pt, STATIC_R, staticBoxesNear(x, z, STATIC_R + 0.5)); }
const _pt = { x: 0, z: 0 };
/** last line of defence on the FINAL drawn spot: still inside a box (a collider streamed in under a standing person) -> push out along the box normal */
const _res = { x: 0, y: 0, z: 0 };
function pushOut(o) {
  _pt.x = o.x; _pt.z = o.z; if (!circleHitsAnyBox(_pt, 0.3, staticBoxesNear(o.x, o.z, 0.8))) return;
  _res.x = o.x; _res.z = o.z; resolveCollisions(_res, 0.32); o.x = _res.x; o.z = _res.z; chk.pushOuts = (chk.pushOuts || 0) + 1;
  _pt.x = o.x; _pt.z = o.z; if (!circleHitsAnyBox(_pt, 0.3, staticBoxesNear(o.x, o.z, 0.8))) return;
  // still inside: wedged between two boxes (a fence streamed in on top of a standing person). Step to the nearest clear spot within 2 m.
  for (let r = 0.3; r <= 2.01; r += 0.3) for (let k = 0; k < 12; k++) {
    const a = k * Math.PI / 6, x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r;
    if (staticClear(x, z)) { o.x = x; o.z = z; chk.unwedged = (chk.unwedged || 0) + 1; return; }
  }
}

// ---- vehicles ---------------------------------------------------------------------------------------------------------------------------------
function loadVehicles() {
  const now = performance.now(); if (now - vehStamp < 8) return; vehStamp = now; vehs.length = 0;
  const src = typeof window !== 'undefined' && window.__traffic && window.__traffic.vehicles;
  const list = typeof src === 'function' ? src() : src; if (!list) return;
  for (const v of list) {
    const px = v.pos ? v.pos.x : v.x, pz = v.pos ? v.pos.z : v.z; if (px === undefined) continue;
    const h = v.heading !== undefined ? v.heading : (v.yaw || 0);
    vehs.push({ x: px, z: pz, s: Math.sin(h), c: Math.cos(h), hl: (v.halfLen || 1) , hw: (v.halfWid || 0.5), speed: v.speed || 0 });
  }
}
/** a vehicle's box: the roaming list (window.__traffic) AND the shared registry (6 Dec): the scripted tractor (5 circles r 1.5, kind 'vehicle') and the player's cycle / tractor / cart
 *  (kind 'player' with a true body hl / hw / yaw). A circle entry is a square of half-side r (never smaller than the circle). dx, dz = unit direction of travel. */
const avs = [], _avq = [];
function loadAgentVehicles(x, z) {
  avs.length = 0; agents.near(x, z, VEH_NEAR + 6, _avq);
  for (const e of _avq) {
    const body = e.hl > 0 && e.hw > 0; if (!(e.kind === 'vehicle' || (e.kind === 'player' && body))) continue;
    const sp = Math.hypot(e.vx || 0, e.vz || 0), s = body ? Math.sin(e.yaw || 0) : 0, c = body ? Math.cos(e.yaw || 0) : 1;
    avs.push({ x: e.x, z: e.z, s, c, hl: body ? e.hl : e.r, hw: body ? e.hw : e.r, speed: sp, dx: sp > 0.3 ? e.vx / sp : s, dz: sp > 0.3 ? e.vz / sp : c });
  }
}
/** signed distance (Chebyshev, same metric as the old box test) from a point to the nearest vehicle body; negative = inside; 99 when none is near */
function vehDist(x, z) {
  let m = 99;
  for (let pass = 0; pass < 2; pass++) { const arr = pass ? avs : vehs; for (const v of arr) { const dx = x - v.x, dz = z - v.z; if (dx * dx + dz * dz > 144) continue; const lx = dx * v.c - dz * v.s, lz = dx * v.s + dz * v.c, d = Math.max(Math.abs(lx) - v.hw, Math.abs(lz) - v.hl); if (d < m) m = d; } }
  return m;
}
function vehHit(x, z, margin) { return vehDist(x, z) < margin; }
/** a vehicle that is moving and will reach (x, z) within about 3 s (distance <= speed*3 + half length + 4, capped at VEH_NEAR), or any vehicle within 4 m */
function vehNear(x, z) { for (let pass = 0; pass < 2; pass++) { const arr = pass ? avs : vehs; for (const v of arr) { const dx = x - v.x, dz = z - v.z, d2 = dx * dx + dz * dz; if (d2 < 16) return true; const reach = Math.min(VEH_NEAR, v.speed * 3 + v.hl + 4); if (v.speed > 0.3 && d2 < reach * reach) return true; } } return false; }
/** a moving vehicle heading at (x, z) that can no longer stop short of it (free gap < v*v/(2*MAXDEC) + 1 m): never START a crossing into it, whatever the wait timer says */
function cantStop(x, z) {
  for (let pass = 0; pass < 2; pass++) { const arr = pass ? avs : vehs; for (const v of arr) {
    if (!(v.speed > 0.3)) continue; const fx = pass ? v.dx : v.s, fz = pass ? v.dz : v.c, dx = x - v.x, dz = z - v.z, a = dx * fx + dz * fz;
    if (a < -v.hl || Math.abs(dx * fz - dz * fx) > v.hw + 1.2) continue;
    if (a - v.hl < v.speed * v.speed / (2 * YC.MAXDEC) + 1) return true;
  } }
  return false;
}
const VEH_WAIT = 4, VEH_CLEAR = 0.7;

// ---- the step ---------------------------------------------------------------------------------------------------------------------------------
function peopleClear(p, x, z, gap) { for (const q of query(x, z, gap)) if (q !== p) return false; return true; }
let curVd = 99; // distance of the walker's CURRENT spot to the nearest vehicle body (set per step): a move that leaves a vehicle's 0.7 m skirt is always allowed, so nobody freezes inside one
function ok(p, x, z, lat, roadHalf, vnear) {
  if (!staticClear(x, z)) return false;
  if (curVd < 99 || vehs.length || avs.length) { const d = vehDist(x, z); if (d < VEH_CLEAR && !(d > curVd + 0.02)) return false; } // keep VEH_CLEAR (0.7 m, over the 0.6 m rule) from every vehicle body, stopped or moving
  if (vnear && Math.abs(lat) < roadHalf + 0.2) return false;
  return true;
}
/** vehicle skirt test alone (no collider / person test): clear of every body by VEH_CLEAR, or moving away from one */
function vehOk(x, z) { const d = vehDist(x, z); return d >= VEH_CLEAR || d > curVd + 0.02; }
const out = { x: 0, z: 0, yaw: 0, ok: true };
/**
 * p: person; (tx, tz) ideal spot; (nx, nz) unit left normal of the path forward direction at that spot; pathOff: signed lateral offset of the ideal spot from the
 * centreline along n; roadHalf: half road width; (hx, hz) unit walking direction. Returns out {x, z, yaw, ok}; ok=false when nothing was clear (held / spawn rejected).
 */
export function step(p, tx, tz, nx, nz, pathOff, roadHalf, hx, hz, dt, snap) {
  const t0 = performance.now(); const r = step0(p, tx, tz, nx, nz, pathOff, roadHalf, hx, hz, dt, snap); stepMs += performance.now() - t0; return r;
}
function step0(p, tx, tz, nx, nz, pathOff, roadHalf, hx, hz, dt, snap) {
  loadVehicles(); loadAgentVehicles(tx, tz); curVd = vehDist(p.x, p.z);
  const anyV = vehs.length > 0 || avs.length > 0;
  let vnear = anyV && vehNear(tx, tz); const vraw = vnear;
  // 5 Dec: hold at the lane edge while a moving vehicle is about to arrive; go once a vehicle has stopped for me (agents.yieldedTo) or after 4 s (the vehicle yields)
  if (vraw && !snap) { p.vwait += dt; if (p.vwait > VEH_WAIT || agents.yieldedTo(p.aid)) vnear = false; } else if (p.vwait > 0) p.vwait = Math.max(0, p.vwait - dt * 2);
  // 6 Dec: ...but never START onto the carriageway in front of a vehicle that cannot stop in time (v*v/14 + 1 m), even after the 4 s; one already on the road keeps going (freezing mid-road is worse)
  if (anyV && !snap && !vnear && Math.abs(pathOff + p.dl) >= roadHalf + 0.2 && (cantStop(tx, tz) || cantStop(p.x, p.z))) vnear = true;
  // candidate order: nearest to the ideal spot, the walker's LEFT first on ties (walker's left = n * sign(walking dir . path fwd) ; the caller passes n already for the walker)
  let best = null, bestDl = 0, wantDl = p.dl;
  const tryDl = (dl) => {
    const x = tx + nx * dl, z = tz + nz * dl; if (!ok(p, x, z, pathOff + dl, roadHalf, vnear)) return false;
    for (const q of query(x, z, 3.2)) {
      if (q === p || q === pl) { if (q === pl && Math.hypot(q.x - x, q.z - z) < MIN_GAP) return false; continue; }
      const rx = q.x - x, rz = q.z - z; if (Math.hypot(rx, rz) < MIN_GAP) return false;
      if (p.gid && q.gid === p.gid) continue;
      const rvx = (q.mvx || 0) - p.mvx, rvz = (q.mvz || 0) - p.mvz; // look ahead: where will we be relative to each other in 0.6 / 1.2 s (head-on walkers pick their side EARLY, not when already touching)
      if (rvx * rvx + rvz * rvz > 0.25) for (const t of PRED) if (Math.hypot(rx + rvx * t, rz + rvz * t) < PRED_GAP) return false;
    }
    best = { x, z }; bestDl = dl; return true;
  };
  // hysteresis: keep the current shift if it is still clear AND nobody is within 1.4 m on the ideal spot (so we relax back after passing)
  const crowded = query(tx, tz, 3.0).some((q) => q !== p && !(p.gid && q.gid === p.gid));
  let found = false;
  if (p.still && ok(p, tx + nx * p.dl, tz + nz * p.dl, pathOff + p.dl, roadHalf, vnear)) { found = true; best = { x: tx + nx * p.dl, z: tz + nz * p.dl }; bestDl = p.dl; } // 3 Dec: a person standing still stays put (walkers dodge them); before, both shifted the same way and merged
  else if (!crowded && tryDl(0)) found = true;
  else { // candidates by the SMALLEST CHANGE from the current shift (never flip to the other side of someone being passed), the walker's left first on ties
    _cd.length = 0; for (const m of LAT) { _cd.push(m); if (m) _cd.push(-m); }
    const cur = p.dl; _cd.sort((a, b) => Math.abs(a - cur) - Math.abs(b - cur) || b - a);
    for (const m of _cd) if (tryDl(m)) { found = true; break; }
  }
  wantDl = found ? bestDl : p.dl; p.dbgF = found; p.dbgW = wantDl; p.dbgC = crowded;
  let ox, oz;
  const prevDl = p.dl;
  if (snap) { p.dl = wantDl; ox = tx + nx * p.dl; oz = tz + nz * p.dl; out.ok = found; }
  else {
    // lateral shift moves at most LAT_RATE m/s (3 Dec: was an exponential that crossed 3.5 m in a second): people drift sideways like walkers do, never jump
    const dd = wantDl - p.dl, mx = LAT_RATE * dt; p.dl += Math.max(-mx, Math.min(mx, dd));
    ox = tx + nx * p.dl; oz = tz + nz * p.dl;
    // final guard on the SMOOTHED spot: hard clear (no overlap with any collider, vehicle, person under 0.5 m); else EASE toward the chosen clear spot (max 5 cm a frame), else hold
    if (!ok(p, ox, oz, pathOff + p.dl, roadHalf, vnear) || !peopleClear(p, ox, oz, 0.5)) {
      if (found) { const e = wantDl - prevDl, m2 = Math.min(EASE_STEP, 3 * dt); p.dl = prevDl + Math.max(-m2, Math.min(m2, e)); ox = tx + nx * p.dl; oz = tz + nz * p.dl;
        // 6 Dec: the sideways shift is slower than a walker's approach, so the eased spot can still be inside a vehicle's 0.7 m skirt: slide sideways only (no forward step) until clear, else hold
        if (anyV && !vehOk(ox, oz)) { const sl = p.dl - prevDl; ox = p.x + nx * sl; oz = p.z + nz * sl; if (!vehOk(ox, oz)) { p.dl = prevDl; ox = p.x; oz = p.z; chk.vehHolds = (chk.vehHolds || 0) + 1; } } }
      else { p.dl = prevDl; ox = p.x; oz = p.z; }
    }
    out.ok = found;
  }
  // slow: only when another person (not my own group) is ahead on my line and under SLOW_R (1 m): the follower eases off to a stop at STOP_R (0.6 m); never a pulse for a person further away
  let slow = found ? 1 : 0;
  if (found) for (const q of query(ox, oz, SLOW_R + 0.2)) { if (q === p || (p.gid && q.gid === p.gid)) continue; const dx = q.x - ox, dz = q.z - oz, ahead = dx * hx + dz * hz, side = Math.abs(dx * -hz + dz * hx); if (ahead > 0 && ahead < SLOW_R && side < 0.5 && q.group !== -2) slow = Math.min(slow, Math.max(0, (ahead - STOP_R) / (SLOW_R - STOP_R))); }
  p.slow += (slow - p.slow) * Math.min(1, dt * (slow < p.slow ? 10 : 3)); // brakes fast, speeds up gently
  if (!found && !snap) { p.blockT += dt; if (p.blockT > 1.5) { p.turn = true; p.blockT = 0; } } else if (found) p.blockT = Math.max(0, p.blockT - dt);
  out.x = ox; out.z = oz;
  pushOut(out);
  if (!snap && (out.x !== ox || out.z !== oz)) { // ease out of a box (a collider streamed in), 5 cm a frame at most
    const ex = out.x - ox, ez = out.z - oz, el = Math.hypot(ex, ez), mm = Math.min(EASE_STEP, 3 * dt);
    if (el > mm) { out.x = ox + ex / el * mm; out.z = oz + ez / el * mm; }
  }
  if (out.x !== ox || out.z !== oz) p.dl = (out.x - tx) * nx + (out.z - tz) * nz;
  // never step INTO another person: a move that ends under 0.5 m from someone and is closer than where I stand now is refused (hold). People can only ever separate, never merge.
  if (!snap && dt > 0) {
    let refuse = false;
    for (const q of query(out.x, out.z, 0.5)) { if (q === p || q === pl) continue; const dn = Math.hypot(q.x - out.x, q.z - out.z), dold = Math.hypot(q.x - p.x, q.z - p.z); if (dn < 0.5 && dn < dold - 1e-4) { refuse = true; break; } }
    if (refuse) { out.x = p.x; out.z = p.z; p.dl = (out.x - tx) * nx + (out.z - tz) * nz; p.blockT += dt * 0.5; if (p.blockT > 3) { p.turn = true; p.blockT = 0; } chk.refused = (chk.refused || 0) + 1; }
  }
  // 3 Dec: hard cap on how far a walker may move in one frame (2.6 m/s): nothing a person does is ever a jump. snap = deliberate placement (spawn).
  if (!snap && dt > 0) { const mdx = out.x - p.x, mdz = out.z - p.z, md = Math.hypot(mdx, mdz), cap = MAXV * dt; if (md > cap) { out.x = p.x + mdx / md * cap; out.z = p.z + mdz / md * cap; p.dl = (out.x - tx) * nx + (out.z - tz) * nz; chk.capped = (chk.capped || 0) + 1; } }
  // motion: low-passed velocity and real speed (callers drive the walk clip's timeScale from p.spd), yaw faces the motion (max turn rate), holds when (nearly) still
  const faceYaw = p.face !== undefined ? p.face : Math.atan2(hx, hz);
  if (snap || dt <= 0) { p.mvx = 0; p.mvz = 0; p.spd = 0; p.yaw = faceYaw; }
  else {
    const rvx = (out.x - p.x) / dt, rvz = (out.z - p.z) / dt, k = Math.min(1, dt * 6);
    p.mvx += (rvx - p.mvx) * k; p.mvz += (rvz - p.mvz) * k; p.spd += (Math.hypot(rvx, rvz) - p.spd) * k;
    let sp = Math.hypot(p.mvx, p.mvz), tgt = sp > 0.15 ? Math.atan2(p.mvx, p.mvz) : (p.keep ? p.yaw : faceYaw);
    if (p.side && sp > 0.15) tgt = faceYaw; // a stopped walker that is nudged sideways keeps facing the way it faced
    else if (!p.keep && sp > 0.15 && sp < 0.75) { let fd = tgt - faceYaw; while (fd > Math.PI) fd -= 2 * Math.PI; while (fd < -Math.PI) fd += 2 * Math.PI; if (Math.abs(fd) > 1.0) tgt = faceYaw; } // 7 Dec: a slow sidestep or shuffle never turns the body sideways (or round): keep facing the way I was going // 7 Dec: mid-U-turn and nearly still: keep facing where I was facing
    let dy = tgt - p.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
    const mt = (1.4 + 3.6 * Math.max(0, Math.min(1, (sp - 0.15) / 0.65))) * dt; p.yaw += Math.max(-mt, Math.min(mt, dy)); // 7 Dec: the turning rate rises with speed (1.4 rad/s standing, 5 rad/s at a walk): a turn from rest takes 1.5 s and some steps, never a whirl
  }
  out.yaw = p.yaw;
  p.hx = hx; p.hz = hz;
  return out;
}


// ---- walker mesh LOD (3 Dec) ------------------------------------------------------------------------------------------------------------------
// 44 walkers x ~15k triangles = 660k > the 400k cap. Every bys_* model has a ~3.5k triangle twin (public/assets/models/bys_*_lo.glb, tools/make-walker-lo.mjs):
// same node matrix, same skeleton / inverse bind matrices, same clips, same UVs. The twin's GEOMETRY is swapped into the walker's existing SkinnedMesh
// (same skeleton, same material, same mixer), so pose, animation phase and position cannot change: only the triangle soup behind them.
// Full inside LOD_NEAR, lo beyond LOD_FAR (hysteresis). The swap itself happens ONLY when nobody can see it: walker outside the camera frustum, or
// still scaled in/out (sc < 0.5), or on its first frame after a spawn. In view it waits, so there is never a visible pop.
export const LOD_NEAR = 18, LOD_FAR = 22, LOD_TRIS = { full: 15000, lo: 3500 };
/** pure decision: given the current state (m.lo) and the distance, which side do we want? (hysteresis between LOD_NEAR and LOD_FAR) */
export function lodWant(lo, d) { return lo ? !(d < LOD_NEAR) : d > LOD_FAR; }
/** may a swap happen now? only when unseen */
export function lodMayswap(m, inView) { return m.fresh !== false || m.sc < 0.5 || !inView; }
/** one walker, one frame: swaps the skinned mesh's geometry when wanted and allowed. NEVER touches x / z / yaw / animation. Returns true if it swapped. */
export function lodUpdate(m, d, inView) {
  const want = lodWant(!!m.lo, d), fresh = m.fresh !== false; m.fresh = false;
  if (want === !!m.lo || !m.geoLo || !m.skin) return false;
  if (!(fresh || m.sc < 0.5 || !inView)) return false;
  m.lo = want; m.skin.geometry = want ? m.geoLo : m.geoFull; return true;
}
const _lfr = new THREE.Frustum(), _lpm = new THREE.Matrix4(), _lsp = new THREE.Sphere();
/** call once per update with the camera: later inView(x, y, z) tests a 1.3 m sphere round a walker's body against the real frustum (plus a margin for the shadow) */
export function lodFrustum(camera) {
  if (!camera) return () => false;
  camera.updateMatrixWorld(); _lpm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); _lfr.setFromProjectionMatrix(_lpm);
  return (x, y, z) => { _lsp.center.set(x, y + 0.9, z); _lsp.radius = 1.5; return _lfr.intersectsSphere(_lsp); };
}
/** load bys_*_lo.glb and return its SkinnedMesh geometry with the colour-patch attribute (aWom) added by the caller's measure(root). Textures of the twin are never used. */
export async function loadLoGeometry(file, measure) {
  const { fetchModel, getGLTFLoader, assetUrl, exemptModelUrls } = await import('./loaders.js');
  const url = assetUrl(`assets/models/${file}_lo.glb`); exemptModelUrls.add(url);
  const g = await getGLTFLoader().parseAsync(await fetchModel(url), url.slice(0, url.lastIndexOf('/') + 1));
  let mesh = null; g.scene.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; });
  if (!mesh) throw new Error(`${file}_lo has no skinned mesh`);
  g.scene.updateMatrixWorld(true); measure(g.scene);
  for (const mt of [].concat(mesh.material)) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (mt && mt[k]) mt[k].dispose();
  return mesh.geometry;
}

// ---- acceptance counters -----------------------------------------------------------------------------------------------------------------------
export function endFrame() {
  const t0 = performance.now(); frame++; chk.frames = frame; loadVehicles();
  // stale handles: a person nobody has moved for 30 frames belongs to a pool that was dropped or rebuilt (its owner stopped updating it without remove()).
  // It is invisible but would still block others and stand inside colliders that streamed in later: drop it (3 Dec: 37 such ghosts, ~10 insideCollider/frame).
  for (const p of people) if (frame - (p.seen || 0) > 30) { remove(p); chk.staleDropped = (chk.staleDropped || 0) + 1; }
  chk.people = people.size;
  for (const p of people) {
    if (circleHitsAnyBox({ x: p.x, z: p.z }, 0.25, staticBoxesNear(p.x, p.z, 1))) { chk.insideCollider++; chk.last = { id: p.id, g: p.group, x: +p.x.toFixed(1), z: +p.z.toFixed(1), dl: +p.dl.toFixed(2), slow: +p.slow.toFixed(2), blockT: +p.blockT.toFixed(1), ver: colliderStats.builds, boxes: staticBoxesNear(p.x, p.z, 1).filter((b) => circleHitsAnyBox({ x: p.x, z: p.z }, 0.25, [b])).map((b) => [b.minX, b.maxX, b.minZ, b.maxZ, !!b.auto, b.tag || b.name || ''].join(',')).slice(0, 2) }; }
    if (vehs.length && vehHit(p.x, p.z, 0)) chk.vehicleOverlaps++;
    for (const q of query(p.x, p.z, 0.5)) if (q !== p && q !== pl && q.id > p.id && Math.hypot(q.x - p.x, q.z - p.z) < 0.5) chk.pairsUnder05++;
  }
  const ms = stepMs + performance.now() - t0; stepMs = 0; msSum += ms; chk.avgMs = +(msSum / frame).toFixed(3); if (ms > chk.maxMs) chk.maxMs = +ms.toFixed(3);
}

// ---- for other systems ------------------------------------------------------------------------------------------------------------------------------
const _obs = [];
/** every registered person as a traffic obstacle { id, x, z, r } (reused array): roaming vehicles brake for and pass round them */
export function obstacles() { _obs.length = 0; for (const p of people) _obs.push({ id: p.id, x: p.x, z: p.z, r: 0.3 }); return _obs; }
/** small solid boxes round every OTHER person near (x, z) (and the player), for the scripted NPC walkers' collision resolver (src/npcRoutines.js) */
export function personBoxes(self, x, z, r = 3) {
  const res = []; for (const q of query(x, z, r)) if (q !== self) res.push({ minX: q.x - 0.22, maxX: q.x + 0.22, minZ: q.z - 0.22, maxZ: q.z + 0.22, crowd: true });
  return res;
}

// =====================================================================================================================================================
// ---- WALKING GROUPS (3 Dec, art director: "people merge, speed rises and falls, drift, vanish and reappear, walk backward, empty streets").
// ONE movement engine for the women, men and kids bystanders (their files only own looks, clips and accessories). What it guarantees:
//  - one FIXED path normal (increasing arc length) for everyone; a reversal never moves anyone (only the sign of walker-left dl flips), group members keep their order;
//  - a signed group velocity that ACCELERATES (1.6 m/s2) to a constant walking speed, stops / turns round by slowing, stands, turning in place, then accelerating; never a jump in speed;
//  - spawn candidates sampled on EVERY walkable road (galis and narrow lanes included) 46..95 m from the player, anchored near places 60% of the time; in view only beyond 70 m (scale in);
//  - despawn unseen, or past 115 m in view (scale out).
// =====================================================================================================================================================
export const WALK = { SPAWN_MIN: 46, SPAWN_MAX: 95, VIEW_MIN: 70, DESPAWN: 115, FADE: 1.2, ANCHOR_P: 0.6, ANCHOR_R: 55 };
const WALK_KINDS = new Set(['highway', 'road', 'lane', 'back']);
/** every road a person may walk: highway, roads, lanes AND the back galis (the old builder dropped everything under 3.5 m wide); [{ id, w, pts, cum, len }] */
export function buildWalkPaths(roads = getRoads()) {
  const out = [];
  for (const r of roads) {
    if (!WALK_KINDS.has(r.kind) || (r.width || 4) < 2.5 || r.pts.length < 2) continue;
    const pts = fillet(r.pts, 6), cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    if (cum[cum.length - 1] < 14) continue;
    out.push({ id: r.id, w: r.width || 4, pts, cum, len: cum[cum.length - 1] });
  }
  return out;
}
/** round every polyline corner (quadratic curve, radius about R, never more than 45% of a neighbouring segment): a walker 2-3 m off the centreline on the INSIDE of a sharp corner
 *  otherwise crawls (or goes backward) while the path parameter races on, which was one source of speed pulses */
function fillet(pts, R) {
  const o = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    if (l1 < 0.01 || l2 < 0.01) { o.push(b); continue; }
    const u1 = [(a[0] - b[0]) / l1, (a[1] - b[1]) / l1], u2 = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2], cosT = Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1])), th = Math.acos(cosT);
    if (th > Math.PI - 0.17) { o.push(b); continue; } // nearly straight
    const t = Math.min(R / Math.tan(th / 2), 0.45 * l1, 0.45 * l2), p0 = [b[0] + u1[0] * t, b[1] + u1[1] * t], p2 = [b[0] + u2[0] * t, b[1] + u2[1] * t];
    for (let k = 0; k <= 6; k++) { const q = k / 6, w0 = (1 - q) * (1 - q), w1 = 2 * q * (1 - q), w2 = q * q; o.push([w0 * p0[0] + w1 * b[0] + w2 * p2[0], w0 * p0[1] + w1 * b[1] + w2 * p2[1]]); }
  }
  o.push(pts[pts.length - 1]); return o;
}
/** flat index of a sample every `step` m along every path, for cheap "which road points lie 46..95 m from the player" queries */
export function sampleIndex(paths, step = 8) { // 7 Dec (Q7b): paths under 30 m are skipped (a walker there would turn back inside 15 m)
  const ix = { path: [], s: [], x: [], z: [], n: 0 };
  for (const p of paths) if (p.len >= MIN_ROUTE * 2) for (let s = 3; s <= p.len - 3; s += step) { const c = pointAt(p, s); ix.path.push(p); ix.s.push(s); ix.x.push(c.x); ix.z.push(c.z); ix.n++; }
  return ix;
}
const rr = (r, a) => a[0] + (a[1] - a[0]) * r();
export const MIN_ROUTE = 15; // 7 Dec (Q7a/b): least travel between two turns of one walker, metres
const DEFG = { lagGap: 0, lagAlt: 0, accel: 1.6, speed: [0.95, 1.2], turnAt: 25, keepAway: 16, resume: 18, firstStop: [10, 25], stopEvery: [15, 40], stopDur: [3, 10], endPause: [2, 4], run: null, pauseR: 0, radius: 2.5, label: 'person' };
/**
 * members: [{ cw (crowd.person), sideOff (m, + = toward the road edge side) }]; cfg: see DEFG (+ run: { every: [a, b], dur: [a, b], v }, anchors: [{x, z}], type: 0 turns away from the player | 1 yields).
 * The walking engine fills m.sc (scale 0..1, fade in / out), m.cw.spd (real m/s), g.moving, g.running.
 */
export function makeGroup(members, cfg) {
  const c = { ...DEFG, ...cfg }, gid = nextId++;
  members.forEach((m, k) => { m.lag = k * c.lagGap + (k % 2) * c.lagAlt; m.sc = 1; m.cw.gid = gid; });
  return { gid, members, cfg: c, type: c.type || 0, lagMax: Math.max(...members.map((m) => m.lag)), maxSide: Math.max(0, ...members.map((m) => m.sideOff || 0)), on: false, cool: c.cool || 0, sideV: 1, u: null, sinceTurn: 0, blockedAcc: 0, heroT: 0, heroHold: false, ok: true, frozenT: 0, turns: 0, path: null, s: 0, dir: 1, vel: 0, speed: 1, side: 1, offset: 1, step: 0, stopT: 0, nextStop: 10, yielded: false, turned: false, hold: false, turnT: 0, run: 0, runCool: 6, leaving: false, fadeIn: false, moving: false, running: false };
}
function groupRemove(g) { for (const m of g.members) { remove(m.cw); m.sc = 0; m.fresh = true; } g.on = false; g.vel = 0; g.leaving = false; }
/** 7 Dec (Q7a/b): a reversal is a wide U-TURN ARC, never a spin in place. The velocity ramps from +v through 0 to -v slowly (a_u = 2v / T, T = the time to sweep across the road at 0.9 m/s sideways, at least 1.8 s),
 *  and the lateral offset sweeps from one side of the road to the other as a smooth function of that same velocity ramp, so the motion direction rotates through 180 degrees while the walker keeps moving
 *  (speed never under about 0.9 m/s). A reversal moves NOBODY at the instant: the fixed normal stays, only walker-left dl flips sign. */
function reverse(g, force) {
  if (g.u) return;
  if (!force && heroNear(g, 28)) return; // 7 Dec (Q7c): never start a U-turn across the road while the hero is walking up (the walker waits at the verge until he is past)
  const w = (g.offset + g.step) * 2, T = Math.max(1.8, w / 0.9), v0 = g.vel, s0 = g.sideV;
  g.dir = -g.dir; g.side = -g.side; g.turnT = 0; g.run = 0; g.turns++; g.sinceTurn = 0; g.blockedAcc = 0;
  g.u = { v0, s0, T, t: 0 }; for (const m of g.members) m.cw.dl = -m.cw.dl;
}
const heroNear = (g, R) => { if (!HERO.ok || !HERO.moving) return false; for (const m of g.members) { const dx = m.x - HERO.px, dz = m.z - HERO.pz; if (dx * dx + dz * dz < R * R) return true; } return false; };
const smooth01 = (u) => u * u * (3 - 2 * u);
/** may this reversal happen? mandatory ones (path end, no-go area) always; voluntary / obstruction ones only after 15 m of travel since the last turn */
const mayTurn = (g) => g.sinceTurn >= MIN_ROUTE;
const _sp = { x: 0, z: 0, off: 0, fx: 0, fz: 1 }, _ra = { x: 0, z: 0 }, _rb = { x: 0, z: 0 };
function rawSpot(p, s, off, o) { const c = pointAt(p, s), b = pointAt(p, Math.min(p.len, s + 1.5)), q = pointAt(p, Math.max(0, s - 1.5)); let fx = b.x - q.x, fz = b.z - q.z; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; o.x = c.x + fz * off; o.z = c.z - fx * off; o.fx = fx; o.fz = fz; return o; }
/** the walker's real spot at path parameter s and nominal lateral offset off (+ = n, the left of increasing s). On the INSIDE of a tight bend the offset curve compresses (a cusp made walkers crawl, jump or go
 *  backward): measure the real spot-per-path-metre ratio at the full offset; below 0.5 shrink the offset until it is 0.5 (curvature k = (1 - ratio) / off, offset = 0.5 / k). Result in the reused object
 *  { x, z, off, fx, fz } (fx, fz: unit forward of increasing s). */
function spotAt(p, s, off) {
  const s0 = Math.max(0, s - 0.75), s1 = Math.min(p.len, s + 0.75), a = rawSpot(p, s0, off, _ra), b = rawSpot(p, s1, off, _rb), ds = s1 - s0;
  const rho = ds > 0.3 ? Math.hypot(b.x - a.x, b.z - a.z) / ds : 1;
  let o = off; if (rho < 0.5) { const k = (1 - rho) / Math.abs(off); o = Math.sign(off) * Math.min(Math.abs(off), 0.5 / Math.max(k, 1e-3)); }
  rawSpot(p, s, o, _sp); _sp.off = o; return _sp;
}
/** how many metres a walker's real spot moves per metre of path parameter (1 on a straight, < 1 on the inside of a bend, > 1 on the outside): each walker advances by v*dt / this, so REAL speed stays constant on bends */
function arcRatio(p, s, off) {
  const s0 = Math.max(0, s - 0.5), s1 = Math.min(p.len, s + 0.5), a = spotAt(p, s0, off), ax = a.x, az = a.z, b = spotAt(p, s1, off), ds = s1 - s0;
  return ds > 0.5 ? Math.max(0.3, Math.min(3, Math.hypot(b.x - ax, b.z - az) / ds)) : 1;
}
const _cand = [];
function spawnGroup(g, pl, env, ix) {
  const c = g.cfg, r = env.rnd || Math.random, anch = c.anchors && c.anchors.length ? c.anchors[Math.floor(r() * c.anchors.length)] : null, W = WALK, pick = [];
  _cand.length = 0;
  for (let i = 0; i < ix.n; i++) {
    const dx = ix.x[i] - pl.x, dz = ix.z[i] - pl.z, d2 = dx * dx + dz * dz; if (d2 < W.SPAWN_MIN * W.SPAWN_MIN || d2 > W.SPAWN_MAX * W.SPAWN_MAX) continue;
    if (ix.s[i] < g.lagMax + 2 || ix.s[i] > ix.path[i].len - 2) continue;
    if (HERO.moving && d2 < 75 * 75 && (dx * HERO.hx + dz * HERO.hz) / Math.sqrt(d2) > 0.94) continue; // 7 Dec (Q7c): nobody appears in the hero's front arc (+-20 degrees) within 75 m
    if (c.avoid && c.avoid(ix.x[i], ix.z[i])) continue; // 4 Dec: kids never spawn near the railway (cfg.avoid = src/kidSafety.js nearRailway)
    _cand.push(i);
  }
  if (!_cand.length) return false;
  const useAnch = anch && r() < W.ANCHOR_P;
  for (const i of _cand) if (!useAnch || Math.hypot(ix.x[i] - anch.x, ix.z[i] - anch.z) < W.ANCHOR_R) pick.push(i);
  const list = pick.length ? pick : _cand;
  for (let tries = 0; tries < 6; tries++) {
    const i = list[Math.floor(r() * list.length) % list.length], x = ix.x[i], z = ix.z[i], d = Math.hypot(x - pl.x, z - pl.z);
    const unseen = env.canSwap({ x, y: env.groundAt(x, z), z }, c.radius);
    if (!unseen && d < W.VIEW_MIN + 6) continue; // never pop in view closer than 70 m
    g.path = ix.path[i]; g.s = ix.s[i]; g.dir = r() < 0.5 ? 1 : -1; if (g.dir > 0 ? g.path.len - g.s < MIN_ROUTE + 2 : g.s < MIN_ROUTE + 2) g.dir = -g.dir; /* 7 Dec: the first leg is at least 15 m */ g.side = r() < 0.5 ? 1 : -1; g.sideV = g.side; g.u = null; g.sinceTurn = 0; g.blockedAcc = 0; g.heroT = 0; g.heroHold = false; g.speed = rr(r, c.speed); g.vel = g.dir * g.speed;
    g.stopT = 0; g.nextStop = rr(r, c.firstStop); g.run = 0; g.runCool = c.run ? rr(r, c.run.every) * 0.5 : 0; g.yielded = false; g.turned = false; g.hold = false; g.step = 0;
    g.offset = g.path.w / 2 + 0.6; g.anchor = useAnch ? anch : (c.anchors && c.anchors[0]) || null;
    g.fadeIn = !unseen; g.leaving = false; g.on = true;
    for (const m of g.members) { m.s = g.s - m.lag; m.cw.dl = 0; m.cw.slow = 1; m.cw.turn = false; m.cw.blockT = 0; m.cw.on && remove(m.cw); m.sc = g.fadeIn ? 0.02 : 1; }
    if (place(g, 0, true) && g.members.every((m) => { const dm = Math.hypot(m.x - pl.x, m.z - pl.z); return dm >= W.VIEW_MIN || env.canSwap({ x: m.x, y: env.groundAt(m.x, m.z), z: m.z }, c.radius); })) return true; // every member, not just the sample point, must be unseen or beyond 70 m
    groupRemove(g);
  }
  return false;
}
/** put every member on its spot (crowd.step does the clearance); returns false if any member found no clear spot */
function place(g, dt, snap) {
  let allOk = true; const p = g.path, dir = g.dir;
  g.members.forEach((m) => {
    const s = Math.max(0, Math.min(p.len, m.s)), offN = (g.offset + g.step) * g.sideV + (m.sideOff || 0) * g.sideV, sp = spotAt(p, s, offN), fx = sp.fx, fz = sp.fz, offW = sp.off, ix = sp.x, iz = sp.z; // FIXED forward (increasing s), never flips with the walking direction
    const hx = fx * dir, hz = fz * dir, nx = fz * dir, nz = -fx * dir; // walker's left normal (India: shift left first), pathOff in the same frame
    m.cw.keep = !!g.u; m.cw.side = !g.u && Math.abs(g.vel) < 0.4; m.cw.face = Math.atan2(hx, hz); m.cw.still = Math.abs(g.vel) < 0.1 && g.hold === false;
    if (g.chat && g.members.length > 1) { const dx = g.cx - m.x, dz = g.cz - m.z; if (dx * dx + dz * dz > 0.09) { const f0 = m.cw.face; let dd = Math.atan2(dx, dz) - f0; while (dd > Math.PI) dd -= 2 * Math.PI; while (dd < -Math.PI) dd += 2 * Math.PI; m.cw.face = f0 + Math.max(-1.0, Math.min(1.0, dd)); } } // never more than 75 degrees off the way they were walking: a turn toward each other, not a spin // 7 Dec: a standing chat group faces each other (toward the group's centre)
    if (!m.cw.on) register(m.cw, ix, iz);
    const r = step(m.cw, ix, iz, nx, nz, offW * dir, p.w / 2, hx, hz, dt, snap); update(m.cw, r.x, r.z); if (!r.ok) allOk = false;
    m.x = r.x; m.z = r.z; m.yaw = r.yaw;
  });
  return allOk;
}
// ---- HERO CORRIDOR (7 Dec, art director Q7c: "people repeatedly come in front of the hero and obstruct him") -----------------------------------------------------
// The corridor is the strip HC.HALF either side of his heading, from 0.2 m to HC.AHEAD m in front (longer when he is fast). A walker who is in it, or will be within 0.7 / 1.4 s at his
// own velocity, makes its group stop at the verge (target speed 0, the lateral step pushes it outward) and stay stopped for HC.LOCK s or until the hero is past (a < -1.2). Nobody is
// ever frozen into the hero: the hero is never moved by this, only the walkers wait. A stationary hero has no corridor (walkers go round him as before).
const HC = { HALF: 1.3, LOCK: 8, NEAR: 20 };
/** hero corridor test for any other mover (scripted NPCs): true when (x, z) moving at (vx, vz) is, or within 1.4 s will be, in the strip ahead of the moving hero. dt = frame time (hero speed per second). */
export function heroThreatAt(x, z, vx, vz, dt) {
  if (!HERO.ok || !HERO.moving) return false;
  const hv = Math.min(8, HERO.speed / Math.max(dt, 1e-3)), ahead = Math.max(6, Math.min(14, hv * 1.6 + 2.5)), dx = x - HERO.px, dz = z - HERO.pz; if (dx * dx + dz * dz > 400) return false;
  const a = dx * HERO.hx + dz * HERO.hz, l = -dx * HERO.hz + dz * HERO.hx, wa = vx * HERO.hx + vz * HERO.hz, wl = -vx * HERO.hz + vz * HERO.hx;
  for (const t of [0, 0.7, 1.4]) { const ra = a + (wa - hv) * t, rl = l + wl * t; if (ra > 0.2 && ra < ahead && Math.abs(rl) < HC.HALF) return true; }
  return false;
}
export const heroCount = { holds: 0 };
function heroWatch(g, dt) {
  if (!HERO.ok || !HERO.moving) { if (g.heroHold) { g.heroHold = false; g.heroT = 0; } return false; }
  const hv = Math.min(8, HERO.speed / Math.max(dt, 1e-3)), ahead = Math.max(6, Math.min(14, hv * 1.6 + 2.5));
  let threat = false, passed = true, near = false;
  for (const m of g.members) {
    const dx = m.x - HERO.px, dz = m.z - HERO.pz, d2 = dx * dx + dz * dz; if (d2 > HC.NEAR * HC.NEAR) continue; near = true;
    const a = dx * HERO.hx + dz * HERO.hz, l = -dx * HERO.hz + dz * HERO.hx; if (a > -1.2) passed = false;
    const vx = m.cw.mvx || 0, vz = m.cw.mvz || 0, wa = vx * HERO.hx + vz * HERO.hz, wl = -vx * HERO.hz + vz * HERO.hx;
    for (const t of [0, 0.7, 1.4]) { const ra = a + (wa - hv) * t, rl = l + wl * t; if (ra > 0.2 && ra < ahead && Math.abs(rl) < HC.HALF) { threat = true; break; } }
    if (threat) break;
  }
  if (!near) { g.heroHold = false; g.heroT = 0; return false; }
  if (threat) { if (!g.heroHold) heroCount.holds++; g.heroHold = true; g.heroT = HC.LOCK; }
  else if (g.heroHold) { g.heroT -= dt; if (passed || g.heroT <= 0) { g.heroHold = false; g.heroT = 0; } }
  return g.heroHold || (!passed);
}
/**
 * One frame for one group. env = { canSwap(pos, r), notePop(label, pos, r), groundAt(x, z), rnd? }; ix = sampleIndex(); pl = player {x, z}.
 * Returns true while the group is on the road (callers then read g.members[k].x / z / yaw / sc, cw.spd, g.moving, g.running).
 */
export function groupUpdate(g, dt, pl, env, ix) {
  dt = Math.min(dt, 0.1); const c = g.cfg, r = env.rnd || Math.random, W = WALK;
  if (!g.on) { g.cool -= dt; if (g.cool > 0) return false; if (!spawnGroup(g, pl, env, ix)) { g.cool = 1.5; return false; } }
  const p0 = pointAt(g.path, g.s), d = Math.hypot(p0.x - pl.x, p0.z - pl.z);
  // despawn: unseen -> at once; in view -> shrink away, only beyond 115 m
  if (d > W.DESPAWN && !g.leaving) { const pos = { x: p0.x, y: env.groundAt(p0.x, p0.z), z: p0.z }; if (env.canSwap(pos, c.radius)) { env.notePop(c.label, pos, c.radius); groupRemove(g); g.cool = 1 + r() * 3; return false; } g.leaving = true; }
  else if (g.leaving && d < W.DESPAWN - 15) g.leaving = false;
  const fade = dt / W.FADE; for (const m of g.members) m.sc = g.leaving ? Math.max(0, m.sc - fade) : Math.min(1, m.sc + fade);
  if (g.leaving && g.members.every((m) => m.sc <= 0.001)) { groupRemove(g); g.cool = 1 + r() * 3; return false; }
  // who yields / turns away (from the player)
  if (g.type === 0) {
    if (d < c.turnAt && !g.turned) { g.turned = true; const b = pointAt(g.path, g.s + g.dir), ax = b.x - p0.x, az = b.z - p0.z; if (ax * (pl.x - p0.x) + az * (pl.z - p0.z) > 0 && mayTurn(g)) reverse(g); } else if (d > c.turnAt + 6) g.turned = false;
  } else if (d < c.keepAway) g.yielded = true; else if (d > c.resume) g.yielded = false;
  if (c.avoid && !g.u && !g.leaving) { // 4 Dec: a group about to walk into a no-go area (the railway for kids) turns round 8 m before it, like at a road end
    const ah = pointAt(g.path, Math.max(0, Math.min(g.path.len, g.s + g.dir * 8))); if (c.avoid(ah.x, ah.z) || c.avoid(p0.x, p0.z)) { reverse(g, true); g.stopT = 0; }
  }
  // 7 Dec (Q7c): keep out of the hero's corridor (see heroWatch); a group in the front arc steps to the verge a little further
  const hz = heroWatch(g, dt);
  { const want = g.yielded ? 0.8 : hz ? 1.0 : 0, dd = want - g.step, mx = 0.5 * dt; g.step += Math.max(-mx, Math.min(mx, dd)); } // 7 Dec: the sidestep to the verge is a 0.5 m/s drift, never a shove
  let cs = 1; for (const m of g.members) cs = Math.min(cs, m.cw.slow);
  if (g.members.some((m) => m.cw.turn)) { // blocked for a while: turn back only after 15 m of travel since the last turn, or after being stuck 12 s (a collider streamed in on the route); otherwise keep waiting
    for (const m of g.members) m.cw.turn = false; g.blockedAcc += 1.5; if (mayTurn(g) || g.blockedAcc > 12) reverse(g);
  } else if (g.blockedAcc > 0 && cs > 0.5) g.blockedAcc = Math.max(0, g.blockedAcc - dt);
  // target velocity
  let target = 0;
  if (g.u) { target = g.dir * g.speed * Math.min(1, Math.max(0.5, cs)); g.stopT = 0; } // a U-turn arc in progress: the velocity ramp below IS the turn (never stops dead, never a spin)
  else if (g.heroHold) { g.run = 0; }
  else if (g.yielded) { g.run = 0; }
  else if (g.stopT > 0) g.stopT -= dt;
  else {
    if (c.run) { if (g.run > 0) g.run -= dt; else { g.runCool -= dt; if (g.runCool <= 0) { g.run = rr(r, c.run.dur); g.runCool = rr(r, c.run.every); } } }
    target = g.dir * (g.run > 0 ? c.run.v : g.speed) * Math.min(1, cs); g.nextStop -= dt;
    const atAnchor = c.pauseR > 0 && g.anchor && Math.hypot(p0.x - g.anchor.x, p0.z - g.anchor.z) < c.pauseR;
    if (g.nextStop <= 0 && g.run <= 0) { g.stopT = atAnchor ? 8 + r() * 10 : rr(r, c.stopDur); g.nextStop = rr(r, c.stopEvery); }
    else if (atAnchor && g.nextStop < 4 && g.run <= 0) { g.stopT = 8 + r() * 10; g.nextStop = rr(r, c.stopEvery); }
  }
  if (g.u && !g.ok && g.frozenT < 6) { g.frozenT += dt; g.ok = place(g, dt, false); g.moving = false; g.running = false; return true; } else g.frozenT = 0; // the hero is about to walk into this arc: stand still where I am until he is past (the arc resumes, nothing jumps)
  let ma = (Math.abs(target) < Math.abs(g.vel) ? c.accel * 1.8 : c.accel) * dt;
  if (g.u) { const U = g.u; ma = Math.max(0.2, Math.abs(target - U.v0) / U.T) * dt * (g.heroHold ? 2.5 : 1); } // the hero is about to walk into the arc: finish it quickly
  const dv = target - g.vel; g.vel += Math.max(-ma, Math.min(ma, dv));
  if (g.u) { const U = g.u, den = target - U.v0; U.t += dt; const k = Math.abs(den) > 0.2 ? Math.max(0, Math.min(1, (g.vel - U.v0) / den)) : 1; g.sideV = U.s0 + (g.side - U.s0) * smooth01(k); if (k >= 0.995 || U.t > U.T * 2.5) { g.u = null; g.sideV = g.side; } }
  else g.sideV = g.side;
  { let dsum = 0; for (const m of g.members) dsum = Math.max(dsum, Math.abs(g.vel) * dt); g.sinceTurn += dsum; }
  { const ctr = g.members.length > 1 && !g.u && g.stopT > 0 && Math.abs(g.vel) < 0.1; g.chat = ctr; if (ctr) { let cx = 0, cz = 0; for (const m of g.members) { cx += m.x; cz += m.z; } g.cx = cx / g.members.length; g.cz = cz / g.members.length; } }
  let mn = 1e9, mx = -1e9;
  for (const m of g.members) { // each walker keeps the REAL speed on bends: advance the path parameter, measure where the real spot went, rescale (2 passes)
    const off = (g.offset + g.step) * g.sideV + (m.sideOff || 0) * g.sideV, want = Math.abs(g.vel) * dt;
    if (want > 1e-6) {
      const a = spotAt(g.path, m.s, off), ax = a.x, az = a.z; let ds = want / arcRatio(g.path, m.s, off);
      for (let it = 0; it < 2; it++) { const b = spotAt(g.path, Math.max(0, Math.min(g.path.len, m.s + Math.sign(g.vel) * ds)), off), dd = Math.hypot(b.x - ax, b.z - az); if (dd > 1e-5) ds *= Math.max(0.3, Math.min(3, want / dd)); }
      m.s += Math.sign(g.vel) * ds;
    }
    if (m.s < mn) mn = m.s; if (m.s > mx) mx = m.s;
  }
  const hi = g.path.len;
  if (!g.u) { const brake = Math.abs(g.vel) * Math.max(1.8, (g.offset + g.step) * 2 / 0.9) / 4 + 0.8; if ((g.dir > 0 && mx >= hi - brake) || (g.dir < 0 && mn <= brake)) reverse(g); } // 7 Dec: the arc starts early enough to finish before the road ends
  for (const m of g.members) { if (m.s < 0) { m.s = 0; g.vel = Math.max(0, g.vel); } else if (m.s > hi) { m.s = hi; g.vel = Math.min(0, g.vel); } }
  g.s = g.members[0].s;
  g.ok = place(g, dt, false);
  g.moving = Math.abs(g.vel) > 0.2; g.running = g.run > 0 && Math.abs(g.vel) > 1.6;
  return true;
}
export const __spot = spotAt;
