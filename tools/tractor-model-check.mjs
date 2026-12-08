#!/usr/bin/env node
/**
 * Tractor model check (8 Dec 2026, bug bash 26). Every NON-player tractor in the village must be the one approved model
 * (public/assets/vehicles_free/old_tractor.glb, roaming copy vehicles_baked/old_tractor.glb) in one of four paints
 * (orange, green, red, navy; src/vehicleVariants.js TRACTOR_PALETTE), and no two neighbouring parked tractors may share a paint.
 * Enumerates: VILLAGE_VEHICLES, slim placement rows, the roaming kinds + paint config, the main-road verge tractor source, other code-built tractors.
 * Usage: node tools/tractor-model-check.mjs      (exit 1 on any FAIL)
 */
import { register } from 'node:module';
import fs from 'node:fs';
register('data:text/javascript,' + encodeURIComponent(`export async function load(u,c,n){ if(u.endsWith('.json')){ const fs=await import('node:fs'); return {format:'module',shortCircuit:true,source:'export default '+fs.readFileSync(new URL(u),'utf8')}; } return n(u,c); }`));
const prox = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : prox()), apply: () => prox(), set: () => true });
globalThis.document = { createElement: () => prox(), createElementNS: () => prox(), body: prox() };
globalThis.__DOPAHAR_LAYOUT = 'new';
const origLog = console.log; console.log = () => {};
const R = new URL('../', import.meta.url).pathname;
const { VILLAGE_VEHICLES } = await import(R + 'src/villageVehicles.js');
const { SLIM_PLACEMENTS } = await import(R + 'src/slimPlacements.js');
const { TRACTOR_PALETTE, VEHICLE_PAINT } = await import(R + 'src/vehicleVariants.js');
console.log = origLog;

const APPROVED = 'old_tractor', PAL = new Set(Object.values(TRACTOR_PALETTE));
const fails = []; const spawns = [];
const fail = (m) => fails.push(m);

// 1. parked tractors
for (const v of VILLAGE_VEHICLES) {
  if (!/tractor/i.test(v.file) && !/david_brown|autosan|farmall/i.test(v.file)) continue;
  if (v.file === 'trailer_pack') continue;
  spawns.push({ src: 'villageVehicles', x: v.x, z: v.z, file: v.file, hex: v.hex });
  if (v.file !== APPROVED) fail(`villageVehicles ${v.x},${v.z}: model ${v.file}`);
  if (!PAL.has(v.hex)) fail(`villageVehicles ${v.x},${v.z}: colour ${v.hex === undefined ? 'none' : '0x' + v.hex.toString(16)} not in the 4`);
}
// neighbours: each tractor's nearest tractors (within 250 m) must differ in colour
for (const a of spawns) for (const b of spawns) {
  if (a === b || a.hex !== b.hex) continue;
  const d = Math.hypot(a.x - b.x, a.z - b.z);
  if (d < 250) fail(`neighbouring tractors share a colour: ${a.x},${a.z} and ${b.x},${b.z} (${d.toFixed(0)} m)`);
}
// 2. slim rows (any tractor-like key other than tyres)
for (const row of SLIM_PLACEMENTS) {
  const k = String(row.key || '');
  if (/tire|tyre/i.test(k)) continue;
  if (/tractor|david_brown|farmall|harvester|combine/i.test(k)) { spawns.push({ src: 'slim', key: k }); fail(`slim placement row '${k}' is a non-approved tractor model`); }
}
// 3. roaming: the kind must be the approved file and its paint config must be exactly the 4
const rt = fs.readFileSync(R + 'src/roamingTraffic.js', 'utf8');
const kinds = [...rt.matchAll(/^\s{2}(\w*tractor\w*):\s*\{/gm)].map((m) => m[1]);
for (const k of kinds) { spawns.push({ src: 'roaming', file: k }); if (k !== APPROVED) fail(`roamingTraffic kind ${k}`); }
if (!kinds.length) fail('roamingTraffic: no tractor kind found');
const pc = VEHICLE_PAINT['old_tractor.glb'];
if (!pc || pc.mode !== 'paint') fail('VEHICLE_PAINT old_tractor.glb missing or not paint mode');
else if (pc.palette.length !== 4 || pc.palette.some((h) => !PAL.has(h))) fail('VEHICLE_PAINT old_tractor palette is not the 4 colours');
for (const f of ['vehicles_free', 'vehicles_baked']) if (!fs.existsSync(`${R}public/assets/${f}/old_tractor.glb`)) fail(`missing ${f}/old_tractor.glb`);
// 4. code-built cartoon tractor: only the player's vehicle (src/vehicles.js) may build one
for (const f of fs.readdirSync(R + 'src')) {
  if (!f.endsWith('.js') || f.startsWith('_') || f === 'vehicles.js') continue;
  if (/buildTractorGroup\s*\(/.test(fs.readFileSync(R + 'src/' + f, 'utf8'))) fail(`src/${f} builds the code-made tractor (buildTractorGroup)`);
}
const mrl = fs.readFileSync(R + 'src/mainRoadLife.js', 'utf8');
if (/\bqueueParkedTractor\(/.test(mrl)) spawns.push({ src: 'mainRoadLife verge', file: APPROVED });
else fail('mainRoadLife no longer places the verge tractor through queueParkedTractor');

console.log(`${spawns.length} tractor spawn sources checked: ${spawns.map((s) => s.src).filter((v, i, a) => a.indexOf(v) === i).join(', ')}`);
if (fails.length) { console.log('FAIL\n' + fails.map((f) => ' - ' + f).join('\n')); process.exit(1); }
console.log('PASS: every non-player tractor uses ' + APPROVED + '.glb in one of 4 colours, no neighbours match');
