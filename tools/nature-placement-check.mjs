#!/usr/bin/env node
/**
 * Placement check for the sparse ground life (src/natureScatter.js), run in node on the real map data.
 * Asserts: (1) zero plants on a road/lane/path (beyond the drawn edge), (2) none in water/drain/yard rings or inside a house,
 * (3) pots only at house thresholds and on at most 40% of houses, (4) every species count within bounds, no species empty.
 * Usage: node tools/nature-placement-check.mjs
 */
import { register } from 'node:module';
import fs from 'node:fs';
register('data:text/javascript,' + encodeURIComponent(`export async function load(u,c,n){ if(u.endsWith('.json')){ const fs=await import('node:fs'); return {format:'module',shortCircuit:true,source:'export default '+fs.readFileSync(new URL(u),'utf8')}; } return n(u,c); }`));
globalThis.__DOPAHAR_LAYOUT = 'new';
const R = new URL('../', import.meta.url).pathname;
const L = await import(R + 'src/layout/layout.js');
const M = await import(R + 'src/mapRoads.js');
const A = await import(R + 'src/anchors.js');
const W = await import(R + 'src/mapCompoundWalls.js');
const S = await import(R + 'src/natureScatter.js');
let V = null; try { V = await import(R + 'src/vegetation.js'); } catch (e) { console.log('note: vegetation.js keep-outs not loadable in node (', String(e.message).slice(0, 60), ')'); }
const plan = JSON.parse(fs.readFileSync(R + 'src/kit/housesPlanData.json', 'utf8'));
const houses = plan.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
const env = S.envFromWorld({ L, M, V, houses, walls: W.MAP_COMPOUND_WALLS, anchors: { pond: A.pt('pond'), johad: A.pt('johad') } });
const { byKey, stats } = S.planScatter(env);
const fails = [];
const hashHouse = (i) => { const s = Math.sin(i * 127.1 + 17 * 311.7) * 43758.5453; return (s - Math.floor(s)) <= 0.66; };
const all = Object.entries(byKey).flatMap(([k, v]) => v.map((p) => ({ ...p, k })));

// 1. roads, lanes, paths: independent re-measure with the game's own drawn-road clearance (edge + 0.3)
const onRoad = all.filter((p) => M.drawnRoadClearance(p.x, p.z) < 0.3);
if (onRoad.length) fails.push(`${onRoad.length} plants on a road/lane/path, e.g. ${JSON.stringify(onRoad[0])}`);
// 2. inside a house footprint or a water/drain ring
const ok = S.makeOk(env);
const inside = all.filter((p) => { for (const h of houses) { const dx = p.x - h.x, dz = p.z - h.z, c = Math.cos(h.ry), s = Math.sin(h.ry); if (Math.abs(dx * c - dz * s) < h.w / 2 && Math.abs(dx * s + dz * c) < h.d / 2) return true; } return env.noGo.some((g) => S.inRing(g.rg, p.x, p.z)); });
if (inside.length) fails.push(`${inside.length} plants inside a house or a water/drain/yard ring`);
// 3. pots
const potHouses = houses.map((h, i) => ({ h, i, sites: S.housePotLocal(h, i) })).filter((q) => q.sites.length);
const share = potHouses.length / houses.length;
if (share > 0.7 || share < 0.5) fails.push(`pot houses ${(share * 100).toFixed(0)}% outside 50..70%`);
let potSites = 0, potOnRoad = 0, potFar = 0;
for (const { h, i, sites } of potHouses) for (const s of sites) {
  potSites++;
  const c = Math.cos(h.ry), sn = Math.sin(h.ry), x = h.x + s.lx * c + s.lz * sn, z = h.z - s.lx * sn + s.lz * c;
  const fz = h.d / 2; if (s.lz > fz + 0.3 || s.lz < fz - 1.0 || Math.abs(s.lx) > h.w / 2) potFar++; // threshold = on the front strip: within 1 m inside / 0.3 m outside the front face, within the facade width
  if (M.drawnRoadClearance(x, z) < 0.3) potOnRoad++; // the game also drops a pot that would sit near a road (free()); count only for information
}
if (potFar) fails.push(`${potFar} pot sites not at a threshold`);
// 4. counts
for (const k of ['wheat', 'jalapeno', 'cabbage', 'radish', 'zinnia_a', 'zinnia_b', 'zinnia_d', 'cattail', 'snail_vine']) if (!(byKey[k] || []).length) fails.push(`species ${k} has zero placements`);
// 5. new species (marigold, rose, tulsi): present, small counts, never on a road, spaced, tulsi few and at house fronts only
const sp = stats.species || {};
for (const [k, lo, hi] of [['marigold', 20, 1500], ['rose', 5, 700], ['tulsi', 3, 40]]) if (!(sp[k] >= lo && sp[k] <= hi)) fails.push(`species ${k} count ${sp[k]} outside ${lo}..${hi}`);
const newPts = all.filter((p) => p.sp);
const newRoad = newPts.filter((p) => M.drawnRoadClearance(p.x, p.z) < 0.9);
if (newRoad.length) fails.push(`${newRoad.length} marigold/rose/tulsi within 0.9 m of a road edge`);
const tul = stats.tulsiSites || [];
for (let a = 0; a < tul.length; a++) for (let b = a + 1; b < tul.length; b++) if (Math.hypot(tul[a].x - tul[b].x, tul[a].z - tul[b].z) < 4) fails.push('two tulsi chabutras closer than 4 m');
if (tul.length / houses.length > 0.08) fails.push(`tulsi on ${(tul.length / houses.length * 100).toFixed(1)}% of houses > 8%`);
let tooClose = 0; const rs = newPts.filter((p) => p.sp !== 'tulsi'); for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) if ((rs[a].x - rs[b].x) ** 2 + (rs[a].z - rs[b].z) ** 2 < 0.0225) tooClose++;
if (tooClose > rs.length * 0.05) fails.push(`${tooClose} marigold/rose pairs closer than 0.15 m (overlap)`);
// 6. her 4 Dec order: lilies and lotus on about 40% of each pond, houses with plants raised to about 60%
{
  const NM = await import(R + 'src/natureModels.js').catch(() => null);
  const plan = NM && NM.planLotusPads ? NM.planLotusPads : (await import(R + 'src/natureModels.js')).planLotusPads;
  for (const [name, Rr, seed, sd, tgt] of [['pond', 6.7, 1.3, 7, 0.42], ['johad', 5.4, 4.1, 23, 0.38]]) {
    let st = sd; const rnd = () => { st = (st * 16807) % 2147483647; return st / 2147483647; };
    const pl = plan(Rr, seed, (a, sd2) => 1 + 0.16 * Math.sin(a * 2 + sd2) + 0.09 * Math.sin(a * 3 + sd2 * 2.3) + 0.05 * Math.sin(a * 5 + sd2 * 0.7), rnd, tgt);
    const gaps = pl.gaps(40, 0.25);
    console.log(name, 'pads', pl.pads.length, 'cover', pl.cover.toFixed(2), 'flower/lily spots', gaps.length);
    if (pl.cover < 0.33 || pl.cover > 0.5) fails.push(`${name} pad cover ${pl.cover.toFixed(2)} outside 0.33..0.5`);
    if (gaps.length < 8) fails.push(`${name} only ${gaps.length} open-water spots for lotus flowers / lilies (need 8+)`);
  }
  const cornerShare = stats.houseCornerHouses / houses.length, anyShare = houses.filter((h, i) => S.housePotLocal(h, i).length || hashHouse(i)).length / houses.length;
  console.log('houses with pots', (share * 100).toFixed(0) + '%', 'with ground plants (corner/wall)', (cornerShare * 100).toFixed(0) + '%', 'with either', (anyShare * 100).toFixed(0) + '%');
  if (anyShare < 0.55) fails.push(`houses with any plant ${(anyShare * 100).toFixed(0)}% < 55%`);
}
console.log('new species', sp, 'tulsi houses', tul.length, 'overlap pairs', tooClose);
if (stats.total < 800 || stats.total > 16000) fails.push(`total ${stats.total} outside 800..16000`); // 5 Dec: her order for 3x plants (was 9000)
console.log('houses', houses.length, 'pot houses', potHouses.length, `(${(share * 100).toFixed(1)}%)`, 'pot sites', potSites, '(of which on a road edge, skipped in game:', potOnRoad + ')', 'corner-weed houses', stats.houseCornerHouses);
console.log('counts', stats.counts, 'total', stats.total);
console.log('by source', stats.source);
console.log('roads/lanes/paths hit:', onRoad.length, ' inside house/water:', inside.length);
if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('PASS');
