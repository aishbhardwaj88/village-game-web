#!/usr/bin/env node
/** 9 Dec 2026: a pot on a house platform stands ON the REAL built otla slab (kit/housesKit.js DESIGN_GEOM): y = ground + the design's real top, inside the slab box, outer edge 0-0.15 m off the real front wall face.
 *  Design E (no otla) and F (walled front) get none. Wiring: houses.js passes otlaY, createPropCell places at s.y and admits through decorRegistry. Node only. `--old` models the invented heights (E at 0.15, pots y 0) and must FAIL. */
import { register } from 'node:module'; import fs from 'node:fs';
register('data:text/javascript,' + encodeURIComponent(`export async function load(u,c,n){ if(u.endsWith('.json')){ const fs=await import('node:fs'); return {format:'module',shortCircuit:true,source:'export default '+fs.readFileSync(new URL(u),'utf8')}; } return n(u,c); }`));
globalThis.__DOPAHAR_LAYOUT = 'new';
const R = new URL('../', import.meta.url).pathname;
const OLD = process.argv.includes('--old');
const HP = await import(R + 'src/housePlants.js'); const PL = await import(R + 'src/platforms.js'); const DR = await import(R + 'src/decorRegistry.js'); const { DESIGN_GEOM } = await import(R + 'src/kit/housesKit.js');
const list = PL.platformList();
let { pots } = HP.housePlantPlan();
if (OLD) pots = [...pots.map((p) => ({ ...p, y: 0 })), ...list.filter((e) => e.design === 'E').slice(0, 2).map((e) => ({ x: e.x, z: e.z, y: 0.15, building: list.indexOf(e) }))];
const fails = [];
const low = pots.filter((p) => { const e = list[p.building]; return !e.otla || !e.pots || Math.abs(p.y - e.otla.top) > DR.POT_Y_TOL; });
if (low.length) fails.push(low.length + ' pots not at their design\'s real otla top (or on E/F)');
const byD = {}; for (const p of pots) { const d = list[p.building].design; byD[d] = (byD[d] || 0) + 1; }
for (const d of ['E', 'F']) if (byD[d]) fails.push(byD[d] + ' pots on design ' + d);
const rej = pots.filter((p) => !DR.admit('pot', 'potted_plant_01', p.x, p.y, p.z, 'platform-pot-check'));
if (rej.length) fails.push(rej.length + ' pots refused by decorRegistry.admit');
const src = fs.readFileSync(R + 'src/villageProps.js', 'utf8'); if (!/v\.set\(s\.x, s\.y \|\| 0, s\.z\)/.test(src)) fails.push('createPropCell ignores site y');
if (!/admit\(kind, models\[mi\]\[0\]/.test(src)) fails.push('createPropCell does not call decorRegistry.admit');
const hsrc = fs.readFileSync(R + 'src/kit/houses.js', 'utf8'); if (!/otlaY: e\.info\.otlaY/.test(hsrc)) fails.push('NEW_HOUSES does not carry otlaY');
console.log('pots by design', JSON.stringify(byD), 'total', pots.length, 'tops', JSON.stringify(Object.fromEntries(Object.entries(DESIGN_GEOM).map(([k, v]) => [k, v.otla ? v.otla.top : null]))));
if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); } console.log('PASS');
