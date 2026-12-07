#!/usr/bin/env node
/**
 * Pot guard (art director, 7 Dec: pots floating on roads / open ground are forbidden). Node only. Every pot / planter placement must have its
 * centre within 1.0 m of a wall (house, shop, civic building ring, or compound wall) and outside every road/lane band (+0.6 m margin).
 * Sources checked: natureScatter + plantClusters pot keys (pot_*), src/placedPropsNewData.js pot/planter rows (flowers within 0.3 m of walls are separate and approved).
 * Usage: node tools/pot-guard-check.mjs   -> prints each failing pot, "FAIL count: N"; exit 1 on any fail.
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
const rectDist = (h, x, z) => { const dx = x - h.x, dz = z - h.z, c = Math.cos(h.ry), s = Math.sin(h.ry), lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2)); };
const houseDist = (x, z) => { let b = 1e9; for (const h of houses) { const dx = x - h.x, dz = z - h.z; if (dx * dx + dz * dz > 900) continue; b = Math.min(b, rectDist(h, x, z)); } return b; };
const ringsBuild = env.builds.filter((b) => b.o.h >= 2.2 && !/Signboard|flag|Flag|cart|Cart|stone|pedestal|shelter|Bus stop/i.test(b.o.label));
const buildDist = (x, z) => { let b = 1e9; for (const g of ringsBuild) { const bb = g.bb; if (x < bb[0] - 3 || x > bb[2] + 3 || z < bb[1] - 3 || z > bb[3] + 3) continue; b = Math.min(b, S.inRing(g.rg, x, z) ? 0 : PC.ringDist(g.rg, x, z)); } return b; };
const wallDist = (x, z) => { let b = 1e9; for (const wl of W.MAP_COMPOUND_WALLS) for (const line of wl.lines) for (let i = 0; i + 1 < line.length; i++) { const ax = line[i][0] + 600, az = line[i][1], bx = line[i + 1][0] + 600, bz = line[i + 1][1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); b = Math.min(b, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return b; };
const PD = await import(R + 'src/placedPropsNewData.js');
const shopRects = Object.values(JSON.parse(fs.readFileSync(R + 'src/layout/shopRects.json', 'utf8')).rects);
const shopDist = (x, z) => { let b = 1e9; for (const r of shopRects) b = Math.min(b, rectDist({ x: r.cx, z: r.cz, ry: r.ry, w: r.w, d: r.d }, x, z)); return b; };
const wallish = (x, z) => Math.min(houseDist(x, z), buildDist(x, z), wallDist(x, z), shopDist(x, z));
const WALL_MAX = 1.0, ROAD_MIN = 0.6;
const fails = [];
const check = (src, p) => {
  const rc = M.drawnRoadClearance(p.x, p.z), wd = wallish(p.x, p.z);
  if (rc < ROAD_MIN) fails.push(`${src} (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) road margin ${rc.toFixed(2)} < ${ROAD_MIN}`);
  else if (wd > WALL_MAX) fails.push(`${src} (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) ${wd.toFixed(2)} m from the nearest wall > ${WALL_MAX}`);
};
let n = 0;
for (const [k, list] of Object.entries(byKey)) if (/^pot_/.test(k)) for (const p of list) { n++; check('scatter ' + k, p); }
for (const r of PD.PROPS) if (/pot|planter/.test(r.f) && r.x < 1e5) { n++; check('placedNew ' + r.f + '/' + r.g, r); }
console.log(`pots checked: ${n}`);
for (const f of fails.slice(0, 40)) console.log('FAIL ' + f);
console.log('FAIL count: ' + fails.length);
process.exit(fails.length ? 1 : 0);
