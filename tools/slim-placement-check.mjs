#!/usr/bin/env node
/**
 * Placement check for the slim free models (src/slimPlacements.js + its zone files), run in node on the real map data.
 * FAILS if any slim item: is on a drawn road/lane/path (centre clearance < 0.3 m; vehicles need >= 1.2 m beyond the drawn edge at
 * the centre AND both ends of the footprint), is inside a house/building footprint, is in water/drain/yard rings, or is closer than
 * 0.8 m to another slim item (vehicles: 0.8 m between footprints, ~ length-based). Also warns (fails vehicles) within 2 m of an existing
 * parked vehicle (src/villageVehicles.js, src/busTrain.js). Prints counts per key and per zone.
 * Usage: node tools/slim-placement-check.mjs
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
const SL = await import(R + 'src/slimAssets.js');
const { SLIM_PLACEMENTS } = await import(R + 'src/slimPlacements.js');
let V = null; try { V = await import(R + 'src/vegetation.js'); } catch (e) { /* keep-outs not loadable in node: skipped */ }
const plan = JSON.parse(fs.readFileSync(R + 'src/kit/housesPlanData.json', 'utf8'));
const houses = plan.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
const env = S.envFromWorld({ L, M, V, houses, walls: W.MAP_COMPOUND_WALLS, anchors: { pond: A.pt('pond'), johad: A.pt('johad') } });
const ok = S.makeOk(env);
const okBank = S.makeOk({ ...env, ponds: [] }); // rows with opts.pondBank skip ONLY the 16 m / 9.5 m pond no-go circle (frogs on the bank); water outlines, buildings, roads, keep-outs still apply
const sizeFor = (name) => { for (const [k, v] of SL.SIZES) if (name.includes(k)) return v; return { h: 0.5 }; };
const VEH = /(bus|truck|tata_ace|eicher|jeep|tuk_tuk|rickshaw|autorikshaw|motorbike|scooty|rx100|tractor|trailer|tanker|bicycle|cart|thela|locomotive|train)/;
const LONGX = /eicher|tata_ace|rusty_motorbike|bicycle|thela|trailer/; // models whose long axis is x (measured with gltf-transform getBounds)
const isVeh = (key, o) => VEH.test(key) && !/bus_stop|bus_sign/.test(key);
let existing = [];
try {
  const VV = await import(R + 'src/villageVehicles.js'); existing = existing.concat(VV.VILLAGE_VEHICLES.map((v) => ({ x: v.x, z: v.z, n: v.file })));
} catch (e) { console.log('note: villageVehicles.js not loadable in node, existing-vehicle gap skipped'); }
try { const BT = await import(R + 'src/busTrain.js'); existing = existing.concat(BT.BUS_TRAIN.map((v) => ({ x: v.x, z: v.z, n: v.file }))); } catch (e) { /* skipped */ }

const fails = [], items = [], byKey = {}, byZone = {};
for (const row of SLIM_PLACEMENTS) {
  const sz = sizeFor(row.key), len = row.opts?.length ?? sz.l ?? 0, veh = isVeh(row.key, row);
  const half = veh ? (row.opts?.length ?? sz.l ?? 2) / 2 : 0;
  (row.items || []).forEach((it, i) => {
    const tag = `${row.key}#${i}@(${it.x},${it.z})`;
    items.push({ x: it.x, z: it.z, half, veh, tag, key: row.key });
    byKey[row.key] = (byKey[row.key] || 0) + 1; byZone[row.zone] = (byZone[row.zone] || 0) + 1;
    const yaw = it.yaw || 0, xLong = LONGX.test(row.key), fx = xLong ? Math.cos(yaw) : Math.sin(yaw), fz = xLong ? -Math.sin(yaw) : Math.cos(yaw); // long axis of the model (most vehicles z; LONGX ones x) rotated by yaw
    const probes = veh ? [[0, 0], [half, 0], [-half, 0]] : [[0, 0]];
    for (const [t] of probes) {
      const x = it.x + fx * t, z = it.z + fz * t;
      if (veh && M.drawnRoadClearance(x, z) < 1.2) fails.push(`${tag}: vehicle ${M.drawnRoadClearance(x, z).toFixed(2)} m beyond drawn road edge (< 1.2)`);
      else if (!veh && M.drawnRoadClearance(x, z) < 0.3) fails.push(`${tag}: on a drawn road/lane (${M.drawnRoadClearance(x, z).toFixed(2)} m)`);
      if (!(row.opts?.pondBank ? okBank : ok)(x, z, -1e9)) fails.push(`${tag}: inside a building, house, water, keep-out or no-go ring`);
    }
    if (veh) for (const e of existing) if (Math.hypot(e.x - it.x, e.z - it.z) < 2 + half) fails.push(`${tag}: within ${(2 + half).toFixed(1)} m of existing ${e.n} at (${e.x},${e.z})`);
  });
}
for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
  const p = items[a], q = items[b], need = Math.max(0.8, p.half + q.half + (p.veh && q.veh ? 0.4 : 0));
  if (Math.hypot(p.x - q.x, p.z - q.z) < need) fails.push(`${p.tag} and ${q.tag} closer than ${need.toFixed(1)} m`);
}
console.log('counts per key', byKey); console.log('counts per zone', byZone, 'total', items.length);
if (fails.length) { console.log('FAIL (' + fails.length + ')\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('PASS');
