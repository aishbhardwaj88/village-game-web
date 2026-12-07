// Tractor/bicycle travel-switch zone maths (her 6 Dec order, docs/NEEDS_YOU.md: "bicycle for the village interiors, tractor
// for the outskirts with broad roads"). Pure maths, no three.js, no browser: tools/travel-switch-check.mjs tests it.
//
// "Tractor zone" = a tractor rig is road-legal here (src/laneGraph.js rigLaneOk: wide enough for the 6.6 m rig and not on the
// measured wall / signboard exclusion list) AND the player is outside the village core. The core is everything inside the
// ring road (the chauraha, the main bazaar, the inner lanes): rig-legal lanes cross it (main_road, chauraha_ring), but the
// art director wants the bicycle there, so the core is carved out from the ring road's own centreline (no hand-picked box).
import { buildLaneGraph, lanesNear, rigLaneOk } from './laneGraph.js';

let graph = null, coreR = null, coreC = null;
const getGraph = () => graph || (graph = buildLaneGraph());

const BINS = 48;
/** m: the core boundary sits this far INSIDE the ring road's innermost lane centreline, so a player riding the ring road itself is outside it. */
export const CORE_INSET = 4.5;

function buildCore() {
  const g = getGraph(), pts = [];
  for (const l of g.roadLanes) if (l.roadId === 'ring_road') for (const p of l.pts) pts.push(p);
  if (!pts.length) { coreR = new Array(BINS).fill(0); coreC = { x: 0, z: 0 }; return; }
  let sx = 0, sz = 0; for (const p of pts) { sx += p[0]; sz += p[1]; }
  coreC = { x: sx / pts.length, z: sz / pts.length };
  const r = new Array(BINS).fill(Infinity);
  for (const p of pts) { const i = binOf(p[0] - coreC.x, p[1] - coreC.z); r[i] = Math.min(r[i], Math.hypot(p[0] - coreC.x, p[1] - coreC.z)); }
  for (let pass = 0; pass < BINS; pass++) { let any = false; for (let i = 0; i < BINS; i++) if (!isFinite(r[i])) { const a = r[(i + BINS - 1) % BINS], b = r[(i + 1) % BINS]; const m = Math.min(a, b); if (isFinite(m)) { r[i] = m; any = true; } } if (!any) break; }
  coreR = r.map((v) => (isFinite(v) ? Math.max(0, v - CORE_INSET) : 0));
}
function binOf(dx, dz) { return Math.min(BINS - 1, Math.floor(((Math.atan2(dz, dx) + Math.PI) / (2 * Math.PI)) * BINS)); }

/** Signed depth inside the village core, metres: > 0 inside (the bicycle zone), < 0 outside (distance to the boundary, radially). */
export function coreDepthAt(x, z) {
  if (!coreR) buildCore();
  const dx = x - coreC.x, dz = z - coreC.z;
  return coreR[binOf(dx, dz)] - Math.hypot(dx, dz);
}
export const inVillageCore = (x, z) => coreDepthAt(x, z) > 0;

/** Distance (m) from (x, z) to the nearest rig-legal road lane centreline within `r`, or Infinity. */
export function rigLaneDistance(x, z, r = 12) {
  for (const h of lanesNear(getGraph(), x, z, r, 'road')) if (rigLaneOk(h.lane)) return h.dist;
  return Infinity;
}
/** Heading (rad, forward = (sin h, cos h)) of the nearest rig-legal lane at (x, z), or null: the tractor lines up with the road. */
export function rigLaneHeading(x, z, r = 12) {
  for (const h of lanesNear(getGraph(), x, z, r, 'road')) if (rigLaneOk(h.lane)) {
    const L = h.lane; let best = 0, bd = Infinity;
    for (let i = 1; i < L.pts.length; i++) { const a = L.pts[i - 1], b = L.pts[i], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, d = Math.hypot(mx - x, mz - z); if (d < bd) { bd = d; best = Math.atan2(b[0] - a[0], b[1] - a[1]); } }
    return best;
  }
  return null;
}

/** Plain one-shot test (no hysteresis): a rig-legal lane within 5 m and outside the village core. The switch itself (src/travelSwitch.js) adds hysteresis on top. */
export function tractorZoneAt(x, z) {
  return rigLaneDistance(x, z, 5) <= 5 && !inVillageCore(x, z);
}
