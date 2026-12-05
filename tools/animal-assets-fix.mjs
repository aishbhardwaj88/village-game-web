#!/usr/bin/env node
// Converts the spec/gloss dog and monkey in public/assets/animals to metal/rough (three r186 dropped spec/gloss) and keeps them meshopt + WebP.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { metalRough, prune, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
for (const f of process.argv.slice(2)) {
  const doc = await io.read(f);
  await doc.transform(metalRough(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(f, doc);
  console.log('fixed', f);
}
