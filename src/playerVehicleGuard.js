/**
 * Player-driven vehicles vs raised ground, walls and people (lane L5, 5 Dec 2026, art director: no accidents, no climbing the
 * chowk island / shop otlas / steps, no crossing walls). Pure JS, no three.js, no browser: tools/player-vehicle-check.mjs tests it.
 *
 *   zoneBoxes(x, z, r, stepLimit, out?)   noVehicle zones near the body as AXIS-ALIGNED boxes {minX,maxX,minZ,maxZ}, the shape every
 *                                         resolver in src/collision.js takes as extra boxes. Circle = 7 strips covering it; an oriented
 *                                         otla = slices along its long side (exact at ry 0/90 deg, a few cm loose at the 5 deg map turn).
 *                                         A zone the body centre is already inside is skipped (noVehicle rule): a parked cycle never locks.
 *   riseBlocked(y0, y1, horiz, stepLimit, x, z)  true if moving from ground height y0 to y1 over `horiz` m is a STEP the class cannot
 *                                         climb: rise > stepLimit, steeper than 45 deg, onto raised ground (y1 > 0.05), not in a ramp.
 *                                         Climbing out of a pond / johad dip (y1 <= 0) and gentle slopes are never blocked.
 *   softCap(x, z, fx, fz, noseL, halfW, speed, out?)  people / animals / pets ahead within SOFT.GAP m of the nose -> { cap, ring }
 *                                         cap = SOFT.SPEED when one is ahead (else Infinity); never a wall, never a stop.
 */
import { vehicleBlockers, RAMPS } from './noVehicle.js';
import * as agents from './agents.js';

export const SOFT = { GAP: 1.2, SPEED: 1.5, SIDE: 0.5 };
const STRIPS = 7;

export function zoneBoxes(x, z, r, stepLimit, out = []) {
  out.length = 0;
  for (const zn of vehicleBlockers(x, z, r, stepLimit)) {
    if (zn.kind === 'circle') {
      const R = zn.r, h = (2 * R) / STRIPS;
      for (let i = 0; i < STRIPS; i++) {
        const z0 = zn.z - R + i * h, z1 = z0 + h;
        const nearDz = z0 <= zn.z && z1 >= zn.z ? 0 : Math.min(Math.abs(z0 - zn.z), Math.abs(z1 - zn.z));
        const half = Math.sqrt(Math.max(0, R * R - nearDz * nearDz));
        out.push({ minX: zn.x - half, maxX: zn.x + half, minZ: z0, maxZ: z1 });
      }
    } else {
      // local x = (cos ry, -sin ry), local z = (sin ry, cos ry); w along local x, d along local z
      const s = Math.sin(zn.ry), c = Math.cos(zn.ry), alongX = zn.w >= zn.d;
      const long = alongX ? zn.w : zn.d, short = Math.max(0.05, alongX ? zn.d : zn.w);
      const n = Math.min(12, Math.max(1, Math.ceil(long / short))), sl = long / n;
      for (let i = 0; i < n; i++) {
        const o = -long / 2 + sl * (i + 0.5);
        const cx = zn.cx + (alongX ? o * c : o * s), cz = zn.cz + (alongX ? -o * s : o * c);
        const hw = alongX ? sl / 2 : zn.w / 2, hd = alongX ? zn.d / 2 : sl / 2;
        const ex = Math.abs(hw * c) + Math.abs(hd * s), ez = Math.abs(hw * s) + Math.abs(hd * c);
        out.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez });
      }
    }
  }
  return out;
}

export const MAX_Y = 0.12;
const inRamp = (x, z) => RAMPS.some((q) => x >= q.minX && x <= q.maxX && z >= q.minZ && z <= q.maxZ);
export function riseBlocked(y0, y1, horiz, stepLimit, x, z) {
  const rise = y1 - y0;
  // 7 Dec (art director: the cycle rode up stairs): stairs / ghat steps / plinth slopes are often modelled as a GENTLE height ramp (rise < run),
  // which the 45 deg test below lets through. A vehicle may never climb above MAX_Y (the highest ground it may stand on outside a declared
  // ramp = canal bridges) however gently it gets there; going level or down is always free, so a vehicle already up there is never trapped.
  if (rise > 1e-4 && y1 > Math.max(MAX_Y, stepLimit) && !inRamp(x, z)) return true;
  return rise > stepLimit && rise > horiz && y1 > 0.05 && !inRamp(x, z);
}

const nearBuf = [];
const res = { cap: Infinity, ring: false };
export function softCap(x, z, fx, fz, noseL, halfW, speed) {
  res.cap = Infinity; res.ring = false;
  if (speed <= SOFT.SPEED) return res;
  const R = noseL + SOFT.GAP + 1.5;
  for (const e of agents.near(x, z, R, nearBuf)) {
    if (e.kind === 'player') continue;
    const dx = e.x - x, dz = e.z - z, a = dx * fx + dz * fz, sd = Math.abs(dx * fz - dz * fx);
    if (a <= 0 || sd > halfW + e.r + SOFT.SIDE) continue;
    if (a - noseL - e.r < SOFT.GAP) { res.cap = SOFT.SPEED; res.ring = true; break; }
  }
  return res;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// HARD contact (6 Dec 2026, art director: vehicles rode through people and animals). The player's cycle / tractor / cart can never
// enter a person, animal or another vehicle: a smooth braking curve first (constant DECEL, so it starts early enough to stop GAP short),
// then, if something steps out too close for that, a hard limit at contact (push-out along the contact normal = slide, never a freeze;
// reversing always moves away). Pure JS; tools/player-vehicle-hard-check.mjs drives the real functions below.
//   HARD.DECEL      m/s2 comfortable braking curve (the stop is planned with it)       tune: 4 gentle .. 8 sharp
//   HARD.EMERGENCY  m/s2 most the speed may drop in one frame when the curve asks for more (a sudden step-out)
//   HARD.GAP        m kept between the nose and the body when the curve stops it
//   HARD.SIDE       m beyond the body width: something this close beside the path slows it to SLOW, never stops it
//   HARD.SLOW       m/s walking-pace floor for near-path bodies
//   HARD.SKIN       m extra clearance the push-out leaves, so a contact is never a shared surface
//   HARD.PAD        m added to every person / animal registry radius (small animals' true bodies are longer than their circle); PAD_BIG for cattle (r >= 0.7, body 2.2 m long), PAD_TINY for hens / cats (r < 0.2)
export const HARD = { DECEL: 5.5, EMERGENCY: 9, GAP: 0.25, SIDE: 0.45, SLOW: 1.5, SKIN: 0.05, PATH: 0.12, PAD: 0.1, PAD_BIG: 0.25, PAD_TINY: 0.2 };

const hardBuf = [];
/** Everything a player vehicle must never touch near (x, z): agents (not the player) as circles, other vehicles (roaming / pump) as
 *  oriented boxes. `roamList` = roaming.active (entries with .cv {x, z, yaw, hl, hw}); `extra` = optional [{x, z, yaw, hl, hw}]. */
export function collectObstacles(x, z, R, roamList, out = []) {
  out.length = 0;
  for (const e of agents.near(x, z, R, hardBuf)) {
    // Q1 (7 Dec): never the player itself, never the player's own pet (it keeps out of the ride itself, src/playerPet.js; braking for it
    // stopped the cycle 'with nothing around'). The scripted tractor's circles (kind 'vehicle', r 1.5 along a 2.4 m wide body) were padded
    // to 1.75 m = a 3.5 m wide wall: use them unpadded and no wider than the body's true half width (1.2 m).
    if (e.kind === 'player' || e.kind === 'pet' || agents.isOwnerFollower(e.id)) continue; // Q10 (5 Dec): the dog that runs with the hero's cycle (src/dogFollow.js putDog) is skipped too; every other reader still sees it
    const r = e.kind === 'vehicle' ? Math.min(e.r, 1.2) : e.r + (e.r >= 0.7 ? HARD.PAD_BIG : e.r < 0.2 ? HARD.PAD_TINY : HARD.PAD);
    out.push({ id: e.id, box: false, x: e.x, z: e.z, r, kind: e.kind });
  }
  if (roamList) for (const v of roamList) {
    const c = v.cv; if (!c) continue;
    const dx = c.x - x, dz = c.z - z; if (dx * dx + dz * dz > (R + 4) * (R + 4)) continue;
    out.push({ id: null, box: true, x: c.x, z: c.z, yaw: c.yaw, hl: c.hl, hw: c.hw, kind: 'vehicle' });
  }
  return out;
}

/** extents of obstacle `o` seen from a heading (hx, hz): [half length along the heading, half width across it] */
function extents(o, hx, hz) {
  if (!o.box) return [o.r, o.r];
  const fx = Math.sin(o.yaw), fz = Math.cos(o.yaw), cs = Math.abs(fx * hx + fz * hz), sn = Math.abs(fx * hz - fz * hx);
  return [o.hl * cs + o.hw * sn, o.hl * sn + o.hw * cs];
}

/** speed from which a constant HARD.DECEL stop ends exactly `gap` short, corrected for one 60 Hz frame of travel so the discrete curve never overshoots */
const A_DT = HARD.DECEL / 60;
export const capFor = (gap) => Math.sqrt(A_DT * A_DT + 2 * HARD.DECEL * Math.max(0, gap)) - A_DT;
const hres = { cap: Infinity, gap: Infinity, id: null, near: false }, contact = { nx: 0, nz: 0, pen: 0 };
/** Speed cap along the travel direction (hx, hz unit). `nose` = reference point to the leading end (m), `halfW` body half width.
 *  Returns { cap, gap, id, near } (shared object). cap = sqrt(2 DECEL gap) for a body in the path, >= SLOW for one merely close beside. */
export function brakeCap(x, z, hx, hz, nose, halfW, obst) {
  hres.cap = Infinity; hres.gap = Infinity; hres.id = null; hres.near = false;
  const bodyYaw = Math.atan2(hx, hz);
  for (const o of obst) {
    const dx = o.x - x, dz = o.z - z, a = dx * hx + dz * hz, sd = Math.abs(dx * hz - dz * hx), [ea, el] = extents(o, hx, hz);
    if (a + ea <= 0) continue; // wholly behind the reference point
    // 7 Dec (art director: stuck beside vehicles, could not reverse or steer away, bicycle and tractor): a body that is already TOUCHING or inside the
    // gap of an obstacle gave gap < 0 -> cap 0 for EVERY heading whose strip it overlapped, so forward AND reverse both froze (nothing could move
    // the vehicle out, and pushOut only runs on motion). Motion that does not drive INTO the contact (heading . contact normal < 0.15: away from it,
    // or sliding along its face) is never capped by it: keepOut slides the body clear, and only a heading into the contact stops.
    const cp = o.box ? boxBox(x, z, bodyYaw, halfW, nose, o.x, o.z, o.yaw, o.hw, o.hl, contact) : boxCircle(x, z, bodyYaw, halfW, nose, o.x, o.z, o.r, contact);
    if (cp.pen > -HARD.GAP && hx * cp.nx + hz * cp.nz < 0.15) continue;
    const lat = sd - halfW - el; // clear width between the paths (negative: in the path)
    if (lat >= HARD.SIDE) continue;
    // Q1 (7 Dec, hero stuck): a body ALONGSIDE (its near end not ahead of the nose) and not overlapping sideways can never be hit by going
    // straight on: no cap (a vehicle box alongside: walking pace, HARD.SLOW). Before, a person / dog / tractor beside the saddle (or left touching the side by a glancing push-out) gave gap < 0
    // -> cap 0 forever, so the cycle froze and only reversing helped. Contact while steering stays with pushOut (slide, never inside).
    const along = lat >= 0 && a - ea < nose;
    if (along && !o.box) continue;
    const gap = a - ea - nose - HARD.GAP;
    let cap = capFor(gap);
    if (lat >= HARD.PATH || along) cap = Math.max(cap, HARD.SLOW); // beside the path (or a vehicle alongside the body): slow to walking pace, never a stop
    if (cap < hres.cap) { hres.cap = cap; hres.gap = gap; hres.id = o.id; hres.near = lat >= HARD.PATH; }
  }
  return hres;
}

/** Penetration of the oriented box (centre c, yaw, hw, hl) with circle (ox, oz, r): { nx, nz, pen } normal from the box towards the circle. */
function boxCircle(cx, cz, yaw, hw, hl, ox, oz, r, o) {
  const s = Math.sin(yaw), c = Math.cos(yaw), dx = ox - cx, dz = oz - cz;
  const lx = dx * c - dz * s, lz = dx * s + dz * c;
  const qx = Math.max(-hw, Math.min(hw, lx)), qz = Math.max(-hl, Math.min(hl, lz));
  let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez);
  if (d < 1e-6) { // centre inside the box: leave by the shallowest face
    const px = hw - Math.abs(lx), pz = hl - Math.abs(lz);
    if (px < pz) { ex = Math.sign(lx || 1); ez = 0; o.pen = px + r; } else { ex = 0; ez = Math.sign(lz || 1); o.pen = pz + r; }
    d = 1;
  } else o.pen = r - d;
  ex /= d; ez /= d;
  o.nx = ex * c + ez * s; o.nz = -ex * s + ez * c;
  return o;
}

/** SAT between two oriented boxes: { nx, nz, pen } normal from A towards B, pen > 0 when they overlap. */
function boxBox(ax, az, ayaw, ahw, ahl, bx, bz, byaw, bhw, bhl, o) {
  let best = Infinity, bnx = 0, bnz = 0;
  const axes = [[Math.cos(ayaw), -Math.sin(ayaw)], [Math.sin(ayaw), Math.cos(ayaw)], [Math.cos(byaw), -Math.sin(byaw)], [Math.sin(byaw), Math.cos(byaw)]];
  const ra = (ux, uz) => ahw * Math.abs(Math.cos(ayaw) * ux - Math.sin(ayaw) * uz) + ahl * Math.abs(Math.sin(ayaw) * ux + Math.cos(ayaw) * uz);
  const rb = (ux, uz) => bhw * Math.abs(Math.cos(byaw) * ux - Math.sin(byaw) * uz) + bhl * Math.abs(Math.sin(byaw) * ux + Math.cos(byaw) * uz);
  for (const [ux, uz] of axes) {
    const d = (bx - ax) * ux + (bz - az) * uz, ov = ra(ux, uz) + rb(ux, uz) - Math.abs(d);
    if (ov <= 0) { o.pen = ov; o.nx = Math.sign(d || 1) * ux; o.nz = Math.sign(d || 1) * uz; return o; }
    if (ov < best) { best = ov; bnx = Math.sign(d || 1) * ux; bnz = Math.sign(d || 1) * uz; }
  }
  o.pen = best; o.nx = bnx; o.nz = bnz; return o;
}

const hit = { nx: 0, nz: 0, pen: 0 };
/** Deepest remaining overlap (m, > 0 = inside) of the box with any obstacle, for tests and the revert guard. */
export function overlapDepth(cx, cz, yaw, hw, hl, obst, skin = 0) {
  let worst = -Infinity;
  for (const o of obst) {
    const h = o.box ? boxBox(cx, cz, yaw, hw, hl, o.x, o.z, o.yaw, o.hw, o.hl, hit) : boxCircle(cx, cz, yaw, hw, hl, o.x, o.z, o.r, hit);
    const p = hit.pen + skin; if (p > worst) worst = p;
  }
  return worst;
}

const pushRes = { px: 0, pz: 0, n: 0 };
/** Move the box centre `pos` ({x, z}) out of every obstacle it overlaps: along the contact normal, so a glancing contact SLIDES and a
 *  head-on one stops. Up to 4 passes. Returns { px, pz, n } = total displacement and number of contacts (shared object). */
export function pushOut(pos, yaw, hw, hl, obst) {
  pushRes.px = 0; pushRes.pz = 0; pushRes.n = 0;
  for (let it = 0; it < 4; it++) {
    let moved = false;
    for (const o of obst) {
      if (o.box) boxBox(pos.x, pos.z, yaw, hw, hl, o.x, o.z, o.yaw, o.hw, o.hl, hit); else boxCircle(pos.x, pos.z, yaw, hw, hl, o.x, o.z, o.r, hit);
      if (hit.pen <= -HARD.SKIN + 1e-6) continue;
      const pen = hit.pen + HARD.SKIN;
      pos.x -= hit.nx * pen; pos.z -= hit.nz * pen; pushRes.px -= hit.nx * pen; pushRes.pz -= hit.nz * pen; pushRes.n++; moved = true;
    }
    if (!moved) break;
  }
  return pushRes;
}

/** (prev = last frame's limited signed speed) The speed limit step both main.js and the check use. `speed` signed along the heading (forward = (sin yaw, cos yaw)), reference centre
 *  (x, z), nose = half length. Returns the new signed speed; `info.id` (obstacle id or null) and `info.gap` describe what it is braking for. */
const info = { id: null, gap: Infinity, braking: false };
export function limitSpeed(speed, dt, x, z, yaw, nose, halfW, obst, prev = speed) {
  info.id = null; info.gap = Infinity; info.braking = false;
  const mag = Math.abs(speed);
  if (mag < 1e-6 || !obst.length) return speed;
  const dir = speed > 0 ? 1 : -1, bc = brakeCap(x, z, Math.sin(yaw) * dir, Math.cos(yaw) * dir, nose, halfW, obst);
  info.id = bc.id; info.gap = bc.gap;
  if (bc.cap >= mag) return speed;
  info.braking = true;
  const pm = Math.max(0, prev * dir); // last frame's speed in this direction: the emergency limit is measured from it, so a held throttle cannot cancel the brake
  return dir * Math.min(mag, Math.max(bc.cap, pm - HARD.EMERGENCY * dt));
}

/** Contact limit: push the box centre `pos` out of every obstacle (slide along the contact normal), re-apply the walls through
 *  `wallFn(pos)` (main.js: resolveOrientedCollisions with the wall boxes), and if the walls squeezed it back into something worse than at
 *  (bx, bz) put it back there. Returns true if pos changed.
 *  5 Dec bug (her overnight list, Q1): wallFn can re-introduce the overlap pushOut just cleared (pinned between a wall and a
 *  person/animal), and a single pushOut->wallFn pass never re-checks the obstacle after the wall moves it back - so a vehicle genuinely
 *  wedged between the two never escaped: each frame undid the other's progress and the final guard below only ever put it back where it
 *  already was. Alternate the two (Gauss-Seidel style) until a round makes no further progress, so real separation accumulates
 *  frame to frame instead of cancelling; the final revert-to-(bx,bz) guard is unchanged and still the last word. */
export function keepOut(pos, yaw, hw, hl, obst, wallFn, bx, bz) {
  if (!obst.length) return false;
  const x0 = pos.x, z0 = pos.z;
  if (overlapDepth(pos.x, pos.z, yaw, hw, hl, obst, HARD.SKIN) <= 0) return false;
  let d = Infinity;
  for (let round = 0; round < 3; round++) {
    const before = overlapDepth(pos.x, pos.z, yaw, hw, hl, obst);
    pushOut(pos, yaw, hw, hl, obst);
    if (wallFn) wallFn(pos);
    d = overlapDepth(pos.x, pos.z, yaw, hw, hl, obst);
    if (d >= before - 1e-5) break; // this round made no further progress: later rounds won't either
  }
  if (d > 1e-4 && d > overlapDepth(bx, bz, yaw, hw, hl, obst)) { pos.x = bx; pos.z = bz; }
  return pos.x !== x0 || pos.z !== z0;
}
export const hardLimitInfo = () => info;
