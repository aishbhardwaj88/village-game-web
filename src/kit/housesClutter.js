import { GB } from './housesGeom.js';
import { CELL } from './housesMaterial.js';
import { matkaGeometry } from '../matkaGeo.js'; // 7 Dec: the real downloaded earthen pot (props_free/matka.glb) replaces the 12-sided lathes

/**
 * Front clutter for the house kit (S7 sprint): things that live on a UP village house front. Only placed on fronts (the
 * backs of back-to-back rows are never seen). Each is built at the origin, +z toward the gali, on the shared atlas.
 * The tulsi plant itself is organic and is never code-built: the chaura (the plastered planter) is built here and the plant
 * goes on top from the game's real tulsi model (wiring: see docs/s7/houses.md).
 */
const W = { cell: CELL.wood, col: [0.85, 0.76, 0.64] };

export const CLUTTER = {
  /** Charpai lying FLAT on its four legs (1.9 x 1.0 x 0.45 m, long axis along x, centred at the origin on the ground):
   *  wooden frame, four turned legs, woven cotton tape (nawar) bed. Never stood on its side. */
  charpai(g) {
    const L = 1.9, B = 1.0, H = 0.45, t = 0.07, lw = { ...W, col: [0.72, 0.6, 0.48] };
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(sx * (L / 2 - 0.06) - 0.04, sx * (L / 2 - 0.06) + 0.04, 0, H - 0.05, sz * (B / 2 - 0.06) - 0.04, sz * (B / 2 - 0.06) + 0.04, lw);
    g.box(-L / 2, L / 2, H - 0.07, H, -B / 2, -B / 2 + t, lw);
    g.box(-L / 2, L / 2, H - 0.07, H, B / 2 - t, B / 2, lw);
    g.box(-L / 2, -L / 2 + t, H - 0.07, H, -B / 2, B / 2, lw);
    g.box(L / 2 - t, L / 2, H - 0.07, H, -B / 2, B / 2, lw);
    const tape = { cell: CELL.plaster, col: [0.7, 0.66, 0.58] }; // cotton nawar, greyed with use
    for (let x = -L / 2 + t; x < L / 2 - t - 0.03; x += 0.075) g.box(x, x + 0.03, H - 0.035, H - 0.02, -B / 2 + t, B / 2 - t, tape);
    for (let z = -B / 2 + t; z < B / 2 - t - 0.03; z += 0.075) g.box(-L / 2 + t, L / 2 - t, H - 0.02, H - 0.005, z, z + 0.03, tape);
  },
  /**
   * LPG cylinder, 7 Dec rebuild (smooth, 24 sides): rounded domed bottom and top, foot ring, collar ring with a guard, brass-grey valve with a
   * handle, sun-faded red paint with darker scuffs low down and a lighter weathered band on the sun side. No lettering, no brand. 14.2 kg size (0.31 m x 0.6 m).
   * Built once per kind and instanced by the house batch, so every house shares one geometry.
   */
  cylinder(g) {
    const SEG = 24, arc = (r0, y0, r1, y1, steps, bulge) => Array.from({ length: steps + 1 }, (_, i) => { const t = i / steps, a = t * Math.PI / 2; return bulge ? [r0 + (r1 - r0) * Math.sin(a), y0 + (y1 - y0) * (1 - Math.cos(a))] : [r0 + (r1 - r0) * (1 - Math.cos(a)), y0 + (y1 - y0) * Math.sin(a)]; });
    const scuff = (y, k) => { const w = 0.86 + 0.14 * Math.sin(k * 2.1 + y * 17) * Math.cos(y * 9 + k); const low = y < 0.16 ? 0.72 + y * 1.7 : 1; return [w * low, w * low, w * low]; };
    const Red = { cell: CELL.rust, col: [0.95, 0.34, 0.28], colFn: scuff };
    // body: foot ring, domed bottom, straight wall, domed top, collar flange
    const body = [[0.115, 0], [0.128, 0.004], [0.13, 0.04], [0.122, 0.048], ...arc(0.122, 0.048, 0.155, 0.12, 5, true).slice(1), [0.156, 0.3], [0.156, 0.44],
      ...arc(0.156, 0.44, 0.075, 0.57, 6, false).slice(1), [0.07, 0.575]];
    g.slathe(0, 0, body, SEG, Red);
    const Steel = { cell: CELL.rust, col: [0.62, 0.6, 0.57] };
    g.slathe(0, 0, [[0.07, 0.575], [0.09, 0.58], [0.092, 0.6], [0.088, 0.615], [0.06, 0.62]], SEG, Red);   // collar ring (same paint)
    g.slathe(0, 0, [[0.06, 0.62], [0.04, 0.625], [0.038, 0.66], [0.046, 0.668], [0.04, 0.69], [0.0, 0.695]], 14, Steel); // valve body and cap
    g.slathe(0.0, 0.0, [[0.028, 0.66], [0.028, 0.705]], 10, Steel); // regulator stem
    // handle guard: two uprights and a top rail on the collar, valve handle bar across the stem
    for (const sx of [-1, 1]) g.bar([sx * 0.085, 0.6, 0], [sx * 0.085, 0.72, 0], 0.014, Red);
    g.bar([-0.085, 0.72, 0], [0.085, 0.72, 0], 0.014, Red);
    g.bar([-0.05, 0.69, 0.0], [0.05, 0.69, 0.0], 0.012, Steel);
  },
  /** Black roadster bicycle leaning on its stand: two wheels with spokes, diamond frame, carrier, saddle, handlebar. */
  bicycle(g) {
    const B = { cell: CELL.rust, col: [0.16, 0.16, 0.17] }, Tyre = { cell: CELL.concrete, col: [0.08, 0.08, 0.08] }, Ch = { cell: CELL.rust, col: [0.7, 0.7, 0.7] };
    const r = 0.34, seg = 18;
    for (const cx of [-0.56, 0.56]) {
      for (let k = 0; k < seg; k++) {
        const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
        g.bar([cx + Math.cos(a0) * r, r + Math.sin(a0) * r, 0], [cx + Math.cos(a1) * r, r + Math.sin(a1) * r, 0], 0.035, Tyre);
        if (k % 3 === 0) g.bar([cx, r, 0], [cx + Math.cos(a0) * (r - 0.03), r + Math.sin(a0) * (r - 0.03), 0], 0.004, Ch);
      }
    }
    const P = (x, y) => [x, y, 0];
    const bb = P(0.0, 0.3), seat = P(-0.12, 0.85), head = P(0.42, 0.88), rear = P(-0.56, 0.34), front = P(0.56, 0.34);
    for (const [a, b] of [[bb, seat], [seat, head], [bb, head], [bb, rear], [seat, rear], [head, front]]) g.bar(a, b, 0.032, B);
    g.bar([-0.56, 0.72, 0], [-0.12, 0.8, 0], 0.025, B); // carrier
    g.box(-0.22, -0.02, 0.9, 0.95, -0.07, 0.07, { cell: CELL.wood, col: [0.25, 0.2, 0.18] }); // saddle
    g.bar([0.42, 0.88, 0], [0.4, 1.02, 0], 0.03, B);
    g.bar([0.38, 1.02, -0.27], [0.38, 1.02, 0.27], 0.025, Ch);
    g.bar([0.02, 0.3, 0.08], [-0.1, 0.0, 0.18], 0.02, B); // stand
  },
  /** Tulsi chaura: stepped plastered planter (the plant comes from the game's tulsi model). */
  tulsi(g) {
    const P = { cell: CELL.plaster, paint: 1, col: [1, 1, 1] };
    g.box(-0.32, 0.32, 0, 0.12, -0.32, 0.32, { ...P, skip: 'ny' });
    g.box(-0.24, 0.24, 0.12, 0.72, -0.24, 0.24, { ...P, skip: 'ny' });
    g.box(-0.29, 0.29, 0.72, 0.8, -0.29, 0.29, { ...P, skip: 'ny', colTop: [0.55, 0.45, 0.38] });
    g.box(-0.21, 0.21, 0.8, 0.81, -0.21, 0.21, { cell: CELL.mud, col: [0.55, 0.45, 0.35], skip: 'ny' }); // soil
    g.box(-0.08, 0.08, 0.35, 0.5, 0.239, 0.245, { cell: CELL.concrete, col: [0.15, 0.13, 0.12], skip: 'ny nz' }); // diya niche
  },
  /** Two real earthen matkas (the downloaded model) on an iron stand, a third on the ground: smooth, each a different size, yaw and clay tint. */
  matka(g) {
    const C = { cell: CELL.terracotta, col: [1, 0.92, 0.85] }, R = { cell: CELL.rust, col: [0.45, 0.43, 0.42] };
    for (const [x, z] of [[-0.22, -0.2], [0.22, -0.2], [0.22, 0.2], [-0.22, 0.2]]) g.box(x - 0.015, x + 0.015, 0, 0.45, z - 0.015, z + 0.015, R);
    g.box(-0.26, 0.26, 0.42, 0.45, -0.24, 0.24, R);
    g.mesh(matkaGeometry(0.42), [-0.12, 0.45, 0, 0.6, 1, 1], C);
    g.mesh(matkaGeometry(0.36), [0.15, 0.47, 0.02, 2.4, 1.04, 0.97], { ...C, col: [0.92, 0.82, 0.74] });
    g.mesh(matkaGeometry(0.4), [0.55, 0, 0.1, 4.1, 0.94, 1.06], { ...C, col: [0.95, 0.86, 0.78] });
  },
  /** Steel bucket and a low wooden stool (patla) by the step. */
  bucket(g) {
    const S = { cell: CELL.rust, col: [0.85, 0.85, 0.85] };
    g.lathe(0, 0, [[0, 0.01], [0.13, 0.01], [0.16, 0.3], [0.17, 0.31], [0.155, 0.31]], 12, S);
    g.bar([-0.16, 0.31, 0], [0, 0.45, 0], 0.01, S); g.bar([0, 0.45, 0], [0.16, 0.31, 0], 0.01, S);
    g.box(0.35, 0.75, 0.12, 0.17, -0.15, 0.15, W);
    g.box(0.37, 0.42, 0, 0.12, -0.13, 0.13, W); g.box(0.68, 0.73, 0, 0.12, -0.13, 0.13, W);
  },
};

export function buildClutter(kind) {
  const g = new GB();
  CLUTTER[kind](g);
  return g;
}
export const CLUTTER_KINDS = Object.keys(CLUTTER);
