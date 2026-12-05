#!/usr/bin/env node
/**
 * Asset shrink pipeline: dedup + weld -> simplify to a triangle budget -> resize
 * textures to 1K + convert to WebP -> Meshopt-compress the geometry.
 *
 * Set env LOCK_BORDER=1 (or 6th arg 'lockborder') to pass lockBorder to the simplifier: open cloth edges of Tripo meshes stay put (no white slits).
 * Usage: node tools/shrink.js <input.gltf|.glb> <output.glb> [triangleBudget] [error] [textureMaxDim]
 *   triangleBudget defaults to 20000. Optional 4th arg: simplifier error (default 0.01; ~0.3 for foliage).
 *   Optional 5th arg: texture max dimension in px, default 1024 (CLAUDE.md section 9: "1K max, 512 for
 *   props" — pass 512 when shrinking a prop model so its textures land on the documented prop budget
 *   instead of the hero/building 1K one; everything else about the pipeline — geometry, triangle budget,
 *   webp/meshopt — is unchanged).
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, weld, simplify, textureCompress, meshopt, prune } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { resolve } from 'node:path';

const DEFAULT_TEXTURE_MAX_DIM = 1024;

async function main() {
  const [inputArg, outputArg, budgetArg, errorArg, textureDimArg] = process.argv.slice(2);
  if (!inputArg || !outputArg) {
    console.error('Usage: node tools/shrink.js <input.gltf|.glb> <output.glb> [triangleBudget=20000] [error=0.01] [textureMaxDim=1024]');
    process.exit(1);
  }

  const input = resolve(inputArg);
  const output = resolve(outputArg);
  const triangleBudget = budgetArg ? parseInt(budgetArg, 10) : 20000;
  const TEXTURE_MAX_DIM = textureDimArg ? parseInt(textureDimArg, 10) : DEFAULT_TEXTURE_MAX_DIM;

  await MeshoptEncoder.ready;
  await MeshoptDecoder.ready;
  await MeshoptSimplifier.ready;

  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  const document = await io.read(input);

  console.log(`Loaded ${input}`);
  const triCountBefore = countTriangles(document);
  logStats(document, 'before');

  // simplify() only takes a vertex ratio, so derive it from the triangle budget.
  const ratio = triCountBefore > 0 ? Math.min(1, triangleBudget / triCountBefore) : 1;

  await document.transform(
    dedup({ keepUniqueNames: true }), // keep hb_props distinct from hb_main (same textures, different shadow behaviour)
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio, ...(process.env.LOCK_BORDER === '1' || process.argv[7] === 'lockborder' ? { lockBorder: true } : {}), error: errorArg ? parseFloat(errorArg) : 0.01 }), // errorArg: raise to ~0.3 for foliage scans, whose leaves are thin and disconnected
    textureCompress({
      encoder: sharp,
      targetFormat: 'webp',
      ...(process.env.TEX_Q ? { quality: +process.env.TEX_Q } : {}),
      resize: [TEXTURE_MAX_DIM, TEXTURE_MAX_DIM],
    }),
    prune(),
    meshopt({ encoder: MeshoptEncoder, level: 'high' })
  );

  logStats(document, 'after');

  await io.write(output, document);
  console.log(`Wrote ${output}`);
}

function countTriangles(document) {
  const root = document.getRoot();
  let triCount = 0;
  for (const mesh of root.listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const indices = prim.getIndices();
      const positions = prim.getAttribute('POSITION');
      const count = indices ? indices.getCount() : positions ? positions.getCount() : 0;
      triCount += Math.floor(count / 3);
    }
  }
  return triCount;
}

function logStats(document, label) {
  const root = document.getRoot();
  console.log(
    `[${label}] triangles=${countTriangles(document)} textures=${root.listTextures().length} materials=${root.listMaterials().length}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
