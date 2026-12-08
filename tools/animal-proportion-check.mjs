#!/usr/bin/env node
// BUG_BASH row 37 (8 Dec): goats must be in proportion to cow, buffalo, dog, hen. Reads the REAL bounding boxes of the shipped GLBs (decoded with meshopt,
// skinned cow baked through its skeleton, exactly as src/realAnimals.js bake() does) and multiplies by the LIVE scale factors parsed from src.
// Shoulder height = top of the rear half of the body (head and neck sit forward, +Z), measured from vertices, never guessed.
// FAILS when: goat shoulder is outside 0.65-0.85 m, cow:goat shoulder ratio is outside 1.4-1.9, a kid is not ~60% of an adult, or a goat spawner still uses a size outside the range.
// Usage: node tools/animal-proportion-check.mjs [--src <dir of the src folder to read, default ./src>]
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
const si = process.argv.indexOf('--src'); const SRC = si > 0 ? process.argv[si + 1] : 'src';
const read = (f) => fs.readFileSync(`${SRC}/${f}`, 'utf8');
const fails = [], need = (ok, m) => { if (!ok) fails.push(m); };
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
/** raw { len (max of x,z), h (total), shoulder } of a GLB in the baked frame (yaw 0, grounded) */
async function measure(file) {
  const d = await io.read(`public/assets/${file}.glb`);
  for (const t of d.getRoot().listTextures()) t.dispose();
  for (const e of d.getRoot().listExtensionsUsed()) e.dispose();
  const glb = await io.writeBinary(d);
  const gltf = await new Promise((res, rej) => new GLTFLoader().parse(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '', res, rej));
  gltf.scene.updateMatrixWorld(true);
  let big = null; gltf.scene.traverse((o) => { if (o.isMesh && file.endsWith('animals/cow') && (!big || o.geometry.attributes.position.count > big.geometry.attributes.position.count)) big = o; });
  const pts = [], v = new THREE.Vector3();
  gltf.scene.traverse((o) => { if (!o.isMesh || (big && o !== big)) return; if (o.isSkinnedMesh) o.skeleton.update(); const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (o.isSkinnedMesh) o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld); pts.push(v.x, v.y, v.z); } });
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < pts.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pts[i + k]); mx[k] = Math.max(mx[k], pts[i + k]); }
  const zc = (mn[2] + mx[2]) / 2; let sh = -1e9;
  for (let i = 0; i < pts.length; i += 3) if (pts[i + 2] <= zc) sh = Math.max(sh, pts[i + 1]);
  return { len: Math.max(mx[0] - mn[0], mx[2] - mn[2]), h: mx[1] - mn[1], shoulder: sh - mn[1] };
}
const RA = read('realAnimals.js'), NM = read('natureModels.js'), RE = read('roadEvents.js');
const cfg = (k) => { const m = new RegExp(`${k}: \\{ file: '([^']+)'[^}]*?(len|height): ([\\d.]+)`).exec(RA); return { file: m[1], by: m[2], v: Number(m[3]) }; };
const live = {};
for (const k of ['goat', 'cow', 'buffalo', 'dog']) { const c = cfg(k), r = await measure(c.file), s = c.by === 'len' ? c.v / r.len : c.v / r.h; live[k] = { shoulder: r.shoulder * s, h: r.h * s, len: r.len * s }; }
// hen: natureModels NATURE chicken h = total height in metres (static yard instances)
{ const m = /chicken: \{ f: 'chicken', h: ([\d.]+)/.exec(NM); const r = await measure('models_nature/chicken'); const s = Number(m[1]) / r.h; live.hen = { shoulder: r.shoulder * s, h: Number(m[1]), len: r.len * s }; }
// goat spawners: (1) realAnimals scan (road-crossing herd, ambient goats) x instance scale; (2) a static NATURE goat only if natureModels still draws one
const spawners = [{ name: 'real goat scan (roadEvents herd, ambientAnimals)', shoulder: live.goat.shoulder }];
const nat = /goat: \{ f: 'goat', h: ([\d.]+)/.exec(NM), natStill = nat && !/roamers\[k\]/.test(NM);
if (natStill) { const r = await measure('models_nature/goat'); spawners.push({ name: `natureModels static goat h ${nat[1]}`, shoulder: r.shoulder * Number(nat[1]) / r.h }); }
for (const s of spawners) need(s.shoulder >= 0.65 && s.shoulder <= 0.85, `${s.name}: goat shoulder ${s.shoulder.toFixed(2)} m outside 0.65-0.85`);
const ratio = live.cow.shoulder / live.goat.shoulder;
need(ratio >= 1.4 && ratio <= 1.9, `cow:goat shoulder ratio ${ratio.toFixed(2)} outside 1.4-1.9 (cow ${live.cow.shoulder.toFixed(2)}, goat ${live.goat.shoulder.toFixed(2)})`);
need(live.goat.shoulder < live.dog.shoulder * 1.0 + 0.0001 && live.goat.shoulder > live.dog.shoulder * 0.55, `goat ${live.goat.shoulder.toFixed(2)} not a bit under / near the 2x dog ${live.dog.shoulder.toFixed(2)}`);
need(live.goat.shoulder > live.hen.shoulder * 1.5, 'goat not clearly bigger than a hen');
need(/\(i % 4 === 3 \? 0\.6 : 1\)/.test(RE), 'roadEvents goat herd has no kids at 60% of adult');
need(/g\.kid = true/.test(NM) && /it\.kid \? 0\.6 : 1/.test(read('ambientAnimals.js')), 'ambient goats have no kids at 60%');
const f = (n) => n.toFixed(2);
console.log(`shoulder m: goat ${f(live.goat.shoulder)} (kid ${f(live.goat.shoulder * 0.6)}), cow ${f(live.cow.shoulder)}, buffalo ${f(live.buffalo.shoulder)}, dog ${f(live.dog.shoulder)}, hen ${f(live.hen.shoulder)}; cow:goat ${f(ratio)}`);
if (fails.length) { console.error('animal-proportion FAIL\n - ' + fails.join('\n - ')); process.exit(1); }
console.log('animal-proportion OK');
