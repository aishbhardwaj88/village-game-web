#!/usr/bin/env node
/**
 * Wall greenery check (art director's order, 8 Dec: more plants, pots and flowering plants hugging houses and walls). Node only, no browser.
 * Runs the real planner (src/natureScatter.js -> src/wallGreenery.js) on the real map and asserts: every wall-greenery plant 0.04-0.15 m off a wall surface, every pot edge
 * 0.03-0.10 m off its wall, none in a road / lane (2.5 m rule), on paving, in water or a farm field, plants <= the 3,000 cap, wall coverage floor, the scatter total >= 6,000, pots >= floor.
 * `node tools/wall-greenery-check.mjs --off` disables wallGreenery (the pre-change state) and must FAIL.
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
const OFF = process.argv.includes('--off'); // proves the check fails on the pre-change state: wallGreenery disabled
if (OFF) env.noWallGreenery = true;
const { wallFacesRoad } = await import(R + 'src/wallGreenery.js');
const { WALL_GREEN_CAP, WALL_GREEN_ROAD, POT_RADIUS, POT_GAP_MIN, POT_GAP_MAX } = await import(R + 'src/wallGreenery.js');
const PS = await import(R + 'src/plantSurface.js');
const { byKey, stats } = S.planScatter(env);
const wg = Object.entries(byKey).flatMap(([k, v]) => v.filter((p) => p.wg).map((p) => ({ ...p, k })));
const plants = wg.filter((p) => !p.wp), pots = wg.filter((p) => p.wp);
const all = Object.values(byKey).reduce((a, v) => a + v.length, 0);
const fails = [];
const fieldRings = L.getObjects('crops').filter((o) => /new_field/.test(o.label) && o.rings && o.rings[0]).map((o) => o.rings[0]);
const waterish = [...env.waterRings, ...env.noGo.map((g) => g.rg)];
let offWall = 0, inLane = 0, paved = 0, water = 0, field = 0, potBad = 0, potRoad = 0;
for (const p of plants) {
  const d = PS.plantWallDist(p.x, p.z); if (d < 0.04 - 1e-9 || d > 0.15 + 1e-9) offWall++;
  if (M.drawnRoadClearance(p.x, p.z) < WALL_GREEN_ROAD) inLane++;
  if (PS.plantNearPaved(p.x, p.z)) paved++;
  if (waterish.some((rg) => S.inRing(rg, p.x, p.z))) water++;
  if (fieldRings.some((rg) => S.inRing(rg, p.x, p.z))) field++;
}
for (const p of pots) {
  const R = POT_RADIUS[p.k] * p.scale, g = PS.plantWallDist(p.x, p.z) - R; if (g < POT_GAP_MIN - 1e-6 || g > POT_GAP_MAX + 1e-6) potBad++;
  if (M.drawnRoadClearance(p.x, p.z) < WALL_GREEN_ROAD || PS.plantNearPaved(p.x, p.z, R)) potRoad++;
}
if (offWall) fails.push(offWall + ' wall plants not 0.04-0.15 m off a wall');
if (inLane) fails.push(inLane + ' wall plants within ' + WALL_GREEN_ROAD + ' m of a road / lane');
if (paved) fails.push(paved + ' wall plants on or within 0.15 m of paving');
if (water) fails.push(water + ' wall plants in water / no-go zones');
if (field) fails.push(field + ' wall plants in farm fields');
if (potBad) fails.push(potBad + ' pots whose edge is not 0.03-0.10 m off the wall');
if (potRoad) fails.push(potRoad + ' pots on a road or paving');
if (plants.length > WALL_GREEN_CAP) fails.push('plants over cap: ' + plants.length + ' > ' + WALL_GREEN_CAP);
// 9 Dec rows 45-47: eligible wall is now ROAD-FACING frontage only (a cyclist must see it), 1.6 m clear of either end (no corners)
// coverage: eligible wall = 1 m samples along every house / building / yard-wall face (0.1 m off it, not in a door strip) that pass the same gates, within 40 m of a road or lane
const ok = S.makeOk(env); let elig = 0, clusters = new Set(plants.map((p) => p.cl)).size;
{
  const FP = PC.buildingFootprints(env, S.inRing);
  const faceLen = (ax, az, bx, bz, nx, nz, skipMid) => { const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len; for (let t = 1.3; t < len - 1.3; t += 1) { if (skipMid && Math.abs(t - len / 2) < skipMid) continue; const x = ax + ux * t + nx * 0.1, z = az + uz * t + nz * 0.1; if (M.drawnRoadClearance(x, z) < 40 && wallFacesRoad(env, x, z, nx, nz) && ok(x, z, WALL_GREEN_ROAD) && !PS.plantNearPaved(x, z) && PS.plantWallOk(x, z) && !fieldRings.some((rg) => S.inRing(rg, x, z))) elig++; } };
  for (const b of FP) for (let i = 0; i < b.ring.length; i++) { const [ax, az] = b.ring[i], [bx, bz] = b.ring[(i + 1) % b.ring.length], len = Math.hypot(bx - ax, bz - az); if (len < 1.2) continue; const ux = (bx - ax) / len, uz = (bz - az) / len; let nx = uz, nz = -ux; if (S.inRing(b.ring, ax + ux * len / 2 + nx * 0.4, az + uz * len / 2 + nz * 0.4)) { nx = -nx; nz = -nz; } faceLen(ax, az, bx, bz, nx, nz, b.kind === 'house' ? Math.max(2.2, 0) : (len > 6 ? 2.8 : 0)); }
}
const need = Math.floor(elig / 3); // floor: at least one cluster per 3 m of eligible wall within 40 m of a road or lane
console.log(`wall greenery: ${plants.length} plants in ${clusters} clusters, ${pots.length} door pots, cap ${WALL_GREEN_CAP}; eligible wall within 40 m of a road ${elig} m, ${(elig / Math.max(1, clusters)).toFixed(1)} m per cluster; total plants in scatter ${all}`);
if (clusters < need) fails.push(`only ${clusters} wall clusters for ${elig} m of eligible wall (floor ${need}, 1 per 3 m)`);
if (all < 6000) fails.push('plant total ' + all + ' < 6000');
if (pots.length < 100) fails.push('only ' + pots.length + ' wall-hugging door pots (floor 100)');
const kinds = new Set(plants.map((p) => p.sv)); if (kinds.size < 5) fails.push('only ' + kinds.size + ' species');
const cols = new Set(plants.map((p) => p.cn)); if (!['red', 'white', 'yellow', 'pink'].every((c) => [...cols].some((n) => n.includes(c) || (c === 'yellow' && /gold|orange/.test(n)) || (c === 'pink' && /blush|magenta/.test(n))))) fails.push('colour mix missing red/white/yellow/pink: ' + [...cols].join(','));
if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('PASS');
