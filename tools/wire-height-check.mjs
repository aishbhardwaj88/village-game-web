#!/usr/bin/env node
/**
 * Wire height check (Q5, 5 Dec, art director). Builds every overhead wire the game builds (src/wireGeom.js, the same code the game runs)
 * and asserts the LOWEST point of every span, sag included:
 *   - arm and low conductors, every point >= 5.5 m;
 *   - service drops: every point >= 4.5 m, and >= 5.5 m wherever the point is over a drawn road, lane or its apron;
 *   - no conductor point anywhere in the 0..4 m player band;
 *   - street-lamp runs (src/props.js, placed at runtime): analytic lowest point LAMP_TOP + second core - max sag >= 5.5 m.
 * Not wires in this sense (not checked, listed in the report): cables hugging a pole or machine (lamp down-cable, bore-head motor cable),
 * guy/stay rods, clotheslines, kite string. Never loosen a limit here; fix the wire.
 * Usage: node tools/wire-height-check.mjs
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
const P = await import(R + 'src/utilityPolesPlan.js');
const G = await import(R + 'src/laneGraph.js');
let V = null; try { V = await import(R + 'src/vegetation.js'); } catch (e) { console.log('note: vegetation keep-outs not loadable in node'); }
const plan = JSON.parse(fs.readFileSync(R + 'src/kit/housesPlanData.json', 'utf8'));
const houses = plan.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
const env = S.envFromWorld({ L, M, V, houses, walls: W.MAP_COMPOUND_WALLS, anchors: { pond: A.pt('pond'), johad: A.pt('johad') } });
const nodes = G.buildLaneGraph(L.getRoads()).nodes;
const WG = await import(R + 'src/wireGeom.js');
const { poles, spans, drops } = P.planPoles(env, { nodes, roadClear: M.drawnRoadClearance });
const fails = [];
let minArm = 1e9, minLow = 1e9, minDrop = 1e9, minDropRoad = 1e9, bandHits = 0, pts = 0;
const lines = WG.wirePolylines(poles, spans, drops);
for (const w of lines) {
  for (const p of w.pts) {
    pts++;
    if (p.y < WG.PLAYER_BAND) bandHits++;
    if (w.kind === 'arm') minArm = Math.min(minArm, p.y);
    else if (w.kind === 'low') minLow = Math.min(minLow, p.y);
    else {
      minDrop = Math.min(minDrop, p.y);
      if (M.drawnRoadClearance(p.x, p.z) < 0.3) minDropRoad = Math.min(minDropRoad, p.y);
    }
  }
}
if (bandHits) fails.push(`${bandHits} wire points inside the 0..${WG.PLAYER_BAND} m player band`);
if (minArm < WG.MIN_ANY) fails.push(`arm wire lowest point ${minArm.toFixed(2)} m < ${WG.MIN_ANY}`);
if (minLow < WG.MIN_ANY) fails.push(`low wire lowest point ${minLow.toFixed(2)} m < ${WG.MIN_ANY}`);
if (drops.length && minDrop < WG.MIN_DROP) fails.push(`service drop lowest point ${minDrop.toFixed(2)} m < ${WG.MIN_DROP}`);
if (minDropRoad < WG.MIN_OVER_ROAD) fails.push(`a service drop crosses a road at ${minDropRoad.toFixed(2)} m < ${WG.MIN_OVER_ROAD}`);
if (drops.some((d) => d.y < WG.MIN_DROP)) fails.push('a drop attaches below 4.5 m');
const lampLow = WG.LAMP_TOP + WG.LAMP_SECOND_CORE_DY - WG.LAMP_MAX_SAG;
if (lampLow < WG.MIN_ANY) fails.push(`street-lamp run lowest point ${lampLow.toFixed(2)} m < ${WG.MIN_ANY}`);
// the lamp builder must really use these numbers
const propsSrc = fs.readFileSync(R + 'src/props.js', 'utf8');
if (!/const H0 = type === 'solar' \? 4\.8 : 6\.4;/.test(propsSrc) || !/H0 \+ 0\.15/.test(propsSrc) || Math.abs(WG.LAMP_TOP - (6.4 + 0.15)) > 1e-9) fails.push('src/props.js lamp pole height no longer matches wireGeom LAMP_TOP');
if (!/Math\.min\(LAMP_MAX_SAG, span \* 0\.045\)/.test(propsSrc)) fails.push('src/props.js lamp sag no longer uses LAMP_MAX_SAG');
console.log(`wire spans ${spans.length}, drops ${drops.length}, points ${pts}`);
console.log(`lowest: arm ${minArm.toFixed(2)} m, low ${minLow.toFixed(2)} m, drop ${drops.length ? minDrop.toFixed(2) : 'n/a'} m (over roads ${minDropRoad < 1e8 ? minDropRoad.toFixed(2) : 'none'}), lamp run ${lampLow.toFixed(2)} m`);
if (fails.length) { console.log('FAIL'); for (const f of fails) console.log(' - ' + f); process.exit(1); }
console.log('PASS: no wire below 5.5 m over roads, drops >= 4.5 m, nothing in the 0..4 m band');
