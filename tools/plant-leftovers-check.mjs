import { register } from 'node:module';
import fs from 'node:fs';
register('data:text/javascript,' + encodeURIComponent(`export async function load(u,c,n){ if(u.endsWith('.json')){ const fs=await import('node:fs'); return {format:'module',shortCircuit:true,source:'export default '+fs.readFileSync(new URL(u),'utf8')}; } return n(u,c); }`));
globalThis.__DOPAHAR_LAYOUT='new';
// Leftover live-audit violations (9 Dec, BUG_BASH 40/41), node only, real modules: (1) no scattered plant on or within 0.15 m of paving, (3) hibiscus 0.04-0.15 m off a wall and sized
// 0.8-1.1 m, (4) ground pots (matka, cooking pot, urn) within 0.15 m of a wall after the game filter, (5) placed ground pot plants wall-gated. Prints the OLD count (before the fix) too.
const R = new URL('../', import.meta.url).pathname;
const L = await import(R + 'src/layout/layout.js'), M = await import(R + 'src/mapRoads.js'), A = await import(R + 'src/anchors.js'), W = await import(R + 'src/mapCompoundWalls.js'), S = await import(R + 'src/natureScatter.js');
const PS = await import(R + 'src/plantSurface.js');
const { SLIM_PLACEMENTS } = await import(R + 'src/slimPlacements.js');
const { PROPS } = await import(R + 'src/placedPropsNewData.js');
let V = null; try { V = await import(R + 'src/vegetation.js'); } catch (e) { /* keep-outs not loadable in node */ }
const plan = JSON.parse(fs.readFileSync(R + 'src/kit/housesPlanData.json', 'utf8'));
const houses = plan.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
const slimAll = []; for (const row of SLIM_PLACEMENTS) for (const it of row.items || []) slimAll.push({ x: it.x, z: it.z, key: row.key });
const env = S.envFromWorld({ L, M, V, houses, walls: W.MAP_COMPOUND_WALLS, anchors: { pond: A.pt('pond'), johad: A.pt('johad') }, avoid: slimAll });
const { byKey } = S.planScatter(env);
const fails = [];
const WATER = /cattail|lotus|water_lily/;
let paved = 0, near = 0, hib = 0, hibBad = 0;
for (const [k, l] of Object.entries(byKey)) for (const p of l) {
  if (WATER.test(k) || /tree|neem|mango|peepal|banyan/i.test(k)) continue;
  if (PS.plantOnPaved(p.x, p.z)) paved++;
  if (PS.plantNearPaved(p.x, p.z)) near++;
  if (/hibisc/i.test(k)) { hib++; const d = PS.plantWallDist(p.x, p.z); if (d < PS.PLANT_WALL_MIN - 1e-6 || d > PS.PLANT_WALL_MAX + 1e-6) hibBad++; }
}
console.log(`scatter plants on paving ${paved}, within 0.15 m of paving ${near} (old gate let the second kind through), hibiscus ${hib}`);
if (paved) fails.push(`${paved} scattered plants on paving`);
if (near) fails.push(`${near} scattered plants within 0.15 m of paving`);
if (hibBad) fails.push(`${hibBad} hibiscus not 0.04-0.15 m off a wall`);
// the live-audit zinnia (559.52, 11.5) must now be gated
if (PS.plantNearPaved(559.5255, 11.4972) !== 'floor zone panchayat forecourt' && !PS.plantNearPaved(559.5255, 11.4972)) fails.push('forecourt-edge zinnia not gated');
// hibiscus size caps (src/plantClusters.js SPEC: hibiscus 0.80-1.12 m, exactScale draws the planner scale)
const pc = fs.readFileSync(R + 'src/plantClusters.js', 'utf8'); const m = /hibiscus[^\n]*?h:\s*\[?\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(pc);
console.log('hibiscus SPEC line:', m ? m[0].slice(0, 120) : 'not parsed');
// slim ground pots after the game filter
let potOld = 0, potNew = 0;
for (const row of SLIM_PLACEMENTS) if (PS.GROUND_POT_KEY.test(row.key)) { const its = row.items || []; potOld += its.filter((p) => PS.plantWallDist(p.x, p.z) > PS.PLANT_WALL_MAX).length; potNew += PS.groundPotFilter(its).filter((p) => PS.plantWallDist(p.x, p.z) > PS.PLANT_WALL_MAX).length; }
console.log(`ground pots farther than 0.15 m from a wall: before filter ${potOld}, after ${potNew}`);
if (potNew) fails.push(`${potNew} ground pots far from a wall`);
if (!potOld) fails.push('check is vacuous: no far pots found before the filter');
const slimSrc = fs.readFileSync(R + 'src/slimAssets.js', 'utf8'); if (!/groundPotFilter\(p\.items\)/.test(slimSrc)) fails.push('slimAssets.js does not apply groundPotFilter');
// placed ground pot plants (placedPropsNew.js filter)
const potRe = /^(pot_plant|potted_plant|flower_pot|money_plant|planter)/; const pk = PROPS.filter((p) => potRe.test(p.f) && PS.plantWallOk(p.x, p.z));
console.log(`placed ground pot plants: ${PROPS.filter((p) => potRe.test(p.f)).length}, kept after wall gate ${pk.length}`);
if (!/potRe|\^\(pot_plant\|potted_plant/.test(fs.readFileSync(R + 'src/placedPropsNew.js', 'utf8'))) fails.push('placedPropsNew.js lost the pot wall gate');
if (fails.length) { console.log('FAIL:\n ' + fails.join('\n ')); process.exit(1); }
console.log('PASS');
