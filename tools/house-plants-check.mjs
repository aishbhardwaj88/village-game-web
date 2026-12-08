// 9 Dec 2026: checks the one plant planner src/housePlants.js on the real map data. Node only. `--old` models a wrong implementation (wall plants at the front edge, pots at y 0) and must FAIL.
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export async function load(u,c,n){ if(u.endsWith('.json')){ const fs=await import('node:fs'); return {format:'module',shortCircuit:true,source:'export default '+fs.readFileSync(new URL(u),'utf8')}; } return n(u,c); }`));
globalThis.__DOPAHAR_LAYOUT = 'new';
const R = new URL('../', import.meta.url).pathname;
const PL = await import(R + 'src/platforms.js'); const PS = await import(R + 'src/plantSurface.js'); const M = await import(R + 'src/mapRoads.js'); const HP = await import(R + 'src/housePlants.js');
const OLD = process.argv.includes('--old');
const plan = HP.housePlantPlan();
let { pots, plants } = plan;
if (OLD) { // wrong on purpose: pots on the ground, wall plants at the +-hw front edge of the plan rect (on the platform)
  const list = PL.platformList();
  pots = pots.map((p) => ({ ...p, y: 0 }));
  plants = plants.map((p) => { const e = list[plan.houses.find((h) => h.idx != null && h.idx === p.building).idx]; const c = Math.cos(e.ry), s = Math.sin(e.ry), lx = Math.sign(p.lx) * e.w / 2, lz = e.d / 2 - 0.1; return { ...p, x: e.x + lx * c + lz * s, z: e.z - lx * s + lz * c }; });
}
const fails = [], list = PL.platformList();
const bad = (name, arr) => { if (arr.length) fails.push(`${arr.length} ${name}, e.g. ${JSON.stringify(arr[0], (k, v) => typeof v === 'number' ? +v.toFixed(2) : v)}`); };
bad('pots not on a platform (platformDist != 0)', pots.filter((p) => PL.platformDist(p.x, p.z) > 1e-6));
bad('pots with y <= 0', pots.filter((p) => !(p.y > 0)));
bad('plants with wall distance outside 0.04-0.15', plants.filter((p) => { const d = PS.plantWallDist(p.x, p.z); return d < PS.PLANT_WALL_MIN || d > PS.PLANT_WALL_MAX; }));
bad('plants within 0.3 m of a platform', plants.filter((p) => PL.platformDist(p.x, p.z) < 0.3));
bad('plants on/near paving', plants.filter((p) => PS.plantNearPaved(p.x, p.z)));
bad('plants within 0.6 m of a drawn road', plants.filter((p) => M.drawnRoadClearance(p.x, p.z) < 0.6));
// declared slot: a plant is on a side wall (|lx| = hw + 0.10 +-0.03, lz in [hd-strip-2.6, hd-strip-0.4]) or the back wall of its OWN building
bad('plants outside a declared wall slot of their own building', plants.filter((p) => {
  const e = list[p.building], dx = p.x - e.x, dz = p.z - e.z, c = Math.cos(e.ry), s = Math.sin(e.ry), lx = dx * c - dz * s, lz = dx * s + dz * c, hw = e.w / 2, hd = e.d / 2, zf = hd - e.strip;
  const side = Math.abs(Math.abs(lx) - (hw + 0.10)) < 0.03 && lz <= zf - 0.4 + 1e-6 && lz >= zf - 2.6 - 1e-6;
  const back = Math.abs(lz + hd + 0.10) < 0.03 && Math.abs(lx) <= hw;
  return !(side || back);
}));
bad('pots outside the front strip of their own building', pots.filter((p) => { const e = list[p.building], dx = p.x - e.x, dz = p.z - e.z, c = Math.cos(e.ry), s = Math.sin(e.ry), lz = dx * s + dz * c; return !(lz >= e.d / 2 - e.strip && lz <= e.d / 2); }));
// coverage: every house has its front on a road (plan row road id); >= 50 % carry greenery, no two consecutive bare houses along a road
const hs = plan.houses.filter((r) => r.kind === 'house'), has = new Set([...pots.map((p) => p.building), ...plants.map((p) => p.building)]);
const cov = hs.filter((r) => has.has(r.idx)).length / hs.length;
if (cov < 0.5) fails.push(`coverage ${(cov * 100).toFixed(1)} % < 50 %`);
let bareRuns = 0, bareEx = null; for (const arr of plan.byRoad.values()) for (let i = 1; i < arr.length; i++) if (!has.has(arr[i - 1].rec.idx) && !has.has(arr[i].rec.idx)) { bareRuns++; bareEx = bareEx || [arr[i - 1].rec.id, arr[i].rec.id, arr[i].rec.road]; }
if (bareRuns) fails.push(`${bareRuns} pairs of consecutive bare houses along a road, e.g. ${JSON.stringify(bareEx)}`);
// one species per cluster; <= 3 species per 10 m window (per road window, and per 10 m world cell)
const cl = new Map(); for (const p of plants) (cl.get(p.cluster) || cl.set(p.cluster, new Set()).get(cl.has(p.cluster) ? p.cluster : p.cluster)).add(p.sv + '/' + p.colName);
bad('clusters with more than one species or colour', [...cl.entries()].filter(([, s]) => s.size > 1).map(([k, s]) => ({ cluster: k, s: [...s] })));
const win = new Map(); for (const p of plants) { const k = p.road + ':' + p.window; (win.get(k) || win.set(k, new Set()).get(k)).add(p.sv); }
bad('road windows with more than 3 species', [...win.entries()].filter(([, s]) => s.size > 3));
const cell = new Map(); for (const p of plants) { const k = Math.floor(p.x / 10) + ',' + Math.floor(p.z / 10); (cell.get(k) || cell.set(k, new Set()).get(k)).add(p.sv); }
bad('10 m world cells with more than 3 species', [...cell.entries()].filter(([, s]) => s.size > 3));
if (pots.length + plants.length > 2500) fails.push(`total instances ${pots.length + plants.length} > 2500`);
console.log(`${OLD ? '(--old) ' : ''}houses ${hs.length}, covered ${(cov * 100).toFixed(1)} %, pots ${pots.length}, plants ${plants.length}, clusters ${cl.size}, total ${pots.length + plants.length}`);
console.log(fails.length ? 'FAIL (' + fails.length + ')\n- ' + fails.join('\n- ') : 'PASS');
process.exit(fails.length ? 1 : 0);
