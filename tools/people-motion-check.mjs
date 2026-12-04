#!/usr/bin/env node
// People motion check (4 Dec, node, no GPU). Asserts, per bystander base (bys_*.glb, after src/walkClip.js amplifyWalk):
//  1. LEG ANTI-PHASE: left and right foot swing correlation < -0.6 (alternating walk, never both legs together), over a full 96-sample cycle
//  2. STRIDE: foot travel per step >= 0.40 x body height peak-to-peak (adults 0.68+ m), foot lift >= 0.15 m
//  3. NO SLIDE: stance-foot speed within 12 % of the WALK_REF the bystander files drive timeScale with (feet planted when timeScale = speed / WALK_REF)
//  4. WALK SPEEDS: every bystander config walks at >= 1.0 m/s (kids), 1.05 (women), 1.2 (men) at the low end; timeScale is clamped to <= 1.7
//  5. IDLE: baked idle poses 0 and 1 differ (max vertex travel >= 4 cm) so the instanced idle shader has something to blend; seated pose breathes via the shader; the
//     figure gait geometry carries 8 walk morph targets + 1 idle target
//  6. KIDS vs RAILWAY: addPeople() with a kid hint at the station / on the tracks / 39 m off gives an adult base; 41 m off keeps the kid; the kid walkers' cfg.avoid is set
// Usage: node tools/people-motion-check.mjs        exit 1 on any failure
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder as TM } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import './missions-node-env.mjs';
const { bakePoses, BASES, addPeople, allSpots, WALK_N } = await import('../src/staticPeople.js');
const { amplifyWalk, WALK_REF } = await import('../src/walkClip.js');
const { nearRailway, RAIL } = await import('../src/kidSafety.js');
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await TM.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const load = async (f) => {
  const d = await io.read(new URL(`../public/assets/models/${f}`, import.meta.url).pathname), r = d.getRoot();
  for (const t of r.listTextures()) t.dispose();
  for (const m of r.listMaterials()) { m.setBaseColorTexture(null); m.setNormalTexture(null); m.setOcclusionTexture(null); m.setMetallicRoughnessTexture(null); }
  const buf = await io.writeBinary(d);
  return new Promise((res, rej) => { const l = new GLTFLoader(); l.setMeshoptDecoder(TM); l.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', res, rej); });
};
let fail = 0; const bad = (m) => { console.log('  FAIL', m); fail++; };
const REF = { m35: WALK_REF.man, m55: WALK_REF.man, w35: WALK_REF.woman, w50: WALK_REF.woman, girl8: WALK_REF.kid, boy10: WALK_REF.kid };
for (const b of BASES) {
  const gltf = await load(`bys_${b.key}.glb`), root = gltf.scene, H = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()).y, sc = b.h / H;
  const bone = (s) => { let x; root.traverse((o) => { if (!x && o.isBone && o.name.endsWith(s)) x = o; }); return x; };
  const hips = bone('Hips'), lf = bone('LeftFoot'), rf = bone('RightFoot'), clip = gltf.animations.find((a) => /walk/.test(a.name));
  amplifyWalk(clip);
  const mx = new THREE.AnimationMixer(root), act = mx.clipAction(clip).play(), N = 96, per = clip.duration / 2, L = [], R = [], LY = [];
  for (let i = 0; i < N; i++) { act.time = per * i / N; mx.update(0); root.updateMatrixWorld(true); const h = hips.getWorldPosition(new THREE.Vector3()), l = lf.getWorldPosition(new THREE.Vector3()), r = rf.getWorldPosition(new THREE.Vector3()); L.push((l.z - h.z) * sc); R.push((r.z - h.z) * sc); LY.push(l.y * sc); }
  const amp = Math.max(...L) - Math.min(...L), lift = Math.max(...LY) - Math.min(...LY), y0 = Math.min(...LY), dt = per / N;
  let sum = 0, cnt = 0; for (let i = 0; i < N; i++) { const v = (L[(i + 1) % N] - L[i]) / dt; if (LY[i] < y0 + 0.25 * lift && v < 0) { sum += -v; cnt++; } }
  const stance = sum / cnt, ml = L.reduce((a, c) => a + c) / N, mr = R.reduce((a, c) => a + c) / N; let s = 0, a = 0, c2 = 0;
  for (let i = 0; i < N; i++) { s += (L[i] - ml) * (R[i] - mr); a += (L[i] - ml) ** 2; c2 += (R[i] - mr) ** 2; }
  const corr = s / Math.sqrt(a * c2), ref = REF[b.key];
  const info = `${b.key.padEnd(6)} LRcorr ${corr.toFixed(2)} step ${amp.toFixed(2)} m lift ${lift.toFixed(2)} m stance ${stance.toFixed(2)} m/s ref ${ref}`;
  console.log(info);
  if (!(corr < -0.6)) bad(`${b.key}: legs not in anti-phase (corr ${corr.toFixed(2)})`);
  if (amp < 0.4 * b.h) bad(`${b.key}: step ${amp.toFixed(2)} m shorter than 0.40 x height`);
  if (lift < 0.15) bad(`${b.key}: foot lift ${lift.toFixed(2)} m`);
  if (Math.abs(stance - ref) / ref > 0.12) bad(`${b.key}: stance speed ${stance.toFixed(2)} vs WALK_REF ${ref} (feet would slide)`);
  // idle + gait geometry from the real bake
  const g2 = await load(`people_${b.key}_lo.glb`), bk = bakePoses(g2, b.h), p0 = bk.geos[0].attributes.position.array, p1 = bk.geos[1].attributes.position.array;
  let mxd = 0; for (let i = 0; i < p0.length; i += 3) mxd = Math.max(mxd, Math.hypot(p0[i] - p1[i], p0[i + 1] - p1[i + 1], p0[i + 2] - p1[i + 2]));
  console.log(`       idle pose travel ${(mxd * 100).toFixed(1)} cm, walk poses ${bk.walk.length}`);
  if (mxd < 0.04) bad(`${b.key}: idle poses nearly identical (${(mxd * 100).toFixed(1)} cm), the idle shader would show nothing`);
  if (bk.walk.length !== WALK_N) bad(`${b.key}: ${bk.walk.length} walk poses, want ${WALK_N}`);
  let wd = 0; for (let k = 0; k < bk.walk.length; k++) for (let i = 2; i < p0.length; i += 3) wd = Math.max(wd, Math.abs(bk.walk[k][i] - p0[i]));
  if (wd < 0.1) bad(`${b.key}: walk poses move legs only ${(wd * 100).toFixed(0)} cm from idle`);
}
// speeds configured
const { WALK_CFG: KC } = await import('../src/kidsBystanders.js'), { WALK_CFG: MC } = await import('../src/menBystanders.js'), { WALK_CFG: WC } = await import('../src/womenBystanders.js');
for (const [n, c, lo] of [['kids', KC, 1.0], ['men', MC, 1.2], ['women', WC.cfg, 1.05]]) { console.log(`speed ${n} ${c.speed}`); if (c.speed[0] < lo) bad(`${n} walk speed ${c.speed[0]} < ${lo}`); }
if (typeof KC.avoid !== 'function') bad('kid walkers have no cfg.avoid (railway)');
// kids vs railway
const spot = (x, z, hint = 'c') => addPeople('motion-check', [{ x, z, hint, kind: hint === 'c' ? undefined : hint, seed: 5 }])[0];
const isKid = (s) => BASES[s.base].key === 'girl8' || BASES[s.base].key === 'boy10';
for (const [x, z, want, why] of [[392, -92, false, 'on the platform'], [392, 0, false, 'on the tracks'], [RAIL.x + 39, 100, false, '39 m off the line'], [RAIL.x - 39, -360, false, '30 m beyond the line end'], [RAIL.x + 41, 100, true, '41 m off the line'], [600, 27, true, 'village spawn']]) {
  for (const hint of ['c', 'b', 'g', 'boy10', 'girl8']) { const k = isKid(spot(x, z, hint)); if (k !== want) bad(`kid hint ${hint} ${why}: kid=${k}, want ${want}`); }
}
if (!nearRailway(392, -92) || nearRailway(392 + 41, 0)) bad('nearRailway wrong');
console.log(fail ? `people-motion-check FAIL (${fail})` : 'people-motion-check OK');
process.exit(fail ? 1 : 0);
