/**
 * Water footprints for placement gates (8 Dec 2026, bug bash 22 and 24). Pure data and maths, no three.js, so the node checks
 * (tools/water-prop-check.mjs, tools/vehicle-hidden-check.mjs) and the game read the same shapes.
 * RULE: no pole, lamp, sign, prop, building or vehicle stands inside open water (village pond, johad, map ponds, temple tank,
 * canal water, field channels). Lotus, reeds, ghat steps, washing stones and boats are the only intentional exceptions and are
 * built by the water's own builders, never through these gates.
 *   waterRings()       [{ name, rg, bb }]   map water polygons + the two anchor blob ponds sampled as rings
 *   inWater(x, z, pad) true when (x, z) is inside open water or within pad metres of its edge
 */
import { getLayout } from './layout/layout.js';
import { BLOB_DIPS, blobEdge } from './dips.js';

let RINGS = null;
const nm = (o) => (o.label.split('|')[1] || o.name || '').trim();
const bboxOf = (rg) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of rg) { if (x < a) a = x; if (x > c) c = x; if (z < b) b = z; if (z > d) d = z; } return [a, b, c, d]; };

export function waterRings() {
  if (RINGS) return RINGS;
  RINGS = [];
  for (const o of getLayout().objects) {
    if (o.kind !== 'ground' || !o.rings?.[0]) continue;
    const n = nm(o);
    if (/bank|steps/i.test(n)) continue;
    if (/pond$|^Temple pond$|canal water|Water channel/.test(n)) RINGS.push({ name: n, rg: o.rings[0], bb: bboxOf(o.rings[0]) });
  }
  for (const id of Object.keys(BLOB_DIPS)) { // the village pond and johad: same outline as src/water.js blobWaterGeometry (z mirrored)
    const d = BLOB_DIPS[id], rg = [];
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, e = d.R * blobEdge(a, d.seed); rg.push([d.x + Math.cos(a) * e, d.z - Math.sin(a) * e]); }
    RINGS.push({ name: id, rg, bb: bboxOf(rg) });
  }
  return RINGS;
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
/** The water body (name) that (x, z) is in, or within pad m of; null when dry. */
export function waterAt(x, z, pad = 0) {
  for (const w of waterRings()) {
    const b = w.bb;
    if (x < b[0] - pad || x > b[2] + pad || z < b[1] - pad || z > b[3] + pad) continue;
    if (inRing(w.rg, x, z) || (pad > 0 && edgeDist(w.rg, x, z) < pad)) return w.name;
  }
  return null;
}
export const inWater = (x, z, pad = 0) => waterAt(x, z, pad) !== null;
