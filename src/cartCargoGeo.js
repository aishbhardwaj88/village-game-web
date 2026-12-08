/**
 * 4 Dec: pure geometry for the cargo on tractor trolleys and bullock carts (no textures, no browser: tools/cart-cargo-check.mjs imports this file).
 * buildCargo(kind, bed, seed) -> { geometry, mat, tris }: ONE merged BufferGeometry (position, normal, uv, color) in the vehicle's local frame.
 * bed = { x0, x1, z0, z1, y0, top }: the usable inside of the bed (m). Every vertex is clamped into it at the end, so cargo can never poke out of the
 * sides, sink under the floor, or exceed `top` (kept well under 4 m). UVs are triplanar in metres (one texture repeat per metre, set on the material).
 * Colours are per-vertex multipliers of the shared library texture (never flat colour, whites capped far below #dcd6c6).
 * mat: 'thatch' (straw, sugarcane, wheat sheaves), 'jute' (sacks), 'metal_shop' (milk cans): all library sets from src/materials.js.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const KINDS = ['straw', 'cane', 'sacks', 'sheaves', 'cans'];
export const MAT_OF = { straw: 'thatch', cane: 'thatch', sheaves: 'thatch', sacks: 'jute', cans: 'metal_shop' };
// usable bed interiors, vehicle-local metres at scale 1 (measured from the GLBs 4 Dec: trailer_pack floor 0.64 m, inner width +-0.58, body z -1.63..0.49; bull_cart deck ~0.96 m, rails +-0.40)
export const BEDS = {
  trailer_pack: { x0: -0.52, x1: 0.52, z0: -1.58, z1: 0.43, y0: 0.65, top: 2.45 },
  bull_cart: { x0: -0.38, x1: 0.38, z0: -2.15, z1: -0.40, y0: 0.96, top: 2.5 },
};
export const scaledBed = (b, s = 1) => ({ x0: b.x0 * s, x1: b.x1 * s, z0: b.z0 * s, z1: b.z1 * s, y0: b.y0 * s, top: b.top * s });

function rngOf(seed) { let s = (seed * 2654435761 + 1013904223) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const lerp = (a, b, t) => a + (b - a) * t;

/** apply transform, bake colour (rgb multiplier), return a non-indexed geometry */
function part(geo, pos, rot, scl, rgb) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scl)));
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = rgb[0]; c[i * 3 + 1] = rgb[1]; c[i * 3 + 2] = rgb[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
/** colour = base (r,g,b in 0..1) x jitter; every channel stays <= 0.82 (far under #dcd6c6) */
const tone = (base, r, j = 0.12) => { const k = 1 - j / 2 + r() * j; return base.map((v) => Math.min(0.82, v * k)); };

function lump(r, rx, ry, rz, x, y, z, rgb, noise = 0.05) { // low-poly ellipsoid with a little surface noise
  const g = new THREE.SphereGeometry(1, 8, 5);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const f = 1 + (r() - 0.5) * 2 * noise; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); }
  return part(g, [x, y, z], [0, 0, 0], [rx, ry, rz], rgb);
}

const GEN = {
  straw(bed, r) { // bhusa stack: a loaf with lumps on top and at the sides
    const W = bed.x1 - bed.x0, L = bed.z1 - bed.z0, cx = (bed.x0 + bed.x1) / 2, cz = (bed.z0 + bed.z1) / 2, base = [0.80, 0.72, 0.50], out = [];
    const h = lerp(0.95, 1.35, r());
    out.push(lump(r, W / 2, h, L / 2, cx, bed.y0 + 0.1, cz, tone(base, r), 0.05));
    const n = 7 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const rx = lerp(0.18, 0.3, r()), rz = lerp(0.3, 0.5, r()), ry = lerp(0.18, 0.3, r());
      out.push(lump(r, rx, ry, rz, cx + (r() - 0.5) * (W - 2 * rx), bed.y0 + h * lerp(0.35, 0.85, r()), bed.z0 + rz + r() * (L - 2 * rz), tone(base, r, 0.2), 0.12));
    }
    return out;
  },
  cane(bed, r) { // sugarcane bundles lying along the bed, pyramid of rows, a few leaf tufts at the rear
    const W = bed.x1 - bed.x0, L = bed.z1 - bed.z0, cx = (bed.x0 + bed.x1) / 2, rad = 0.05, out = [], base = [0.56, 0.62, 0.30];
    const cyl = new THREE.CylinderGeometry(rad, rad * 0.9, 1, 6, 1);
    let row = Math.floor(W / (rad * 2.05)), y = bed.y0 + rad;
    for (let layer = 0; layer < 9 && row > 1; layer++, row--) {
      for (let i = 0; i < row; i++) {
        const len = L * lerp(0.9, 1, r()), x = cx + (i - (row - 1) / 2) * rad * 2.05;
        out.push(part(cyl, [x, y, bed.z0 + len / 2 + (r() * (L - len))], [Math.PI / 2, 0, (r() - 0.5) * 0.04], [1, len, 1], tone(base, r, 0.25)));
      }
      y += rad * 1.8;
    }
    const tuft = new THREE.ConeGeometry(0.1, 0.4, 5, 1, true);
    for (let i = 0; i < 4; i++) out.push(part(tuft, [cx + (r() - 0.5) * (W - 0.3), y + 0.05, bed.z0 + 0.15 + r() * 0.2], [-1.2 + r() * 0.3, 0, (r() - 0.5) * 0.6], [1, 1, 1], tone([0.36, 0.52, 0.2], r, 0.2)));
    return out;
  },
  sacks(bed, r) { // stacked jute sacks, brick-bonded
    const W = bed.x1 - bed.x0, L = bed.z1 - bed.z0, cx = (bed.x0 + bed.x1) / 2, out = [], base = [0.74, 0.60, 0.40];
    const nx = W > 0.9 ? 2 : 1 + (W > 0.7 ? 1 : 0), nz = Math.max(2, Math.round(L / 0.72)), a = W / nx - 0.01, c = L / nz - 0.01, h = 0.3;
    const layers = 3 + Math.floor(r() * 2);
    for (let k = 0; k < layers; k++) {
      const frac = k === layers - 1 ? 0.5 + r() * 0.3 : 1, shift = k % 2 ? 0.5 : 0;
      for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) {
        if (r() > frac) continue;
        const zc = bed.z0 + (iz + 0.5 + (shift ? (iz === nz - 1 ? -0.5 : 0.5) * 0.4 : 0)) * (L / nz);
        out.push(lump(r, a / 2, h / 2 * 1.15, c / 2, bed.x0 + (ix + 0.5) * (W / nx) + (r() - 0.5) * 0.02, bed.y0 + h * 0.5 + k * h * 0.9, zc, tone(base, r, 0.22), 0.06));
      }
    }
    return out;
  },
  sheaves(bed, r) { // wheat sheaves lying across the bed in layers, golden straw tone, tied band as a darker ring
    const W = bed.x1 - bed.x0, L = bed.z1 - bed.z0, cx = (bed.x0 + bed.x1) / 2, out = [], base = [0.78, 0.64, 0.30];
    const sh = new THREE.CylinderGeometry(0.15, 0.09, 1, 6, 1), band = new THREE.CylinderGeometry(0.115, 0.115, 0.07, 6, 1);
    const pitch = 0.27, n = Math.floor(L / pitch), layers = 4 + Math.floor(r() * 2);
    for (let k = 0; k < layers; k++) {
      const len = (W - 0.04) * (1 - k * 0.08), off = k % 2 ? pitch / 2 : 0;
      for (let i = 0; i < n - (off ? 1 : 0); i++) {
        const z = bed.z0 + 0.15 + off + i * pitch + (r() - 0.5) * 0.02, y = bed.y0 + 0.14 + k * 0.2, flip = (i + k) % 2 ? 1 : -1;
        out.push(part(sh, [cx, y, z], [0, 0, flip * Math.PI / 2], [1, len, 1], tone(base, r, 0.22)));
        out.push(part(band, [cx + flip * -len * 0.1, y, z], [0, 0, Math.PI / 2], [1, 1, 1], tone([0.42, 0.3, 0.14], r, 0.2)));
      }
    }
    return out;
  },
  cans(bed, r) { // milk cans standing upright in rows (steel body, darker lid)
    const W = bed.x1 - bed.x0, L = bed.z1 - bed.z0, out = [], steel = [0.55, 0.57, 0.58], lid = [0.38, 0.4, 0.42];
    const rad = 0.17, nx = Math.max(1, Math.floor(W / (rad * 2.1))), nz = Math.max(1, Math.floor(L / (rad * 2.1)));
    const body = new THREE.CylinderGeometry(rad, rad * 1.04, 0.6, 20, 1), neck = new THREE.CylinderGeometry(rad * 0.62, rad, 0.14, 20, 1), top = new THREE.CylinderGeometry(rad * 0.66, rad * 0.66, 0.05, 20, 1);
    const miss = r() < 0.5 ? Math.floor(r() * nx * nz) : -1;
    for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) {
      if (ix * nz + iz === miss) continue;
      const x = bed.x0 + (ix + 0.5) * (W / nx), z = bed.z0 + (iz + 0.5) * (L / nz), c = tone(steel, r, 0.16), tilt = (r() - 0.5) * 0.02;
      out.push(part(body, [x, bed.y0 + 0.3, z], [tilt, 0, 0], [1, 1, 1], c), part(neck, [x, bed.y0 + 0.67, z], [tilt, 0, 0], [1, 1, 1], c), part(top, [x, bed.y0 + 0.765, z], [tilt, 0, 0], [1, 1, 1], tone(lid, r, 0.2)));
    }
    return out;
  },
};

export function buildCargo(kind, bed, seed = 1) {
  const r = rngOf(seed + kind.length * 977), parts = GEN[kind](bed, r);
  const geometry = mergeGeometries(parts, false);
  const p = geometry.attributes.position, nrm = geometry.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { // clamp into the bed (shape-preserving for everything that was already inside), then triplanar UV in metres
    p.setXYZ(i, Math.min(bed.x1, Math.max(bed.x0, p.getX(i))), Math.min(bed.top, Math.max(bed.y0, p.getY(i))), Math.min(bed.z1, Math.max(bed.z0, p.getZ(i))));
    const ax = Math.abs(nrm.getX(i)), ay = Math.abs(nrm.getY(i)), az = Math.abs(nrm.getZ(i));
    if (ay >= ax && ay >= az) { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getZ(i); } else if (ax >= az) { uv[i * 2] = p.getZ(i); uv[i * 2 + 1] = p.getY(i); } else { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getY(i); }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  parts.forEach((g) => g.dispose());
  return { geometry, mat: MAT_OF[kind], tris: p.count / 3 };
}
