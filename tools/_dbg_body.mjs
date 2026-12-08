import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder as TM } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import './missions-node-env.mjs';
const { bakePoses, BASES } = await import('../src/staticPeople.js');
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await TM.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const load = async (f) => { const d = await io.read(new URL(`../public/assets/models/${f}`, import.meta.url).pathname), r = d.getRoot(); for (const t of r.listTextures()) t.dispose(); for (const m of r.listMaterials()) { m.setBaseColorTexture(null); m.setNormalTexture(null); m.setOcclusionTexture(null); m.setMetallicRoughnessTexture(null); } const buf = await io.writeBinary(d); return new Promise((res, rej) => { const l = new GLTFLoader(); l.setMeshoptDecoder(TM); l.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', res, rej); }); };
for (const b of BASES.slice(0, 4)) {
  const g = await load(`people_${b.key}_lo.glb`), bk = bakePoses(g, b.h), P = bk.geos[0].attributes.position;
  console.log(b.key, 'h', b.h, 'verts', P.count);
  for (let f0 = 0.3; f0 < 0.95; f0 += 0.05) { const xs = []; for (let i = 0; i < P.count; i++) { const fy = P.getY(i) / b.h; if (fy >= f0 && fy < f0 + 0.05) xs.push(Math.abs(P.getX(i))); } xs.sort((a, c) => a - c); if (xs.length) console.log(' fy', f0.toFixed(2), 'n', xs.length, '|x| p10', xs[Math.floor(xs.length * 0.1)].toFixed(2), 'p50', xs[Math.floor(xs.length * 0.5)].toFixed(2), 'p90', xs[Math.floor(xs.length * 0.9)].toFixed(2), 'max', xs[xs.length - 1].toFixed(2)); }
  break;
}
