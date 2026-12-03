#!/usr/bin/env node
// Static people bake check (3 Dec, node, no GPU): loads each people_*_lo.glb (textures stripped in memory), bakes the three poses with src/staticPeople.js bakePoses and
// prints height, width, depth, triangle count and the seated pose's level (lowest foot, knee reach). Fails when a base is not the real height or the seated pose is not
// a sensible seat (feet 0.35 to 0.6 m below the seat, knees forward of the hips by 0.25 m or more, no vertex above the standing head).
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder as ThreeMeshopt } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import './missions-node-env.mjs';
const { bakePoses, BASES } = await import('../src/staticPeople.js');
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await ThreeMeshopt.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
let fail = 0;
for (const b of BASES) {
  const d = await io.read(new URL(`../public/assets/models/people_${b.key}_lo.glb`, import.meta.url).pathname), r = d.getRoot();
  for (const t of r.listTextures()) t.dispose();
  for (const m of r.listMaterials()) { m.setBaseColorTexture(null); m.setNormalTexture(null); m.setOcclusionTexture(null); m.setMetallicRoughnessTexture(null); }
  const buf = await io.writeBinary(d);
  const gltf = await new Promise((res, rej) => { const l = new GLTFLoader(); l.setMeshoptDecoder(ThreeMeshopt); l.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', res, rej); });
  const { geos } = bakePoses(gltf, b.h);
  const out = geos.map((g) => { g.computeBoundingBox(); const bb = g.boundingBox; return { tris: g.index.count / 3, y0: +bb.min.y.toFixed(2), y1: +bb.max.y.toFixed(2), w: +(bb.max.x - bb.min.x).toFixed(2), z0: +bb.min.z.toFixed(2), z1: +bb.max.z.toFixed(2) }; });
  const [a, , c] = out, notes = [];
  if (Math.abs(a.y1 - a.y0 - b.h) > 0.02 || Math.abs(a.y0) > 0.01) notes.push('standing height / feet wrong');
  if (c.y0 > (b.h < 1.4 ? -0.25 : -0.35) || c.y0 < -0.62) notes.push(`seated feet at ${c.y0}`);
  if (c.z1 < 0.25) notes.push(`seated knees only reach z ${c.z1}`);
  if (c.y1 > a.y1 - 0.3) notes.push(`seated head ${c.y1} too high`);
  console.log(b.key.padEnd(6), JSON.stringify(out), notes.length ? 'FAIL ' + notes.join('; ') : 'ok');
  if (notes.length) fail++;
}
process.exit(fail ? 1 : 0);
