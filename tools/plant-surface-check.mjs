#!/usr/bin/env node
/**
 * Plant surface check (art director bug list row 20, 8 Dec 2026): no flower, shrub, creeper, tuft, weed, tulsi, marigold or hedge instance stands on a paved
 * surface (concrete, tarmac, paving, plinth top, platform, step, courtyard slab, bus-stand / petrol apron, weighbridge yard). Pots standing on a platform are exempt (pot_* keys).
 * Node only. "Paved" = the ground-zone floor layers of src/groundZones.js (zoneAt floor 1: forecourt, chowk, school yard, approaches, bus stop, market lane)
 * + the paved ground rings (src/cropGuard.js PAVED_GROUND: platform, parking, yards...) + the drawn road/lane edge + building rings (plinths).
 * Sources: natureScatter + plantClusters (all species except pots and crops), slimPlacements plant rows, placedPropsNewData climbers, kit/mapObjects gate plants (replayed),
 * stagedGreenery place edges (replayed from PLACES), garden plants (scenery / farmSites / canal / field) via PLANT_GATE_SOURCES in src/plantSurface.js when present.
 * Usage: node tools/plant-surface-check.mjs   -> offenders by system, "FAIL count: N"; exit 1 on any fail.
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
const G = await import(R + 'src/cropGuard.js');
const GZ = await import(R + 'src/groundZones.js');
const { SLIM_PLACEMENTS } = await import(R + 'src/slimPlacements.js');
const { PROPS } = await import(R + 'src/placedPropsNewData.js');
let V = null; try { V = await import(R + 'src/vegetation.js'); } catch (e) { /* keep-outs not loadable in node */ }
const plan = JSON.parse(fs.readFileSync(R + 'src/kit/housesPlanData.json', 'utf8'));
const houses = plan.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
const approved = JSON.parse(fs.readFileSync(R + 'docs/layout/approved-map-2026-11-25.json', 'utf8'));
const pavedRings = G.pavedGround(approved.objects);

/** Why (x, z) is paved, or null. Same predicate src/plantSurface.js applies in the game. */
const FLOOR = new Set(GZ.ZONES.filter((z) => z.floor).map((z) => z.id));
const why = (x, z) => {
  const zid = GZ.zoneAt(x, z); if (FLOOR.has(zid)) return 'floor zone ' + GZ.ZONES[zid].name;
  const pv = G.onPaved(pavedRings, x, z); if (pv) return 'paved ground ' + pv;
  if (M.drawnRoadClearance(x, z) < 0.3) return 'road or lane';
  return null;
};
const CROP = G.CROP_KEYS, POT = /^pot_|^snail_vine$/, TREE = /tree|^neem|^peepal|^mango|^banyan/i; // pots stand on platforms by design; trees have planters / own rule
const slimAll = []; for (const row of SLIM_PLACEMENTS) for (const it of row.items || []) slimAll.push({ x: it.x, z: it.z, key: row.key });
const env = S.envFromWorld({ L, M, V, houses, walls: W.MAP_COMPOUND_WALLS, anchors: { pond: A.pt('pond'), johad: A.pt('johad') }, avoid: slimAll });
const { byKey } = S.planScatter(env);
const tally = {}, bad = {};
const test = (sys, key, x, z) => { tally[sys] = (tally[sys] || 0) + 1; const w = why(x, z); if (w) (bad[sys] ||= []).push(`${key} (${x.toFixed(1)}, ${z.toFixed(1)}) ${w}`); };
// 1. scattered + clustered plants (everything except pots, crops, trees)
for (const [k, list] of Object.entries(byKey)) { if (CROP.has(k) || (POT.test(k) && k !== 'snail_vine') || TREE.test(k)) continue; for (const p of list) if (!(p.sp === 'tulsi' && k.startsWith('pot_'))) test(p.cl ? 'cluster' : 'scatter', k, p.x, p.z); }
// 2. slim plant rows
const PS = await import(R + 'src/plantSurface.js');
for (const row of SLIM_PLACEMENTS) if (PS.isLivePlantKey(row.key)) for (const p of PS.plantSoilFilter(row.items || [])) test('slim', row.key, p.x, p.z); // the game filters rows in slimAssets.initSlim; unfiltered count printed below
let slimRaw = 0, slimDrop = 0; for (const row of SLIM_PLACEMENTS) if (PS.isLivePlantKey(row.key)) for (const p of row.items || []) { slimRaw++; if (PS.plantOnPaved(p.x, p.z)) slimDrop++; }
console.log(`slim plant rows: ${slimRaw} placed, ${slimDrop} dropped on paving by the game filter`);
// 3. placed climbers
for (const p of PROPS) if (/climber|vine|jasmine/.test(p.f)) test('placedProps', p.f, p.x, p.z);
// 3a. 9 Dec order: every plant (flower, shrub, creeper, tomato, chilli, climber, pot) stands 0.04-0.15 m off a wall surface (src/plantSurface.js plantWallDist, the runtime gate)
const wallBad = {}, wallTally = {};
const wtest = (sys, key, x, z) => { wallTally[sys] = (wallTally[sys] || 0) + 1; const d = PS.plantWallDist(x, z); if (!(d >= PS.PLANT_WALL_MIN - 1e-6 && d <= PS.PLANT_WALL_MAX + 1e-6)) (wallBad[sys] ||= []).push(`${key} (${x.toFixed(1)}, ${z.toFixed(1)}) ${d > 1e8 ? '>20' : d.toFixed(2)} m from a wall (want 0.04-0.15)`); };
for (const [k, list] of Object.entries(byKey)) { if (TREE.test(k) || k === 'yard_neem') continue; for (const p of list) if (p.cl && p.sp !== 'tree') { if (p.wp) { const WG = await import(new URL('../src/wallGreenery.js', import.meta.url).pathname); const g = PS.plantWallDist(p.x, p.z) - WG.POT_RADIUS[k] * p.scale; wallTally['wall pots (edge 0.03-0.10)'] = (wallTally['wall pots (edge 0.03-0.10)'] || 0) + 1; if (!(g >= WG.POT_GAP_MIN - 1e-6 && g <= WG.POT_GAP_MAX + 1e-6)) (wallBad['wall pots (edge 0.03-0.10)'] ||= []).push(`${k} edge gap ${g.toFixed(2)}`); } else wtest('cluster', k, p.x, p.z); } }
for (const row of SLIM_PLACEMENTS) if (PS.isLivePlantKey(row.key)) for (const p of PS.plantWallFilter(PS.plantSoilFilter(row.items || []))) wtest('slim(after game filter)', row.key, p.x, p.z);
let climbDrop = 0; for (const p of PROPS) if (/climber|jasmine|snail_vine/.test(p.f)) { if (PS.plantWallOk(p.x, p.z)) wtest('placedProps climbers (after game filter)', p.f, p.x, p.z); else climbDrop++; } // placedPropsNew.js drops a climber not against a wall
console.log(`placed climbers dropped by the wall rule: ${climbDrop} of ${PROPS.filter((p) => /climber/.test(p.f)).length}`);
let slimWallDrop = 0; for (const row of SLIM_PLACEMENTS) if (PS.isLivePlantKey(row.key)) for (const p of row.items || []) if (!PS.plantWallOk(p.x, p.z)) slimWallDrop++;
console.log(`wall rule: ${Object.entries(wallTally).map(([k, v]) => k + ' ' + v).join(', ')}; slim plant rows not against a wall (dropped by the game filter): ${slimWallDrop} of ${slimRaw}`);
for (const [sys, list] of Object.entries(wallBad)) (bad['wall ' + sys] ||= []).push(...list);
// 3b. welcome-gate tufts and shrubs (kit/mapObjects.js scatters 0.95..4.35 m round each pillar): sample that annulus, the game filters with plantSoilFilter
const pil = approved.objects.filter((o) => /Gate pillar/.test(o.label)).map((o) => { const r = o.rings[0]; return { x: r.reduce((s, q) => s + q[0], 0) / r.length, z: r.reduce((s, q) => s + q[1], 0) / r.length }; });
let gateRaw = 0, gateDrop = 0; for (const p of pil) for (let a = 0; a < 6.283; a += 0.35) for (let d = 1; d < 4.4; d += 0.6) { gateRaw++; if (PS.plantOnPaved(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d)) gateDrop++; }
console.log(`gate plant annulus samples: ${gateRaw}, ${gateDrop} on paving (dropped by the game filter)`);
// 4. other systems register their own sample here (replayed placement code), see PLANT_GATE_SOURCES
let extra = {}; try { const m = await import(R + 'src/plantSurface.js'); extra = m.PLANT_GATE_SOURCES ? await m.PLANT_GATE_SOURCES({ L, M, A, houses, G, approved }) : {}; } catch (e) { console.log('note: plantSurface.js sources not loadable: ' + e.message); }
for (const [sys, pts] of Object.entries(extra)) for (const p of pts) test(sys, p.key || sys, p.x, p.z);
console.log('checked: ' + Object.entries(tally).map(([k, v]) => `${k} ${v}`).join(', '));
let n = 0; for (const [sys, list] of Object.entries(bad)) { n += list.length; console.log(`FAIL ${sys}: ${list.length}`); for (const f of list.slice(0, 6)) console.log('   ' + f); }
console.log('FAIL count: ' + n);
process.exit(n ? 1 : 0);
