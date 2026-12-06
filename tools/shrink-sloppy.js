#!/usr/bin/env node
/**
 * Heavy-model slimmer for meshes whose topology locks the normal simplifier (triangle soup / non-manifold).
 * Per primitive: normal meshopt simplify first; if it misses the per-primitive budget by >30%, falls back to simplifySloppy.
 * Textures and materials are left untouched (no re-encode). Optional 'join' mode merges primitives per material (draw-call cut).
 * Usage: node tools/shrink-sloppy.js <in.glb> <out.glb> <triangleBudget> [join]
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, weld, prune, meshopt, flatten, join, dequantize, getBounds } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier as S } from 'meshoptimizer';
import { resolve } from 'node:path';
const [i, o, b, mode] = process.argv.slice(2);
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await S.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(resolve(i));
const tris = () => { let t = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const x = p.getIndices(); t += Math.floor((x ? x.getCount() : p.getAttribute('POSITION').getCount()) / 3); } return t; };
const before = tris();
const budget = parseInt(b, 10);
if (mode === 'join') await doc.transform(dequantize(), flatten(), join({ keepMeshes: false, keepNamed: false }));
await doc.transform(dedup({ keepUniqueNames: true }), weld());
const total = tris();
const ratio = Math.min(1, budget / total);
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
  if (p.getMode() !== 4 || !p.getIndices()) continue;
  const pos = p.getAttribute('POSITION'); const idx = p.getIndices();
  if (idx.getCount() / 3 < 400) continue; // leave tiny parts alone
  const pa = new Float32Array(pos.getCount() * 3); const v = [0, 0, 0];
  for (let k = 0; k < pos.getCount(); k++) { pos.getElement(k, v); pa.set(v, k * 3); }
  const ia = new Uint32Array(idx.getArray());
  const target = Math.max(3, Math.floor(ia.length / 3 * ratio)) * 3;
  let out = S.simplify(ia, pa, 3, target, 0.05, [])[0];
  if (out.length > target * 1.3) { const s = S.simplifySloppy(ia, pa, 3, null, target, 0.05)[0]; if (s.length >= 9) out = s; }
  idx.setArray(idx.getArray() instanceof Uint32Array ? out : new Uint32Array(out));
}
await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
console.log(`tris ${before} -> ${tris()}`);
await io.write(resolve(o), doc);
