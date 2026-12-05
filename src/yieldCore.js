/**
 * Yield decision for vehicles vs people / animals (5 Dec 2026, art director: NO vehicle may ever hit a person or animal).
 * Pure maths, no three.js: src/roamingTraffic.js and src/petrolTraffic.js call it, tools/yield-sim.mjs tests it.
 *
 * Predictive: each agent is tested at its position now AND along its velocity up to t = a / max(v, 1) + 1 s (cap 2.5 s), so a walker or a
 * dog stepping in from the side is seen before it is in front of the bumper. Look distance = v * 2 + 4 m past the nose.
 * A conflict the vehicle can no longer stop for (the agent would meet the vehicle's side, not its nose) is skipped: braking there would
 * put the body in the agent's path; carrying on clears it.
 * Static agents (seated / standing still) just off the lane get a crawl (1 m/s) instead of a stop, while within STATIC_SIDE of the body.
 */
export const YC = { SIDE: 0.35, STATIC_SIDE: 1.2, STOP_GAP: 2.6, DECEL: 3.5, MAXDEC: 7, TMAX: 2.5, CREEP: 1, CLEAR_T: 1, CREEP_T: 1.5 };

/**
 * v: { x, z, yaw (forward = (sin, cos)), speed, hl, hw }   o: { x, z, r, vx?, vz?, static? }
 * Returns null (no conflict) | { free } (bumper-to-agent-edge distance of the conflict ahead, m) | { crawl: true } (static agent beside the path).
 */
export function conflict(v, o) {
  const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), dx = o.x - v.x, dz = o.z - v.z, sp = Math.max(0, v.speed);
  const look = sp * 2 + 4, reach = look + v.hl + o.r + 4;
  if (dx * dx + dz * dz > reach * reach) return null;
  const a = dx * fx + dz * fz, sd = dx * fz - dz * fx, clr = v.hw + o.r + YC.SIDE;
  const vx = o.vx || 0, vz = o.vz || 0, va = vx * fx + vz * fz, vs = vx * fz - vz * fx, moving = vx * vx + vz * vz > 0.01;
  const tc = moving ? Math.min(YC.TMAX, Math.max(0, a - v.hl) / Math.max(sp, 1) + 1.0) : 0;
  const n = moving ? 6 : 0, stopD = (sp * sp) / (2 * YC.MAXDEC);
  let best = null;
  for (let i = 0; i <= n; i++) {
    const t = n ? (tc * i) / n : 0, at = a + va * t, st = sd + vs * t;
    if (Math.abs(st) >= clr || at > look + v.hl + o.r || at < -v.hl - o.r) continue;
    const free = at - v.hl - o.r;
    if (t > 0 && free < stopD + 0.3 && at < sp * t + v.hl + o.r) continue; // can't stop before it and it would meet our side: carrying on is the safe move
    if (best === null || free < best) best = free;
  }
  if (best !== null) return { free: best };
  if (o.static && Math.abs(sd) < v.hw + o.r + YC.STATIC_SIDE && a > -v.hl - o.r - 0.5 && a < look + v.hl) return { crawl: true };
  return null;
}
/** Highest speed that still stops `gap` m short of a conflict `free` m ahead (decel DECEL). */
export function stopCap(free, gap = YC.STOP_GAP) { return free <= gap ? 0 : Math.sqrt(2 * YC.DECEL * (free - gap)); }
