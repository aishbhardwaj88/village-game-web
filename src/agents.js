/**
 * Shared agents registry (5 Dec 2026, art director: NO vehicle may ever hit a person or animal). Pure JS, no three.js, no browser.
 * Every walking / standing / sitting body that a vehicle must never touch is put here each frame; traffic (src/roamingTraffic.js,
 * src/petrolTraffic.js) reads it and yields (src/yieldCore.js). 4 m spatial hash, so near() costs a few cells.
 *
 * API (writers: crowd, animals, pets, player; readers: traffic):
 *   import * as agents from './agents.js';
 *   agents.tick()                                  once per frame, BEFORE or AFTER writers (main.js loop). Advances the frame stamp.
 *   agents.put(id, kind, x, z, r, vx, vz, isStatic)
 *        id       any unique key (string/number), e.g. 'crowd:12', 'cow:3', 'pet', 'player'
 *        kind     'person' | 'animal' | 'player' | 'pet'
 *        x, z     world position (m); r body radius (m): person 0.3, dog 0.35, cow 0.9, riding player ~1.2
 *        hl, hw, yaw  OPTIONAL true oriented body (half length, half width, heading: forward = (sin, cos)); 0 = just the circle r.
 *                 Written for the player's cycle / tractor / cart (6 Dec); readers may use it instead of the circle.
 *        vx, vz   velocity (m/s), 0 when standing; isStatic true = seated / standing still near a lane edge (vehicles go round)
 *        Call every frame for every live agent; an entry not put for 2 frames is stale and ignored (no cleanup needed).
 *   agents.remove(id)                              optional: drop at once (despawn)
 *   agents.near(x, z, R, out?)                     live entries within R m: [{ id, kind, x, z, r, vx, vz, static }]
 *   agents.yieldedTo(id)                           true if some vehicle is stopped / stopping FOR this agent right now:
 *                                                  writers may let the agent walk on (prevents mutual deadlock: the car waits, the person goes)
 *   agents.markYield(id)                           (traffic only) records that a vehicle is yielding to id this frame
 *   agents.count()                                 live entries (debug); agents.frame() current frame stamp
 */
const CELL = 4;
const cells = new Map(); // key -> Set(entry)
const byId = new Map(); // id -> entry
const yields = new Map(); // id -> frame stamp of the last markYield
let frameNo = 1;

const key = (cx, cz) => cx * 73856093 ^ cz * 19349663;
const cellOf = (v) => Math.floor(v / CELL);
const live = (e) => frameNo - e.f <= 1;

const ownerFollowers = new Set();
/** 6 Dec (Q10): ids of dogs that follow the HERO'S OWN vehicle. The hero's hard guard (src/playerVehicleGuard.js collectObstacles) skips them, so the
 *  hero's cycle never brakes or stops for its own dog; every other vehicle still sees the entry like any animal and yields. */
export function setOwnerFollower(id, on) { if (on) ownerFollowers.add(id); else ownerFollowers.delete(id); }
export const isOwnerFollower = (id) => ownerFollowers.has(id);

export function tick() {
  frameNo++;
  if ((frameNo & 63) === 0) for (const e of byId.values()) if (!live(e)) remove(e.id); // occasional sweep of stale entries
}
export function put(id, kind, x, z, r = 0.3, vx = 0, vz = 0, isStatic = false, hl = 0, hw = 0, yaw = 0) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return;
  let e = byId.get(id);
  const k = key(cellOf(x), cellOf(z));
  if (!e) { e = { id, kind, x, z, r, vx, vz, static: !!isStatic, f: frameNo, k, hl, hw, yaw }; byId.set(id, e); addCell(k, e); }
  else {
    if (e.k !== k) { dropCell(e.k, e); addCell(k, e); e.k = k; }
    e.kind = kind; e.x = x; e.z = z; e.r = r; e.vx = vx || 0; e.vz = vz || 0; e.static = !!isStatic; e.f = frameNo; e.hl = hl; e.hw = hw; e.yaw = yaw;
  }
}
export function remove(id) { const e = byId.get(id); if (!e) return; dropCell(e.k, e); byId.delete(id); yields.delete(id); }
export function near(x, z, R, out = []) {
  out.length = 0;
  const c0 = cellOf(x - R), c1 = cellOf(x + R), d0 = cellOf(z - R), d1 = cellOf(z + R), R2 = R * R;
  if ((c1 - c0 + 1) * (d1 - d0 + 1) > byId.size) { // wide query, few agents: scan the agents, not the cells
    for (const e of byId.values()) { if (!live(e)) continue; const dx = e.x - x, dz = e.z - z; if (dx * dx + dz * dz <= R2) out.push(e); }
    return out;
  }
  for (let cx = c0; cx <= c1; cx++) for (let cz = d0; cz <= d1; cz++) {
    const s = cells.get(key(cx, cz)); if (!s) continue;
    for (const e of s) { if (!live(e)) continue; const dx = e.x - x, dz = e.z - z; if (dx * dx + dz * dz <= R2) out.push(e); }
  }
  return out;
}
export function markYield(id) { yields.set(id, frameNo); }
export function yieldedTo(id) { const f = yields.get(id); return f !== undefined && frameNo - f <= 1; }
export function count() { let n = 0; for (const e of byId.values()) if (live(e)) n++; return n; }
export function frame() { return frameNo; }
/** test helper: empty the registry */
export function clear() { cells.clear(); byId.clear(); yields.clear(); frameNo = 1; }

function addCell(k, e) { let s = cells.get(k); if (!s) { s = new Set(); cells.set(k, s); } s.add(e); }
function dropCell(k, e) { const s = cells.get(k); if (s) { s.delete(e); if (!s.size) cells.delete(k); } }
