/**
 * Hidden-vehicle gate (8 Dec 2026, bug bash 23 + 24). Pure maths, no three.js: tools/vehicle-hidden-check.mjs and the game's own
 * placement code read the same rule. A parked or spawned vehicle never stands in open water (canal, pond, johad, tank, channel) and never
 * inside a crop-field polygon of the approved map (kind 'crops', label new_field); its whole footprint (length x width along the heading) is
 * tested, so a vehicle on the field-edge track is fine, one with a wheel in the crops is not.
 *   hiddenReason(x, z, yaw, len, wid)  -> null when the spot is fine, else a plain-English reason
 */
import { getLayout } from './layout/layout.js';
import { waterAt } from './waterZones.js';

let FIELDS = null;
const bboxOf = (rg) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of rg) { if (x < a) a = x; if (x > c) c = x; if (z < b) b = z; if (z > d) d = z; } return [a, b, c, d]; };
export function cropFields() {
  if (FIELDS) return FIELDS;
  FIELDS = getLayout().objects.filter((o) => o.kind === 'crops' && /new_field/.test(o.label) && o.rings?.[0]).map((o) => ({ name: (o.label.split('|')[1] || 'field').trim(), rg: o.rings[0], bb: bboxOf(o.rings[0]) }));
  return FIELDS;
}
function inRing(rg, x, z) {
  let c = false;
  for (let i = 0, j = rg.length - 1; i < rg.length; j = i++) { const [xi, zi] = rg[i], [xj, zj] = rg[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; }
  return c;
}
function edgeDist(rg, x, z) {
  let b = 1e9;
  for (let i = 0; i < rg.length; i++) {
    const a = rg[i], c = rg[(i + 1) % rg.length], dx = c[0] - a[0], dz = c[1] - a[1], L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
    b = Math.min(b, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return b;
}
/** The crop field (name) that (x, z) is inside by at least `depth` m, or null. */
export function cropFieldAt(x, z, depth = 0) {
  for (const f of cropFields()) {
    const b = f.bb; if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
    if (inRing(f.rg, x, z) && (depth <= 0 || edgeDist(f.rg, x, z) > depth)) return f.name;
  }
  return null;
}
/** Footprint sample points: centre, corners, edge midpoints and a 0.5 m grid (heading frame: local +z along (sin yaw, cos yaw)). */
export function footprintPoints(x, z, yaw, len, wid, step = 0.5) {
  len = Math.max(len, 0.1); wid = Math.max(wid, 0.1);
  const fx = Math.sin(yaw), fz = Math.cos(yaw), sx = fz, sz = -fx, out = [];
  for (let a = -len / 2; a <= len / 2 + 1e-9; a += Math.min(step, len / 2)) for (let b = -wid / 2; b <= wid / 2 + 1e-9; b += Math.min(step, wid / 2)) out.push([x + fx * a + sx * b, z + fz * a + sz * b]);
  return out;
}
export function hiddenReason(x, z, yaw, len, wid) {
  const wc = waterAt(x, z, 0); if (wc) return 'centre in water (' + wc + ')';
  const fc = cropFieldAt(x, z, 0); if (fc) return 'centre inside crop field (' + fc + ')';
  for (const [px, pz] of footprintPoints(x, z, yaw, len, wid)) {
    const w = waterAt(px, pz, 0); if (w) return 'footprint in water (' + w + ')';
    const f = cropFieldAt(px, pz, 0.3); if (f) return 'footprint overlaps crop field (' + f + ')';
  }
  return null;
}
