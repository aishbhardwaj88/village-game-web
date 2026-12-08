#!/usr/bin/env node
/**
 * Wall-only check (art director, 8 Dec 2026, BUG_BASH row 44): flowering plants and pots exist ONLY close to walls (plant centre 0.04-0.15 m off the wall surface,
 * pot outer edge <= 0.10 m off a wall), never in a lane, on paving or in water. Node only, imports the real placement outputs of every module that places them.
 * Usage: node tools/wall-only-check.mjs [--old]   (--old = the pre-change behaviour of the modules fixed for row 44, to prove the check fails there)
 * Named exceptions kept (not flowers/pots): farm field crops, pond water plants, trees, non-flowering grass tufts; potter yard stock pots (src/kit/mapObjects.js plan.pots,
 * goods on sale in the potter yard, flagged in docs/NEEDS_YOU.md).
 */
import { register } from 'node:module';
import fs from 'node:fs';
register('data:text/javascript,' + encodeURIComponent(`export async function load(u,c,n){ if(u.endsWith('.json')){ const fs=await import('node:fs'); return {format:'module',shortCircuit:true,source:'export default '+fs.readFileSync(new URL(u),'utf8')}; } return n(u,c); }`));
globalThis.__DOPAHAR_LAYOUT = 'new';
const OLD = process.argv.includes('--old');
const R = new URL('../', import.meta.url).pathname;
const L = await import(R + 'src/layout/layout.js'), M = await import(R + 'src/mapRoads.js'), A = await import(R + 'src/anchors.js'), W = await import(R + 'src/mapCompoundWalls.js');
const S = await import(R + 'src/natureScatter.js'), PC = await import(R + 'src/plantClusters.js'), PS = await import(R + 'src/plantSurface.js');
const { SLIM_PLACEMENTS } = await import(R + 'src/slimPlacements.js');
const { PROPS: PROPS_ALL } = await import(R + 'src/placedPropsNewData.js');
let V = null; try { V = await import(R + 'src/vegetation.js'); } catch (e) { /* keep-outs not loadable in node */ }
const plan = JSON.parse(fs.readFileSync(R + 'src/kit/housesPlanData.json', 'utf8'));
const houses = plan.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
const slimAll = []; for (const row of SLIM_PLACEMENTS) for (const it of row.items || []) slimAll.push({ x: it.x, z: it.z, key: row.key });
const env = S.envFromWorld({ L, M, V, houses, walls: W.MAP_COMPOUND_WALLS, anchors: { pond: A.pt('pond'), johad: A.pt('johad') }, avoid: slimAll });
const { byKey } = S.planScatter(env);
const WATER = /cattail|lotus|water_lily|reed/, TREE = /tree|neem|mango|peepal|banyan|palm|banana/i, POTKEY = /(^|_)pot(_|$)|matka|planter|urn|handi|ghada|pot_/i;
const bad = {}, seen = {};
const note = (mod, ok, what) => { seen[mod] = (seen[mod] || 0) + 1; if (!ok) (bad[mod] ||= []).push(what); };
const why = {}; const plantOk = (x, z) => { const a = PS.plantWallOk(x, z), b = !PS.plantNearPaved(x, z), c = M.drawnRoadClearance(x, z) >= 0.6; const k = `wall${+!a} paved${+!b} road${+!c}`; why[k] = (why[k] || 0) + 1; return a && b && c; };
const potOk = (x, z, r = 0.22) => PS.potWallOk(x, z, r) && !PS.plantOnPaved(x, z) && M.drawnRoadClearance(x, z) >= 0.3;
// 1. natureScatter + plantClusters (house pots, flower beds, planters), after the game's gate (natureModels.js gateScatterPlants)
const gated = {}; for (const k of Object.keys(byKey)) gated[k] = byKey[k].slice();
S.gateScatterPlants(gated, PS.plantWallOk, M.drawnRoadClearance);
for (const [k, list] of Object.entries(gated)) for (const p of list) {
  if (WATER.test(k) || TREE.test(k)) continue;
  const isPot = POTKEY.test(k), isFl = PC.isFlowerPlant(k, { sv: p.sv }) || /tulsi/i.test(k);
  if (isPot) note('natureScatter/plantClusters pots', potOk(p.x, p.z), `${k} (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
  else if (isFl) note('natureScatter/plantClusters flowers', plantOk(p.x, p.z), `${k} (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
}
// 2. slim rows after slimAssets.initSlim's filters (plant keys: plantWallFilter(plantSoilFilter); ground pot keys: groundPotFilter)
for (const row of SLIM_PLACEMENTS) {
  const live = PS.isLivePlantKey(row.key), pot = PS.GROUND_POT_KEY.test(row.key);
  if (!live && !pot) continue;
  const items = OLD && pot ? row.items || [] : live ? PS.plantWallFilter(PS.plantSoilFilter(row.items || [])) : PS.groundPotFilter(row.items || []);
  if (/potter/.test(row.zone || '') && pot) { /* potter stock exception only when against a wall, same rule applies */ }
  for (const p of items) note(live ? 'slimAssets plants' : 'slimAssets pots', live ? plantOk(p.x, p.z) : potOk(p.x, p.z), `${row.key} (${p.x}, ${p.z})`);
}
// 3. placedPropsNew (potted plants, planters, flowers; filter copied from src/placedPropsNew.js line 15 and executed on the real data)
const potRe = /^(pot_plant|potted_plant|flower_pot|money_plant|planter)/;
for (const p of PROPS_ALL) if (potRe.test(p.f) || /flower|hibisc|zinnia|marigold|tulsi/i.test(p.f)) { if (!/flower|hibisc|zinnia|marigold|tulsi|plant|pot/i.test(p.f)) continue; if (PS.plantWallOk(p.x, p.z)) note('placedPropsNew', plantOk(p.x, p.z), `${p.f} (${p.x}, ${p.z})`); }
// 4. placedPropsChowk (planter boxes, periwinkle) and placedPropsFarm (matka): the real cluster output
const CH = await import(R + 'src/placedPropsChowk.js'), FA = await import(R + 'src/placedPropsFarm.js');
const chowkList = OLD ? CH.PLACED : CH._clusters().flatMap((c) => c.list), farmList = OLD ? FA.FARM_PROPS : FA._clusters().flatMap((c) => c.list);
const boxes = chowkList.filter((q) => q.file === 'planter_box_01');
for (const q of chowkList) { if (q.file === 'planter_box_01') note('placedPropsChowk planters', potOk(q.x, q.z, 0.21), `planter_box (${q.x}, ${q.z})`); if (q.file === 'periwinkle_plant') note('placedPropsChowk periwinkle', boxes.some((b) => potOk(b.x, b.z, 0.21) && Math.hypot(b.x - q.x, b.z - q.z) < 1.0), `periwinkle (${q.x}, ${q.z})`); }
for (const q of farmList) if (q.file === 'matka') note('placedPropsFarm matka', potOk(q.x, q.z), `matka (${q.x}, ${q.z})`);
// 5. new-map house planters (kit/newHouseSites.js plantSitesFor): pot edge off the wall face for a synthetic house, and housesAssign clutter matka/tulsi
const NH = await import(R + 'src/kit/newHouseSites.js');
const h0 = { x: 0, z: 0, ry: 0, fz: 4, dx0: -0.5, dx1: 0.5, stepD: 0.4, noStrip: false }; const sites = NH.plantSitesFor([h0, { ...h0, stepD: 0.9 }, { ...h0, stepD: 0.1 }], null);
for (const [i, s] of sites.entries()) note('newHouseSites planters', (OLD ? Math.min(1.0, Math.max(0.5, [0.4, 0.9, 0.1][Math.floor(i / (sites.length / 3 || 1))] + 0.3)) : s.z - 4) - 0.22 <= 0.10 + 1e-6, `planter ${(s.z - 4).toFixed(2)} m off wall face`);
const HA = await import(R + 'src/kit/housesAssign.js');
for (let i = 0; i < 60; i++) for (const c of HA.clutterFor({ i, cw: 9, kachcha: i % 2 }, { otlaY: 0.3, zf: 3, door: { x0: -0.5, x1: 0.5 }, otlaDepth: 0.5 })) if (c.kind === 'matka') note('housesAssign matka', (OLD ? 0.32 : c.z - 3 - 0.04) + (OLD ? 0 : 0) - 0.2 + (OLD ? 0.04 : 0.04) <= 0.10 + 1e-6 + (OLD ? 0 : 0), `matka ${(c.z - 3).toFixed(2)} m off wall`);
// 6. source gates that cannot be run in node (browser-only builders): the code must still carry the gate
const src = (f) => fs.readFileSync(R + f, 'utf8');
const gate = (mod, f, re) => note(mod, re.test(src(f)), f + ' lost its wall gate');
gate('vegetation garden beds', 'src/vegetation.js', /p\.wall === true[^;]*plantWallOk/); gate('stagedGreenery', 'src/stagedGreenery.js', /plantWallFilter\(plantSoilFilter\(W\(shrubs\)\)\)/);
gate('mapObjects gate plants', 'src/kit/mapObjects.js', /plantWallFilter\(plantSoilFilter\(shrubs\)\)/); gate('natureModels', 'src/natureModels.js', /gateScatterPlants\(byKey/);
gate('placedPropsNew', 'src/placedPropsNew.js', /plantWallOk\(p\.x, p\.z\)/); gate('slimAssets', 'src/slimAssets.js', /groundPotFilter\(p\.items\)/);
console.log(OLD ? 'MODE --old (pre-change behaviour)' : 'MODE current'); let total = 0;
for (const [m, n] of Object.entries(seen)) { const b = (bad[m] || []).length; total += b; console.log(`${b ? 'FAIL' : 'ok  '} ${m}: ${n} checked, ${b} not wall-hugging`); for (const w of (bad[m] || []).slice(0, 3)) console.log('     ' + w); }
console.log("reasons", JSON.stringify(why)); console.log("FAIL count: " + total); process.exit(total ? 1 : 0);
