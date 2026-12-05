/**
 * Petrol pump traffic loop (4 Dec 2026, her order: there must always be some vehicles moving in and out at the petrol pump).
 * Pure maths, no browser, no three.js (tools/vehicle-overlap-check.mjs and tools/traffic-sim.mjs load it). The visuals are made by
 * src/roamingTraffic.js, which owns the models, drivers and shadows: pump vehicles are ordinary roaming vehicles on a fixed route.
 *
 * Route (buildPetrolPath): along the real highway lane on the pump's side (west-bound, left-hand traffic) -> turn left onto the forecourt on its east
 * side lane -> stop beside the east island's dispenser for 7 to 14 s -> carry on round the back of the two islands -> leave down the west side lane ->
 * turn left onto the same highway lane and drive away. The forecourt is the place yard_petrol (src/layout/mapData.json, model
 * tools/blender/build_petrol_pump_v2.py: slab x[-15,15], z[-6,14] in the place frame, islands at x = -3 and +3 for z 4.8 to 10.8, canopy columns at x = +-8).
 * Lanes keep >= 0.8 m clear of the islands and 1.4 m of the columns for the widest vehicle (auto, 1.4 m).
 * Pump vehicles brake for every other vehicle, person and the player ahead of them (same corridor rule as the roaming core); the roaming core in turn gets
 * them as obstacles (src/roamingTraffic.js), so nobody drives through anybody.
 */
import { sampleLane, nearestLane } from './laneGraph.js';
import { conflict, stopCap, YC, nearCrowd, boxAhead } from './yieldCore.js'; // 5 Dec: yield to people and animals

export const PETROL = { x: 487.0, z: -107.3, ry: 3.1276 }; // the place's map position and turn
const SIN = Math.sin(PETROL.ry), COS = Math.cos(PETROL.ry);
/** place-local (lx, lz; front = +z) to world */
export const petrolWorld = (lx, lz) => ({ x: PETROL.x + lx * COS + lz * SIN, z: PETROL.z - lx * SIN + lz * COS });
const BAY_L = [-5.2, 7.8]; // standing place beside the east island's dispenser (island centre x -3, dispenser z 7.8 after the +4 m site shift)
// forecourt waypoints (place-local), in driving order; the highway lane is joined before the first and after the last
const IN_WAY = [[-10.5, 15.4], [-7, 13.2], [-5.2, 10.6]];
const LOOP_WAY = [[-5.2, 4.8], [-3.9, 2.4], [0, 1.4], [3.9, 2.4], [5.2, 4.8], [5.2, 9.5]];
const OUT_WAY = [[6.6, 13.2], [10.5, 15.4]];
export const PUMP_SPEC = { files: ['auto_rickshaw', 'tuk_tuk', 'motorbike', 'moped'], max: 2, zoneSpeed: 2.3, wait: [7, 14] };

function catmull(C, per = 12) { // centripetal Catmull-Rom through control points C ([x, z]), endpoints doubled
  const P = [C[0], ...C, C[C.length - 1]], out = [];
  const t = (a, b) => Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1]), 0.5) || 1e-3;
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    const t0 = 0, t1 = t0 + t(p0, p1), t2 = t1 + t(p1, p2), t3 = t2 + t(p2, p3);
    for (let k = 0; k < per; k++) {
      const u = t1 + ((t2 - t1) * k) / per, ev = (a, b, ta, tb) => [(a[0] * (tb - u) + b[0] * (u - ta)) / (tb - ta), (a[1] * (tb - u) + b[1] * (u - ta)) / (tb - ta)];
      const A1 = ev(p0, p1, t0, t1), A2 = ev(p1, p2, t1, t2), A3 = ev(p2, p3, t2, t3), B1 = ev(A1, A2, t0, t2), B2 = ev(A2, A3, t1, t3);
      out.push(ev(B1, B2, t1, t2));
    }
  }
  out.push(C[C.length - 1]); return out;
}
function resample(pts, step) {
  const out = [pts[0]]; let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let d = step - carry; d <= L; d += step) out.push([a[0] + ((b[0] - a[0]) * d) / L, a[1] + ((b[1] - a[1]) * d) / L]);
    carry = (carry + L) % step;
  }
  out.push(pts[pts.length - 1]); return out;
}
/** The route as { pts, cum, len, stopS, bay, yawAt(s), at(s) }, or null when the highway lane is missing from the graph. */
export function buildPetrolPath(graph) {
  const a = petrolWorld(...IN_WAY[0]), b = petrolWorld(...OUT_WAY.at(-1));
  const west = -Math.PI / 2; // west-bound: forward = (sin, cos) = (-1, 0)
  const li = nearestLane(graph, a.x, a.z, { yaw: west, kind: 'road', r: 12 }), lo = nearestLane(graph, b.x, b.z, { yaw: west, kind: 'road', r: 12 });
  if (!li || !lo || li.lane !== lo.lane || lo.s <= li.s) return null;
  const C = [];
  for (let s = Math.max(0, li.s - 75); s < li.s - 2; s += 5) { const q = sampleLane(li.lane, s); C.push([q.x, q.z]); }
  for (const w of [...IN_WAY, ...LOOP_WAY, ...OUT_WAY]) { const q = petrolWorld(...w); C.push([q.x, q.z]); }
  const bay = petrolWorld(...BAY_L);
  for (let s = lo.s + 3; s < Math.min(li.lane.len - 1, lo.s + 120); s += 5) { const q = sampleLane(li.lane, s); C.push([q.x, q.z]); }
  const pts = resample(catmull(C), 0.5), cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  let stopS = 0, bd = 1e9; for (let i = 0; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - bay.x, pts[i][1] - bay.z); if (d < bd) { bd = d; stopS = cum[i]; } }
  const len = cum.at(-1), idx = (s) => { let lo2 = 0, hi = cum.length - 1; while (hi - lo2 > 1) { const m = (lo2 + hi) >> 1; if (cum[m] <= s) lo2 = m; else hi = m; } return lo2; };
  const at = (s) => { s = Math.max(0, Math.min(len, s)); const i = idx(s), j = Math.min(pts.length - 1, i + 1), t = (s - cum[i]) / (cum[j] - cum[i] || 1); return { x: pts[i][0] + (pts[j][0] - pts[i][0]) * t, z: pts[i][1] + (pts[j][1] - pts[i][1]) * t }; };
  const yawAt = (s) => { const p = at(s - 1.2), q = at(s + 1.2); return Math.atan2(q.x - p.x, q.z - p.z); };
  return { pts, cum, len, stopS, bay, at, yawAt, zone: [stopS - 22, stopS + 34], approach: Math.max(0, stopS - 12) };
}

/** Core: a handful of vehicles on the route. step(dt, others): others = [{ x, z, r }] circles (player, people) and [{ x, z, hl, hw, yaw }] boxes (every other vehicle). */
export function createPetrolCore(path, rnd) {
  const vehicles = []; let uid = 0;
  const DECEL = 3.2, ACC = 1.8; // braking for people/animals: src/yieldCore.js (3.5, emergency up to the -6 clamp below)
  function tryAdd(spec, s) {
    if (!path || s < 1 || s > path.len - 6) return null;
    const q = path.at(s);
    for (const o of vehicles) if (Math.hypot(o.x - q.x, o.z - q.z) < 7) return null;
    const v = { id: uid++, spec, s, speed: Math.min(2, spec.cruise), cruise: spec.cruise, hl: spec.len / 2, hw: spec.wid / 2, served: s > path.stopS, waitT: 0, wait: false, x: q.x, z: q.z, yaw: path.yawAt(s), dyaw: 0, done: false, stopT: 0 };
    vehicles.push(v); return v;
  }
  const remove = (v) => { const i = vehicles.indexOf(v); if (i >= 0) vehicles.splice(i, 1); };
  function step(dt, others = [], markYield = null) {
    for (const v of vehicles) {
      const inZone = v.s > path.zone[0] && v.s < path.zone[1];
      let target = inZone ? Math.min(v.cruise, PUMP_SPEC.zoneSpeed) : v.cruise;
      const cap = (free, gap) => Math.sqrt(Math.max(0, 2 * DECEL * Math.max(0, free - gap)));
      if (!v.served) { const d = path.stopS - v.s; target = Math.min(target, d < 0.15 ? 0 : cap(d, 0)); }
      const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
      for (const o of vehicles) { // vehicles ahead on the route
        if (o === v || o.s <= v.s) continue;
        const free = o.s - v.s - o.hl - v.hl; if (free > 30) continue;
        target = Math.min(target, free < 1.6 ? 0 : Math.min(o.speed + 0.8 * (free - 2.2), cap(free, 1.2)));
      }
      let held = false;
      for (const o of others) { // anyone else in the swept corridor ahead
        const dx = o.x - v.x, dz = o.z - v.z; if (dx * dx + dz * dz > 400) continue;
        if (!o.hl) { // 5 Dec: a person, animal or the player: predictive yield (src/yieldCore.js), never a touch
          if (o.id !== 'player' && nearCrowd(v, o)) target = Math.min(target, YC.CROWD_V); // 5 Dec: near-crowd speed cap (shared rule)
          const c = conflict(v, { x: o.x, z: o.z, r: o.r || 0.4, vx: o.vx, vz: o.vz, static: o.static });
          if (c && c.crawl) target = Math.min(target, YC.CREEP);
          else if (c) { target = Math.min(target, stopCap(c.free, o.id === 'player' ? 0.7 : YC.STOP_GAP)); held = true; if (markYield && o.id !== undefined) markYield(o.id); }
          continue;
        }
        const b = boxAhead(v, o, 0.35, 9); if (!b) continue; // 5 Dec (Opus): the other vehicle's true oriented box, not its centre line
        const free = b.free; target = Math.min(target, free < 0.7 ? 0 : cap(free, 0.7));
      }
      if (held) { v.clrT = 0; if (v.speed < 0.1) v.agentHold = true; }
      else if (v.agentHold) { v.clrT = (v.clrT || 0) + dt; if (v.clrT < YC.CLEAR_T) target = 0; else if (v.clrT < YC.CLEAR_T + YC.CREEP_T) target = Math.min(target, YC.CREEP); else v.agentHold = false; }
      if (v.wait) { target = 0; v.waitT -= dt; if (v.waitT <= 0) { v.wait = false; v.served = true; } }
      else if (!v.served && Math.abs(path.stopS - v.s) < 0.4 && v.speed < 0.25) { v.wait = true; v.waitT = PUMP_SPEC.wait[0] + rnd() * (PUMP_SPEC.wait[1] - PUMP_SPEC.wait[0]); }
      const a = Math.max(-6, Math.min(ACC, (target - v.speed) / (target < v.speed ? 0.3 : 0.7)));
      v.speed = Math.max(0, v.speed + a * dt); if (target <= 0 && v.speed < 0.05) v.speed = 0;
      v.stopT = v.speed < 0.1 ? v.stopT + dt : 0;
      v.s = Math.min(path.len, v.s + v.speed * dt);
      const q = path.at(v.s), y = path.yawAt(v.s); let dy = y - v.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
      v.dyaw = dt > 0 ? dy / dt : 0; v.x = q.x; v.z = q.z; v.yaw = y;
      if (v.s >= path.len - 0.3) v.done = true;
    }
  }
  return { vehicles, tryAdd, remove, step };
}
