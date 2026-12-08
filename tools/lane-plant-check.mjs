#!/usr/bin/env node
/**
 * Lane plant check (BUG_BASH row 42, 9 Dec): no lone scattered plant (src/natureScatter.js planScatter, items without a cluster id: shrub, grass tufts, zinnia, gazania...)
 * stands off a wall (must be 0.04-0.15 m from a wall surface) or within 1.5 m of a drawn road / lane / path. Uses the real planScatter output; RAW = before
 * gateScatterPlants (the old game behaviour, expected to fail), GATED = what the game draws now (must be 0).
 * Usage: node tools/lane-plant-check.mjs  -> exit 1 when the gated output has any offender.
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
const PS = await import(R + 'src/plantSurface.js');
const { SLIM_PLACEMENTS } = await import(R + 'src/slimPlacements.js');
let V = null; try { V = await import(R + 'src/vegetation.js'); } catch (e) { /* keep-outs not loadable in node */ }
const plan = JSON.parse(fs.readFileSync(R + 'src/kit/housesPlanData.json', 'utf8'));
const houses = plan.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
const avoid = SLIM_PLACEMENTS.flatMap((row) => (row.items || []).map((it) => ({ x: it.x, z: it.z })));
const env = S.envFromWorld({ L, M, V, houses, walls: W.MAP_COMPOUND_WALLS, anchors: { pond: A.pt('pond'), johad: A.pt('johad') }, avoid });
const { byKey } = S.planScatter(env);
const count = (bk) => { let n = 0, total = 0; const ex = []; for (const [k, list] of Object.entries(bk)) { if (S.SCATTER_WALL_EXEMPT.test(k)) continue; for (const p of list) { if (p.cl != null || p.sp === 'tree') continue; total++; const d = PS.plantWallDist(p.x, p.z), cl = M.drawnRoadClearance(p.x, p.z); if (!(d >= PS.PLANT_WALL_MIN - 1e-6 && d <= PS.PLANT_WALL_MAX + 1e-6) || cl < 1.5) { n++; if (ex.length < 4) ex.push(`${k} (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) wall ${d > 1e8 ? '>20' : d.toFixed(2)} m, road ${cl.toFixed(1)} m`); } } } return { n, total, ex }; };
const raw = count(byKey);
console.log(`RAW (old game output): ${raw.n} of ${raw.total} lone scattered plants off a wall or in a lane`); for (const e of raw.ex) console.log('   ' + e);
const gated = {}; for (const [k, v] of Object.entries(byKey)) gated[k] = v.slice();
S.gateScatterPlants(gated, PS.plantWallOk, M.drawnRoadClearance);
const g = count(gated);
console.log(`GATED (game now): ${g.n} of ${g.total} lone scattered plants offending`); for (const e of g.ex) console.log('   ' + e);
console.log('FAIL count: ' + g.n + (raw.n === 0 ? '  (WARNING: raw had no offenders, check proves nothing)' : ''));
process.exit(g.n || raw.n === 0 ? 1 : 0);
