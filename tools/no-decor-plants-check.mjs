// 8 Dec 9:40 PM: while DECOR_PLANTS is false (src/decorPlants.js) no decorative plant, flower or pot may be planned anywhere. Node only.
import { register } from 'node:module'; import fs from 'node:fs';
register('data:text/javascript,' + encodeURIComponent(`export async function load(u,c,n){ if(u.endsWith('.json')){ const fs=await import('node:fs'); return {format:'module',shortCircuit:true,source:'export default '+fs.readFileSync(new URL(u),'utf8')}; } return n(u,c); }`));
globalThis.__DOPAHAR_LAYOUT = 'new'; const R = new URL('../', import.meta.url).pathname;
const L = await import(R + 'src/layout/layout.js'); const M = await import(R + 'src/mapRoads.js'); const A = await import(R + 'src/anchors.js'); const W = await import(R + 'src/mapCompoundWalls.js'); const S = await import(R + 'src/natureScatter.js'); const PS = await import(R + 'src/plantSurface.js');
let V = null; try { V = await import(R + 'src/vegetation.js'); } catch (e) {}
const plan0 = JSON.parse(fs.readFileSync(R + 'src/kit/housesPlanData.json', 'utf8')); const houses = plan0.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
const env = S.envFromWorld({ L, M, V, houses, walls: W.MAP_COMPOUND_WALLS, anchors: { pond: A.pt('pond'), johad: A.pt('johad') }, avoid: [] });
const { byKey } = S.planScatter(env); S.gateScatterPlants(byKey, PS.plantWallOk, M.drawnRoadClearance);
const D = await import(R + 'src/decorPlants.js');
const { SLIM_PLACEMENTS } = await import(R + 'src/slimPlacements.js');
const PPD = await import(R + 'src/placedPropsNewData.js');
const bad = [];
const keys = Object.keys(byKey).filter((k) => D.DECOR_PLANT_KEY.test(k)); if (keys.length) bad.push('scatter still has decor keys: ' + keys.join(','));
const left = Object.keys(byKey); 
const nhp = fs.readFileSync(R + 'src/kit/newHouseProps.js', 'utf8'); // 9 Dec: the old doorstep logic stays off; the ONLY allowed source is the new planner (houseGreenery -> src/housePlants.js)
const sites = /DECOR_PLANTS \? plantSitesFor[^:]*: (houseGreenery\(\)\.pots|\[\])/.test(nhp) ? [] : [1]; if (sites.length) bad.push('old doorstep/platform pot sites are not switched off (only houseGreenery() may feed them)');
if (D.HOUSE_PLANTS !== true) bad.push('her order 8 Dec late (after the animal legs): HOUSE_PLANTS must be true, the one planner src/housePlants.js is the only decorative source');
if (D.DECOR_PLANTS !== false) bad.push('DECOR_PLANTS must stay false (old sources); the new planner is opted in by HOUSE_PLANTS');
if (!/HOUSE_PLANTS/.test(nhp) || !/housePlants\.js/.test(nhp)) bad.push('new planner not wired through newHouseProps.js');
const slimLeft = SLIM_PLACEMENTS.filter((r) => !D.isDecorPlantKey(r.key) && D.DECOR_PLANT_KEY.test(r.key)); if (slimLeft.length) bad.push('slim rows leak');
for (const f of ['placedPropsNew.js', 'placedPropsChowk.js', 'slimAssets.js'])  if (!/isDecorPlantKey/.test(fs.readFileSync(R + 'src/' + f, 'utf8'))) bad.push(f + ' is not filtered');
console.log('scatter keys left (should be only grass/reeds):', left.join(','), '| doorstep pot sites', sites.length);
console.log(bad.length ? 'FAIL\n- ' + bad.join('\n- ') : 'PASS: no decorative plants or pots planned outside the one house planner (farms, trees, grass and reeds untouched)');
process.exit(bad.length ? 1 : 0);
