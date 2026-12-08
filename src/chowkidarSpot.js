/**
 * 8 Dec (bug bash row 34): WHERE THE CHOWKIDAR SITS. Pure data, node-safe (no three, no DOM), shared by src/chowkidarGate.js and tools/chowkidar-check.mjs.
 * The anchor is the map's own welcome arch ("new_gate" objects in the approved map: two pillars + the arch named "Welcome arch: Amrai Kheda"), read through
 * src/layout/layout.js, so it rides with the map. MAP.md gives no coordinate for a chowkidar; this is the sign's real placed position, not an invented layout.
 *
 * Frame: a = unit vector along the gate (pillar 1 to pillar 2); n = unit vector from the gate towards the highway (the incoming road, the way the welcome
 * face looks). The chair sits OUTSIDE the east / west pillar, 2.2 m out along n (highway side of the pillar line), 5.2 m out along a, so the lane between the
 * pillars stays clear and the boards on the beam stay in view. He faces n (the incoming road). The side with the most free map space is taken.
 */
import { getObjects, getRoads } from './layout/layout.js';

export const CHAIR_FILE = 'plastic_monobloc_chair_01'; // public/assets/props_ph/ (Poly Haven, CC0, already in the licence table); faces +z, seat top 0.44 m, 0.64 x 0.63 m
export const CHAIR_DIR = 'assets/props_ph/';
export const CHAR_FILE = 'chowkidar'; // public/assets/models/chowkidar.glb (hero, never modified)
export const SEAT_TOP = 0.44; // metres above the ground, from the chair mesh
export const LATERAL = 5.2, FORWARD = 2.2; // metres from the arch centre along a / along n
export const GREET_RADIUS = 8, GREET_COOLDOWN = 20; // metres from the chair, seconds
export const GREETING = { en: 'Welcome to Amrai Khera', hi: 'अमराई खेड़ा में आपका स्वागत है' }; // same words as the painted gate board (src/kit/mapObjectsSigns.js)

const unit = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };

/** nearest point of a polyline road set to (x, z): { d, half, p, id } */
export function nearestRoadPoint(roads, x, z) {
  let best = null;
  for (const r of roads) for (let i = 0; i < r.pts.length - 1; i++) {
    const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
    if (!best || d - r.width / 2 < best.d - best.half) best = { d, half: r.width / 2, p: [px, pz], id: r.id, kind: r.kind };
  }
  return best;
}

let cache = null;
export function chowkidarSpot() {
  if (cache) return cache;
  const parts = getObjects('new_gate');
  const pillars = parts.filter((o) => /pillar/i.test(o.name)), arch = parts.find((o) => /arch|welcome/i.test(o.name));
  if (pillars.length !== 2 || !arch) return null;
  const [p1, p2] = pillars, cx = arch.cx, cz = arch.cz;
  const [ax, az] = unit(p2.cx - p1.cx, p2.cz - p1.cz);
  const roads = getRoads(), hw = nearestRoadPoint(roads.filter((r) => r.kind === 'highway'), cx, cz);
  let [nx, nz] = [-az, ax]; // perpendicular to the gate axis
  if (hw && (hw.p[0] - cx) * nx + (hw.p[1] - cz) * nz < 0) { nx = -nx; nz = -nz; } // point it at the highway
  const others = (getObjects('solids') || []).filter((o) => o.cx != null && !/new_gate/.test(o.prefix || o.id || ''));
  let pick = null;
  for (const side of [1, -1]) {
    const x = cx + side * ax * LATERAL + nx * FORWARD, z = cz + side * az * LATERAL + nz * FORWARD;
    let free = Infinity; for (const o of others) free = Math.min(free, Math.hypot(o.cx - x, o.cz - z) - Math.max(o.rect ? Math.max(o.rect.w, o.rect.d) / 2 : 0.5, 0.5));
    if (!pick || free > pick.free + 0.5) pick = { side, x, z, free };
  }
  cache = { arch: { x: cx, z: cz }, pillars: [{ x: p1.cx, z: p1.cz }, { x: p2.cx, z: p2.cz }], a: [ax, az], n: [nx, nz], village: [-nx, -nz], x: pick.x, z: pick.z, yaw: Math.atan2(nx, nz), side: pick.side, free: pick.free };
  return cache;
}

/** world-space collider boxes (axis aligned) for the chair + seated man: three cells along his facing (back / lap / knees and shins), so the AABBs hug the oriented body */
export function chowkidarBoxes(spot = chowkidarSpot()) {
  const [nx, nz] = spot.n, [rx, rz] = [nz, -nx]; // right-hand axis in the xz plane
  const cells = [[0.0, 0.34, 0.36], [0.34, 0.34, 0.34], [0.68, 0.3, 0.27]]; // [start along n from the chair centre minus 0.34, depth, half width]
  const boxes = [];
  for (const [s, d, hwid] of cells) {
    const f = -0.34 + s + d / 2, cx = spot.x + nx * f, cz = spot.z + nz * f, hd = d / 2, xs = [], zs = [];
    for (const [u, v] of [[-hwid, -hd], [hwid, -hd], [-hwid, hd], [hwid, hd]]) { xs.push(cx + rx * u + nx * v); zs.push(cz + rz * u + nz * v); }
    boxes.push({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) });
  }
  return boxes;
}
