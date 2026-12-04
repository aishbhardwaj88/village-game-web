#!/usr/bin/env node
/** Placement check for road signs (src/roadSigns.js): none on a road (>= 1.0 m from the drawn edge), none inside a building, >= 1 sign near the school, count 4..14.
 *  Birds (src/birds.js, 4 Dec): perched pigeons, count 10..20, none on a road (roof/wall birds >= 1 m off every drawn road, roofs inside a house footprint, wire birds >= 5 m up), model < 5 MB, licence recorded. node tools/road-sign-bird-check.mjs */
import { register } from 'node:module';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('./pole-placement-check.mjs', import.meta.url), 'utf8').split('\n').find((l) => l.startsWith('register('));
eval(src);
globalThis.__DOPAHAR_LAYOUT = 'new';
const R = new URL('../', import.meta.url).pathname;
const M = await import(R + 'src/mapRoads.js');
const S = await import(R + 'src/save.js');
const F = await import(R + 'src/freeRoam.js');
const RS = await import(R + 'src/roadSigns.js');
const signs = RS.planRoadSigns();
const fails = [];
if (signs.length < 4 || signs.length > 14) fails.push(`sign count ${signs.length} outside 4..14`);
for (const s of signs) {
  if (M.drawnRoadClearance(s.x, s.z) < 1.0) fails.push(`sign ${s.kind} at ${s.x},${s.z} within 1 m of a drawn road`);
  if (S.inBuilding(s.x, s.z, 0.3)) fails.push(`sign ${s.kind} at ${s.x},${s.z} inside a building`);
}
const sc = F.PLACES.find((p) => p.id === 'school');
if (sc && !signs.some((s) => s.kind === 'school' && Math.hypot(s.x - sc.x, s.z - sc.z) < 60)) fails.push('no school sign within 60 m of the school');
console.log(`road signs: ${signs.length} (${signs.map((s) => s.kind).join(',')})`);
// ---- perched pigeons (src/birds.js) ----
const B = await import(R + 'src/birds.js');
const PL = await import(R + 'src/utilityPolesPlan.js');
const WL = await import(R + 'src/mapCompoundWalls.js');
const AN = await import(R + 'src/anchors.js');
const NS = await import(R + 'src/natureScatter.js');
const GR = await import(R + 'src/laneGraph.js');
const plan = JSON.parse(fs.readFileSync(R + 'src/kit/housesPlanData.json', 'utf8'));
const houses = plan.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5], roofY: 3.3, flat: true }));
let VG = null; try { VG = await import(R + 'src/vegetation.js'); } catch { /* keep-outs not loadable in node */ }
const env = NS.envFromWorld({ L: await import(R + 'src/layout/layout.js'), M, V: VG, houses, walls: WL.MAP_COMPOUND_WALLS, anchors: { pond: AN.pt('pond'), johad: AN.pt('johad') } });
const pp = PL.planPoles(env, { nodes: GR.buildLaneGraph((await import(R + 'src/layout/layout.js')).getRoads()).nodes });
const wires = pp.spans.map(([a, b]) => ({ a: [pp.poles[a].x, PL.ARM_Y + 0.26, pp.poles[a].z], b: [pp.poles[b].x, PL.ARM_Y + 0.26, pp.poles[b].z] }));
const birds = B.planBirds({ houses, wires });
const bf = [];
if (birds.length < 10 || birds.length > 20) bf.push(`bird count ${birds.length} outside 10..20`);
for (const b of birds) {
  if (b.kind === 'wire') { if (b.y < 5) bf.push(`wire bird at ${b.x},${b.z} only ${b.y} m up`); continue; }
  if (M.drawnRoadClearance(b.x, b.z) < 1.0) bf.push(`${b.kind} bird at ${b.x.toFixed(1)},${b.z.toFixed(1)} within 1 m of a drawn road`);
  if (b.kind === 'roof' && !houses.some((h) => { const dx = b.x - h.x, dz = b.z - h.z, c = Math.cos(h.ry), s = Math.sin(h.ry); return Math.abs(dx * c - dz * s) < h.w / 2 && Math.abs(dx * s + dz * c) < h.d / 2; })) bf.push(`roof bird at ${b.x.toFixed(1)},${b.z.toFixed(1)} not over a house`);
}
const glb = R + 'public/assets/models_nature/pigeon.glb';
if (!fs.existsSync(glb)) bf.push('pigeon.glb missing'); else if (fs.statSync(glb).size > 5e6) bf.push('pigeon.glb over 5 MB');
if (!fs.readFileSync(R + 'tools/licence-records.json', 'utf8').includes('models_nature/pigeon.glb')) bf.push('pigeon licence not recorded');
const kc = {}; for (const b of birds) kc[b.kind] = (kc[b.kind] || 0) + 1;
console.log(`birds: ${birds.length} (${Object.entries(kc).map(([k, v]) => k + ' ' + v).join(', ')})`);
fails.push(...bf);
if (fails.length) { console.log('FAIL\n' + fails.join('\n')); process.exit(1); }
console.log('PASS');
