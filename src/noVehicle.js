/**
 * NO-VEHICLE ZONES (lane L4, 5 Dec). Raised ground a real vehicle cannot climb: the chowk island (0.6 m = 2 ft kerb), the peepal
 * chabutra, every shop's front otla + steps, and stair footprints (src/walkable.js). Colliders are 2D and auto colliders ignore anything
 * under 0.35 m, so vehicles need this data. Pure JS, no three.js, no browser.
 *
 * API for the main.js owner lane (NOT wired yet):
 *   STEP_LIMIT = { cycle: 0.08, motor: 0.12, tractor: 0.2, cart: 0.2 }   max rise (m) each vehicle class can climb
 *   vehicleBlockers(x, z, r, stepLimit) -> [{ kind:'circle', x, z, r, height, id } | { kind:'box', cx, cz, w, d, ry, height, id }]
 *       zones taller than stepLimit within r + 2 m of the body, as extra blockers: treat each as a solid collider for THIS vehicle
 *       only (circle: keep body centre >= zone r + body r from (x,z); box: oriented rect, local +z = (sin ry, cos ry), w along local x).
 *       Skipped: zones whose rise <= stepLimit, zones the vehicle's CENTRE is already inside (a parked cycle is free to leave,
 *       never locks), and zones centred inside a declared ramp. Call per vehicle per frame; the list is small (culled by distance).
 *   noVehicleAt(x, z, stepLimit = 0) -> zone | null    point test (ramps exempt)
 *   registerRamp(rect {minX,maxX,minZ,maxZ}) / RAMPS    declared ramps stay drivable (bridges / pulias). The canal band is pre-declared.
 *   registerNoVehicle(zone)                              add a zone at build time (same shapes as above, plus height)
 *   zoneHeightAt(x, z) -> number                         raised height of the zone under a point (0 if none), for step checks
 * Walking is unchanged: nothing here is a collider for people. WALKABLE_RECTS are read live (stairs count as height 1.0).
 */
import { WALKABLE_RECTS } from './walkable.js';
import MAP from './layout/mapData.json' with { type: 'json' };
import SHOP_RECTS from './layout/shopRects.json' with { type: 'json' };

export const STEP_LIMIT = { cycle: 0.08, motor: 0.12, tractor: 0.2, cart: 0.2 };

export const RAMPS = [
  // canal (src/kit/landCanal.js: X 824, half 3 + wall 0.25 + bund 2.2, deck 0.8 with 4.5 m ramps): every crossing of the canal band is a bridge ramp
  { id: 'canal_bridges', minX: 824 - 3.25 - 2.2 - 4.5, maxX: 824 + 3.25 + 2.2 + 4.5, minZ: -340, maxZ: 350 },
];
export function registerRamp(rect) { RAMPS.push(rect); }
const inRect = (q, x, z) => x >= q.minX && x <= q.maxX && z >= q.minZ && z <= q.maxZ;
const inRamp = (x, z) => RAMPS.some((q) => inRect(q, x, z));

const ZONES = [];
export function registerNoVehicle(z) { ZONES.push(z); }

// chowk island and peepal chabutra: round, full pad radius (same numbers as src/kit/landProps.js)
for (const o of MAP.objects) {
  if (o.kind !== 'solids' || !/^Raised platform/.test(o.name)) continue;
  if (o.prefix === 'new_island') ZONES.push({ kind: 'circle', id: 'chowk_island', x: o.cx, z: o.cz, r: Math.min(o.r, 4.9), height: 0.6 });
  else if (o.prefix === 'new_peepal') ZONES.push({ kind: 'circle', id: 'peepal_chabutra', x: o.cx, z: o.cz, r: o.r + 0.35, height: 0.62 });
}
// shop front otla + steps (src/kit/shopsKit.js: shopHouse otla min(1.1, D*0.16) at 0.45 m, shop otla min(1, D*0.18) at 0.35 m; front = local +z)
for (const [key, q] of Object.entries(SHOP_RECTS.rects)) {
  const pre = key.split(' | ')[0];
  if (/cart|kiosk|stand/i.test(pre)) continue; // carts, kiosks and the cycle stand have no otla
  const house = pre === 'new_sqx', otla = house ? Math.min(1.1, q.d * 0.16) : Math.min(1.0, q.d * 0.18), h = house ? 0.45 : 0.35;
  const off = q.d / 2 - otla / 2, s = Math.sin(q.ry), c = Math.cos(q.ry);
  ZONES.push({ kind: 'box', id: `otla:${key}`, cx: q.cx + s * off, cz: q.cz + c * off, w: q.w, d: otla, ry: q.ry, height: h });
}

/** Signed distance (m) from a point to a zone edge; negative inside. */
function dist(zn, x, z) {
  if (zn.kind === 'circle') return Math.hypot(x - zn.x, z - zn.z) - zn.r;
  const dx = x - zn.cx, dz = z - zn.cz, s = Math.sin(zn.ry), c = Math.cos(zn.ry);
  const lx = dx * c - dz * s, lz = dx * s + dz * c; // local x = (cos, -sin), local z = (sin, cos)
  const qx = Math.abs(lx) - zn.w / 2, qz = Math.abs(lz) - zn.d / 2;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
}
function* allZones() {
  yield* ZONES;
  for (const w of WALKABLE_RECTS) yield { kind: 'box', id: 'stairs', cx: (w.minX + w.maxX) / 2, cz: (w.minZ + w.maxZ) / 2, w: w.maxX - w.minX, d: w.maxZ - w.minZ, ry: 0, height: 1.0 };
}
const centreOf = (zn) => (zn.kind === 'circle' ? [zn.x, zn.z] : [zn.cx, zn.cz]);

export function noVehicleAt(x, z, stepLimit = 0) {
  if (inRamp(x, z)) return null;
  for (const zn of allZones()) if (zn.height > stepLimit && dist(zn, x, z) < 0) return zn;
  return null;
}
export function zoneHeightAt(x, z) {
  let h = 0;
  for (const zn of allZones()) if (zn.height > h && dist(zn, x, z) < 0) h = zn.height;
  return h;
}
export function vehicleBlockers(x, z, r, stepLimit) {
  const out = [];
  for (const zn of allZones()) {
    if (zn.height <= stepLimit) continue;
    const d = dist(zn, x, z);
    if (d < 0 || d > r + 2) continue; // centre already inside: free to leave; far away: not needed
    const [cx, cz] = centreOf(zn);
    if (inRamp(cx, cz)) continue;
    out.push(zn);
  }
  return out;
}

// dev/tools only: tools/village-capture.mjs reads the live zone list (incl. stair rects) so the node sweeps see what the game sees
if (typeof window !== 'undefined') window.__noVehicleDump = () => ({ zones: [...allZones()], ramps: RAMPS });
