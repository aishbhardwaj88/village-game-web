#!/usr/bin/env node
/** 3 Dec: generalised from tools/make-driver-lo.mjs (same method). Low-poly SKINNED walker copies of bys_* (15k -> ~3.5k tris): skeleton, joints, UVs, clips idle/walk/run kept, 512 WebP.
 *  node tools/make-walker-lo.mjs [tris]   -> public/assets/models/bys_{m35,m55,w35,w50,girl8,boy10}_lo.glb
 *  (original header of the driver script follows) low-poly SKINNED copies of the seated driver GLBs for the roaming traffic (~5k tris, 512 WebP skin). Skin, joints and UVs kept; the full models stay for the compare view.
 *  Tripo meshes are triangle soup (4 vertices per position: per-face uv / normal), which meshopt cannot collapse; so: weld by POSITION only, simplify, then give every output corner
 *  the original duplicate whose uv is nearest the triangle's first corner (keeps uv islands whole), smooth normals averaged per welded position.
 *  node tools/make-driver-lo.mjs [tris]   -> public/assets/models/{seatrider,autodriver,tractordriver}_lo.glb */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { textureCompress } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const budget = +process.argv[2] || 3500, Q = (x) => Math.round(x * 5e4);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
for (const n of ['bys_m35', 'bys_m55', 'bys_w35', 'bys_w50', 'bys_girl8', 'bys_boy10']) {
  const d = await io.read(`public/assets/models/${n}.glb`), p = d.getRoot().listMeshes()[0].listPrimitives()[0];
  const A = p.getAttribute('POSITION'), cnt = A.getCount(), idx = p.getIndices().getArray(), t0 = idx.length / 3, v = [0, 0, 0];
  const pf = new Float32Array(cnt * 3); for (let i = 0; i < cnt; i++) { A.getElement(i, v); pf.set(v, i * 3); }
  const map = new Map(), rep = [], wid = new Uint32Array(cnt), dups = [];
  for (let i = 0; i < cnt; i++) { const k = `${Q(pf[i * 3])},${Q(pf[i * 3 + 1])},${Q(pf[i * 3 + 2])}`; let w = map.get(k); if (w === undefined) { w = rep.length; map.set(k, w); rep.push(i); dups.push([]); } wid[i] = w; dups[w].push(i); }
  const wp = new Float32Array(rep.length * 3); rep.forEach((o, j) => wp.set(pf.subarray(o * 3, o * 3 + 3), j * 3));
  const widx = new Uint32Array(idx.length); for (let i = 0; i < idx.length; i++) widx[i] = wid[idx[i]];
  const [sidx] = MeshoptSimplifier.simplify(widx, wp, 3, budget * 3, 0.1, []);
  const UV = p.getAttribute('TEXCOORD_0'), NR = p.getAttribute('NORMAL'), u = [0, 0], u2 = [0, 0];
  const nsm = new Float32Array(rep.length * 3), nv = [0, 0, 0]; for (let i = 0; i < cnt; i++) { NR.getElement(i, nv); for (let c = 0; c < 3; c++) nsm[wid[i] * 3 + c] += nv[c]; }
  const outKey = new Map(), outSrc = [], outIdx = new Uint32Array(sidx.length);
  for (let t = 0; t < sidx.length; t += 3) {
    let a0 = dups[sidx[t]][0]; UV.getElement(a0, u);
    for (let c = 0; c < 3; c++) {
      const w = sidx[t + c]; let best = c === 0 ? a0 : dups[w][0], bd = 1e9;
      if (c) for (const o of dups[w]) { UV.getElement(o, u2); const dd = (u2[0] - u[0]) ** 2 + (u2[1] - u[1]) ** 2; if (dd < bd) { bd = dd; best = o; } }
      let j = outKey.get(best); if (j === undefined) { j = outSrc.length; outKey.set(best, j); outSrc.push(best); } outIdx[t + c] = j;
    }
  }
  const m = outSrc.length, set = (acc, arr) => { acc.setArray(arr); };
  for (const sem of p.listSemantics()) {
    const acc = p.getAttribute(sem), ncomp = acc.getElementSize(), src = acc.getArray(), out = new src.constructor(m * ncomp);
    for (let j = 0; j < m; j++) for (let c = 0; c < ncomp; c++) out[j * ncomp + c] = src[outSrc[j] * ncomp + c];
    set(acc, out);
    if (sem === 'NORMAL') for (let j = 0; j < m; j++) { const w = wid[outSrc[j]], l = Math.hypot(nsm[w * 3], nsm[w * 3 + 1], nsm[w * 3 + 2]) || 1; acc.setElement(j, [nsm[w * 3] / l, nsm[w * 3 + 1] / l, nsm[w * 3 + 2] / l]); }
  }
  p.getIndices().setArray(m > 65535 ? outIdx : new Uint16Array(outIdx));
  await d.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 80 }));
  await io.write(`public/assets/models/${n}_lo.glb`, d);
  console.log(n, t0, '->', sidx.length / 3, 'verts', m);
}
