#!/usr/bin/env node
/** UV fidelity audit for the low-poly skinned copies (no GPU). For every output triangle: nearest original triangle surface to its centroid (spatial grid),
 *  compare the centroid UV (mean of the 3 corner UVs) with the original's UV interpolated at that point. Reports share of triangles with error > 0.02 and the max.
 *  node tools/audit-lo-uv.mjs [name ...]   (default: all lo models; name = file stem without .glb, e.g. bys_m35_lo people_m35_lo seatrider_lo) */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const D = 'public/assets/models/', TH = 0.02;
const full = (n) => n.replace(/^people_/, 'bys_').replace(/_lo$/, '');
async function load(f) {
  const d = await io.read(D + f + '.glb'), p = d.getRoot().listMeshes()[0].listPrimitives()[0];
  const P = p.getAttribute('POSITION'), U = p.getAttribute('TEXCOORD_0'), idx = p.getIndices().getArray(), pos = [], uv = [], v = [0, 0, 0], u = [0, 0];
  for (let i = 0; i < P.getCount(); i++) { P.getElement(i, v); pos.push(v.slice()); U.getElement(i, u); uv.push(u.slice()); }
  const R = d.getRoot(), sk = R.listSkins()[0], sig = JSON.stringify([R.listNodes().map((n) => [n.getName(), n.getTranslation(), n.getRotation(), n.getScale()]), sk ? [sk.listJoints().map((j) => j.getName()), Array.from(sk.getInverseBindMatrices().getArray())] : 0, R.listAnimations().map((a) => a.getName())]);
  return { pos, uv, idx, sig };
}
function closest(p, a, b, c) { // Ericson, returns [dist2, u, v, w] barycentric
  const sub = (x, y) => [x[0] - y[0], x[1] - y[1], x[2] - y[2]], dot = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap);
  let bu, bv, bw;
  if (d1 <= 0 && d2 <= 0) { bu = 1; bv = 0; bw = 0; }
  else {
    const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp), vc = d1 * d4 - d3 * d2;
    if (d3 >= 0 && d4 <= d3) { bu = 0; bv = 1; bw = 0; }
    else if (vc <= 0 && d1 >= 0 && d3 <= 0) { const t = d1 / (d1 - d3); bu = 1 - t; bv = t; bw = 0; }
    else {
      const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp), vb = d5 * d2 - d1 * d6;
      if (d6 >= 0 && d5 <= d6) { bu = 0; bv = 0; bw = 1; }
      else if (vb <= 0 && d2 >= 0 && d6 <= 0) { const t = d2 / (d2 - d6); bu = 1 - t; bv = 0; bw = t; }
      else {
        const va = d3 * d6 - d5 * d4;
        if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const t = (d4 - d3) / ((d4 - d3) + (d5 - d6)); bu = 0; bv = 1 - t; bw = t; }
        else { const den = 1 / (va + vb + vc); bv = vb * den; bw = vc * den; bu = 1 - bv - bw; }
      }
    }
  }
  const q = [bu * a[0] + bv * b[0] + bw * c[0], bu * a[1] + bv * b[1] + bw * c[1], bu * a[2] + bv * b[2] + bw * c[2]];
  return [(q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2, bu, bv, bw];
}
function audit(F, L) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of F.pos) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], p[c]); hi[c] = Math.max(hi[c], p[c]); }
  const N = 32, cs = [0, 1, 2].map((c) => (hi[c] - lo[c]) / N + 1e-9), cell = (p) => [0, 1, 2].map((c) => Math.min(N - 1, Math.max(0, Math.floor((p[c] - lo[c]) / cs[c]))));
  const grid = new Map(), key = (x, y, z) => (x * N + y) * N + z, nt = F.idx.length / 3;
  for (let t = 0; t < nt; t++) {
    const P = [0, 1, 2].map((k) => F.pos[F.idx[t * 3 + k]]), a = cell([0, 1, 2].map((c) => Math.min(P[0][c], P[1][c], P[2][c]))), b = cell([0, 1, 2].map((c) => Math.max(P[0][c], P[1][c], P[2][c])));
    for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) { const k = key(x, y, z); (grid.get(k) || grid.set(k, []).get(k)).push(t); }
  }
  const errs = [], mc = Math.min(...cs), TOL = 0.004 * (hi[1] - lo[1]);
  for (let t = 0; t < L.idx.length / 3; t++) {
    const I = [0, 1, 2].map((k) => L.idx[t * 3 + k]), c = [0, 1, 2].map((a) => (L.pos[I[0]][a] + L.pos[I[1]][a] + L.pos[I[2]][a]) / 3), cu = [0, 1].map((a) => (L.uv[I[0]][a] + L.uv[I[1]][a] + L.uv[I[2]][a]) / 3);
    const cc = cell(c); let best = null, bd = 1e18; const cand = [];
    for (let r = 0; r < N; r++) {
      for (let x = Math.max(0, cc[0] - r); x <= Math.min(N - 1, cc[0] + r); x++) for (let y = Math.max(0, cc[1] - r); y <= Math.min(N - 1, cc[1] + r); y++) for (let z = Math.max(0, cc[2] - r); z <= Math.min(N - 1, cc[2] + r); z++) {
        if (Math.max(Math.abs(x - cc[0]), Math.abs(y - cc[1]), Math.abs(z - cc[2])) !== r) continue;
        for (const ot of grid.get(key(x, y, z)) || []) {
          const T = [0, 1, 2].map((k) => F.idx[ot * 3 + k]), res = closest(c, F.pos[T[0]], F.pos[T[1]], F.pos[T[2]]);
          cand.push([T, res]); if (res[0] < bd) { bd = res[0]; best = [T, res]; }
        }
      }
      if (best && Math.sqrt(bd) <= r * mc) break;
    }
    // tolerance: original surfaces within TOL of the nearest (coincident seam duplicates, thin parts) all count as the same surface point; the best UV match among them is the error
    let e = 1e9; const lim = (Math.sqrt(bd) + TOL) ** 2;
    for (const [T, res] of cand) { if (res[0] > lim) continue; const ou = [0, 1].map((a) => res[1] * F.uv[T[0]][a] + res[2] * F.uv[T[1]][a] + res[3] * F.uv[T[2]][a]); e = Math.min(e, Math.hypot(ou[0] - cu[0], ou[1] - cu[1])); }
    errs.push(e);
  }
  const bad = errs.filter((e) => e > TH).length; return { tris: errs.length, bad, frac: bad / errs.length, max: Math.max(...errs), mean: errs.reduce((a, b) => a + b, 0) / errs.length };
}
const all = ['bys_m35', 'bys_m55', 'bys_w35', 'bys_w50', 'bys_girl8', 'bys_boy10'].map((n) => n + '_lo').concat(['seatrider_lo', 'autodriver_lo', 'tractordriver_lo'], ['m35', 'm55', 'w35', 'w50', 'girl8', 'boy10'].map((n) => `people_${n}_lo`));
const names = process.argv.length > 2 ? process.argv.slice(2) : all;
console.log('model'.padEnd(20), 'fullTris loTris  >0.02   max    mean   KB');
for (const n of names) {
  const F = await load(full(n)), L = await load(n), r = audit(F, L);
  console.log(n.padEnd(20), String(F.idx.length / 3).padStart(7), String(r.tris).padStart(6), (r.frac * 100).toFixed(1).padStart(6) + '%', r.max.toFixed(3).padStart(6), r.mean.toFixed(4).padStart(7), String(Math.round(fs.statSync(D + n + '.glb').size / 1024)).padStart(5), r.frac > 0.02 ? 'BAD' : 'ok', F.sig === L.sig ? 'skel=' : 'SKEL-DIFF');
}
