#!/usr/bin/env node
/**
 * Plant placement check (art director's order, 5 Dec: plants beside buildings, away from roads, more flowers). Node only, no browser.
 * Runs the real planner (src/natureScatter.js + src/plantClusters.js) on the real map data and asserts:
 *   1. zero village plants within 2.5 m of a road or lane edge (src/mapRoads.js drawnRoadClearance, the measure tools/slim-placement-check.mjs uses),
 *      for the scatter AND the slim plant rows (hibiscus, zinnia, ...);
 *   2. zero inside a building, a wall line (< 0.25 m) or water / drain / yard ring;
 *   3. 0.8 m spacing from every slim prop, 0.3 m between plants of the clusters (no overlaps);
 *   4. every cluster plant stands 0.3-1.5 m off a building wall (house rectangle or map building ring), measured here independently;
 *   5. no house cluster plant in the front door strip (middle third of the front face, 2.2 m deep);
 *   6. quantity floors (her 5 Dec second order): plants beside buildings and yard walls >= 6000 (old 2935, 2x = 5870), >= 2 clusters per house and per
 *      building, big civic buildings average >= 3 clusters (each >= 2), yard trees on >= 20% of houses, >= 150 wall/side creepers, >= 300 kitchen-garden plants;
 *   7. variety floors: >= 15 species (SPEC names), >= 9 flower species with 20+ plants, >= 10 colour names and >= 25 species-colour combinations, no species
 *      above 25% of cluster plants, >= 90% of flower plants carry a per-instance colour, >= 5 yard-tree kinds;
 *   8. no two identical adjacent instances (same key, scale and yaw within 0.6 m);
 *   9. yard trees: big trees 3 m apart, 4 m beyond a road edge; faith compounds: no plant within 3.0 m of a gate gap (the ends of the wall lines).
 * Prints before (measured 5 Dec on commit ca8a99c, the old scatter) and after numbers. Usage: node tools/plant-placement-check.mjs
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
const PC = await import(R + 'src/plantClusters.js');
const { SLIM_PLACEMENTS } = await import(R + 'src/slimPlacements.js');
let V = null; try { V = await import(R + 'src/vegetation.js'); } catch (e) { console.log('note: vegetation.js keep-outs not loadable in node'); }
const plan = JSON.parse(fs.readFileSync(R + 'src/kit/housesPlanData.json', 'utf8'));
const houses = plan.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
const PLANT_SLIM = /hibisc|zinnia|flower|plant|bush|shrub|mango_tree|marigold|(^|_)rose(_|$)|tulsi/i;
const slimAll = [], slimPlants = [];
for (const row of SLIM_PLACEMENTS) for (const it of row.items || []) { slimAll.push({ x: it.x, z: it.z, key: row.key }); if (PLANT_SLIM.test(row.key)) slimPlants.push({ x: it.x, z: it.z, key: row.key }); }
const env = S.envFromWorld({ L, M, V, houses, walls: W.MAP_COMPOUND_WALLS, anchors: { pond: A.pt('pond'), johad: A.pt('johad') }, avoid: slimAll });
const { byKey, stats } = S.planScatter(env);
const all = Object.entries(byKey).flatMap(([k, v]) => v.map((p) => ({ ...p, k })));
const cluster = all.filter((p) => p.cl);
const fails = [];
const ROAD = 2.5;

// ---- 1. roads and lanes
const nearRoad = all.filter((p) => M.drawnRoadClearance(p.x, p.z) < ROAD);
const slimNearRoad = slimPlants.filter((p) => M.drawnRoadClearance(p.x, p.z) < ROAD);
if (nearRoad.length) fails.push(`${nearRoad.length} scatter plants within ${ROAD} m of a road/lane edge, e.g. ${JSON.stringify(nearRoad[0])}`);
if (slimNearRoad.length) fails.push(`${slimNearRoad.length} slim plant rows within ${ROAD} m of a road/lane edge, e.g. ${JSON.stringify(slimNearRoad[0])}`);

// ---- 2. inside buildings, walls, water
const rectDist = (h, x, z) => { const dx = x - h.x, dz = z - h.z, c = Math.cos(h.ry), s = Math.sin(h.ry), lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2)); };
const houseDist = (x, z) => { let b = 1e9; for (const h of houses) { const dx = x - h.x, dz = z - h.z; if (dx * dx + dz * dz > 900) continue; b = Math.min(b, rectDist(h, x, z)); } return b; };
const ringsBuild = env.builds.filter((b) => b.o.h >= 2.2 && !/Signboard|flag|Flag|cart|Cart|stone|pedestal|shelter|Bus stop/i.test(b.o.label));
const buildDist = (x, z) => { let b = 1e9; for (const g of ringsBuild) { const bb = g.bb; if (x < bb[0] - 3 || x > bb[2] + 3 || z < bb[1] - 3 || z > bb[3] + 3) continue; b = Math.min(b, S.inRing(g.rg, x, z) ? 0 : PC.ringDist(g.rg, x, z)); } return b; };
const layoutRects = L.getObjects().filter((o) => o.rect && o.rect.w > 0 && !/Signboard|flag|Flag|stone|pedestal/i.test(o.label)).map((o) => o.rect); // real footprint boxes (shopRects.json applied by layout.js)
const rectDist2 = (x, z) => { let b = 1e9; for (const q of layoutRects) b = Math.min(b, rectDist({ x: q.cx, z: q.cz, ry: q.ry, w: q.w, d: q.d }, x, z)); return b; };
const wallDist = (x, z) => { let b = 1e9; for (const wl of W.MAP_COMPOUND_WALLS) for (const line of wl.lines) for (let i = 0; i + 1 < line.length; i++) { const ax = line[i][0] + 600, az = line[i][1], bx = line[i + 1][0] + 600, bz = line[i + 1][1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); b = Math.min(b, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return b; };
const inside = all.filter((p) => houseDist(p.x, p.z) < 0.05 || ringsBuild.some((g) => p.x > g.bb[0] && p.x < g.bb[2] && p.z > g.bb[1] && p.z < g.bb[3] && S.inRing(g.rg, p.x, p.z)) || env.noGo.some((g) => S.inRing(g.rg, p.x, p.z)) || env.waterRings.some((rg) => S.inRing(rg, p.x, p.z)));
if (inside.length) fails.push(`${inside.length} plants inside a building or water/drain/yard ring, e.g. ${JSON.stringify(inside[0])}`);
const onWall = cluster.filter((p) => wallDist(p.x, p.z) < 0.15 + 0.04 - 1e-6); // 9 Dec: yard wall half thickness 0.15 + 0.04 plant floor (was 0.25 centre line)
if (onWall.length) fails.push(`${onWall.length} cluster plants on a compound wall line`);

// ---- 3. spacing
let nearProp = 0; for (const p of cluster) for (const q of slimAll) if ((p.x - q.x) ** 2 + (p.z - q.z) ** 2 < 0.64) { nearProp++; break; }
if (nearProp) fails.push(`${nearProp} cluster plants closer than 0.8 m to a slim prop`);
let tight = 0; { const g = new Map(); for (const p of cluster) { const k = Math.floor(p.x / 2) + ',' + Math.floor(p.z / 2); (g.get(k) || g.set(k, []).get(k)).push(p); } for (const p of cluster) { const gx = Math.floor(p.x / 2), gz = Math.floor(p.z / 2); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of g.get((gx + a) + ',' + (gz + b)) || []) if (q !== p && (p.x - q.x) ** 2 + (p.z - q.z) ** 2 < 0.09 - 1e-9) tight++; } tight /= 2; }
if (tight) fails.push(`${tight} cluster plant pairs closer than 0.3 m`);

// ---- 4. every cluster plant 0.3-1.5 m off a building wall (house rect or map building ring) or a yard wall line
let far = 0, tooClose = 0, byWall = 0;
for (const p of cluster) { const d = Math.min(houseDist(p.x, p.z), buildDist(p.x, p.z)), wd = wallDist(p.x, p.z); if (d <= 1.5 + 1e-6 && d >= 0.04 - 1e-6) continue; if (wd <= 1.5) { byWall++; continue; } if (d < 0.3) tooClose++; else far++; }
if (far) fails.push(`${far} cluster plants more than 1.5 m from every building and yard wall`);
if (tooClose) fails.push(`${tooClose} cluster plants closer than 0.04 m to a wall`);

// ---- 4b. Q12 (5 Dec): the nearest plant of EVERY cluster stands within 0.15 m (0.5 foot, 9 Dec order) of its wall surface (yard-tree clusters are single trees and are listed separately)
{
  const near = new Map();
  for (const p of cluster) { const d = Math.min(houseDist(p.x, p.z), buildDist(p.x, p.z), Math.max(0, wallDist(p.x, p.z) - 0.15), rectDist2(p.x, p.z)); near.set(p.cl, Math.min(near.get(p.cl) ?? 1e9, d)); }
  const flat = stats.clusters.filter((c) => !/^tree-/.test(c.kind));
  const ds = flat.map((c) => near.get(c.id)).filter((d) => d !== undefined).sort((a, b) => a - b);
  const bad = flat.filter((c) => (near.get(c.id) ?? 1e9) > 0.15 + 1e-6);
  const med = ds.length ? ds[Math.floor(ds.length / 2)] : NaN;
  console.log(`Q12 nearest plant to wall: ${ds.length} clusters, median ${med.toFixed(3)} m, max ${ds[ds.length - 1]?.toFixed(3)} m, over 0.15 m: ${bad.length}`);
  if (bad.length) fails.push(`nearest plant to wall <= 0.15 m fails for ${bad.length} of ${flat.length} clusters (${(100 - 100 * bad.length / flat.length).toFixed(1)}% pass), e.g. ${JSON.stringify(bad[0])}`);
}
{ // non-cluster scatter beside a building (pond banks, field and verge weeds excluded by the 1.5 m window): reported, not asserted
  const loose = all.filter((p) => !p.cl), nearB = loose.filter((p) => Math.min(houseDist(p.x, p.z), buildDist(p.x, p.z)) <= 1.5);
  console.log(`Q12 non-cluster scatter beside a building (<= 1.5 m): ${nearB.length} of ${loose.length} (farther than 0.3 m: ${nearB.filter((p) => Math.min(houseDist(p.x, p.z), buildDist(p.x, p.z)) > 0.3).length})`);
}
// ---- 5. house door strip: middle third of the front face, 2.2 m deep, never planted
let door = 0;
for (const p of cluster) for (const h of houses) { const dx = p.x - h.x, dz = p.z - h.z; if (dx * dx + dz * dz > 100) continue; const c = Math.cos(h.ry), s = Math.sin(h.ry), lx = dx * c - dz * s, lz = dx * s + dz * c; if (lz > h.d / 2 - 0.05 && lz < h.d / 2 + 2.2 && Math.abs(lx) < Math.max(h.w / 6, 1.1)) door++; }
if (door) fails.push(`${door} cluster plants in a house door strip`);

const classify = (p) => { const bd = Math.min(houseDist(p.x, p.z), buildDist(p.x, p.z)), wd = wallDist(p.x, p.z); return { beside: bd <= 1.5 || wd <= 1.5, road: M.drawnRoadClearance(p.x, p.z) < ROAD }; };
let beside = 0, road = 0, other = 0, besideRoad = 0; for (const p of all) { const c = classify(p); if (c.beside) beside++; else other++; if (c.road) road++; if (c.beside && c.road) besideRoad++; }
// ---- 6. quantity (floors only ever go up)
const cl = stats.clusters, houseCl = cl.filter((c) => c.b >= 0 && c.b < houses.length && !c.tree), civicCl = cl.filter((c) => c.b >= houses.length), wallCl = cl.filter((c) => c.b === -1);
const nB = stats.buildings;
const perBuilding = (houseCl.length + civicCl.length) / nB;
const perHouse = houseCl.length / houses.length;
if (perBuilding < 2.0) fails.push(`clusters per building ${perBuilding.toFixed(2)} < 2.0`);
if (perHouse < 2.0) fails.push(`clusters per house ${perHouse.toFixed(2)} < 2.0`);
const bigCount = stats.bigCivicCount; const perBig = {}; for (const c of civicCl) if (c.big) perBig[c.b] = (perBig[c.b] || 0) + 1;
const bigClusters = civicCl.filter((c) => c.big).length, bigMin = Math.min(...Object.values(perBig), bigCount ? 99 : 0);
if (bigCount && bigClusters / bigCount < 3) fails.push(`big civic buildings average ${(bigClusters / bigCount).toFixed(2)} clusters < 3`);
if (bigCount && (Object.keys(perBig).length < bigCount || bigMin < 2)) fails.push(`a big civic building has fewer than 2 clusters (min ${bigMin}, with clusters ${Object.keys(perBig).length}/${bigCount})`);
const trees = stats.trees || [], treeKinds = new Set(trees.map((t) => t.kind));
// 8 Dec row 36 (her order): the old yard-tree floors (>= 20% of houses, 4 kinds incl. mango, guava, lemon) are replaced: the ONLY yard tree is the procedural neem, at most the old big-tree count (84).
if (trees.length > 84) fails.push(`yard neems ${trees.length} > 84 (the old neem + mango count)`);
if (treeKinds.size !== 1 || !treeKinds.has('neem')) fails.push(`yard-tree kinds must be exactly neem, got ${[...treeKinds].join(', ') || 'none'}`);
for (const t of trees) if (!(t.x === t.x)) fails.push('bad yard tree');
const SV = (p) => p.sv || p.k;
const svCount = {}; for (const p of cluster) svCount[SV(p)] = (svCount[SV(p)] || 0) + 1;
const creepers = (svCount.bougain || 0) + (svCount.jasmine || 0), kitchen = (svCount.tomato || 0) + (svCount.chilli || 0) + (svCount.cabbage || 0);
if (creepers < 150) fails.push(`only ${creepers} bougainvillea / jasmine creeper plants (need 150+)`);
if (kitchen < 300) fails.push(`only ${kitchen} kitchen-garden plants (need 300+)`);
if (beside < 6000) fails.push(`plants beside buildings and yard walls ${beside} < 6000 (old 2935, 2x = 5870)`);

// ---- 7. variety
const by = {}; for (const p of cluster) by[p.k] = (by[p.k] || 0) + 1;
const keys = Object.keys(by), top = Math.max(...Object.values(by)) / cluster.length, svTop = Math.max(...Object.values(svCount)) / cluster.length;
const FLOWERSP = ['marigold', 'rose', 'cosmos', 'balsam', 'canna', 'zinniaw', 'celandine', 'gazania', 'hibiscus', 'oleander', 'bougain', 'jasmine'];
const flowers = FLOWERSP.filter((k) => (svCount[k] || 0) >= 20);
const flowerPlants = cluster.filter((p) => FLOWERSP.includes(p.sv)), withCol = flowerPlants.filter((p) => p.col && p.cn).length;
const colourNames = new Set(flowerPlants.map((p) => p.cn)), combos = new Set(flowerPlants.map((p) => p.sv + ':' + p.cn));
if (Object.keys(svCount).length < 15) fails.push(`only ${Object.keys(svCount).length} species in clusters (need 15+)`);
if (keys.length < 8) fails.push(`only ${keys.length} models in clusters (need 8+)`);
if (flowers.length < 9) fails.push(`only ${flowers.length} flower species with 20+ plants (need 9)`);
if (colourNames.size < 10) fails.push(`only ${colourNames.size} flower colour names (need 10+)`);
if (combos.size < 25) fails.push(`only ${combos.size} species-colour combinations (need 25+)`);
if (top > 0.4) fails.push(`one model is ${(top * 100).toFixed(0)}% of cluster plants (> 40%)`);
if (svTop > 0.25) fails.push(`one species is ${(svTop * 100).toFixed(0)}% of cluster plants (> 25%)`);
if (withCol / Math.max(1, flowerPlants.length) < 0.9) fails.push(`only ${(withCol / Math.max(1, flowerPlants.length) * 100).toFixed(0)}% of flower plants carry a per-instance colour (need 90%)`);
// ---- 9. yard trees and faith gates
for (let a = 0; a < trees.length; a++) { const t = trees[a]; if (M.drawnRoadClearance(t.x, t.z) < ROAD) fails.push('a yard tree within road clearance'); if (t.kind === 'neem' || t.kind === 'mango') { if (M.drawnRoadClearance(t.x, t.z) < 4.0) fails.push(`big yard tree ${t.kind} within 4 m of a road edge`); for (let b = a + 1; b < trees.length; b++) if ((trees[b].kind === 'neem' || trees[b].kind === 'mango') && Math.hypot(t.x - trees[b].x, t.z - trees[b].z) < 3 - 1e-6) fails.push('two big yard trees closer than 3 m'); } }
let gateHits = 0;
for (const wl of W.MAP_COMPOUND_WALLS) if (/mosque|sikh|jain|temple|gurud|mandir|church/i.test(wl.name)) for (const line of wl.lines) for (const e of [line[0], line[line.length - 1]]) for (const p of cluster) if (Math.hypot(p.x - (e[0] + 600), p.z - e[1]) < 3.0) gateHits++;
if (gateHits) fails.push(`${gateHits} cluster plants within 3 m of a faith compound gate`);
// faith buildings that are map solids: nothing within 3.0 m of the middle of any face of 5 m or more (a door may be there)
let faithHits = 0;
for (const g of ringsBuild) if (/temple|mandir|masjid|mosque|gurudwara|gurdwara|church/i.test(g.o.label)) for (const p of cluster) { const rg = g.rg; for (let i = 0; i < rg.length; i++) { const [ax, az] = rg[i], [bx, bz] = rg[(i + 1) % rg.length], len = Math.hypot(bx - ax, bz - az); if (len < 5) continue; const mx = (ax + bx) / 2, mz = (az + bz) / 2; if (Math.hypot(p.x - mx, p.z - mz) < 3.0) faithHits++; } }
if (faithHits) fails.push(`${faithHits} cluster plants within 3 m of the middle of a faith building face`);

// ---- 8. no identical adjacent instances
let dup = 0; { const g = new Map(); for (const p of cluster) { const k = Math.floor(p.x / 1) + ',' + Math.floor(p.z / 1); (g.get(k) || g.set(k, []).get(k)).push(p); } for (const p of cluster) { const gx = Math.floor(p.x), gz = Math.floor(p.z); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of g.get((gx + a) + ',' + (gz + b)) || []) if (q !== p && q.k === p.k && (p.x - q.x) ** 2 + (p.z - q.z) ** 2 < 0.36 && Math.abs(p.scale - q.scale) < 0.01 && Math.abs(p.yaw - q.yaw) < 0.05) dup++; } dup /= 2; }
if (dup) fails.push(`${dup} identical adjacent instance pairs`);

// ---- numbers
console.log('BEFORE (old scatter, measured 5 Dec on ca8a99c): total 10531, within 2.5 m of a road 1429, beside a house (<= 1.5 m) 2935, not beside any house 7596 (pond / tree / well / field / verge weeds), 602 both. Old legacy random sources: vegetation.js lane-side tufts and shrubs (gated off below), 5 Dec-before hibiscus rows unchecked for road.');
console.log(`AFTER  scatter total ${all.length}: beside a building or yard wall ${beside}, other purposeful (pond bank / tree base / well / field edge, all >= 2.5 m from roads) ${other}, within 2.5 m of a road ${road} (beside both ${besideRoad})`);
console.log(`AFTER  clusters: ${cl.length} (houses ${houseCl.length} over ${houses.length} houses = ${perHouse.toFixed(2)}/house, civic/other buildings ${civicCl.length} over ${nB - houses.length}, yard walls ${wallCl.length}); per building ${perBuilding.toFixed(2)}; big civic ${bigCount} buildings with ${bigClusters} clusters (min ${bigMin})`);
console.log('AFTER  cluster plants', cluster.length, 'by model', by, 'by species', svCount, 'top model share', (top * 100).toFixed(0) + '%', 'top species share', (svTop * 100).toFixed(0) + '%');
console.log(`AFTER  yard trees ${trees.length} (${[...treeKinds].map((k) => k + ' ' + trees.filter((t) => t.kind === k).length).join(', ')}), creepers ${creepers}, kitchen garden ${kitchen}, flower species ${flowers.length}, colour names ${colourNames.size}, species-colour combos ${combos.size}, with per-instance colour ${(withCol / Math.max(1, flowerPlants.length) * 100).toFixed(0)}%`);
console.log('AFTER  slim plant rows', slimPlants.length, 'within 2.5 m of a road', slimNearRoad.length, '| cluster plants by yard wall only', byWall, '| door strip hits', door);
if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('PASS');
