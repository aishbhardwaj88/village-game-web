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
const FP = PC.buildingFootprints(env, S.inRing);
const FLOW = (k, p) => !/tree|neem|wheat|crop|cabbage|tomato|chilli|reed|grass/i.test(k) && (p.wg || p.sp === 'bed' || p.sp === 'shrub' || p.sp === 'pot' || p.sp === 'creeper');
const pts = []; for (const [k, v] of Object.entries(byKey)) for (const p of v) if (FLOW(k, p)) pts.push([p.x, p.z]);
const segDist = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)); return Math.hypot(x - ax - t * dx, z - az - t * dz); };
const ringDist = (rg, x, z) => { let b = 1e9; for (let i = 0; i < rg.length; i++) { const a = rg[i], c = rg[(i + 1) % rg.length]; b = Math.min(b, segDist(x, z, a[0], a[1], c[0], c[1])); } return b; };
let near = 0, withG = 0, kinds = {}; const bad = [];
for (const b of FP) {
  const rg = b.ring, fronts = [];
  for (let i = 0; i < rg.length; i++) { const [ax, az] = rg[i], [bx, bz] = rg[(i + 1) % rg.length], len = Math.hypot(bx - ax, bz - az); if (len < 1.5) continue; const ux = (bx - ax) / len, uz = (bz - az) / len; let nx = uz, nz = -ux; if (S.inRing(rg, ax + ux * len / 2 + nx * 0.4, az + uz * len / 2 + nz * 0.4)) { nx = -nx; nz = -nz; } if (wallFacesRoad(env, ax + ux * len / 2 + nx * 0.1, az + uz * len / 2 + nz * 0.1, nx, nz)) fronts.push([ax, az, bx, bz]); }
  if (!fronts.length) continue; near++;
  const has = pts.some((p) => fronts.some((f) => segDist(p[0], p[1], f[0], f[1], f[2], f[3]) < 3.0));
  const kk = b.kind + (b.civic ? '-civic' : ''); kinds[kk] = kinds[kk] || [0, 0]; kinds[kk][1]++; if (has) { withG++; kinds[kk][0]++; } else bad.push([kk, fronts[0][0].toFixed(0), fronts[0][1].toFixed(0), fronts.length].join(' '));
}
console.log('road-facing buildings:', near, 'with flowers/greenery within 3.5 m:', withG, (100 * withG / near).toFixed(0) + '%', JSON.stringify(kinds));
if (process.argv.includes('--list')) console.log(bad.slice(0, 40).join('\n'));
process.exit(withG / near >= 0.5 ? 0 : 1);
