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

const CELL = 4, R = 0.35, MIN_GAP = 0.6, VEH_NEAR = 15, STATIC_R = 0.4;
const LAT = [0, 0.3, 0.6, 0.9, 1.3, 1.8, 2.5, 3.5];
const grid = new Map(), people = new Set();
const key = (cx, cz) => cx * 73856093 ^ cz * 19349663;
const chk = (typeof window !== 'undefined') ? (window.__crowdCheck = window.__crowdCheck || { insideCollider: 0, pairsUnder05: 0, vehicleOverlaps: 0, frames: 0, avgMs: 0, maxMs: 0, people: 0 }) : { insideCollider: 0, pairsUnder05: 0, vehicleOverlaps: 0, frames: 0, avgMs: 0, maxMs: 0, people: 0 };
let frame = 0, nextId = 1, msSum = 0, stepMs = 0, vehs = [], vehStamp = -1, pl = null;

/** a person handle: x, z (current), vx, vz, dl (lateral shift), slow (0..1 speed factor), turn (reverse request) */
export function person(group) { return { id: nextId++, group: group || 0, x: 0, z: 0, hx: 0, hz: 0, dl: 0, slow: 1, turn: false, blockT: 0, on: false, cell: null, yaw: 0 }; }
function cellOf(x, z) { return key(Math.floor(x / CELL), Math.floor(z / CELL)); }
export function register(p, x, z) { p.seen = frame; p.x = x; p.z = z; p.on = true; people.add(p); const k = cellOf(x, z); p.cell = k; let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(p); }
export function update(p, x, z) {
  p.seen = frame; p.x = x; p.z = z; const k = cellOf(x, z); if (k === p.cell) return;
  const o = grid.get(p.cell); if (o) { const i = o.indexOf(p); if (i >= 0) o.splice(i, 1); }
  let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(p); p.cell = k;
}
export function remove(p) { if (!p.on) return; p.on = false; people.delete(p); const o = grid.get(p.cell); if (o) { const i = o.indexOf(p); if (i >= 0) o.splice(i, 1); } p.cell = null; p.blockT = 0; p.turn = false; }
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
export function setPlayer(x, z) { if (x === undefined) { pl = null; return; } plH.x = x; plH.z = z; pl = plH; }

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
function vehHit(x, z, margin) { for (const v of vehs) { const dx = x - v.x, dz = z - v.z; if (dx * dx + dz * dz > 100) continue; const lx = dx * v.c - dz * v.s, lz = dx * v.s + dz * v.c; if (Math.abs(lx) < v.hw + margin && Math.abs(lz) < v.hl + margin) return true; } return false; }
function vehNear(x, z) { for (const v of vehs) { const dx = x - v.x, dz = z - v.z; if (dx * dx + dz * dz < VEH_NEAR * VEH_NEAR) return true; } return false; }

// ---- the step ---------------------------------------------------------------------------------------------------------------------------------
function peopleClear(p, x, z, gap) { for (const q of query(x, z, gap)) if (q !== p) return false; return true; }
function ok(p, x, z, lat, roadHalf, vnear) {
  if (!staticClear(x, z)) return false;
  if (vehs.length && vehHit(x, z, 0.7)) return false;
  if (vnear && Math.abs(lat) < roadHalf + 0.2) return false;
  return true;
}
const out = { x: 0, z: 0, yaw: 0, ok: true };
/**
 * p: person; (tx, tz) ideal spot; (nx, nz) unit left normal of the path forward direction at that spot; pathOff: signed lateral offset of the ideal spot from the
 * centreline along n; roadHalf: half road width; (hx, hz) unit walking direction. Returns out {x, z, yaw, ok}; ok=false when nothing was clear (held / spawn rejected).
 */
export function step(p, tx, tz, nx, nz, pathOff, roadHalf, hx, hz, dt, snap) {
  const t0 = performance.now(); stepMs -= 0; const r = step0(p, tx, tz, nx, nz, pathOff, roadHalf, hx, hz, dt, snap); stepMs += performance.now() - t0; return r;
}
function step0(p, tx, tz, nx, nz, pathOff, roadHalf, hx, hz, dt, snap) {
  loadVehicles();
  const vnear = vehs.length > 0 && vehNear(tx, tz);
  // candidate order: nearest to the ideal spot, the walker's LEFT first on ties (walker's left = n * sign(walking dir . path fwd) ; the caller passes n already for the walker)
  let best = null, bestDl = 0, wantDl = p.dl;
  const tryDl = (dl) => {
    const x = tx + nx * dl, z = tz + nz * dl; if (!ok(p, x, z, pathOff + dl, roadHalf, vnear)) return false;
    const nb = query(x, z, MIN_GAP); for (const q of nb) if (q !== p && Math.hypot(q.x - x, q.z - z) < MIN_GAP) return false;
    best = { x, z }; bestDl = dl; return true;
  };
  // hysteresis: keep the current shift if it is still clear AND nobody is within 1.4 m on the ideal spot (so we relax back after passing)
  const crowded = query(tx, tz, 1.4).some((q) => q !== p);
  let found = false;
  if (!crowded && tryDl(0)) found = true;
  else for (const m of LAT) { if (m === 0 && !crowded) continue; if (tryDl(m)) { found = true; break; } if (m && tryDl(-m)) { found = true; break; } if (m === 0 && tryDl(0)) { found = true; break; } }
  wantDl = found ? bestDl : p.dl;
  let fx, fz, ox, oz;
  if (snap) { p.dl = wantDl; ox = tx + nx * p.dl; oz = tz + nz * p.dl; out.ok = found; }
  else {
    const prevDl = p.dl; p.dl += (wantDl - p.dl) * Math.min(1, dt * 3);
    ox = tx + nx * p.dl; oz = tz + nz * p.dl;
    // final guard on the SMOOTHED spot: hard clear (no overlap with any collider, vehicle, person under 0.5 m); else go straight to the chosen clear spot, else hold
    if (!ok(p, ox, oz, pathOff + p.dl, roadHalf, vnear) || !peopleClear(p, ox, oz, 0.5)) {
      if (found) { p.dl = wantDl; ox = best.x; oz = best.z; } else { p.dl = prevDl; ox = p.x; oz = p.z; }
    }
    out.ok = found;
  }
  // slow: a person ahead (same direction, on my line) within 1.1 m -> the follower slows; nothing clear -> stop
  let slow = found ? 1 : 0;
  if (found) for (const q of query(ox, oz, 1.2)) { if (q === p) continue; const dx = q.x - ox, dz = q.z - oz, ahead = dx * hx + dz * hz, side = Math.abs(dx * -hz + dz * hx); if (ahead > 0 && ahead < 1.2 && side < 0.55 && q.group !== -2) { slow = Math.min(slow, 0.35 + 0.5 * (ahead / 1.2)); } }
  p.slow += (slow - p.slow) * Math.min(1, dt * 5);
  if (!found && !snap) { p.blockT += dt; if (p.blockT > 1.5) { p.turn = true; p.blockT = 0; } } else if (found) p.blockT = Math.max(0, p.blockT - dt);
  // yaw: path direction blended with the sideways movement
  const lv = dt > 0 ? Math.max(-1.2, Math.min(1.2, (ox - p.x) * nx + (oz - p.z) * nz) / dt) : 0;
  out.yaw = Math.atan2(hx + nx * lv * 0.6, hz + nz * lv * 0.6);
  out.x = ox; out.z = oz; pushOut(out); if (out.x !== ox || out.z !== oz) { p.dl = (out.x - tx) * nx + (out.z - tz) * nz; }
  p.hx = hx; p.hz = hz;
  return out;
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
