#!/usr/bin/env node
/**
 * Hidden / stuck vehicle check (8 Dec 2026, bug bash 23 + 24). Parked and spawned vehicles belong on road shoulders, yards, the bus stand,
 * the petrol pump, house frontage, farm yards and the field-edge TRACK. Never inside a crop field and never in water.
 * Lists every vehicle whose footprint (length x width along its heading) has
 *   - its centre inside a crop-field polygon (map kind 'crops', label new_field), or inside water (canal, pond, johad, tank, channel), or
 *   - any footprint point inside water, or deeper than 0.3 m inside a crop field, or within reach of a scattered crop plant (the bbox is "overlapped by crops").
 * Sources checked: VILLAGE_VEHICLES (src/villageVehicles.js), the slim vehicle rows (src/slimPlacements.js: tractors, jeep, trucks, autos,
 * bikes, bicycles, carts), the player's own vehicle spawns (src/missionsLayout.js vehicleSpawns). The main-road verge tractor
 * (src/mainRoadLife.js) and the street lamps/poles are gated at source by src/hiddenSpotGate.js / src/waterZones.js.
 * Usage: node tools/vehicle-hidden-check.mjs      (exit 1 on any FAIL)
 */
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export async function load(u,c,n){ if(u.endsWith('.json')){ const fs=await import('node:fs'); return {format:'module',shortCircuit:true,source:'export default '+fs.readFileSync(new URL(u),'utf8')}; } return n(u,c); }`));
const prox = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : prox()), apply: () => prox(), set: () => true });
globalThis.document = { createElement: () => prox(), createElementNS: () => prox(), body: prox() };
globalThis.__DOPAHAR_LAYOUT = 'new';
const origLog = console.log; console.log = () => {}; // game modules print boot notes on import
const R = new URL('../', import.meta.url).pathname;
const L = await import(R + 'src/layout/layout.js');
const G = await import(R + 'src/hiddenSpotGate.js');
const { VILLAGE_VEHICLES } = await import(R + 'src/villageVehicles.js');
const { SLIM_PLACEMENTS } = await import(R + 'src/slimPlacements.js');
const ML = await import(R + 'src/missionsLayout.js');
console.log = origLog;

// footprint [length along heading, width] per model (tools/vehicle-spots.mjs DIM, plus the slim models)
const DIM = { old_tractor: [3.2, 2.2], trailer_pack: [3.4, 1.9], auto_rickshaw: [2.65, 1.4], tuk_tuk: [2.65, 1.4], bicycle: [1.75, 0.6], motorbike: [2.0, 0.8], moped: [1.8, 0.7], thela_gadi: [2.4, 1.3], thela_b: [2.2, 1.3], mini_truck: [4.2, 1.8], water_tanker: [5, 2.2], willys_jeep: [3.4, 1.7], tata_ace: [3.8, 1.5], eicher_truck: [6.5, 2.3], scooty: [1.8, 0.7], rx100: [2.0, 0.8], flying_pigeon: [1.75, 0.6], cycle_lowpoly: [1.75, 0.6] };
const LONGX = /eicher|tata_ace|rusty_motorbike|bicycle|thela|trailer/; // slim models whose long axis is x (same table as tools/slim-placement-check.mjs): heading = yaw + 90 deg
const SLIM_VEH = { vehicles_tractors_tractor: [3.2, 2.2], autosan_d46: [4.2, 2.2], water_tanker: [5, 2.2], david_brown: [3.4, 2.1], free_indian_bull_cart: [3.6, 1.9], old_bicycle: [1.75, 0.6], old_red_bicycle: [1.75, 0.6], flying_pigeon: [1.75, 0.6], thela_gadi: [2.4, 1.3], indian_thela: [2.4, 1.3], indian_bus: [9, 2.5], tuk_tuk: [2.65, 1.4], vespa_scooty: [1.8, 0.7], eicher_truck: [6.5, 2.3], asian_mini_truck: [4.2, 1.8], tata_ace: [3.8, 1.5], willy_jeep: [3.4, 1.7], yamaha_rx100: [2, 0.8], rusty_motorbike: [2, 0.8] };

const list = [];
VILLAGE_VEHICLES.forEach((v, i) => list.push({ src: 'VILLAGE_VEHICLES', id: '#' + i + ' ' + v.file, x: v.x, z: v.z, yaw: v.yaw, dim: DIM[v.file] || [v.length || 2, 1.2] }));
for (const r of SLIM_PLACEMENTS) if (SLIM_VEH[r.key]) r.items.forEach((p, i) => list.push({ src: 'slim/' + r.zone, id: r.key + '#' + i, x: p.x, z: p.z, yaw: (p.yaw || 0) + (LONGX.test(r.key) ? Math.PI / 2 : 0), dim: SLIM_VEH[r.key].map((d) => d * (p.scale || 1)) }));
{ const sp = ML.vehicleSpawns(); for (const k of ['tractor', 'cart', 'bike']) if (sp[k]) list.push({ src: 'missions spawn', id: k, x: sp[k].x, z: sp[k].z, yaw: sp[k].yaw || 0, dim: k === 'tractor' ? [3.2, 2.2] : k === 'cart' ? [3.6, 1.9] : [1.8, 0.6] }); }

const fails = [];
for (const v of list) {
  const why = G.hiddenReason(v.x, v.z, v.yaw, v.dim[0], v.dim[1]);
  if (why) fails.push({ ...v, why });
}
const bySrc = {}; for (const v of list) bySrc[v.src] = (bySrc[v.src] || 0) + 1;
console.log('checked vehicles: ' + list.length + '  (' + Object.entries(bySrc).map(([k, n]) => k + ' ' + n).join(', ') + ')');
for (const f of fails) console.log(`FAIL ${f.src} ${f.id} at (${f.x.toFixed(1)}, ${f.z.toFixed(1)}): ${f.why}`);
console.log('FAIL count: ' + fails.length);
process.exit(fails.length ? 1 : 0);
