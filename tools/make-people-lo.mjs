#!/usr/bin/env node
/** 3 Dec: low-poly SKINNED copies of the six bystander bases for the static people (shopkeepers, vendors, customers; src/staticPeople.js bakes the idle pose at load).
 *  Same method as tools/make-driver-lo.mjs (weld by position, simplify, keep uv islands, 512 WebP skin, clips kept). ~2k tris each.
 *  node tools/make-people-lo.mjs [tris]   -> public/assets/models/people_{m35,m55,w35,w50,girl8,boy10}_lo.glb */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { textureCompress } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { cleanAtlas, applyVertexColour } from './people-atlas-clean.mjs';
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const UVW = +process.argv[3] || 1, budget = +process.argv[2] || 2000, Q = (x) => Math.round(x * 5e4);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
for (const n of ['m35', 'm55', 'w35', 'w50', 'girl8', 'boy10']) {
  const d = await io.read(`public/assets/models/bys_${n}.glb`), p = d.getRoot().listMeshes()[0].listPrimitives()[0];
  const A = p.getAttribute('POSITION'), cnt = A.getCount(), idx = p.getIndices().getArray(), t0 = idx.length / 3, v = [0, 0, 0];
  const pf = new Float32Array(cnt * 3); for (let i = 0; i < cnt; i++) { A.getElement(i, v); pf.set(v, i * 3); }
  // weld by position AND uv (keeps uv seams as real borders), then simplify with the uv as a weighted attribute so islands stay intact (position-only welding shattered the skin atlas, 3 Dec)
  const UV = p.getAttribute('TEXCOORD_0'), NR = p.getAttribute('NORMAL'), u = [0, 0];
  const map = new Map(), rep = [], wid = new Uint32Array(cnt), pw = new Map(), pid = new Uint32Array(cnt), pdups = [];
  for (let i = 0; i < cnt; i++) {
    const k = `${Q(pf[i * 3])},${Q(pf[i * 3 + 1])},${Q(pf[i * 3 + 2])}`; UV.getElement(i, u);
    let pp = pw.get(k); if (pp === undefined) { pp = pdups.length; pw.set(k, pp); pdups.push([]); } pid[i] = pp; pdups[pp].push(i);
    const kk = `${k}|${Math.round(u[0] * 4096)},${Math.round(u[1] * 4096)}`; let w = map.get(kk); if (w === undefined) { w = rep.length; map.set(kk, w); rep.push(i); } wid[i] = w;
  }
  const wp = new Float32Array(rep.length * 3), wa = new Float32Array(rep.length * 2); rep.forEach((o, j) => { wp.set(pf.subarray(o * 3, o * 3 + 3), j * 3); UV.getElement(o, u); wa[j * 2] = u[0]; wa[j * 2 + 1] = u[1]; });
  const widx = new Uint32Array(idx.length); for (let i = 0; i < idx.length; i++) widx[i] = wid[idx[i]];
  const [sidx] = MeshoptSimplifier.simplifyWithAttributes(widx, wp, 3, wa, 2, [UVW, UVW], null, budget * 3, 0.5, []);
  const nsm = new Float32Array(pdups.length * 3), nv = [0, 0, 0]; for (let i = 0; i < cnt; i++) { NR.getElement(i, nv); for (let c = 0; c < 3; c++) nsm[pid[i] * 3 + c] += nv[c]; }
  const outKey = new Map(), outSrc = [], outIdx = new Uint32Array(sidx.length);
  for (let t = 0; t < sidx.length; t++) { const w = sidx[t]; let j = outKey.get(w); if (j === undefined) { j = outSrc.length; outKey.set(w, j); outSrc.push(rep[w]); } outIdx[t] = j; }
  const m = outSrc.length, set = (acc, arr) => { acc.setArray(arr); };
  for (const sem of p.listSemantics()) {
    const acc = p.getAttribute(sem), ncomp = acc.getElementSize(), src = acc.getArray(), out = new src.constructor(m * ncomp);
    for (let j = 0; j < m; j++) for (let c = 0; c < ncomp; c++) out[j * ncomp + c] = src[outSrc[j] * ncomp + c];
    set(acc, out);
    if (sem === 'NORMAL') for (let j = 0; j < m; j++) { const w = pid[outSrc[j]], l = Math.hypot(nsm[w * 3], nsm[w * 3 + 1], nsm[w * 3 + 2]) || 1; acc.setElement(j, [nsm[w * 3] / l, nsm[w * 3 + 1] / l, nsm[w * 3 + 2] / l]); }
  }
  p.getIndices().setArray(m > 65535 ? outIdx : new Uint16Array(outIdx));
  const cl = await cleanAtlas(d, n, d.getRoot().listSkins()[0].listJoints().map((j) => j.getName())); console.log(n, 'atlas cleaned texels', cl.fixed, 'of', cl.total, 'verts after colour split', applyVertexColour(d, cl.px, cl.S, d.getRoot().listSkins()[0].listJoints().map((j) => j.getName()), n));
  await d.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 80 }));
  await io.write(`public/assets/models/people_${n}_lo.glb`, d);
  console.log(n, t0, '->', sidx.length / 3, 'verts', m);
}
