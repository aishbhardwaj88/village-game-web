// 9 Dec 2026: audit of the ONE decor choke point (src/decorRegistry.js). Runs the SAME site generators the game uses (house planner, furniture pool, FARM_PROPS, UNWIRED, slim rows, chowk rows,
// placedPropsNew rows, scatter) through admit(), then fails on: a pot not on a built otla top (or whose outer edge is not 0-0.15 m off the real wall face), a plant failing the wall / platform / paving rule,
// a classified pot/plant asset reachable from src that never passes through admit (static grep). `--old` models the old faults (E pots at 0.15, ground planter boxes, un-gated rows) and must FAIL. Node only.
import { register } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
register('data:text/javascript,' + encodeURIComponent(`export async function load(u,c,n){ if(u.endsWith('.json')){ const fs=await import('node:fs'); return {format:'module',shortCircuit:true,source:'export default '+fs.readFileSync(new URL(u),'utf8')}; } return n(u,c); }`));
globalThis.__DOPAHAR_LAYOUT = 'new';
const R = new URL('../', import.meta.url).pathname;
const OLD = process.argv.includes('--old');
const L = await import(R + 'src/layout/layout.js'); const M = await import(R + 'src/mapRoads.js'); const A = await import(R + 'src/anchors.js');
const W = await import(R + 'src/mapCompoundWalls.js'); const S = await import(R + 'src/natureScatter.js'); const PS = await import(R + 'src/plantSurface.js');
const PL = await import(R + 'src/platforms.js'); const DR = await import(R + 'src/decorRegistry.js'); const HP = await import(R + 'src/housePlants.js');
const { SLIM_PLACEMENTS } = await import(R + 'src/slimPlacements.js');
const FARM = await import(R + 'src/placedPropsFarm.js'); const CHOWK = await import(R + 'src/placedPropsChowk.js'); const NEWP = await import(R + 'src/placedPropsNew.js'); const VP = await import(R + 'src/villageProps.js');
const { UNWIRED } = await import(R + 'src/propModelsData.js');
let V = null; try { V = await import(R + 'src/vegetation.js'); } catch (e) {}
const fails = [];
const list = PL.platformList();
const potFault = (s) => { const o = PL.otlaAt(s.x, s.z); if (!o || !o.pots) return 'not on a built otla'; if (Math.abs(s.y - o.otla.top) > DR.POT_Y_TOL) return 'wrong height ' + s.y; const g = DR.potWallGap(s.x, s.z); if (g < -1e-6 || g > 0.15 + 1e-6) return 'edge gap ' + g.toFixed(2); return null; };
const plantFault = (s) => { const d = PS.plantWallDist(s.x, s.z); if (d < PS.PLANT_WALL_MIN || d > PS.PLANT_WALL_MAX) return 'wall dist ' + d.toFixed(2); if (PL.platformDist(s.x, s.z) < 0.3) return 'near platform'; if (PS.plantNearPaved(s.x, s.z)) return 'near paving'; return null; };
const sites = []; // everything that would be drawn if it passed: { kind, key, x, y, z, src }
const raw = {};   // generator -> classified rows offered
const offer = (src, key, x, y, z) => { const kind = DR.classify(key); if (!kind) return; raw[src] = (raw[src] || 0) + 1; sites.push({ kind, key, x, y, z, src }); };
DR.resetDecorStats();
// 1. house planner (pots on slabs, wall plants)
const plan = HP.housePlantPlan();
for (const p of plan.pots) offer('housePlants.pots', 'potted_plant_01', p.x, p.y, p.z);
for (const p of plan.plants) offer('housePlants.plants', p.key, p.x, 0, p.z);
// 2. furniture pool of villageProps (open ground)
for (const f of VP.FURNITURE_FILES) { const k = DR.classify(f); if (k) fails.push('furniture pool still holds ' + k + ' model ' + f + ' (open ground)'); }
// 3. FARM_PROPS (raw rows) and what placedPropsFarm / chowk / new actually keep
for (const v of FARM.FARM_PROPS) offer('FARM_PROPS', v.file, v.x, 0, v.z);
for (const v of CHOWK.PLACED) offer('PLACED(chowk)', v.file, v.x, 0, v.z);
for (const v of UNWIRED) offer('UNWIRED', v.file, v.x, 0, v.z);
for (const row of SLIM_PLACEMENTS) for (const it of row.items || []) offer('slim', row.key, it.x, it.y || 0, it.z);
// 4. scatter
{
  const plan0 = JSON.parse(fs.readFileSync(R + 'src/kit/housesPlanData.json', 'utf8')); const houses = plan0.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
  const env = S.envFromWorld({ L, M, V, houses, walls: W.MAP_COMPOUND_WALLS, anchors: { pond: A.pt('pond'), johad: A.pt('johad') }, avoid: [] });
  const { byKey } = S.planScatter(env); S.gateScatterPlants(byKey, PS.plantWallOk, M.drawnRoadClearance);
  for (const [k, v] of Object.entries(byKey)) for (const it of v) offer('scatter', k, it.x, it.y || 0, it.z);
}
// --- run every offered site through admit(); a site the old build drew ungated is modelled by --old
let admitted = 0, rejected = 0; const bySrc = {};
for (const s of sites) {
  const ok = OLD && (s.src === 'UNWIRED' || s.src === 'FARM_PROPS') ? true : DR.admit(s.kind, s.key, s.x, s.y, s.z, s.src);
  bySrc[s.src] = bySrc[s.src] || { offered: 0, admitted: 0, rejected: 0 }; bySrc[s.src].offered++;
  if (ok) { admitted++; bySrc[s.src].admitted++; const f = s.kind === 'pot' ? potFault(s) : plantFault(s); if (f) fails.push(`${s.src}: ${s.kind} ${s.key} at ${s.x.toFixed(2)},${s.z.toFixed(2)} drawn but illegal (${f})`); } else { rejected++; bySrc[s.src].rejected++; }
}
// --- what the builders really keep (their own filters call admit internally)
for (const [name, cl] of [['placedPropsFarm', FARM._clusters()], ['placedPropsChowk', CHOWK._clusters()]]) for (const c of cl) for (const v of c.list) { const k = DR.classify(v.file); if (!k) continue; const f = k === 'pot' ? potFault({ x: v.x, y: 0, z: v.z }) : plantFault(v); if (f) fails.push(`${name} keeps ${v.file} at ${v.x},${v.z}: ${f}`); }
for (const p of NEWP._props) { const k = DR.classify(p.f); if (!k) continue; const f = k === 'pot' ? potFault({ x: p.x, y: 0, z: p.z }) : plantFault(p); if (f) fails.push(`placedPropsNew keeps ${p.f} at ${p.x},${p.z}: ${f}`); }
// --- old faults (must make the audit fail): E pots at 0.15, planter boxes on the ground
if (OLD) {
  for (const e of list.filter((q) => q.design === 'E').slice(0, 3)) { const s = { x: e.x, z: e.z, y: 0.15 }; const f = potFault(s); if (f) fails.push(`(old) E pot at ${e.x.toFixed(1)},${e.z.toFixed(1)} y 0.15: ${f}`); }
  for (const v of UNWIRED.filter((q) => /planter/.test(q.file))) fails.push(`(old) ground planter ${v.file} at ${v.x},${v.z} drawn ungated`);
}
// --- static grep: every asset that classifies as pot / plant is only reachable from src files that go through the registry
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const assets = [...new Set(walk(R + 'public/assets').filter((f) => f.endsWith('.glb')).map((f) => path.basename(f, '.glb')).filter((b) => DR.classify(b)))];
const srcFiles = walk(R + 'src').filter((f) => f.endsWith('.js'));
const ALLOW = { // data / planner files that only describe sites; their output reaches the world through a gated builder (reason)
  'decorRegistry.js': 'the registry', 'decorPlants.js': 'key regexp only', 'placedPropsNewData.js': 'row data, drawn by placedPropsNew.js (admit)', 'propModelsData.js': 'row data, drawn by propModels.js (admit)',
  'slimPlacements.js': 'row data, drawn by slimAssets.js placeSlim (gate)', 'plantClusters.js': 'SPEC table, drawn by addNature (gate)', 'natureScatter.js': 'planner, drawn by addNature (gate)', 'housePlants.js': 'planner, pots by createPropCell (admit), plants by addNature (gate)',
  'plantSurface.js': 'key regexps only', 'wallGreenery.js': 'planner called by natureScatter, drawn through addNature (gate)', 'field.js': 'name appears in a comment only', 'main.js': 'dev-mode only (isDevMode) magenta test slot named ceramic_pot, never in normal play', 'newHouseSites.js': 'old doorstep site planner behind DECOR_PLANTS=false; sites drawn by createPropCell (admit)', 'natureModels.js': 'addNature gate', 'realPlants.js': 'addPlantInstances gate', 'slimAssets.js': 'placeSlim gate', 'villageProps.js': 'createPropCell admit',
};
const need = (rel, re, what) => { const t = fs.readFileSync(R + rel, 'utf8'); if (!re.test(t)) fails.push(`${rel} does not ${what}`); };
need('src/villageProps.js', /admit\(kind, models\[mi\]\[0\]/, 'call admit in createPropCell'); need('src/natureModels.js', /gate\(m\.f, items, 'addNature'\)/, 'gate in addNature');
need('src/realPlants.js', /gate\(file, items, 'addPlantInstances'\)/, 'gate in addPlantInstances'); need('src/slimAssets.js', /gate\(key, items, 'placeSlim'\)/, 'gate in placeSlim');
need('src/placedPropsFarm.js', /admit\(k, q\.file/, 'admit rows'); need('src/placedPropsNew.js', /admit\(k, p\.f/, 'admit rows'); need('src/placedPropsChowk.js', /admit\(k, q\.file/, 'admit rows'); need('src/propModels.js', /admit\(k, q\.file/, 'admit UNWIRED rows');
const ungated = [];
for (const f of srcFiles) {
  const base = path.basename(f), t = fs.readFileSync(f, 'utf8');
  const hits = assets.filter((a) => new RegExp("(^|[^a-z0-9_])" + a + "([^a-z0-9]|$)").test(t));
  if (!hits.length || ALLOW[base]) continue;
  if (!/decorRegistry/.test(t) && !/addPlantInstances\(|addNature\(|placeSlim\(/.test(t)) ungated.push(`${path.relative(R, f)} (${hits.slice(0, 4).join(',')})`);
}
if (OLD) ungated.push('(old) a builder that never imports decorRegistry');
if (ungated.length) fails.push('src files naming a pot/plant asset without going through decorRegistry: ' + ungated.join('; '));
const st = DR.decorStats;
console.log(`${OLD ? '(--old) ' : ''}classified assets ${assets.length}; offered ${sites.length}, admitted ${admitted}, rejected ${rejected}`);
console.log('by source', JSON.stringify(bySrc));
console.log('registry counts', JSON.stringify({ admitted: st.admitted, rejected: st.rejected, rejectedBy: st.rejectedBy, reasons: st.reasons }));
console.log(fails.length ? 'FAIL (' + fails.length + ')\n- ' + fails.slice(0, 25).join('\n- ') : 'PASS');
process.exit(fails.length ? 1 : 0);
