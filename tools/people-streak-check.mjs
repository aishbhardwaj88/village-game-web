#!/usr/bin/env node
/** 4 Dec: FAILS when a person model keeps white / cream / skin speckles or streaks on its cloth (her complaint 4 Dec: white lines and blotches on kurtas, shirts, saree tops).
 *  Two checks, both on the cloth regions only (tools/people-atlas-flatten.mjs decides what is cloth: body bands, sleeves; head, hands, forearms, feet, bare skin are never judged):
 *   1. ATLAS (walkers, parked owners): public/assets/models/bys_{m35,m55,w35,w50,girl8,boy10}.glb (the _lo twins reuse this atlas in the game). The walker shaders recolour a cloth texel only if it is light and grey; any other texel
 *      in the cloth mask keeps its authored colour = a blotch. Rule: at most 0.5% of cloth texels may differ from the flat cloth colour by more than 6 (sum of RGB).
 *   2. VERTICES (static people): public/assets/models/people_*_lo.glb. Cloth vertices carry COLOR_0; rule: at most 0.5% may differ from the flat cloth colour, and no isolated vertex
 *      (agreeing neighbours, colour jump > 0.25) may sit in the cloth.
 *  DIR=tmp/ps/orig node tools/people-streak-check.mjs   -> the same check on another folder (baseline). Prints a per-model table, exits 1 on any FAIL. */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { clothMask, clothVertices, BAND, CLOTH } from './people-atlas-flatten.mjs';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const DIR = process.env.DIR || 'public/assets/models', LIMIT = 0.005;
const sr = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
let fail = 0, bad = 0, total = 0;
console.log('ATLAS (cloth texels off the flat cloth colour)');
for (const k of Object.keys(BAND)) for (const sfx of ['']) { // the _lo twins' textures are never sampled by the game (src/crowd.js loadLoGeometry disposes them): only the full atlas counts
  const d = await io.read(`${DIR}/bys_${k}${sfx}.glb`), { cloth, px, S } = await clothMask(d, k, false); let n = 0, off = 0;
  for (let i = 0; i < S * S; i++) if (cloth[i]) { n++; if (Math.abs(px[i * 3] - CLOTH[0]) + Math.abs(px[i * 3 + 1] - CLOTH[1]) + Math.abs(px[i * 3 + 2] - CLOTH[2]) > 6) off++; }
  const f = off / n > LIMIT; if (f) fail++; console.log(`  bys_${k}${sfx}`.padEnd(18), `cloth ${n}`.padEnd(14), `off ${off}`.padEnd(12), `${(100 * off / n).toFixed(1)}%`.padEnd(8), f ? 'FAIL' : 'ok');
}
console.log('VERTICES (cloth vertex colour)');
for (const k of Object.keys(BAND)) {
  const d = await io.read(`${DIR}/people_${k}_lo.glb`), r = d.getRoot(), joints = r.listSkins()[0].listJoints().map((j) => j.getName()), p = r.listMeshes()[0].listPrimitives()[0];
  const C = p.getAttribute('COLOR_0'), T = p.getAttribute('_TEXW'), idx = p.getIndices().getArray(), n = C.getCount(), cv = clothVertices(d, k, joints), c = [0, 0, 0], col = [], flat = CLOTH.map((x) => x / 255);
  for (let i = 0; i < n; i++) { C.getElement(i, c); col.push(c.map(sr)); }
  const nb = Array.from({ length: n }, () => new Set()); for (let t = 0; t < idx.length; t += 3) for (let a = 0; a < 3; a++) { nb[idx[t + a]].add(idx[t + (a + 1) % 3]); nb[idx[t + a]].add(idx[t + (a + 2) % 3]); }
  const dist = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
  let nc = 0, off = 0, iso = 0;
  for (let i = 0; i < n; i++) {
    if (!cv[i] || T.getScalar(i) > 0.5) continue; nc++; if (dist(col[i], flat) > 0.03) off++;
    const ns = [...nb[i]].filter((j) => cv[j]); if (ns.length < 3) continue;
    const med = [0, 1, 2].map((ch) => ns.map((j) => col[j][ch]).sort((a, b) => a - b)[ns.length >> 1]);
    if (ns.filter((j) => dist(col[j], med) < 0.15).length / ns.length >= 0.75 && dist(col[i], med) > 0.25) iso++;
  }
  const f = off / nc > LIMIT || iso > 0; if (f) fail++; console.log(`  people_${k}_lo`.padEnd(18), `cloth ${nc}`.padEnd(14), `off ${off}`.padEnd(12), `isolated ${iso}`.padEnd(14), f ? 'FAIL' : 'ok');
}
console.log(fail ? `FAIL: ${fail} model file(s) keep speckles on cloth (fix: node tools/people-atlas-flatten.mjs, then node tools/make-people-lo.mjs)` : 'ok: no speckles on cloth in any person model');
process.exit(fail ? 1 : 0);
