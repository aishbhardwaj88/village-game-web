#!/usr/bin/env node
/**
 * Flower guard (art director, 9 Dec: EVERY plant centre 0.04-0.15 m (0.5 ft) off the wall SURFACE, not 1 ft; real-world sizes; 7 Dec rule was 0.3 m). Derived from tools/pot-guard-check.mjs.
 * Usage: node tools/flower-guard-check.mjs [--fix-slim]   -> prints failures, "FAIL count: N"; exit 1 on any fail. --fix-slim prints the slim rows' snapped coordinates.
 * Old pot guard (art director, 7 Dec: pots floating on roads / open ground are forbidden). Node only. Every pot / planter placement must have its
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
const WALL_HALF = 0.15; // a yard wall's collider box is 0.15 m either side of its centre line (mapCompoundWalls.js), so the surface is centre line - 0.15
const wallDist = (x, z) => { let b = 1e9; for (const wl of W.MAP_COMPOUND_WALLS) for (const line of wl.lines) for (let i = 0; i + 1 < line.length; i++) { const ax = line[i][0] + 600, az = line[i][1], bx = line[i + 1][0] + 600, bz = line[i + 1][1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); b = Math.min(b, Math.max(0, Math.hypot(x - ax - dx * t, z - az - dz * t) - WALL_HALF)); } return b; };
const PD = await import(R + 'src/placedPropsNewData.js');
const shopRects = Object.values(JSON.parse(fs.readFileSync(R + 'src/layout/shopRects.json', 'utf8')).rects);
const shopDist = (x, z) => { let b = 1e9; for (const r of shopRects) b = Math.min(b, rectDist({ x: r.cx, z: r.cz, ry: r.ry, w: r.w, d: r.d }, x, z)); return b; };
const layoutRects = L.getObjects().filter((o) => o.rect && o.rect.w > 0 && !/Signboard|flag|Flag|stone|pedestal/i.test(o.label)).map((o) => o.rect); // every real footprint box the layout carries
const rectDist2 = (x, z) => { let b = 1e9; for (const q of layoutRects) b = Math.min(b, rectDist({ x: q.cx, z: q.cz, ry: q.ry, w: q.w, d: q.d }, x, z)); return b; };
const wallish = (x, z) => Math.min(houseDist(x, z), buildDist(x, z), wallDist(x, z), shopDist(x, z), rectDist2(x, z));

const WALL_MIN = 0.04, WALL_MAX = 0.15 + 1e-6, ROAD_MIN = 0.6; // 9 Dec order
// size rules (9 Dec): bedding 0.30-0.45 m tall (heads 4-7 cm), hibiscus bush 0.8-1.2 m (heads 8-12 cm), white flowers (jasmine, oleander, white zinnia) stems <= 0.9 m and heads <= 8 cm, bougainvillea on a wall <= 1.2 m
const MAXH = { bed: 0.45, shrub: 1.2, creeper: 1.2 }, MINH = { bed: 0.30, shrub: 0.7, creeper: 0.5 }, MINH_KEY = { hibiscus: 0.5 } /* 8 Dec 7:42pm: her order, hibiscus was too big, now 0.55-0.66 m (was 0.8 floor) */, WHITE_MAXH = 0.9, WHITE_HEAD = 0.08;
const MODEL_H = { zinnia_a: 0.8, zinnia_b: 0.5, zinnia_d: 0.6, zinniaw: 0.55, gazania: 0.4, hibiscus: 1.1, celandine: 0.4, snail_vine: 0.45, jasmine: 1.7, shrub_b: 0.8 };
// flower head width as a fraction of plant height, measured from the GLB geometry (non-leaf, non-stem vertices, 2 % cells, 90th percentile cluster; tools/_hd_tmp.mjs method, 9 Dec)
const HEAD_FRAC = { zinnia_a: 0.04, zinnia_b: 0.08, zinnia_d: 0.073, zinniaw: 0.08, gazania: 0.052, hibiscus: 0.1, celandine: 0.11, snail_vine: 0.05, jasmine: 0.074, shrub_b: 0.08 };
const IS_WHITE = (k, p) => k === 'jasmine' || k === 'zinniaw' || (p.sv === 'oleander') || (p.cn && /white|cream/.test(p.cn));
const sizeFails = (tag, k, p, c) => { const h = (MODEL_H[k] || 0.5) * p.scale, hd = h * (HEAD_FRAC[k] || 0.08), out = [];
  if (h > MAXH[c] + 1e-6 || h < (MINH_KEY[k] || MINH[c]) - 1e-6) out.push(`${tag} ${k} (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) ${h.toFixed(2)} m tall outside ${MINH[c]}-${MAXH[c]}`);
  if (IS_WHITE(k, p) && (h > WHITE_MAXH + 1e-6 || hd > WHITE_HEAD)) out.push(`${tag} ${k} white flower (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) ${h.toFixed(2)} m / head ${(hd * 100).toFixed(1)} cm`);
  if (c === 'bed' && hd > 0.07 + 1e-6) out.push(`${tag} ${k} head ${(hd * 100).toFixed(1)} cm > 7`);
  return out; };
const clsOf = (k, sv) => (sv === 'oleander' || k === 'hibiscus' ? 'shrub' : k === 'snail_vine' || k === 'jasmine' ? 'creeper' : 'bed');
const fails = [], counts = { scatter: 0, slim: 0 };
// 1. scatter + cluster flowers
for (const [k, list] of Object.entries(byKey)) for (const p of list) {
  if (!PC.isFlowerPlant(k, { sv: p.sv })) continue;
  counts.scatter++;
  const c = clsOf(k, p.sv), wd = wallish(p.x, p.z), rc = M.drawnRoadClearance(p.x, p.z);
  if (rc < ROAD_MIN) fails.push(`scatter ${k} (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) road margin ${rc.toFixed(2)}`);
  else if (wd < WALL_MIN - 1e-6 && process.env.DBGW) console.log('DBG', k, p.x.toFixed(1), p.z.toFixed(1), 'house', houseDist(p.x, p.z).toFixed(2), 'build', buildDist(p.x, p.z).toFixed(2), 'wall', wallDist(p.x, p.z).toFixed(2), 'shop', shopDist(p.x, p.z).toFixed(2), 'rect', rectDist2(p.x, p.z).toFixed(2));
  else if (wd > WALL_MAX || wd < WALL_MIN - 1e-6) fails.push(`scatter ${k} (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) ${wd.toFixed(2)} m from a wall (want ${WALL_MIN}-0.15)`);
  fails.push(...sizeFails('scatter', k, p, c));
}
// 2. slim flower rows (hand-placed models)
const SLIM_FLOWER = /hibisc|zinnia/i, SLIM_H = { hibiscous: 1.2, hibiscous_flower: 1.2, zinnia: 0.6 };
const PSW = await import(R + 'src/plantSurface.js'); let slimDropped = 0;
for (const row of SLIM_PLACEMENTS) if (SLIM_FLOWER.test(row.key)) for (const p of row.items || []) {
  if (!PSW.plantWallOk(p.x, p.z)) { slimDropped++; continue; } // slimAssets.initSlim drops a slim plant not against a wall (plantWallFilter), so it never renders
  counts.slim++;
  const wd = wallish(p.x, p.z), rc = M.drawnRoadClearance(p.x, p.z), c = /hibisc/i.test(row.key) ? 'shrub' : 'bed';
  const h = (row.opts && row.opts.height ? row.opts.height : (/hibisc/i.test(row.key) ? 1.2 : 0.6)) * (p.scale || 1);
  if (rc < ROAD_MIN || wd > WALL_MAX || wd < WALL_MIN - 1e-6) (globalThis.__slimBad ||= []).push([p.x, p.z]);
  if (rc < ROAD_MIN) fails.push(`slim ${row.key} (${p.x}, ${p.z}) road margin ${rc.toFixed(2)}`);
  else if (wd > WALL_MAX || wd < WALL_MIN - 1e-6) fails.push(`slim ${row.key} (${p.x}, ${p.z}) ${wd.toFixed(2)} m from a wall (want ${WALL_MIN}-0.15)`);
  if (h > MAXH[c] + 1e-6 || h < (/hibisc/i.test(row.key) ? 0.5 : MINH[c]) - 1e-6) fails.push(`slim ${row.key} (${p.x}, ${p.z}) ${h.toFixed(2)} m tall outside ${MINH[c]}-${MAXH[c]}`);
}
// 2b. per-instance size variation: every flower species' scale range must span at least +-12 % (hi/lo >= 1.2) and be real-sized
for (const [sp, S_] of Object.entries(PC.SPEC)) if (PC.isFlowerPlant(S_.k, { sv: sp }) && S_.s[1] / S_.s[0] < 1.2) fails.push(`species ${sp} scale range ${S_.s.join('-')} has less than +-12 % variation`);
// 3. loose gazania / garden-plant callers must be wall-only: scan the source for forbidden open-ground flower calls
const bad = [];
const grep = (f, re) => { const t = fs.readFileSync(R + f, 'utf8'); if (re.test(t)) bad.push(f); };
grep('src/stagedGreenery.js', /if \(g\.beds\?\.length\)/);
grep('src/kit/mapObjects.js', /flowers\.push\(/);
grep('src/natureModels.js', /FLOWERS_AT_WALL_ONLY = false/);
for (const f of bad) fails.push('open-ground flower code still live in ' + f);
if (process.env.SLIM_BAD_OUT) fs.writeFileSync(process.env.SLIM_BAD_OUT, JSON.stringify(globalThis.__slimBad || []));
console.log(`flowers checked: scatter/cluster ${counts.scatter}, slim ${counts.slim} (${slimDropped} slim rows dropped: not against a wall)`);
const nS = fails.filter((f) => f.startsWith('scatter')).length, nL = fails.filter((f) => f.startsWith('slim')).length; console.log(`scatter fails ${nS}, slim fails ${nL}`);
for (const f of fails.slice(0, 15)) console.log('FAIL ' + f);
console.log('FAIL count: ' + fails.length);
process.exit(fails.length ? 1 : 0);
