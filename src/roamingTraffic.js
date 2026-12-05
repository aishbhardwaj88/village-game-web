/**
 * Roaming traffic (26 Nov 2026, her order): autos, tuk tuks, motorbikes, mopeds and bicycles ROAM the village roads. Moving vehicles are
 * exempt from the roads-must-be-empty rule (parked ones are not, src/villageVehicles.js). No colliders, no new characters, no money.
 *
 * A small pool (MAX_ACTIVE) spawns on road polylines SPAWN_MIN..SPAWN_MAX m from the player and despawns past DESPAWN m, so the cost far
 * away is one distance check per vehicle. Each follows a road centreline on its LEFT (LANE_OFFSET m, India drives on the left), eases
 * round corners, picks a joining road (or turns round) at the end, brakes to a stop when the player or another roaming vehicle is within
 * (3 Dec) Vehicles now drive the lane graph (src/laneGraph.js) through createTrafficCore below: car-following, one claim token per junction,
 * overtake only into a clear opposite lane. They are never deleted for being stuck; only canSwap recycling removes them. Never rams the player.
 * Models load lazily, one GLB request per file, the first time that file is picked (call createRoamingTraffic AFTER Play); clones share
 * geometry and materials. Bikes/bicycles/mopeds take VEHICLE_PAINT colours (src/vehicleVariants.js); autos and tuk tuks are never recoloured.
 * Riders/drivers are the existing villager builder (src/characters.js buildVillager), scaled and lowered to the seat, pooled and reused.
 * Wheels do not spin: the slimmed GLBs have no separate wheel nodes (bicycle: one merged `rama_low_whell_0` mesh).
 * The pure path maths (buildRoamPaths, laneAt) is exported so tools/roaming-check.mjs tests exactly what runs in the game.
 */
import { canSwap, notePop } from './canSwap.js';
import { conflict, stopCap, YC, nearCrowd, boxAhead } from './yieldCore.js'; // 5 Dec: vehicles yield to people and animals (predictive)
import * as agents from './agents.js';
import { buildLaneGraph, sampleLane, rigLaneOk, rigNext } from './laneGraph.js';
import * as THREE from 'three';
import { getRoads } from './layout/layout.js';
import { VEHICLE_PAINT, applyVehicleColour } from './vehicleVariants.js';
import { footOffsetY, fitLen } from './vehicleFit.js';
import { createVehicleDrivers } from './vehicleDrivers.js'; // 3 Dec: fitted seated drivers / riders (baked at load)
import { createVehicleShadowSet, vehicleSurfaceY } from './vehicleContactShadow.js';
import { buildPetrolPath, createPetrolCore, PUMP_SPEC } from './petrolTraffic.js'; // 4 Dec: vehicles always moving in and out at the petrol pump
import { RIG, makeRigTrolley, rigCargo, CARGO_KINDS } from './cartCargo.js'; // 4 Dec: roaming tractor + trolley rig, most carry a load (max one loaded at a time)

export const LANE_OFFSET = 1.2;
export const ROAM_KINDS = new Set(['highway', 'road', 'lane']);
export const MIN_ROAD_WIDTH = 3.5;
const MAX_ACTIVE = 8, SPAWN_MIN = 46, SPAWN_MAX = 85, DESPAWN = 90, SHADOW_NEAR = 0;

// file, length (m, as the parked ones in villageVehicles.js), width, which model axis is long (x: nose +x, needs -90 deg), speed range m/s, seat [y, z, scale]
export const KINDS = {
  bicycle:       { len: 1.7, wid: 0.6, axis: -Math.PI / 2, speed: [2, 3], seat: [0.23, -0.1, 0.9], cat: 'cycle' },
  motorbike:     { len: 2.1, wid: 0.8, axis: -Math.PI / 2, speed: [4, 6], seat: [0.08, -0.1, 0.9], cat: 'bike' },
  moped:         { len: 1.5, wid: 0.7, axis: Math.PI, speed: [4, 6], seat: [0.03, -0.05, 0.9], cat: 'bike' },
  auto_rickshaw: { len: 2.6, wid: 1.4, axis: Math.PI, speed: [3, 5], seat: [-0.1, 0.55, 0.88], cat: 'auto' },
  tuk_tuk:       { len: 2.7, wid: 1.4, axis: 0, speed: [3, 5], seat: [-0.1, 0.55, 0.88], cat: 'auto' },
  old_tractor:   { len: RIG.LEN, wid: 1.8, axis: 0, speed: [2.5, 3.5], seat: [0, 0, 1], cat: 'farm', rig: true }, // 4 Dec: tractor 3.2 m + trolley 3.4 m as one rigid rig (src/cartCargo.js RIG); wide rig, only on roads >= 4.4 m wide
};
// 5 Dec (art director: the NOSE moves first, then the vehicle follows its heading). ONE table of steering constants per kind, tune here by feel.
//   wb: wheelbase as a fraction of length (0.6)    steer: max steer angle (rad)    yawMax: yaw-rate cap (rad/s)    yawAcc: yaw-rate change cap (rad/s^2)
//   psiMax: biggest heading offset from the lane (rad)    ld: pure-pursuit look-ahead floor (m)    look: look-ahead (s of travel)    creepV: speed the nose may turn at from a standstill (m/s)
//   passV: speed cap while passing a body (m/s)    acc: forward acceleration (m/s^2)    extra: extra side clearance when passing (m)
// yaw rate = min(yawMax, v * tan(steer) / (wb * len)). Heading turns first, then lat rate = speed * sin(heading offset), then the heading eases back to 0 as lat reaches its target.
export const STEER = {
  bicycle:       { wb: 0.6, steer: 0.5,  yawMax: 1.0,  yawAcc: 3.0, psiMax: 0.45, ld: 1.2, look: 0.5, creepV: 0.8, passV: 1.8, acc: 1.5, extra: 0 },
  motorbike:     { wb: 0.6, steer: 0.45, yawMax: 0.9,  yawAcc: 2.5, psiMax: 0.40, ld: 1.3, look: 0.5, creepV: 0.8, passV: 2.0, acc: 2.2, extra: 0 },
  moped:         { wb: 0.6, steer: 0.5,  yawMax: 1.0,  yawAcc: 2.8, psiMax: 0.42, ld: 1.2, look: 0.5, creepV: 0.8, passV: 2.0, acc: 2.0, extra: 0 },
  auto_rickshaw: { wb: 0.6, steer: 0.55, yawMax: 0.6,  yawAcc: 1.2, psiMax: 0.32, ld: 1.8, look: 0.7, creepV: 1.0, passV: 1.8, acc: 1.5, extra: 0.15 },
  tuk_tuk:       { wb: 0.6, steer: 0.55, yawMax: 0.6,  yawAcc: 1.2, psiMax: 0.32, ld: 1.8, look: 0.7, creepV: 1.0, passV: 1.8, acc: 1.5, extra: 0.15 },
  old_tractor:   { wb: 0.6, steer: 0.55, yawMax: 0.3,  yawAcc: 0.5, psiMax: 0.20, ld: 5.0, look: 1.2, creepV: 1.0, passV: 1.5, acc: 0.9, extra: 0.3 },
};
/** Steering row for a spec: by name, else guessed from the size (callers that pass only len / wid). */
export const steerOf = (spec) => STEER[spec.kind] || (spec.len > 5 ? STEER.old_tractor : spec.len > 2.4 ? STEER.auto_rickshaw : spec.wid <= 0.65 ? STEER.bicycle : STEER.motorbike);
// 3 Dec (owner: some moving vehicles carry passengers): [chance of 0, 1, 2 passengers] per kind; seats baked in src/vehicleDrivers.js (PAX). Bicycle / motorbike: driver only.
export const PAX_ODDS = { auto_rickshaw: [0.3, 0.45, 0.25], tuk_tuk: [0.3, 0.45, 0.25], moped: [0.65, 0.35, 0] };
const CATS = { cycle: ['bicycle'], bike: ['motorbike', 'moped'], auto: ['auto_rickshaw', 'tuk_tuk'], farm: ['old_tractor'] };
const MIX = [['cycle', 0.33], ['bike', 0.28], ['auto', 0.33], ['farm', 0.06]];
const BUSY = /^(main_road|ring_road|cross_road|highway|.*bazaar.*|.*chauraha.*)/i; // roads with the most traffic character: weighted 3x
const FRONT_CLEAR = 25; // m: never spawn inside the player's forward view cone closer than this

// ---------------------------------------------------------------- pure path maths (no browser)
/** Drivable polylines: highway / road / lane kinds at least MIN_ROAD_WIDTH wide. [{ id, w, pts, cum, len }] */
export function buildRoamPaths(roads = getRoads()) {
  const out = [];
  for (const r of roads) {
    if (!ROAM_KINDS.has(r.kind) || (r.width || 4) < MIN_ROAD_WIDTH || r.pts.length < 2) continue;
    const cum = [0];
    for (let i = 1; i < r.pts.length; i++) cum.push(cum[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]));
    if (cum[cum.length - 1] < 12) continue;
    out.push({ id: r.id, w: r.width || 4, pts: r.pts, cum, len: cum[cum.length - 1] });
  }
  return out;
}
/** Centreline point at arc length s (clamped): { x, z }. */
export function pointAt(path, s) {
  s = Math.max(0, Math.min(path.len, s));
  let i = 1;
  while (i < path.cum.length - 1 && path.cum[i] < s) i++;
  const a = path.pts[i - 1], b = path.pts[i], seg = path.cum[i] - path.cum[i - 1] || 1, t = (s - path.cum[i - 1]) / seg;
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t };
}
/**
 * Lane position at arc length s travelling in direction dir (+1 / -1 along the polyline): the centreline point pushed LANE_OFFSET m to the
 * left of travel. Heading uses the chord from 2 m behind to 2 m ahead, which rounds the corners. Returns { x, z, cx, cz, yaw } (yaw: forward = (sin, cos)).
 */
export function laneAt(path, s, dir, offset = LANE_OFFSET) {
  const c = pointAt(path, s), a = pointAt(path, s - 2 * dir), b = pointAt(path, s + 2 * dir);
  let fx = b.x - a.x, fz = b.z - a.z; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l;
  return { x: c.x + fz * offset, z: c.z - fx * offset, cx: c.x, cz: c.z, yaw: Math.atan2(fx, fz) }; // left of forward (fx, fz) is (fz, -fx)
}

// ---------------------------------------------------------------- traffic core (pure, no browser: tools/traffic-sim.mjs runs exactly this)
// Vehicles drive the lane graph (src/laneGraph.js): lane + s, a short route plan (lane chain with random connectors), car-following on the
// plan, one claim token per junction node (first come first served, small priority to the wider road, exit lane must have room for the
// whole vehicle), overtaking of a long-stopped vehicle only when the opposite lane is clear, and a watchdog against deadlock.
const TC = { GAP: 2, HEAD: 1, DECEL: 3.5, MAXDEC: 7, ACC: 2, LOOK: 50, REQ: 14, GRANT: 10, WD: 10, EDGE: 0.4, ROLL_LOOK: 16, PSI_GAIN: 4, OT_CLEAR: 20, MAIN_BONUS: 2, OBS_SIDE: 0.35, OBS_LOOK: 8, OBS_GAP: 0.6, OBS_WAIT: 3 };
export function createTrafficCore(graph, rnd, markYield = null) {
  const vehicles = [], ns = new Map(); let clock = 0, uid = 0;
  const stats = { watchdog: 0, grants: 0, overtakes: 0 };
  const st = (n) => { let s = ns.get(n.id); if (!s) { s = { holder: null, queue: [], node: n }; ns.set(n.id, s); } return s; };
  const widest = (n) => Math.max(...n.incoming.map((l) => l.width));
  function pickConn(lane, hl, rig = false) {
    const opts = rig ? rigNext(lane) : lane.next; if (!opts.length) return null; // 5 Dec: the rig never routes onto a lane.noRig lane (src/laneGraph.js)
    const nonU = opts.filter((c) => c.turn !== 'uturn'), pool = nonU.length ? nonU : opts, roomy = pool.filter((c) => c.dst.len > 2 * hl + 3), pl = roomy.length ? roomy : pool;
    let tot = 0; const w = pl.map((c) => { const x = c.turn === 'straight' ? 3 : 1.5; tot += x; return x; });
    let r = rnd() * tot; for (let i = 0; i < pl.length; i++) { if (r < w[i]) return pl[i]; r -= w[i]; }
    return pl[pl.length - 1];
  }
  function extend(v) {
    let rem = -v.s; for (const l of v.plan) rem += l.len;
    while (rem < TC.LOOK && v.plan.length < 8) { const last = v.plan[v.plan.length - 1], nx = last.kind === 'road' ? pickConn(last, v.hl, v.rig) : last.next[0]; if (!nx) break; v.plan.push(nx); rem += nx.len; }
  }
  function place(v, snap) {
    const q = sampleLane(v.lane, v.s), qa = sampleLane(v.lane, v.s - 1), qb = sampleLane(v.lane, v.s + 1);
    v.x = q.x - q.tz * v.lat; v.z = q.z + q.tx * v.lat; v.tyaw = (qb.x - qa.x) ** 2 + (qb.z - qa.z) ** 2 > 0.25 ? Math.atan2(qb.x - qa.x, qb.z - qa.z) : q.yaw; // right of forward (sin, cos) is (-cos, sin); 5 Dec (Opus): heading from a 2 m chord, so a lane polyline vertex is not a yaw jump
    if (snap) v.yaw = q.yaw;
  }
  /** Add a vehicle on a road lane at s if there is room (no vehicle within 9 m by centre, same lane clear). Returns the vehicle or null. */
  function tryAdd(spec, lane, s) {
    const rig = !!(spec.rig || (KINDS[spec.kind] && KINDS[spec.kind].rig) || spec.len > 5);
    if (rig && !rigLaneOk(lane)) return null; // 5 Dec: rig only on rig-legal lanes
    if (lane.kind !== 'road' || lane.len < spec.len + 3 || s < spec.len / 2 + 0.5 || s > lane.len - spec.len / 2 - 0.5) return null;
    const q = sampleLane(lane, s);
    for (const o of vehicles) { if (Math.hypot(o.x - q.x, o.z - q.z) < 9) return null; }
    for (const o of obs) { if (Math.hypot(o.x - q.x, o.z - q.z) < spec.len + 2) return null; }
    const v = { id: uid++, spec, lane, s, plan: [lane], speed: Math.min(2, spec.cruise), cruise: spec.cruise, hl: spec.len / 2, hw: spec.wid / 2, S: steerOf(spec), rig, psi: 0, psiW: 0, lat: 0, latTarget: 0, overtake: null,
      holds: null, qnode: null, stopT: 0, obsT: 0, pass: null, x: 0, z: 0, yaw: 0, tyaw: 0, dyaw: 0 };
    extend(v); place(v, true); vehicles.push(v); return v;
  }
  function release(v) { if (v.holds) { const s = st(v.holds); if (s.holder === v) s.holder = null; v.holds = null; } }
  function remove(v) {
    release(v); for (const s of ns.values()) s.queue = s.queue.filter((e) => e.v !== v);
    for (const o of vehicles) if (o.overtake === v) o.overtake = null;
    const i = vehicles.indexOf(v); if (i >= 0) vehicles.splice(i, 1);
  }
  const intrudes = (q) => q.lat > 0.15 && q.lat + q.hw > q.lane.width / 4 + 0.05; // 5 Dec: body actually over the centre line (a small sideways shift round a person stays in its own half)
  // 5 Dec (Opus): an oncoming one only counts as in the way when the two bodies' sideways spans (+ swing + 0.3 m) actually overlap. Without this a
  // passer pulling back in and the oncoming one waiting for it each saw the other as a stopped obstacle: mutual hold (yield-sim seed 1, 88 s).
  const latHit = (v, o, L) => { const vr = v.lat + v.hw + v.hl * Math.max(0, Math.sin(v.psi)), ol = L.width / 2 - o.lat - o.hw - o.hl * Math.max(0, Math.sin(o.psi)); return vr + 0.3 > ol; }; // front corners (psi > 0: nose to the right, towards the other lane)
  /** nearest obstacle ahead along the plan: { free (bumper gap, m), speed } or null */
  function leader(v) {
    let best = null, off = -v.s;
    for (let i = 0; i < v.plan.length && off < TC.LOOK; i++) {
      const L = v.plan[i];
      for (const o of vehicles) {
        if (o === v || o === v.overtake) continue;
        let d = null, os = o.speed;
        if (o.lane === L) { d = off + o.s; if (i === 0 && (o.s < v.s || (o.s === v.s && o.id < v.id))) d = null; }
        else if (L.twin && o.lane === L.twin && ((i === 0 && intrudes(v)) || intrudes(o)) && latHit(v, o, L)) { d = off + (L.len - o.s); os = 0; } // one of us is out in the opposite lane
        if (d === null || d <= 0 || d > TC.LOOK) continue;
        const free = d - o.hl - v.hl;
        if (!best || free < best.free) best = { free, speed: os, o };
      }
      off += L.len;
    }
    return best;
  }
  const hasFront = (v) => { for (const o of vehicles) if (o !== v && o !== v.overtake && o.lane === v.lane && o.s > v.s) return true; return false; };
  function roomOK(v, node) {
    const exit = v.plan[2]; if (!exit) return false;
    for (const o of vehicles) {
      if (o === v) continue;
      if (o.lane.kind === 'connector' && o.lane.from === node) return false;
      if (o.lane === exit && o.s - o.hl < 2 * v.hl + 2.5) return false;
      if (o.lane.kind === 'road' && o.lane.from === node && o.s < o.hl + 3) return false;
    }
    return true;
  }
  /** Room (m) the nose needs to swing clear of a stopped vehicle o ahead: lateral clearance / tan(heading cap), per kind (a rig needs far more than a bicycle). */
  const arcRoom = (v, o) => (o.hw + v.hw + 0.25) / (0.7 * Math.tan(v.S.psiMax)) + 0.8;
  function tryOvertake(v, lead) {
    const L = v.lane; if (v.overtake || v.lat > 0.05 || !L.twin || L.kind !== 'road' || v.holds || !lead || !lead.o || lead.o.lane !== L) return;
    const o = lead.o; if (lead.free > arcRoom(v, o) + 2 || o.speed > 0.3 || o.stopT < 3 || o.holds || o.lane.len - o.s - o.hl < 2 * v.hl + 4.5 || o.qnode) return; // room past it to clear it before the junction (the arc back in may finish on the connector) (was a flat 30 m: stuck forever behind a vehicle stopped near a junction)
    const T = (o.s - v.s + 2 * o.hl + 2 * v.hl + 3) / v.S.passV + 2, end = o.s + o.hl + v.hl * 2 + 5; // 5 Dec (Opus): pass time and where it ends
    const lo = v.s - v.hl - 1, hi = end + TC.OT_CLEAR + 5 + 5 * T;
    for (const w of vehicles) {
      if (w === v || w === o) continue;
      if (w.lane === L.twin) { const e = L.len - w.s; if (e > lo - w.hl && e < end + 10 + Math.max(w.speed, w.cruise, 1) * T) return; } // each oncoming one at its own speed (a flat 5 m/s made a slow bicycle block the road for 40 s)
      if (w.lane === L && w.s > o.s && w.s < hi + 10) return;
    }
    const S = v.S, sw = v.hl * Math.sin(S.psiMax), need = (o.lat || 0) + o.hw + o.hl * 0.12 + v.hw + 0.35 + sw + S.extra, hiOpp = (3 * L.width) / 4 - v.hw - 0.1; // 5 Dec (Opus): swing counted once, on the inner side; the outer corners peak at the final line (pure pursuit eases psi to ~0 there), so no swing on the far kerb side
    if (need > hiOpp) return; // 5 Dec: the passing line must clear the stopped one AND keep every corner on the road (rig swing included); else wait
    v.overtake = o; v.latTarget = need; stats.overtakes++;
  }
  let obs = [];
  /** Pass round a stopped obstacle o: shift sideways (lat > 0 = right, towards the road centre / oncoming half) to the nearest lateral position that clears
   * o by hw + r + OBS_SIDE, keeping the vehicle centre on the road. Into the oncoming half only when it is clear for OT_CLEAR m. Never passes if neither fits. */
  const passRoom = (v, dl) => Math.abs(dl) / (0.6 * Math.sin(v.S.psiMax)) + 1; // m of travel the nose-first arc needs for a sideways shift dl (heading capped at psiMax)
  /** dry: only report the smallest arc room any passing line would need (null = no line fits), plan nothing. oRl: the obstacle's lane lateral when known (curves). */
  function planPass(v, o, rolling = false, free = 0, oRl = null, dry = false) {
    const L = v.lane, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), dx = o.x - v.x, dz = o.z - v.z, oR = oRl !== null ? oRl : v.lat + (dx * -fz + dz * fx); // obstacle's lateral in the lane frame
    let best = null;
    const body = o.static || (o.kind && o.kind !== 'vehicle' && o.id !== 'player'); // 5 Dec: a person / animal gets 1.2 m; if that does not fit, a crawl at OBS_SIDE
    const S = v.S, sw = v.hl * Math.sin(S.psiMax), w = L.width; // sw: corner swing while the nose is turned (all four corners stay on the road)
    const lo = -(w / 4) + v.hw + 0.1 + sw, own = w / 4 - v.hw - 0.05, hiOpp = (3 * w) / 4 - v.hw - 0.1 - sw;
    for (const side of body ? [YC.STATIC_SIDE, TC.OBS_SIDE] : [TC.OBS_SIDE]) {
      const need = v.hw + o.r + side + 0.1 + sw + S.extra; // 5 Dec: + corner swing while the nose is turned + the kind's extra clearance
      const cands = [oR - need, oR + need].filter((l) => l >= lo && l <= hiOpp).sort((p, q) => Math.abs(p - v.lat) - Math.abs(q - v.lat));
      for (const l of cands) {
        if (dry) { const r = passRoom(v, l - v.lat); if (best === null || r < best) best = r; continue; }
        if (l > own && !oppClear(v, o)) continue;
        if (rolling && free < passRoom(v, l - v.lat)) continue; // the arc must fit in the room left (heavy rigs: wait, then creep)
        v.pass = { id: o.id, x: o.x, z: o.z, crawl: body, oR, r: o.r, side: l > oR ? 1 : -1 }; v.latTarget = l; stats.passes = (stats.passes || 0) + 1; return;
      }
    }
    return best;
  }
  function oppClear(v, o) { // nothing oncoming (or in our way) within OT_CLEAR m past the obstacle
    const ax = Math.sin(v.yaw), az = Math.cos(v.yaw), dist = Math.hypot(o.x - v.x, o.z - v.z), T = (dist + 2 * v.hl + 3) / v.S.passV + 2; // 5 Dec (Opus): clear for the whole slow pass at each oncoming vehicle's OWN speed (a flat 3.5 m/s held cars back behind a sitter for 20 s+)
    for (const w of vehicles) {
      if (w === v) continue; const dx = w.x - v.x, dz = w.z - v.z, a = dx * ax + dz * az; if (a < 0 && Math.cos(w.yaw - v.yaw) > 0.3) continue; // 5 Dec: a vehicle queued behind us, same way, is never in the way
      const reach = dist + 10 + (Math.cos(w.yaw - v.yaw) < 0 ? Math.max(w.speed, w.cruise, 1) * T : 0);
      if (a > -8 && a < reach && Math.abs(dx * az - dz * ax) < 4) return false;
    }
    return true;
  }
  /** obstacles: [{ id, x, z, r }] (player + people). Vehicles brake for them and pass round a stopped one. */
  function step(dt, playerPos, obstacles) {
    clock += dt;
    obs = obstacles ? obstacles.slice() : []; if (playerPos) obs.push({ id: 'player', x: playerPos.x, z: playerPos.z, r: 0.45 });
    // 1. queue up at the junction ahead
    for (const v of vehicles) {
      const L = v.lane;
      if (L.kind !== 'road' || v.holds || v.qnode === L.to) continue;
      if (v.qnode) { const s = st(v.qnode); s.queue = s.queue.filter((e) => e.v !== v); v.qnode = null; }
      if (L.len - v.s - v.hl < TC.REQ && hasFront(v) === false) { st(L.to).queue.push({ v, t: clock }); v.qnode = L.to; }
    }
    // 2. grant tokens: first come first served, the wider road gets a small head start
    for (const s of ns.values()) {
      if (s.holder || !s.queue.length) continue;
      const wide = widest(s.node), key = (e) => e.t - (e.v.lane.width >= wide ? TC.MAIN_BONUS : 0);
      for (const e of s.queue.slice().sort((a, b) => key(a) - key(b))) {
        const v = e.v; if (v.holds || v.lane.to !== s.node || v.lane.len - v.s - v.hl > TC.GRANT || !roomOK(v, s.node)) continue;
        s.holder = v; v.holds = s.node; v.qnode = null; s.queue = s.queue.filter((q) => q !== e); stats.grants++; break;
      }
    }
    // 3. drive
    for (const v of vehicles) {
      extend(v);
      const lead = leader(v); let target = v.cruise;
      const cap = (free, ls, gap) => { // speed that still lets us stop within the free distance
        const ex = free - gap; return Math.sqrt(Math.max(0, ls * ls + 2 * TC.DECEL * Math.max(0, ex)));
      };
      if (lead) {
        const des = Math.max(TC.GAP + TC.HEAD * v.speed, lead.speed < 0.3 && lead.o ? arcRoom(v, lead.o) : 0), ex = lead.free - des; // behind a standing vehicle: stay back far enough to swing out round it
        const follow = ex >= 0 ? lead.speed + 0.7 * ex : Math.max(0, lead.speed + 1.2 * ex);
        target = Math.min(target, follow, cap(lead.free, lead.speed, 0.8));
      }
      const L = v.lane;
      if (L.kind === 'road' && v.plan[1]) {
        const dEdge = L.len - v.s - v.hl, turn = v.plan[1].turn, vt = turn === 'straight' ? 99 : turn === 'uturn' ? 1.6 : 2.4;
        if (v.holds !== L.to) target = Math.min(target, dEdge - TC.EDGE < 0.15 ? 0 : cap(dEdge, 0, TC.EDGE));
        else if (vt < 99) target = Math.min(target, Math.sqrt(vt * vt + 2 * TC.DECEL * Math.max(0, dEdge)));
      } else if (L.kind === 'connector') target = Math.min(target, L.turn === 'straight' ? target : L.turn === 'uturn' ? 1.8 : 2.6);
      { // never touch the player, a person or an animal (5 Dec: predictive, src/yieldCore.js): brake for anything in or stepping into the swept corridor
        // ahead; stopped behind a standing / seated one for OBS_WAIT s -> pass round it; crawl past a seated one just off the lane; 1 s clear before moving off
        const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw); let blocked = null, crawl = false;
        for (const o of obs) {
          if (o.hl) { const b = boxAhead(v, o, TC.OBS_SIDE, 2 + v.speed * 2); if (b) target = Math.min(target, b.free <= TC.OBS_GAP ? 0 : stopCap(b.free, TC.OBS_GAP)); continue; } // 5 Dec (Opus): pump-loop vehicles as true oriented boxes
          if (o.kind !== 'vehicle' && nearCrowd(v, o)) target = Math.min(target, YC.CROWD_V);
          let c = conflict(v, o); if (!c) continue;
          if (v.pass && v.pass.id === o.id && !c.crawl && Math.abs((o.x - v.x) * fz - (o.z - v.z) * fx) >= v.hw + o.r + 0.02) c = { crawl: true }; // passing it: the nose is turned and the body line clears it, so creep on (no deadlock)
          if (c.crawl) { crawl = true; continue; }
          target = Math.min(target, stopCap(c.free, o.id === 'player' || o.kind === 'vehicle' ? TC.OBS_GAP : YC.STOP_GAP));
          if (markYield && o.kind && o.kind !== 'vehicle') markYield(o.id);
          const a = (o.x - v.x) * fx + (o.z - v.z) * fz; if (!blocked || a < blocked.a) blocked = { o, a, free: c.free };
        }
        // 5 Dec (Opus): a STILL body in our line further ahead than the brake look. A nose-first arc needs travel (passRoom), and there is no
        // reverse, so: plan the pass while rolling as soon as the arc fits; if it cannot start yet (oncoming), stop FAR enough back that it
        // still fits from a standstill, then wait there. Never closer than the 2.6 m stop gap either way.
        let far = null;
        if (!v.pass && !v.overtake && L.kind === 'road') for (const o of obs) {
          if (o.kind === 'vehicle' || o.vx || o.vz) continue;
          const a = (o.x - v.x) * fx + (o.z - v.z) * fz, fr = a - v.hl - o.r; if (fr < 0 || fr > 45 || v.s + a > L.len) continue;
          const q2 = sampleLane(L, v.s + a), oRl = (o.x - q2.x) * -q2.tz + (o.z - q2.z) * q2.tx;
          if (Math.abs(oRl - v.lat) >= v.hw + o.r + YC.SIDE) continue;
          if (!far || fr < far.free) far = { o, free: fr, oRl };
        }
        if (far) {
          const room = planPass(v, far.o, false, 0, far.oRl, true);
          if (room !== null && far.free <= room + 8) planPass(v, far.o, true, far.free, far.oRl);
          if (!v.pass && room !== null) {
            target = Math.min(target, stopCap(far.free, Math.max(YC.STOP_GAP, room)));
            if (v.speed < 0.1 && far.free <= room + 1.5) { v.farT = (v.farT || 0) + dt; if (v.farT > 1) { planPass(v, far.o, false, 0, far.oRl); v.farT = 0.5; } }
          }
        } else v.farT = 0;
        if (crawl) target = Math.min(target, YC.CREEP);
        if (blocked) { v.clrT = 0; if (v.speed < 0.1) v.agentHold = true; }
        else if (v.agentHold) { v.clrT = (v.clrT || 0) + dt; if (v.clrT < YC.CLEAR_T) target = 0; else if (v.clrT < YC.CLEAR_T + YC.CREEP_T) target = Math.min(target, YC.CREEP); else v.agentHold = false; }
        const still = blocked && !(blocked.o.vx || blocked.o.vz) ;
        // 5 Dec: start the pass WHILE ROLLING, when a still obstacle is ROLL_LOOK m ahead, so the sideways shift is an arc at speed (heading follows it, below), not a crab at a stop. The rig only starts one when its slow arc fits the room left, else it waits, then creeps.
        if (still && !v.pass && v.speed >= 0.1 && blocked.free <= TC.ROLL_LOOK && v.lat < 0.05) planPass(v, blocked.o, true, blocked.free); // only pass round a standing / seated body; a moving one walks out of the way
        if (still && v.speed < 0.1) { v.obsT += dt; if (v.obsT > TC.OBS_WAIT) { planPass(v, blocked.o); v.obsT = TC.OBS_WAIT - 0.7; } } // re-plans while still blocked (a turn swings the nose back towards it)
        else if (!blocked) v.obsT = 0;
        if (v.pass) { // done once the obstacle is behind the tail (or gone), then pull back into the lane
          const o = obs.find((q) => q.id === v.pass.id), a = o ? (o.x - v.x) * fx + (o.z - v.z) * fz : -99;
          target = Math.min(target, v.S.passV); // each kind passes at its own speed
          if (o && v.pass.crawl && a > -v.hl - o.r - 1) target = Math.min(target, YC.CREEP); // crawl past a person / animal
          if (!o || a < -v.hl - o.r - 1 || Math.hypot(o.x - v.pass.x, o.z - v.pass.z) > 0.8) { v.pass = null; if (!v.overtake) v.latTarget = 0; v.obsT = 0; }
        }
      }
      { // 5 Dec (Opus): an oncoming vehicle committed to a pass (out over the centre line) and close ahead: hug our own kerb so the two can
        // creep by each other, instead of each waiting for the other (seated person + oncoming: 130 s mutual holds). Bounded: ends when it is gone.
        let hugFor = null;
        if (L.kind === 'road' && L.twin && !v.pass && !v.overtake) for (const w of vehicles) { if (w.lane !== L.twin || !(w.pass || w.overtake) || !intrudes(w)) continue; const e = L.len - w.s - v.s; if (e > -w.hl - v.hl && e < 40) { hugFor = w; break; } }
        const hug = L.kind === 'road' ? -(L.width / 4 - v.hw - 0.25) : 0;
        if (hugFor && hug < 0) { v.hug = true; v.latTarget = hug; } else if (v.hug) { v.hug = false; if (!v.pass && !v.overtake) v.latTarget = 0; }
      }
      if (v.overtake) { // keep going past the stopped one, then pull back in
        const o = v.overtake; target = Math.min(target, v.S.passV);
        if (!vehicles.includes(o) || o.lane !== v.lane || v.s - v.hl > o.s + o.hl + 2.5) { v.overtake = null; v.latTarget = 0; }
      } else tryOvertake(v, lead);
      const a = Math.max(-TC.MAXDEC, Math.min(v.S.acc, (target - v.speed) / (target < v.speed ? 0.25 : 0.6)));
      v.speed = Math.max(0, v.speed + a * dt); if (target <= 0 && v.speed < 0.05) v.speed = 0;
      v.stopT = v.speed < 0.1 ? v.stopT + dt : 0;
      { // 5 Dec kinematic steering (art director: the nose moves first). 1) a target heading offset psi from the lat error (pure pursuit, capped so the heading can always unwind
        // in time: no overshoot); 2) psi eases to it under the kind's yaw-rate and yaw-acceleration limits (STEER table); 3) lat then integrates from the heading: lat rate = speed * sin(psi).
        const S = v.S, e = v.latTarget - v.lat, ae = Math.abs(e), sp = v.speed, ve = Math.max(sp, sp < 0.3 ? S.creepV : 0); // a stopped vehicle may still turn its nose (creepV)
        const rMax = Math.min(S.yawMax, ve * Math.tan(S.steer) / (S.wb * 2 * v.hl));
        let pd = 0; if (ae > 0.01) { const c = Math.min(S.psiMax, ae / Math.max(S.ld, ve * S.look), Math.sqrt(1.2 * rMax * ae / Math.max(ve, 0.5))); pd = e < 0 ? -c : c; }
        const wd = Math.max(-rMax, Math.min(rMax, (pd - v.psi) * TC.PSI_GAIN)), dw = S.yawAcc * dt;
        v.psiW += Math.max(-dw, Math.min(dw, wd - v.psiW)); v.psi += v.psiW * dt;
        if (ae < 0.01 && Math.abs(v.psi) < 0.015 && Math.abs(v.psiW) <= S.yawAcc * dt) { v.lat = v.latTarget; v.psi = v.psiW = 0; } // settled (under 1 cm, under 1 degree)
        v.latRate = sp * Math.sin(v.psi); v.lat += v.latRate * dt;
      }
      const s0 = v.s; v.s += v.speed * Math.cos(v.psi) * dt;
      if (L.kind === 'road' && v.plan[1] && v.holds !== L.to) { const lim = Math.max(s0, L.len - v.hl - 0.05); if (v.s > lim) { v.s = lim; v.speed = 0; } } // hard gate: never into a junction without its token
      while (v.s >= v.lane.len && v.plan.length > 1) {
        v.s -= v.lane.len; v.plan.shift(); v.lane = v.plan[0];
        if (v.lane.kind === 'connector' && !v.pass) { v.latTarget = 0; v.overtake = null; } // no snap: lat glides to 0 under the same steering
      }
      if (v.s > v.lane.len) v.s = v.lane.len;
      place(v, false);
      v.tyaw -= v.psi; // heading = lane yaw minus the steering offset (psi > 0 is towards the right, a smaller yaw)
      v.dyaw = wrapA(v.tyaw - v.yaw); v.yaw += v.dyaw * Math.min(1, dt * 8);
    }
    // 4. release tokens once the tail has cleared the junction; watchdog
    for (const v of vehicles) if (v.holds) {
      const L = v.lane, node = v.holds;
      if (L.kind === 'road' && L.from === node && v.s >= Math.min(v.hl + 0.2, L.len * 0.6)) release(v);
      else if (!(L.kind === 'road' && L.from === node) && !(L.kind === 'connector' && L.from === node) && L.to !== node) release(v);
    }
    for (const s of ns.values()) {
      if (!s.holder || !s.queue.some((e) => clock - e.t > TC.WD)) continue;
      if (s.holder.speed < 0.1) { release(s.holder); stats.watchdog++; for (const e of s.queue) e.t = Math.max(e.t, clock - TC.WD + 3); }
    }
  }
  return { vehicles, step, tryAdd, remove, stats, st, get clock() { return clock; } };
}
const wrapA = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

// ---------------------------------------------------------------- runtime
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const HEX = (file) => { const p = VEHICLE_PAINT[`${file}.glb`]; return p && p.mode !== 'none' ? p.palette : null; };
const RIDERS = [ // buildVillager options (existing figure builder), cycled
  { skin: 0xa8795a, shirt: 0x3b6ea5, lower: 'trousers', lowerColor: 0x3a3f4a, mustache: true },
  { skin: 0xb98a62, shirt: 0xe8e0c8, lower: 'trousers', lowerColor: 0x4a4a52, hair: 0x2a2a2a },
  { skin: 0xc4956a, shirt: 0xd9a21e, lower: 'lungi', lowerColor: 0x2e6e4a, mustache: true },
  { skin: 0xa8795a, shirt: 0x7a2f35, lower: 'trousers', lowerColor: 0x2a2f3a, cap: 0xe8d8b0 },
  { skin: 0xb98a62, shirt: 0x5a7a4a, lower: 'trousers', lowerColor: 0x3a3a4a, hair: 0x1c1712 },
];

export function createRoamingTraffic(scene, { getPlayer, groundAt, getPeople, assetSlots }) {
  const regBuf = [];
  const graph = buildLaneGraph(), core = createTrafficCore(graph, (() => { let sd = 90210; return () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; }; })(), agents.markYield);
  const tr = { vehicles: [], core }; if (typeof window !== 'undefined') window.__traffic = tr;
  const root = new THREE.Group(); root.name = 'roaming_traffic'; scene.add(root);
  const models = new Map(); // file -> { state: 'loading' | 'ready' | 'failed', tpl }
  const riderFree = []; let riderMade = 0, buildVillagerFn = null;
  // ---- 3 Dec, owner: no moving vehicle is ever empty. Fitted drivers (src/vehicleDrivers.js); a vehicle only spawns once its driver is baked.
  const drivers = assetSlots ? createVehicleDrivers(assetSlots) : null;
  // ----
  const active = [];
  const shadowSet = createVehicleShadowSet(MAX_ACTIVE + 4, 'roaming_vehicle_shadows'); root.add(shadowSet.mesh); // one draw call for every roaming vehicle's blob
  const shadowSlots = Array.from({ length: MAX_ACTIVE + 4 }, (_, i) => i); // free instance slots
  const loaded = new Set(); let lastError = null;
  if (typeof window !== 'undefined') window.__roaming = { active: () => active.length, loaded: () => [...loaded], get lastError() { return lastError; } };
  let spawnT = 0, clock = 0;
  let seed = 90210;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const pumpPath = buildPetrolPath(graph), pump = createPetrolCore(pumpPath, rnd); // 4 Dec: pump-loop route + simulation (src/petrolTraffic.js), null route when the highway lane is missing
  let pumpT = 0;

  async function loadModel(file) {
    const prev = models.get(file); models.set(file, { state: 'loading', tries: prev && prev.tries ? prev.tries : 0 });
    try {
      const { fetchModel, getGLTFLoader, assetUrl, exemptModelUrls } = await import('./loaders.js');
      if (!buildVillagerFn) buildVillagerFn = (await import('./characters.js')).buildVillager;
      const url = assetUrl(`assets/vehicles_free/${file}.glb`); exemptModelUrls.add(url);
      const g = await getGLTFLoader().parseAsync(await fetchModel(url), url.slice(0, url.lastIndexOf('/') + 1));
      const m = g.scene; m.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(m, !!drivers), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
      const k = (drivers ? fitLen(file, KINDS[file].len) : KINDS[file].len) / Math.max(size.x, size.z); // 3 Dec: drawn at the VEHICLE_FIT size the drivers were fitted to
      const fix = new THREE.Group(); // model axis fix, then centred and scaled, feet on y = 0
      m.scale.multiplyScalar(k); m.position.set(-ctr.x * k, footOffsetY(file, box.min.y, size.y, k), -ctr.z * k); // tyre contact on y 0, not Box3.min.y
      fix.add(m); fix.rotation.y = KINDS[file].axis;
      if (KINDS[file].rig) { m.position.z += RIG.SHIFT; fix.add(await makeRigTrolley({ getGLTFLoader, fetchModel, assetUrl, exemptModelUrls }, fitLen, footOffsetY)); } // 4 Dec: tractor forward, trolley behind
      models.set(file, { state: 'ready', tpl: fix }); loaded.add(file);
    } catch (e) {
      console.warn('[roamingTraffic] model failed', file, e); lastError = `${file}: ${e && e.message || e}`;
      const tries = (models.get(file).tries || 0) + 1; models.set(file, { state: 'failed', tries });
      if (tries < 2) setTimeout(() => { if (models.get(file).state === 'failed') loadModel(file); }, 10000); // retry once after 10 s
    }
  }
  const ready = (f) => { const m = models.get(f); if (!m) { loadModel(f); return false; } return m.state === 'ready' && (!drivers || drivers.ready(f)); }; // 3 Dec: and its driver is baked
  const usable = (f) => { const m = models.get(f); return !m || m.state !== 'failed'; };
  // preload all five at Play start, one at a time, in the background (a failure never blocks the next)
  (async () => { for (const f of Object.keys(KINDS)) { if (!models.has(f)) await loadModel(f); } })();

  function takeRider() {
    if (riderFree.length) return riderFree.pop();
    if (!buildVillagerFn) return null;
    const b = buildVillagerFn(RIDERS[riderMade++ % RIDERS.length]);
    b.root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    return b.root;
  }
  function setShadows(v, on) { if (v.shadows === on) return; v.shadows = on; v.model.traverse((o) => { if (o.isMesh) { o.castShadow = on; o.receiveShadow = on; } }); }

  function pickFile() {
    let r = rnd(), cat = MIX[MIX.length - 1][0];
    for (const [c, p] of MIX) { if (r < p) { cat = c; break; } r -= p; }
    const files = CATS[cat].slice().sort(() => rnd() - 0.5);
    for (const f of files) if (ready(f) && (drivers || !KINDS[f].rig)) return f; // loading or failed kinds are skipped; the others still spawn
    for (const c of Object.keys(CATS)) for (const f of CATS[c]) if (models.get(f) && models.get(f).state === 'ready' && (!drivers || drivers.ready(f))) return f; // nothing of this category yet: any loaded kind
    return null;
  }
  function randomSpot(pp) {
    const lanes = graph.roadLanes, wts = lanes.map((l) => l.len * (BUSY.test(String(l.roadId)) ? 3 : 1)), wsum = wts.reduce((x, y) => x + y, 0);
    for (let tries = 0; tries < 40; tries++) {
      let r = rnd() * wsum, li = 0;
      for (; li < lanes.length - 1; li++) { if (r < wts[li]) break; r -= wts[li]; }
      const lane = lanes[li]; if (lane.len < 8) continue;
      const s = 3 + rnd() * (lane.len - 6), q = sampleLane(lane, s), d = Math.hypot(q.x - pp.x, q.z - pp.z);
      if (d < SPAWN_MIN || d > SPAWN_MAX) continue;
      if (!canSwap({ x: q.x, y: groundAt(q.x, q.z), z: q.z }, 5)) continue; // spawn only outside the frustum and beyond 45 m
      if (d > 80 && rnd() < 0.5) continue; // weight toward 25-80 m
      if (d < 25 && rnd() < 0.6) continue;
      return { lane, s };
    }
    return null;
  }
  function spawn(pp) {
    if (!graph.roadLanes.length) return;
    const file = pickFile(); if (!file) return;
    if (!shadowSlots.length) return;
    const spot = randomSpot(pp); if (!spot) return;
    const K = KINDS[file], cruise = K.speed[0] + rnd() * (K.speed[1] - K.speed[0]);
    if (K.rig && !rigLaneOk(spot.lane)) return; // the rig is wide: only on rig-legal lanes (lane.noRig, src/laneGraph.js)
    const cv = core.tryAdd({ kind: file, len: K.len, wid: K.wid, cruise }, spot.lane, spot.s); if (!cv) return;
    if (!dress(file, K, cv, false)) core.remove(cv);
  }
  /** Visuals for a vehicle that already has a simulation body cv (roaming core or petrol loop): fitted driver, paint, passengers, shadow slot. false = no driver yet. */
  function dress(file, K, cv, isPump) {
    const rider = drivers ? drivers.make(file, rnd()) : takeRider(); if (!rider) return false; // 3 Dec: fitted driver, vehicle frame
    const model = models.get(file).tpl.clone(true); // shares geometry and materials
    const hexes = HEX(file);
    if (hexes && K.cat !== 'auto') applyVehicleColour(model, `${file}.glb`, hexes[Math.floor(rnd() * hexes.length)]);
    const holder = new THREE.Group(), sway = new THREE.Group();
    holder.name = `roam_${file}`; holder.add(sway); sway.add(model);
    if (!drivers) { rider.position.set(0, K.seat[0], K.seat[1]); rider.scale.setScalar(K.seat[2]); } else if (K.rig) rider.position.z += RIG.SHIFT; sway.add(rider); // rig: the driver sits on the tractor half
    let cargo = null; if (K.rig && !active.some((a) => a.cargo) && rnd() < 0.8) { cargo = rigCargo(CARGO_KINDS[Math.floor(rnd() * CARGO_KINDS.length)], Math.floor(rnd() * 1000)); if (cargo) sway.add(cargo); } // at most ONE loaded roaming rig at a time
    const odds = PAX_ODDS[file]; let want = 0; if (odds && drivers) { const r = rnd(); want = r < odds[0] ? 0 : r < odds[0] + odds[1] ? 1 : 2; }
    const pax = want && drivers ? drivers.makePassengers(file, want) : []; for (const p of pax) sway.add(p); // shared baked geometry, vehicle frame
    root.add(holder);
    const v = { cv, file, K, holder, sway, model, rider, pax, cargo, slot: shadowSlots.pop(), phase: rnd() * 6.28, shadows: true };
    setShadows(v, false);
    const sy = vehicleSurfaceY(groundAt, cv.x, cv.z);
    holder.position.set(cv.x, sy, cv.z); holder.rotation.y = cv.yaw; shadowSet.place(v.slot, cv.x, sy, cv.z, cv.yaw, K.len, K.wid);
    v.pump = isPump; active.push(v); return true;
  }
  /** 4 Dec: keeps up to PUMP_SPEC.max vehicles on the petrol pump loop whenever the player is within reach. Spawns off screen and 46+ m away like the roaming ones, at a random point of the approach or the forecourt (so someone is usually standing at the pump). */
  function spawnPump(pp) {
    if (!pumpPath || pump.vehicles.length >= PUMP_SPEC.max || !shadowSlots.length) return;
    if (Math.hypot(pumpPath.bay.x - pp.x, pumpPath.bay.z - pp.z) > 200) return;
    const files = PUMP_SPEC.files.filter((f) => ready(f)); if (!files.length) return;
    for (let tries = 0; tries < 8; tries++) {
      const s = 3 + rnd() * (pumpPath.stopS + 14), q = pumpPath.at(s), d = Math.hypot(q.x - pp.x, q.z - pp.z);
      if (d < SPAWN_MIN || d > SPAWN_MAX + 25 || !canSwap({ x: q.x, y: groundAt(q.x, q.z), z: q.z }, 5)) continue;
      if (core.vehicles.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 9)) continue;
      const file = files[Math.floor(rnd() * files.length)], K = KINDS[file], cruise = K.speed[0] + rnd() * (K.speed[1] - K.speed[0]);
      const cv = pump.tryAdd({ len: K.len, wid: K.wid, cruise }, s); if (!cv) continue;
      if (!dress(file, K, cv, true)) pump.remove(cv);
      return;
    }
  }
  function remove(i) {
    const v = active[i]; if (v.pump) pump.remove(v.cv); else core.remove(v.cv); shadowSet.hide(v.slot); shadowSlots.push(v.slot); root.remove(v.holder); v.sway.remove(v.rider); if (!v.rider.userData.driver) riderFree.push(v.rider); active.splice(i, 1);
  }

  function update(dt) {
    if (!(dt > 0) || !graph.roadLanes.length) return;
    dt = Math.min(dt, 0.1); clock += dt;
    const pl = getPlayer && getPlayer(); const pp = pl ? (pl.position || pl) : null;
    if (!pp) return;
    spawnT -= dt; pumpT -= dt; if (pumpT <= 0) { pumpT = 1.5; spawnPump(pp); }
    if (spawnT <= 0) { spawnT = active.length < MAX_ACTIVE ? 0.35 : 0.7; if (active.length < MAX_ACTIVE) spawn(pp); }
    // 5 Dec: people, animals, pets and the player come from the shared agents registry (src/agents.js), with velocity for predictive yielding.
    // Fallback while nothing writes people to it yet: the crowd's own list (getPeople), and the player as a 0.45 m circle.
    const reg = agents.near(pp.x, pp.z, 140, regBuf); let hasPerson = false, hasPlayer = false;
    const people = []; for (const e of reg) { people.push(e); if (e.kind === 'person') hasPerson = true; else if (e.kind === 'player') hasPlayer = true; }
    if (!hasPerson) { let crowd = null; try { crowd = getPeople ? getPeople() : null; } catch (e) { crowd = null; } if (crowd) for (const c of crowd) people.push({ id: c.id, kind: 'person', x: c.x, z: c.z, r: c.r || 0.3, vx: c.vx || 0, vz: c.vz || 0, static: !!c.static }); }
    // 4 Dec: pump-loop vehicles are obstacles for the roaming core, and the pump core brakes for the core's vehicles, the player and people
    const pumpObs = pump.vehicles.map((o) => ({ id: `pump${o.id}`, kind: 'vehicle', x: o.x, z: o.z, yaw: o.yaw, hl: o.hl, hw: o.hw })); // 5 Dec (Opus): true oriented boxes (box vs corridor, src/yieldCore.js boxAhead)
    core.step(dt, hasPlayer ? null : pp, people.concat(pumpObs));
    if (pump.vehicles.length) pump.step(dt, [...(hasPlayer ? [] : [{ id: 'player', x: pp.x, z: pp.z, r: 0.45 }]), ...people, ...core.vehicles.map((o) => ({ x: o.x, z: o.z, yaw: o.yaw, hl: o.hl, hw: o.hw }))], agents.markYield);
    for (let i = active.length - 1; i >= 0; i--) {
      const v = active[i], c = v.cv, dp = Math.hypot(c.x - pp.x, c.z - pp.z);
      if (v.pump && (c.done || dp > 230) && canSwap({ x: c.x, y: v.holder.position.y, z: c.z }, 5)) { remove(i); continue; } // drove away down the highway / player left
      if (!v.pump && dp > DESPAWN && canSwap({ x: c.x, y: v.holder.position.y, z: c.z }, 5)) { notePop('vehicle', { x: c.x, y: v.holder.position.y, z: c.z }, 5); remove(i); continue; } // never deleted for being stuck or while anyone can see it
      const g = vehicleSurfaceY(groundAt, c.x, c.z); // terrain or the drawn road surface, whichever is higher (the road lies 2 to 7 cm above groundAt)
      v.holder.position.set(c.x, g, c.z); v.holder.rotation.y = c.yaw; shadowSet.place(v.slot, c.x, g, c.z, c.yaw, v.K.len, v.K.wid);
      const moving = Math.min(1, c.speed / 3), lean = v.K.cat === 'cycle' ? 0.03 : 0.012;
      v.sway.rotation.z = Math.sin(clock * 2.6 + v.phase) * lean * moving - c.dyaw * 0.25 * moving * (v.K.cat === 'auto' ? 0.15 : 1);
      v.sway.rotation.x = Math.sin(clock * 5.1 + v.phase) * 0.008 * moving;
      setShadows(v, dp < SHADOW_NEAR - (v.shadows ? 0 : 3));
    }
    tr.vehicles.length = 0; // for the pedestrian task: oriented footprints of every roaming vehicle (heading: forward = (sin, cos))
    for (const v of active) tr.vehicles.push({ pos: { x: v.cv.x, z: v.cv.z }, heading: v.cv.yaw, halfLen: v.cv.hl, halfWid: v.cv.hw, speed: v.cv.speed, file: v.file, driver: !!(v.rider && v.rider.parent), passengers: v.pax ? v.pax.length : 0 });
  }
  return { update, active };
}
