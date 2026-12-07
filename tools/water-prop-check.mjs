#!/usr/bin/env node
/**
 * Water prop check (8 Dec 2026, bug bash 22). Poles, lamp posts, signs, props, buildings and trees must never stand inside open water
 * (village pond, johad, map ponds, temple tank, canal water, field channels). Water footprints come from src/waterZones.js (the map's own
 * water polygons + the pond / johad blob outlines, 0.5 m margin). Lists every instance inside water or within 0.5 m of it:
 *   1. utility poles (src/utilityPolesPlan.js planPoles, the real placement code)
 *   2. street lamps (src/props.js createStreetLamps run on every lamp leg: map lanes, east road + spurs, temple lane)
 *   3. map objects (src/kit/mapObjectsPlan.js: towers, transformer, notice, trough, machan, milestones, pots, benches...)
 *   4. placed props (placedPropsNewData PROPS/BEDS), slim placements (src/slimPlacements.js), scattered trees and plants (natureScatter.js)
 *   5. every other exported {x, z} data table of the furniture / props / walk-spot modules (generic sweep)
 * Intentional water things are skipped: lotus, lily, reed, cattail, frog, snow goose, buffalo and cattle at the bank, ghat steps, washing
 * stones, boats, the tubewell pump room at the head of its channel, and the water bodies themselves.
 * Usage: node tools/water-prop-check.mjs      (exit 1 on any FAIL)
 */
import { register } from 'node:module';
import fs from 'node:fs';
process.on('unhandledRejection', () => {}); // props.js starts async model loads that cannot run in node: the placement pass is synchronous and already done
register('data:text/javascript,' + encodeURIComponent(`export async function load(u,c,n){ if(u.endsWith('.json')){ const fs=await import('node:fs'); return {format:'module',shortCircuit:true,source:'export default '+fs.readFileSync(new URL(u),'utf8')}; } return n(u,c); }`));
const prox = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : prox()), apply: () => prox(), set: () => true });
globalThis.document = { createElement: () => prox(), createElementNS: () => prox(), body: prox() };
globalThis.__DOPAHAR_LAYOUT = 'new';
const origLog = console.log, origWarn = console.warn; console.log = () => {}; console.warn = () => {}; // game modules print boot notes on import
const R = new URL('../', import.meta.url).pathname;
const L = await import(R + 'src/layout/layout.js');
const M = await import(R + 'src/mapRoads.js');
const A = await import(R + 'src/anchors.js');
const W = await import(R + 'src/mapCompoundWalls.js');
const NS = await import(R + 'src/natureScatter.js');
const UP = await import(R + 'src/utilityPolesPlan.js');
const LG = await import(R + 'src/laneGraph.js');
const Z = await import(R + 'src/waterZones.js');
const MO = await import(R + 'src/kit/mapObjectsPlan.js');
const PR = await import(R + 'src/props.js');
const E = await import(R + 'src/eastRoad.js');
const T = await import(R + 'src/temple.js');
const { PROPS, BEDS, bedPoints } = await import(R + 'src/placedPropsNewData.js');
const { SLIM_PLACEMENTS } = await import(R + 'src/slimPlacements.js');
let V = null; try { V = await import(R + 'src/vegetation.js'); } catch (e) { /* keep-outs not loadable */ }
console.log = origLog; console.warn = origWarn;

const PAD = 0.5;
const OK_KEY = /lotus|lily|lilies|reed|cattail|frog|goose|buffalo|cattle|cow|ghat|step|washing|boat|duck|egret|heron|fish|dragonfly|butterfly|weed|rosette|vine|^grass/i;
const fails = [], counts = {};
const check = (src, key, x, z, pad = PAD) => {
  counts[src] = (counts[src] || 0) + 1;
  if (!Number.isFinite(x) || !Number.isFinite(z) || OK_KEY.test(String(key))) return;
  const w = Z.waterAt(x, z, pad);
  if (w) fails.push({ src, key, x, z, w });
};

// 1. utility poles
const plan = JSON.parse(fs.readFileSync(R + 'src/kit/housesPlanData.json', 'utf8'));
const houses = plan.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
const env = NS.envFromWorld({ L, M, V, houses, walls: W.MAP_COMPOUND_WALLS, anchors: { pond: A.pt('pond'), johad: A.pt('johad') } });
const nodes = LG.buildLaneGraph(L.getRoads()).nodes;
const { poles, spans } = UP.planPoles(env, { nodes });
for (const p of poles) check('utility pole', 'pole', p.x, p.z);
for (const [a, b] of spans) { // a wire span over water is fine, but both ends must stand on dry ground
  if (Z.waterAt(poles[a].x, poles[a].z, PAD) || Z.waterAt(poles[b].x, poles[b].z, PAD)) fails.push({ src: 'wire span', key: 'end pole', x: poles[a].x, z: poles[a].z, w: 'pole end in water' });
}

// 2. street lamps: the real createStreetLamps placement pass on every lamp leg (its colliders are the lamp positions)
const legs = [];
for (const l of M.mapLampLegs()) legs.push({ id: 'map ' + l.id, seg: { from: l.a, to: l.b, width: l.w }, opt: { type: 'solar', everyMetres: 26, clear: M.mapBandClearance } });
for (const l of [...E.roadLegs(), ...E.spurLegs()]) if (!l.bare) legs.push({ id: 'east ' + l.id, seg: { from: l.a, to: l.b, width: l.w || 5 }, opt: { type: 'solar', everyMetres: l.w ? 45 : 28 } });
legs.push({ id: 'temple a', seg: { from: T.TEMPLE_LANE_START, to: T.TEMPLE_LANE_BEND, width: T.TEMPLE_LANE_WIDTH }, opt: { type: 'rcc', everyMetres: 14 } });
legs.push({ id: 'temple b', seg: { from: T.TEMPLE_LANE_BEND, to: T.TEMPLE_LANE_ARRIVE, width: T.TEMPLE_LANE_WIDTH }, opt: { type: 'rcc', everyMetres: 14 } });
for (const lg of legs) {
  try { const g = PR.createStreetLamps([lg.seg], lg.opt); for (const c of g.userData.colliderBoxes || []) check('street lamp', lg.id, (c.minX + c.maxX) / 2, (c.minZ + c.maxZ) / 2); }
  catch (e) { fails.push({ src: 'street lamp', key: lg.id, x: 0, z: 0, w: 'could not run: ' + e.message.slice(0, 60) }); }
}

// 3. map objects
const mo = MO.planMapObjects(L.getLayout());
for (const d of mo.designs) { if (d.kind === 'tubewell') continue; check('map object', d.kind + ' ' + d.id, d.x, d.z); }
for (const d of mo.milestones) check('map object', 'milestone', d.x, d.z);
for (const d of mo.pots) check('map object', 'pot', d.x, d.z);
for (const d of mo.patches || []) if (!/pond|tank/i.test(d.kind || '')) check('map object', 'ground ' + d.kind, d.x, d.z);

// 4. placed props, slim placements, scatter, trees, houses, places
for (const p of PROPS) check('placed prop', p.f, p.x, p.z);
for (const b of BEDS) for (const p of bedPoints(b)) check('bed', b.f, p.x, p.z, 0);
for (const row of SLIM_PLACEMENTS) for (const it of row.items) check('slim/' + row.zone, row.key, it.x, it.z, /pond|johad/.test(row.zone) ? 0 : PAD);
const { byKey } = NS.planScatter(env);
for (const [k, list] of Object.entries(byKey)) for (const p of list) check('scatter', k, p.x, p.z, 0);
for (const t of L.getObjects('trees')) check('tree', 'tree r' + t.r, t.cx, t.cz, 0);
for (const h of houses) check('house', 'house', h.x, h.z, 0);
const WATER_PLACE = /^(pond|johad|new_temple_tank|new_canal|new_.*pond|new_tw\d+|tubewell)$/i;
for (const pl of L.getLayout().list) if (!WATER_PLACE.test(pl.id) && !/pond|tank/i.test(pl.id)) check('place', pl.id, pl.x, pl.z, 0);

// 5. generic sweep over the data tables of the furniture / props / walk-spot modules
const MODS = fs.readdirSync(R + 'src').filter((f) => /^(villageFurniture\d*|longWalks|rideNooks|placedProps(Chowk|Farm|Shops)|villageOddities|stagedPlaces|siteSlots|villageProps|freeProps|lanterns|laundry|roadSigns|wayfinding|milestones|zeroMilestone|gobarLayout|pots|handPumps|taps|haystacks|schoolProps|mapGates|vendors2?|signboards|oddityDiscoveries|nostalgiaDiscoveries|interactions\w*|storyBeats|parkedOwners)\.js$/.test(f));
console.log = () => {}; console.warn = () => {};
const swept = [];
function walk(v, path, mod, depth, seen) {
  if (!v || typeof v !== 'object' || depth > 5 || seen.has(v)) return; seen.add(v);
  if (typeof v.x === 'number' && typeof v.z === 'number') check('data/' + mod, v.key || v.f || v.kind || v.file || v.id || v.name || v.type || path, v.x, v.z);
  for (const k of Object.keys(v).slice(0, 3000)) walk(v[k], path + '.' + k, mod, depth + 1, seen);
}
for (const f of MODS) { try { const m = await import(R + 'src/' + f); swept.push(f); for (const [k, v] of Object.entries(m)) if (typeof v !== 'function') walk(v, k, f, 0, new WeakSet()); } catch (e) { /* module needs the browser: its data is covered by the sections above */ } }
console.log = origLog; console.warn = origWarn;

console.log('checked: ' + Object.entries(counts).map(([k, n]) => k + ' ' + n).join(', '));
console.log('swept modules: ' + swept.length + '/' + MODS.length + ', lamp legs run: ' + legs.length);
const seen = new Set();
for (const f of fails) { const k = f.src + f.key + f.x.toFixed(1) + f.z.toFixed(1); if (seen.has(k)) continue; seen.add(k); console.log(`FAIL ${f.src} ${f.key} at (${f.x.toFixed(1)}, ${f.z.toFixed(1)}): ${f.w}`); }
console.log('FAIL count: ' + seen.size);
process.exit(seen.size ? 1 : 0);
