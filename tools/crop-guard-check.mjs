#!/usr/bin/env node
/**
 * Crop guard check (8 Dec 2026, bug list 13-16). Reports every crop instance that is NOT inside a farm-field polygon or a house kitchen-garden bed,
 * or that stands on a paved / road surface, plus every scarecrow and its field. Exit 1 on any FAIL. Usage: node tools/crop-guard-check.mjs [--ns=src/other_natureScatter.js]
 * Sources: (1) scattered plants incl. kitchen gardens (natureScatter.js + plantClusters.js), (2) placed beds (placedPropsNewData BEDS),
 * (3) the painted-field plant bands (kit/landFields.js: same predicate, grid-sampled), (4) scarecrows (placedPropsNewData PROPS).
 */
import { register } from 'node:module';
import fs from 'node:fs';
register('data:text/javascript,' + encodeURIComponent(`export async function load(u,c,n){ if(u.endsWith('.json')){ const fs=await import('node:fs'); return {format:'module',shortCircuit:true,source:'export default '+fs.readFileSync(new URL(u),'utf8')}; } return n(u,c); }`));
globalThis.__DOPAHAR_LAYOUT = 'new';
const R = new URL('../', import.meta.url).pathname;
const nsArg = (process.argv.find((a) => a.startsWith('--ns=')) || '').slice(5) || 'src/natureScatter.js';
const L = await import(R + 'src/layout/layout.js');
const M = await import(R + 'src/mapRoads.js');
const A = await import(R + 'src/anchors.js');
const W = await import(R + 'src/mapCompoundWalls.js');
const S = await import(R + nsArg);
const G = await import(R + 'src/cropGuard.js');
const PSW = await import(R + 'src/plantSurface.js'); // 9 Dec wall rule: plantWallDist (0.04-0.15 m off a wall surface)
const { EXISTING_FOOTPRINTS } = await import(R + 'src/layout/footprints.js');
const { PROPS, BEDS, bedPoints } = await import(R + 'src/placedPropsNewData.js');
const approved = JSON.parse(fs.readFileSync(R + 'docs/layout/approved-map-2026-11-25.json', 'utf8'));
let V = null; try { V = await import(R + 'src/vegetation.js'); } catch (e) { /* keep-outs not loadable in node */ }
const plan = JSON.parse(fs.readFileSync(R + 'src/kit/housesPlanData.json', 'utf8'));
const houses = plan.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
const env = S.envFromWorld({ L, M, V, houses, walls: W.MAP_COMPOUND_WALLS, anchors: { pond: A.pt('pond'), johad: A.pt('johad') } });
const { byKey } = S.planScatter(env);

const fields = G.fieldRings(approved.objects);
const paved = [...G.pavedPolys(L.getLayout().list, EXISTING_FOOTPRINTS), ...G.pavedGround(approved.objects)]; // runtime place positions (layout moves applied), same as the game
const houseDist = (x, z) => { let b = 1e9; for (const h of houses) { const dx = x - h.x, dz = z - h.z; if (dx * dx + dz * dz > 900) continue; const c = Math.cos(h.ry), s = Math.sin(h.ry), lx = dx * c - dz * s, lz = dx * s + dz * c; b = Math.min(b, Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2))); } return b; };
const bad = []; const tally = { scatter: 0, bed: 0, kitchen: 0, field: 0, band: 0 };
const check = (src, key, x, z, garden) => {
  tally[src]++;
  const inField = fields.some((f) => G.inRing(f.rg, x, z)), pv = G.onPaved(paved, x, z), rd = M.drawnRoadClearance(x, z);
  const kitchen = garden && houseDist(x, z) < 4 && !/cabbage/.test(key); // her order: cabbage only in farm fields, a kitchen garden may not host it
  if (!inField && !kitchen) bad.push({ src, key, x: +x.toFixed(1), z: +z.toFixed(1), why: 'not in a field or a house kitchen garden' });
  else if (pv) bad.push({ src, key, x: +x.toFixed(1), z: +z.toFixed(1), why: 'on paved site ' + pv });
  else if (rd < 0.3) bad.push({ src, key, x: +x.toFixed(1), z: +z.toFixed(1), why: 'on a road/lane' });
  else if (src === 'kitchen' || src === 'scatter') { const wd = PSW.plantWallDist(x, z); if (!(wd >= PSW.PLANT_WALL_MIN - 1e-6 && wd <= PSW.PLANT_WALL_MAX + 1e-6)) bad.push({ src, key, x: +x.toFixed(1), z: +z.toFixed(1), why: `${wd > 1e8 ? '>20' : wd.toFixed(2)} m from a wall (kitchen-garden plants: 0.04-0.15 m, her 9 Dec order; farm-field crops are exempt)` }); }
};
// 1. scattered plants (kitchen gardens carry sp 'garden')
for (const [k, list] of Object.entries(byKey)) if (G.CROP_KEYS.has(k)) for (const p of list) check(p.sp === 'garden' ? 'kitchen' : 'scatter', k, p.x, p.z, p.sp === 'garden');
// 2. placed beds
for (const b of BEDS) for (const p of bedPoints(b)) check('bed', b.f, p.x, p.z, false);
// 3. landFields plant bands: every grid point the generator could plant (ring, 1.6..12 m from a road) must not be paved
let blocked = 0;
for (const f of fields) {
  if (/Sugarcane|Marigold/.test(f.label)) continue;
  const xs = f.rg.map((q) => q[0]), zs = f.rg.map((q) => q[1]);
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 1.5) for (let z = Math.min(...zs); z < Math.max(...zs); z += 1.5) {
    if (!G.inRing(f.rg, x, z)) continue; const rd = M.drawnRoadClearance(x, z); if (rd < 1.6 || rd > 12) continue;
    tally.band++; if (G.onPaved(paved, x, z)) blocked++; // landFields.js skips these with the same onPaved()
  }
}
// 4. scarecrows
const sc = PROPS.filter((p) => p.f === 'scarecrow'), scOut = [];
for (const p of sc) {
  const fs_ = fields.filter((f) => G.inRing(f.rg, p.x, p.z));
  const edge = fs_.length ? Math.min(...fs_.map((f) => G.ringEdgeDist(f.rg, p.x, p.z))) : 0, hd = houseDist(p.x, p.z), rd = M.drawnRoadClearance(p.x, p.z);
  if (!fs_.length || fs_.some((f) => /Sugarcane/.test(f.label))) scOut.push({ x: p.x, z: p.z, why: 'not in a crop field' });
  else if (edge < 8 || hd < 15 || rd < 10) scOut.push({ x: p.x, z: p.z, why: `not mid-field (edge ${edge.toFixed(1)} m, house ${hd.toFixed(1)} m, road ${rd.toFixed(1)} m)` });
}
const cropN = Object.entries(byKey).filter(([k]) => G.CROP_KEYS.has(k)).map(([k, v]) => k + ' ' + v.length).join(', ') || 'none';
const bySrc = {}; for (const [k, list] of Object.entries(byKey)) if (G.CROP_KEYS.has(k)) for (const p of list) { const s2 = p.sp === 'garden' ? 'kitchen garden (beside a house)' : 'scattered'; bySrc[s2] = bySrc[s2] || {}; bySrc[s2][k] = (bySrc[s2][k] || 0) + 1; }
console.log(`scattered crop models (all counted below, byKey from natureScatter planScatter): ${cropN}`);
for (const [s2, m] of Object.entries(bySrc)) console.log(`  ${s2}: ${Object.entries(m).map(([k, n]) => k + ' ' + n).join(', ')}`);
console.log(`checked: ${tally.scatter} scatter, ${tally.kitchen} kitchen-garden, ${tally.bed} bed, ${tally.band} field-band grid points (${blocked} on paved, skipped by landFields.js); ${sc.length} scarecrows`);
for (const b of bad.slice(0, 25)) console.log('FAIL crop', JSON.stringify(b));
for (const s of scOut) console.log('FAIL scarecrow', JSON.stringify(s));
console.log(`FAIL count: ${bad.length + scOut.length} (crop instances ${bad.length}, scarecrows ${scOut.length})`);
process.exit(bad.length + scOut.length ? 1 : 0);
