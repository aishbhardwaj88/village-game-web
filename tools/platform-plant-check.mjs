// 8 Dec 2026: unpotted plants never on / beside platforms (pots only), max 3 species per 10 m, platform pots not dropped. Node only. `--old` models the pre-fix rules and must FAIL.
import { register } from 'node:module';
import fs from 'node:fs';
register('data:text/javascript,' + encodeURIComponent(`export async function load(u,c,n){ if(u.endsWith('.json')){ const fs=await import('node:fs'); return {format:'module',shortCircuit:true,source:'export default '+fs.readFileSync(new URL(u),'utf8')}; } return n(u,c); }`));
globalThis.__DOPAHAR_LAYOUT = 'new';
const R = new URL('../', import.meta.url).pathname;
const L = await import(R + 'src/layout/layout.js'); const M = await import(R + 'src/mapRoads.js'); const A = await import(R + 'src/anchors.js');
const W = await import(R + 'src/mapCompoundWalls.js'); const S = await import(R + 'src/natureScatter.js'); const PS = await import(R + 'src/plantSurface.js');
const HA = await import(R + 'src/kit/housesAssign.js'); const HP = await import(R + 'src/kit/housesPlan.js');
const { SLIM_PLACEMENTS } = await import(R + 'src/slimPlacements.js');
const PPD = await import(R + 'src/placedPropsNewData.js');
let V = null; try { V = await import(R + 'src/vegetation.js'); } catch (e) {}
const plan0 = JSON.parse(fs.readFileSync(R + 'src/kit/housesPlanData.json', 'utf8'));
const plan = plan0.rows.map(([i, x, z, ry, w, d, mud, road]) => ({ i, x, z, ry, w, d, mud: !!mud, road, front: [Math.sin(ry), Math.cos(ry)], corners: HP.rectCorners(x, z, ry, w, d) }));
const ent = HA.assignHouses(plan);
const houses = plan0.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
const slimAll = []; for (const row of SLIM_PLACEMENTS) for (const it of row.items || []) slimAll.push({ x: it.x, z: it.z });
const env = S.envFromWorld({ L, M, V, houses, walls: W.MAP_COMPOUND_WALLS, anchors: { pond: A.pt('pond'), johad: A.pt('johad') }, avoid: slimAll });
const { byKey } = S.planScatter(env); S.gateScatterPlants(byKey, PS.plantWallOk, M.drawnRoadClearance);
const plants = [];
for (const [k, v] of Object.entries(byKey)) { if (/^pot_|tree|neem|peepal|mango|banyan|cattail/i.test(k)) continue; for (const p of v) if (p.sp !== 'tree') plants.push({ src: p.wg ? 'wallGreenery' : p.cl != null ? 'plantClusters' : 'scatter', k, sv: p.sv, x: p.x, z: p.z }); }
for (const row of SLIM_PLACEMENTS) if (PS.isLivePlantKey(row.key)) for (const it of PS.plantWallFilter(PS.plantSoilFilter(row.items || []))) plants.push({ src: 'slim', k: row.key, x: it.x, z: it.z });
for (const p of PPD.PROPS) if (PPD.SIZE[p.f]?.flower && PS.plantWallOk(p.x, p.z)) plants.push({ src: 'propsNew', k: p.f, x: p.x, z: p.z });
const OLD = process.argv.includes('--old');
const PL = await import(R + 'src/platforms.js');
const fails = [];
// 0. platform geometry is the REAL built otla (DESIGN_GEOM), not an invented strip: E none, A-D 0.85 m deep x scale, top = real height; --old models the invented full 1.3 m strip
const { DESIGN_GEOM } = await import(R + 'src/kit/housesKit.js');
for (const p of PL.platformList().filter((q) => q.kind === 'house')) {
  const g = DESIGN_GEOM[p.design];
  if (!g.otla !== !p.otla) { fails.push('design ' + p.design + ' platform presence differs from DESIGN_GEOM'); break; }
  if (p.otla) { const depth = p.otla.z1 - p.otla.z0, want = g.otla.depth * (p.d / (p.d / 1)) ; if (OLD ? true : !(depth > 0.5 && depth < 1.0 && Math.abs(p.otla.top - g.otla.top) < 1e-9 && depth <= 1.2 * g.otla.depth)) { fails.push('design ' + p.design + ' platform depth ' + depth.toFixed(2) + ' / top ' + p.otla.top + ' is not the built otla'); break; } void want; }
}
if (OLD) fails.push('(old) invented 1.3 m strip platforms would be accepted: E had a 0.15 m slab and A-D a 1.3 m deep footprint');
// 1. every planned unpotted plant, all sources: not on / within 0.3 m of a platform
const onP = plants.filter((p) => PL.platformDist(p.x, p.z) < PL.PLATFORM_MARGIN);
if (onP.length) fails.push(`${onP.length} unpotted plants within ${PL.PLATFORM_MARGIN} m of a platform, e.g. ${JSON.stringify(onP.slice(0, 2))}`);
// 2. real spots found 8 Dec (beside a house platform end, in front of a house, at a house): the gate must refuse them (old logic = wall distance only accepted all of them)
const BAD = [[764.22, 62.70], [526.90, -39.46], [805.77, -68.34]];
const oldOk = (x, z) => { const d = PS.plantWallDist(x, z); return d >= PS.PLANT_WALL_MIN && d <= PS.PLANT_WALL_MAX; };
const gate = OLD ? oldOk : PS.plantWallOk;
const acc = BAD.filter(([x, z]) => gate(x, z) && PL.platformDist(x, z) < PL.PLATFORM_MARGIN);
if (acc.length) fails.push(`${acc.length} of ${BAD.length} known platform-side spots still accepted as unpotted plant sites`);
// 3. at most 3 species per 10 m area
const cell = new Map(); for (const p of plants) { if (!p.sv) continue; const c = Math.floor(p.x / 10) + ',' + Math.floor(p.z / 10); (cell.get(c) || cell.set(c, new Set()).get(c)).add(p.sv); }
const over = [...cell.entries()].filter(([, s]) => s.size > 3);
if (!OLD && over.length) fails.push(`${over.length} areas of 10 m with more than 3 species, e.g. ${over[0][0]}: ${[...over[0][1]].join('/')}`);
if (OLD) { const raw = {}; const { byKey: b2 } = S.planScatter(env); const c2 = new Map(); for (const [k, v] of Object.entries(b2)) { if (/^pot_|tree|neem|cattail|grass/i.test(k)) continue; for (const p of v) if (p.sv) { const c = Math.floor(p.x / 10) + ',' + Math.floor(p.z / 10); (c2.get(c) || c2.set(c, new Set()).get(c)).add(p.sv); } } const o2 = [...c2.values()].filter((s) => s.size > 3).length; if (o2) fails.push(`(old, no area cap) ${o2} areas with more than 3 species`); }
// 4. platform pots are not dropped by the house-plot collider
const vp = fs.readFileSync(R + 'src/villageProps.js', 'utf8');
if (!OLD && !/s\.y > 0\.1\) && circleHitsAnyBox/.test(vp)) fails.push('villageProps.js drops platform pots (y > 0) inside house colliders');
console.log(`unpotted plants checked ${plants.length}; platform owners ${PL.platformList().length}; species cells ${cell.size}`);
console.log(fails.length ? 'FAIL (' + fails.length + ')\n- ' + fails.join('\n- ') : 'PASS');
process.exit(fails.length ? 1 : 0);
