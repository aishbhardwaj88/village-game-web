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

const inRamp = (x, z) => RAMPS.some((q) => x >= q.minX && x <= q.maxX && z >= q.minZ && z <= q.maxZ);
export function riseBlocked(y0, y1, horiz, stepLimit, x, z) {
  const rise = y1 - y0;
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
