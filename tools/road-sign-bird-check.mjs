#!/usr/bin/env node
/** Placement check for road signs (src/roadSigns.js): none on a road (>= 1.0 m from the drawn edge), none inside a building, >= 1 sign near the school, count 4..14.
 *  Birds (src/birds.js) are not built yet (no CC BY pigeon model reachable, 3 Dec): this check will add them when the module exists. node tools/road-sign-bird-check.mjs */
import { register } from 'node:module';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('./pole-placement-check.mjs', import.meta.url), 'utf8').split('\n').find((l) => l.startsWith('register('));
eval(src);
globalThis.__DOPAHAR_LAYOUT = 'new';
const R = new URL('../', import.meta.url).pathname;
const M = await import(R + 'src/mapRoads.js');
const S = await import(R + 'src/save.js');
const F = await import(R + 'src/freeRoam.js');
const RS = await import(R + 'src/roadSigns.js');
const signs = RS.planRoadSigns();
const fails = [];
if (signs.length < 4 || signs.length > 14) fails.push(`sign count ${signs.length} outside 4..14`);
for (const s of signs) {
  if (M.drawnRoadClearance(s.x, s.z) < 1.0) fails.push(`sign ${s.kind} at ${s.x},${s.z} within 1 m of a drawn road`);
  if (S.inBuilding(s.x, s.z, 0.3)) fails.push(`sign ${s.kind} at ${s.x},${s.z} inside a building`);
}
const sc = F.PLACES.find((p) => p.id === 'school');
if (sc && !signs.some((s) => s.kind === 'school' && Math.hypot(s.x - sc.x, s.z - sc.z) < 60)) fails.push('no school sign within 60 m of the school');
console.log(`road signs: ${signs.length} (${signs.map((s) => s.kind).join(',')})`);
if (fails.length) { console.log('FAIL\n' + fails.join('\n')); process.exit(1); }
console.log('PASS');
